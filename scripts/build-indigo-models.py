# 用 Blender 整理靛缸次第的写实染坊、布匹和两位师傅模型。
# 在仓库根目录运行：blender --background --python scripts/build-indigo-models.py

import math
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release" / "public" / "indigo"
BLEND = ROOT / "scripts" / "indigo-models"
ASSETS = ROOT / "scripts" / "indigo-assets"
PREVIEW = Path("/tmp/indigo-previews")


def reset():
    """清空场景，准备重新建模。"""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_image(path, non_color=False):
    """加载一张贴图。

    Args:
        path: 贴图路径。
        non_color: 为真时按非彩色数据读取，用于法线和粗糙度。
    Returns:
        图像数据。
    Raises:
        FileNotFoundError: 贴图不存在时抛出。
    """
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(str(path))
    image = bpy.data.images.load(str(path))
    if non_color:
        image.colorspace_settings.name = "Non-Color"
    return image


def pbr_material(name, diffuse, normal=None, rough=None, scale=1.0, tint=None, metallic=0.0, emission=None, alpha=1.0, transmission=0.0):
    """创建带照片贴图的材质。

    Args:
        name: 材质名。
        diffuse: 基础色贴图路径。
        normal: 可选法线贴图路径。
        rough: 可选粗糙度贴图路径。
        scale: 贴图重复次数，应大于 0。
        tint: 可选叠色 RGB，分量 0 到 1。
        metallic: 金属度，0 到 1。
        emission: 可选自发光 RGB。
        alpha: 不透明度，0 到 1。
        transmission: 透射强度，0 到 1。
    Returns:
        材质。
    """
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (scale, scale, scale)
    links.new(coord.outputs["UV"], mapping.inputs["Vector"])
    color = nodes.new("ShaderNodeTexImage")
    color.image = load_image(diffuse)
    links.new(mapping.outputs["Vector"], color.inputs["Vector"])
    color_out = color.outputs["Color"]
    if tint is not None:
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["B"].default_value = (*tint, 1.0)
        links.new(color_out, mix.inputs["A"])
        color_out = mix.outputs["Result"]
    links.new(color_out, bsdf.inputs["Base Color"])
    if rough:
        rough_node = nodes.new("ShaderNodeTexImage")
        rough_node.image = load_image(rough, True)
        links.new(mapping.outputs["Vector"], rough_node.inputs["Vector"])
        links.new(rough_node.outputs["Color"], bsdf.inputs["Roughness"])
    if normal:
        normal_tex = nodes.new("ShaderNodeTexImage")
        normal_tex.image = load_image(normal, True)
        links.new(mapping.outputs["Vector"], normal_tex.inputs["Vector"])
        normal_map = nodes.new("ShaderNodeNormalMap")
        links.new(normal_tex.outputs["Color"], normal_map.inputs["Color"])
        links.new(normal_map.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Alpha"].default_value = alpha
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 4.0
    if alpha < 1.0 or transmission > 0.0:
        mat.blend_method = "BLEND"
    return mat


def solid_material(name, color, roughness=0.45, metallic=0.0, emission=None, alpha=1.0, transmission=0.0):
    """创建纯色材质，用于染料、玻璃和水面。

    Args:
        name: 材质名。
        color: RGB，分量 0 到 1。
        roughness: 粗糙度，0 到 1。
        metallic: 金属度，0 到 1。
        emission: 可选自发光 RGB。
        alpha: 不透明度，0 到 1。
        transmission: 透射强度，0 到 1。
    Returns:
        材质。
    """
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Alpha"].default_value = alpha
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 3.0
    if alpha < 1.0 or transmission > 0.0:
        mat.blend_method = "BLEND"
    return mat


def assign(obj, mat):
    """把材质赋给物体。"""
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def shade(obj):
    """打开平滑着色。"""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.shade_smooth()
    obj.select_set(False)


def unwrap(obj):
    """给网格展开 UV，供照片贴图使用。"""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.select_set(False)


def cube(name, loc, scale, mat, rot=(0.0, 0.0, 0.0)):
    """添加带 UV 的立方体。loc 为中心，scale 为三边全长。"""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    unwrap(obj)
    assign(obj, mat)
    return obj


def cylinder(name, loc, radius, depth, mat, rot=(0.0, 0.0, 0.0), vertices=48):
    """添加带 UV 的圆柱。"""
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    unwrap(obj)
    assign(obj, mat)
    shade(obj)
    return obj


def torus(name, loc, major, minor, mat):
    """添加圆环，用作缸沿。"""
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, location=loc, major_segments=48, minor_segments=12)
    obj = bpy.context.active_object
    obj.name = name
    assign(obj, mat)
    shade(obj)
    return obj


def export_glb(path, animated=False):
    """导出当前场景为 GLB。"""
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_animations=animated,
        export_apply=False,
        export_yup=True,
        export_force_sampling=True,
        export_optimize_animation_size=False,
    )


def preview(path, camera_loc, camera_rot, size):
    """渲染一张预览图。camera_loc 和 camera_rot 为相机位置与旋转，size 为宽高。"""
    bpy.ops.object.camera_add(location=camera_loc, rotation=camera_rot)
    bpy.context.scene.camera = bpy.context.active_object
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = size[0]
    scene.render.resolution_y = size[1]
    PREVIEW.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(path)
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def import_nodes(path):
    """导入 glTF 或 GLB，并返回这次新增的物体。

    Args:
        path: 模型路径。
    Returns:
        新增物体列表。
    """
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [obj for obj in bpy.data.objects if obj not in before]


def place_import(path, name, loc, scale=1.0, rot_z=0.0):
    """导入模型，收进一个空物体，并放到指定位置。

    Args:
        path: 模型路径。
        name: 空物体名字。
        loc: 位置。
        scale: 统一缩放，应大于 0。
        rot_z: 绕竖直轴的旋转，单位弧度。
    Returns:
        作为根节点的空物体。
    """
    imported = import_nodes(path)
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    for obj in imported:
        if obj.parent is None:
            world = obj.matrix_world.copy()
            obj.parent = root
            obj.matrix_world = world
    root.location = loc
    root.scale = (scale, scale, scale)
    root.rotation_euler = (0.0, 0.0, rot_z)
    return root


def prop_path(folder):
    """返回某个 Poly Haven 道具的 1K glTF 路径。"""
    return ASSETS / "props" / folder / f"{folder}_1k.gltf"


def build_vat(name, x, dye):
    """用扫描酒桶改成开口染缸。

    Args:
        name: 缸的物体名，需以 vat_ 开头。
        x: 缸心横坐标。
        dye: 染料材质。
    Returns:
        缸的根节点。
    """
    root = place_import(prop_path("wine_barrel_01"), name, (x, 1.35, 0.0), scale=1.85)
    for obj in list(bpy.data.objects):
        if obj.parent == root and "Lid" in obj.name:
            bpy.data.objects.remove(obj, do_unlink=True)
    liquid = cylinder(name.replace("vat_", "dye_"), (x, 1.35, 1.42), 0.52, 0.05, dye, vertices=48)
    liquid.parent = root
    liquid.matrix_parent_inverse = root.matrix_world.inverted()
    return root


def build_yard():
    """建立写实染坊：照片材质的房间，加上扫描道具和开口染缸。"""
    reset()
    tex = ASSETS / "tex"
    floor_mat = pbr_material("floor_pbr", tex / "wood_floor_Diffuse.jpg", tex / "wood_floor_nor_gl.jpg", tex / "wood_floor_Rough.jpg", scale=6.0)
    wall_mat = pbr_material("wall_pbr", tex / "painted_plaster_wall_Diffuse.jpg", tex / "painted_plaster_wall_nor_gl.jpg", tex / "painted_plaster_wall_Rough.jpg", scale=3.0)
    wood_mat = pbr_material("wood_pbr", tex / "dark_wood_Diffuse.jpg", tex / "dark_wood_nor_gl.jpg", tex / "dark_wood_Rough.jpg", scale=2.0)
    metal_mat = pbr_material("metal_pbr", tex / "metal_plate_Diffuse.jpg", tex / "metal_plate_nor_gl.jpg", tex / "metal_plate_Rough.jpg", scale=2.0, metallic=0.85)
    stone_mat = pbr_material("stone_pbr", tex / "marble_Diffuse.jpg", tex / "marble_nor_gl.jpg", tex / "marble_Rough.jpg", scale=1.6)
    cloth_mat = pbr_material("cloth_pbr", tex / "fabric_pattern_07_Diffuse.jpg", tex / "fabric_pattern_07_nor_gl.jpg", tex / "fabric_pattern_07_Rough.jpg", scale=1.4)
    indigo = solid_material("dye_indigo", (0.03, 0.12, 0.42), 0.08, 0.0, None, 0.92, 0.15)
    madder = solid_material("dye_madder", (0.62, 0.08, 0.10), 0.08, 0.0, None, 0.92, 0.15)
    weld = solid_material("dye_weld", (0.78, 0.58, 0.08), 0.08, 0.0, None, 0.92, 0.15)
    water = solid_material("rinse_water", (0.18, 0.42, 0.52), 0.04, 0.0, None, 0.72, 0.55)
    glass = solid_material("glass", (0.62, 0.76, 0.86), 0.04, 0.0, None, 0.16, 0.85)
    dusk = solid_material("outside", (0.42, 0.58, 0.72), 1.0)

    cube("floor", (0.0, 0.2, -0.04), (14.4, 10.6, 0.08), floor_mat)
    cube("ceiling", (0.0, 1.4, 5.15), (14.4, 8.2, 0.08), wall_mat)
    cube("wall_back", (0.0, 4.7, 2.15), (14.4, 0.16, 4.3), wall_mat)
    cube("wall_left", (-7.05, 0.2, 2.15), (0.16, 10.6, 4.3), wall_mat)
    cube("wall_right", (7.05, 0.2, 2.15), (0.16, 10.6, 4.3), wall_mat)
    cube("beam_a", (0.0, 2.4, 4.05), (13.8, 0.22, 0.18), wood_mat)
    cube("beam_b", (0.0, -1.2, 4.05), (13.8, 0.22, 0.18), wood_mat)
    cube("beam_c", (-3.4, 0.2, 4.05), (0.22, 10.2, 0.18), wood_mat)
    cube("beam_d", (3.4, 0.2, 4.05), (0.22, 10.2, 0.18), wood_mat)

    cube("window_frame", (-2.5, 4.58, 2.55), (4.8, 0.10, 2.4), wood_mat)
    cube("window_glass", (-2.5, 4.50, 2.55), (4.4, 0.03, 2.1), glass)
    cube("window_bar_v", (-2.5, 4.48, 2.55), (0.06, 0.05, 2.1), wood_mat)
    cube("window_bar_h", (-2.5, 4.48, 2.55), (4.4, 0.05, 0.06), wood_mat)
    cube("window_sill", (-2.5, 4.32, 1.32), (5.0, 0.32, 0.08), wood_mat)
    cube("outside_view", (-2.5, 4.82, 2.55), (4.4, 0.04, 2.1), dusk)

    build_vat("vat_indigo", -2.1, indigo)
    build_vat("vat_madder", 0.0, madder)
    build_vat("vat_weld", 2.1, weld)

    basin = cylinder("rinse", (-4.7, -0.55, 0.34), 0.82, 0.60, stone_mat, vertices=64)
    basin.name = "rinse"
    torus("rinse_rim", (-4.7, -0.55, 0.64), 0.82, 0.04, metal_mat)
    rinse_water = cylinder("rinse_water", (-4.7, -0.55, 0.52), 0.70, 0.05, water, vertices=48)
    rinse_water.name = "rinse_water"

    post_l = cylinder("rack_l", (-1.7, 2.55, 1.25), 0.045, 2.5, metal_mat, vertices=20)
    post_r = cylinder("rack_r", (1.7, 2.55, 1.25), 0.045, 2.5, metal_mat, vertices=20)
    bar_hi = cylinder("rack_hi", (0.0, 2.55, 2.28), 0.03, 3.5, metal_mat, rot=(0.0, math.radians(90), 0.0), vertices=16)
    bar_lo = cylinder("rack_lo", (0.0, 2.55, 1.52), 0.03, 3.5, metal_mat, rot=(0.0, math.radians(90), 0.0), vertices=16)
    rack = bpy.data.objects.new("dry", None)
    bpy.context.collection.objects.link(rack)
    for part in (post_l, post_r, bar_hi, bar_lo):
        part.parent = rack
    for index, x in enumerate((-1.1, -0.35, 0.4, 1.15)):
        clip = cube(f"rack_clip_{index}", (x, 2.55, 2.18), (0.04, 0.02, 0.12), metal_mat)
        clip.parent = rack

    cabinet = place_import(prop_path("painted_wooden_cabinet"), "counter", (4.7, -0.05, 0.0), scale=1.15, rot_z=math.pi)
    top = cube("counter_top", (4.7, -0.15, 1.38), (2.4, 1.2, 0.06), stone_mat)
    world = top.matrix_world.copy()
    top.parent = cabinet
    top.matrix_world = world
    for i, x in enumerate((4.15, 4.7, 5.25)):
        cloth = cube(f"order_{i}", (x, -0.45, 1.44), (0.36, 0.46, 0.02), cloth_mat)
        cloth.name = f"order_{i}"

    place_import(prop_path("Shelf_01"), "shelf_left", (-5.6, 4.05, 0.0), scale=1.15)
    place_import(prop_path("Shelf_01"), "shelf_right", (5.5, 4.05, 0.0), scale=1.15)
    place_import(prop_path("wooden_bucket_01"), "bucket_a", (-3.5, 0.15, 0.0), scale=1.4, rot_z=0.4)
    place_import(prop_path("wooden_bucket_02"), "bucket_b", (3.4, 0.35, 0.0), scale=1.3, rot_z=-0.6)
    place_import(prop_path("wooden_crate_01"), "crate_a", (-6.1, 1.6, 0.0), scale=1.2, rot_z=0.3)
    place_import(prop_path("wooden_crate_02"), "crate_b", (6.0, 2.4, 0.0), scale=1.1, rot_z=-0.2)
    place_import(prop_path("wicker_basket_01"), "basket", (-5.8, -1.5, 0.0), scale=1.3)
    place_import(prop_path("wooden_stool_01"), "stool_a", (-3.3, 0.85, 0.0), scale=1.15, rot_z=0.5)
    place_import(prop_path("wooden_stool_01"), "stool_b", (3.2, 1.05, 0.0), scale=1.15, rot_z=-0.4)
    place_import(prop_path("potted_plant_01"), "plant_a", (-6.2, 3.5, 0.0), scale=1.3)
    place_import(prop_path("potted_plant_04"), "plant_b", (6.15, -1.7, 0.0), scale=1.4)
    place_import(prop_path("barrel_03"), "store_barrel", (5.9, 3.5, 0.0), scale=1.2)
    glow = solid_material("lamp_glow", (1.0, 0.93, 0.82), 0.25, 0.0, (1.0, 0.9, 0.72))
    for index, x in enumerate((-2.1, 0.0, 2.1)):
        cylinder(f"lamp_rod_{index}", (x, 1.35, 3.35), 0.015, 1.2, metal_mat, vertices=12)
        cylinder(f"lamp_shade_{index}", (x, 1.35, 2.68), 0.22, 0.10, metal_mat, vertices=28)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.07, location=(x, 1.35, 2.56))
        bulb = bpy.context.active_object
        bulb.name = f"lamp_bulb_{index}"
        assign(bulb, glow)
        shade(bulb)
    place_import(prop_path("industrial_wall_lamp"), "wall_lamp_l", (-6.85, 1.2, 2.4), scale=1.2, rot_z=math.pi / 2)
    place_import(prop_path("industrial_wall_lamp"), "wall_lamp_r", (6.85, 1.2, 2.4), scale=1.2, rot_z=-math.pi / 2)

    bpy.ops.object.light_add(type="SUN", location=(2.4, -3.2, 7.5))
    sun = bpy.context.active_object
    sun.data.energy = 3.2
    sun.rotation_euler = Euler((math.radians(42), math.radians(-18), math.radians(24)))
    world = bpy.data.worlds.new("yard_world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.40, 0.36, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.45
    for x in (-2.1, 0.0, 2.1):
        bpy.ops.object.light_add(type="POINT", location=(x, 1.35, 2.35))
        bpy.context.active_object.data.energy = 60
        bpy.context.active_object.data.color = (1.0, 0.90, 0.74)
    preview(PREVIEW / "yard-preview.png", (0.2, -8.6, 4.6), (math.radians(72), 0.0, 0.0), (1280, 720))

    for obj in list(bpy.data.objects):
        if obj.type in {"CAMERA", "LIGHT"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    export_glb(OUT / "yard.glb", animated=False)
    BLEND.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND / "yard.blend"))


def mesh_lowest_z():
    """计算当前变形后网格的最低点，用来把脚落到地板上。

    Returns:
        世界坐标最低点的 Z。场景里没有网格时返回 0。
    """
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    lowest = None
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        evaluated = obj.evaluated_get(depsgraph)
        try:
            mesh = evaluated.to_mesh()
        except RuntimeError:
            continue
        matrix = evaluated.matrix_world
        for vertex in mesh.vertices:
            height = (matrix @ vertex.co).z
            lowest = height if lowest is None else min(lowest, height)
        evaluated.to_mesh_clear()
    return 0.0 if lowest is None else lowest


def plant_feet(arm, ground=0.012):
    """把髋骨略微抬起或放下，让鞋底停在地板上，避免踩进地面。

    Args:
        arm: 骨架物体。
        ground: 鞋底目标高度，应为较小的正数，单位米。
    """
    bpy.context.view_layer.update()
    lowest = mesh_lowest_z()
    delta = ground - lowest
    if abs(delta) < 0.0008:
        return
    hips = arm.pose.bones.get("Hips")
    if hips is None:
        arm.location.z += delta
        return
    before = lowest
    hips.location.z += delta
    bpy.context.view_layer.update()
    after = mesh_lowest_z()
    if abs(after - ground) <= abs(before - ground):
        return
    hips.location.z -= delta
    hips.location.y += delta
    bpy.context.view_layer.update()
    after_y = mesh_lowest_z()
    if abs(after_y - ground) <= abs(before - ground):
        return
    hips.location.y -= delta
    hips.location.x += delta


def clear_pose(arm):
    """把骨架恢复到绑定姿势，并改用欧拉角方便摆姿势。"""
    for bone in arm.pose.bones:
        bone.location = (0.0, 0.0, 0.0)
        bone.scale = (1.0, 1.0, 1.0)
        bone.rotation_mode = "XYZ"
        bone.rotation_euler = (0.0, 0.0, 0.0)


def use_quaternion_pose(arm):
    """把当前姿势改回四元数，好让走路和跑步的原始曲线继续生效。

    Args:
        arm: 骨架物体。
    """
    for bone in arm.pose.bones:
        if bone.rotation_mode == "QUATERNION":
            continue
        quat = bone.rotation_euler.to_quaternion()
        bone.rotation_mode = "QUATERNION"
        bone.rotation_quaternion = quat


def bind_action(arm, action):
    """把动作绑到骨架上。Blender 5 还需要指定动作槽。

    Args:
        arm: 骨架物体。
        action: 要播放或写入的动作。
    """
    arm.animation_data_create()
    arm.animation_data.action = action
    slots = getattr(action, "slots", None)
    if slots is None or not hasattr(arm.animation_data, "action_slot"):
        return
    if len(slots) == 0 and hasattr(slots, "new"):
        slots.new(id_type="OBJECT", name=arm.name)
    if len(slots) > 0:
        arm.animation_data.action_slot = slots[0]


def key_pose(arm, frame):
    """在指定帧记下当前姿势。写入前先转成四元数，避免导出时腿部动作被丢掉。

    Args:
        arm: 骨架物体。
        frame: 帧号，应为正数。
    """
    use_quaternion_pose(arm)
    for bone in arm.pose.bones:
        bone.keyframe_insert("location", frame=frame)
        bone.keyframe_insert("rotation_quaternion", frame=frame)
        bone.keyframe_insert("scale", frame=frame)


def action_curves(action):
    """取出动作里的全部曲线。Blender 5 把曲线放在分层动作里。

    Args:
        action: Blender 动作；为空时返回空列表。
    Returns:
        曲线列表。
    """
    if action is None:
        return []
    legacy = getattr(action, "fcurves", None)
    if legacy:
        return list(legacy)
    curves = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                curves.extend(bag.fcurves)
    return curves


def ease_action(action):
    """把动作曲线改成缓入缓出，避免姿势突然跳变。

    Args:
        action: Blender 动作；为空时直接返回。
    """
    for curve in action_curves(action):
        for point in curve.keyframe_points:
            point.interpolation = "BEZIER"
            point.handle_left_type = "AUTO_CLAMPED"
            point.handle_right_type = "AUTO_CLAMPED"
        curve.update()


def set_euler(arm, name, degrees):
    """设置一根骨头的欧拉角。

    Args:
        arm: 骨架物体。
        name: 骨头名。
        degrees: 绕 X、Y、Z 的角度。
    """
    bone = arm.pose.bones.get(name)
    if bone is None:
        return
    bone.rotation_mode = "XYZ"
    bone.rotation_euler = tuple(math.radians(value) for value in degrees)


def apply_relaxed(arm, breath=0.0, sway=0.0):
    """摆出手臂自然下垂的站姿。

    Args:
        arm: 骨架物体。
        breath: 呼吸起伏，范围大约 -1 到 1。
        sway: 左右重心，范围大约 -1 到 1。
    """
    clear_pose(arm)
    drop = 34.0
    set_euler(arm, "LeftArm", (6.0 + breath * 1.8, 8.0 + sway * 1.5, -drop + sway * 2.4))
    set_euler(arm, "RightArm", (4.5 + breath * 1.4, -7.0 + sway * 1.2, drop + sway * 1.8))
    set_euler(arm, "LeftForeArm", (-16.0 + breath * 2.4, 0.0, -8.0))
    set_euler(arm, "RightForeArm", (-12.0 + breath * 1.8, 0.0, 7.0))
    set_euler(arm, "LeftShoulder", (1.0 + breath * 1.6, 3.0, -5.0 + sway))
    set_euler(arm, "RightShoulder", (0.6 + breath * 1.2, -2.5, 4.0 - sway))
    set_euler(arm, "Spine02", (1.4 + breath * 1.2, sway * 0.6, sway * 1.0))
    set_euler(arm, "Spine01", (1.2 + breath * 1.5, sway * 0.8, sway * 1.4))
    set_euler(arm, "Spine", (2.6 + breath * 2.0, sway * 1.1, sway * 2.4))
    set_euler(arm, "neck", (-1.2 - breath * 0.9, sway * 2.4, sway * 0.6))
    set_euler(arm, "Head", (-0.8 - breath * 1.1, sway * 4.2, sway * 1.4))
    set_euler(arm, "LeftUpLeg", (2.4 + sway * 1.8, 0.0, 2.4))
    set_euler(arm, "RightUpLeg", (1.2 - sway * 1.6, 0.0, -2.2))
    set_euler(arm, "LeftLeg", (-6.0 - max(sway, 0.0) * 2.4, 0.0, 0.0))
    set_euler(arm, "RightLeg", (-3.6 + min(sway, 0.0) * 2.2, 0.0, 0.0))
    hips = arm.pose.bones.get("Hips")
    if hips is not None:
        hips.location = (sway * 0.03, breath * 0.02, sway * 0.012)
    plant_feet(arm)


def mix_angle(start, end, amount):
    """在两个角度之间按进度取值。

    Args:
        start: 起点角度。
        end: 终点角度。
        amount: 进度，范围按 0 到 1 收束。
    Returns:
        插值后的角度。
    """
    blend = max(0.0, min(1.0, amount))
    return start + (end - start) * blend


def clamp_unit(amount):
    """把进度收进 0 到 1。

    Args:
        amount: 原始进度。
    Returns:
        收束后的进度。
    """
    return max(0.0, min(1.0, amount))


def apply_work(arm, rise=0.0, reach=0.0, dip=0.0, lead=0.0, stir=0.0):
    """摆出染缸操作姿势。先屈肘抬到胸前，再略前伸，手肘留在桶外。

    Args:
        arm: 骨架物体。
        rise: 抬手进度。0 为站姿，1 为双手抬到胸前。范围按 0 到 1 收束。
        reach: 前伸进度。0 为双手停在胸前，1 为双手送到缸口上方。范围按 0 到 1 收束。
        dip: 下按进度。0 为双手停在缸口，1 为上身略俯、手腕放低。范围按 0 到 1 收束。
        lead: 右手领先程度。0 为双手齐平，1 为右手更靠前。范围按 0 到 1 收束。
        stir: 左右手交替。负值左手更低，正值右手更低。范围按 -1 到 1 收束。
    """
    apply_relaxed(arm)
    up = clamp_unit(rise)
    out = clamp_unit(reach)
    lower = clamp_unit(dip)
    ahead = clamp_unit(lead)
    wave = max(-1.0, min(1.0, stir))
    lean = mix_angle(2.6, 8.0, up)
    lean = mix_angle(lean, 13.0, out) + lower * 6.0
    set_euler(arm, "Spine02", (lean * 0.26, ahead * 0.4 + wave * 0.35, -0.5))
    set_euler(arm, "Spine01", (lean * 0.36, ahead * 0.55, -0.35))
    set_euler(arm, "Spine", (lean, 0.6 + ahead * 1.1, -0.6))
    set_euler(arm, "neck", (mix_angle(-1.2, 8.0, max(up, out)) + lower * 2.4, 1.2, 0.0))
    set_euler(arm, "Head", (mix_angle(-0.8, 14.0, max(up, out)) + lower * 3.2, 1.8, wave * 1.0))
    set_euler(arm, "LeftShoulder", (mix_angle(1.0, 6.0, up), mix_angle(3.0, 5.0, out), mix_angle(-5.0, -6.0, up)))
    set_euler(arm, "RightShoulder", (mix_angle(0.6, 7.0, up) + ahead, mix_angle(-2.5, -5.0, out), mix_angle(4.0, 5.5, up)))
    left_arm = (
        mix_angle(mix_angle(6.0, 58.0, up), 86.0 - lower * 10.0, out),
        mix_angle(mix_angle(8.0, 9.0, up), 6.0, out),
        mix_angle(mix_angle(-34.0, -22.0, up), -16.0, out),
    )
    right_arm = (
        mix_angle(mix_angle(4.5, 54.0, up), 82.0 - lower * 9.0 + ahead * 4.0, out),
        mix_angle(mix_angle(-7.0, -8.0, up), -5.0, out),
        mix_angle(mix_angle(34.0, 22.0, up), 16.0, out),
    )
    set_euler(arm, "LeftArm", (left_arm[0] - wave * 6.0, left_arm[1], left_arm[2]))
    set_euler(arm, "RightArm", (right_arm[0] + wave * 6.5, right_arm[1], right_arm[2]))
    left_fore = mix_angle(mix_angle(-16.0, 68.0, min(1.0, up * 1.15)), 38.0 + lower * 10.0, out)
    right_fore = mix_angle(mix_angle(-12.0, 64.0, min(1.0, up * 1.15)), 34.0 + lower * 11.0 - ahead * 4.0, out)
    set_euler(arm, "LeftForeArm", (left_fore - wave * 8.0, mix_angle(0.0, 3.0, out), mix_angle(-8.0, -10.0, up)))
    set_euler(arm, "RightForeArm", (right_fore + wave * 8.0, mix_angle(0.0, -3.0, out), mix_angle(7.0, 10.0, up)))
    set_euler(arm, "LeftHand", (mix_angle(0.0, 10.0, out) + lower * 12.0 - wave * 4.0, 8.0, -8.0))
    set_euler(arm, "RightHand", (mix_angle(0.0, 12.0, out) + lower * 12.0 + ahead * 2.0 + wave * 4.0, -8.0, 8.0))
    set_euler(arm, "LeftUpLeg", (2.4 + out * 1.4 + lower * 2.2, 0.0, 2.6))
    set_euler(arm, "RightUpLeg", (1.2 + out * 1.2 + lower * 1.8, 0.0, -2.4))
    set_euler(arm, "LeftLeg", (mix_angle(-6.0, -9.0, max(up, out)) - lower * 2.0, 0.0, 0.0))
    set_euler(arm, "RightLeg", (mix_angle(-3.6, -7.0, max(up, out)) - lower * 1.6, 0.0, 0.0))
    hips = arm.pose.bones.get("Hips")
    if hips is not None:
        hips.location = (wave * 0.05, 0.0, 0.0)
    plant_feet(arm)


def build_worker(filename, source):
    """导入写实师傅，放下脚底，并整理站立和走路动画。

    Args:
        filename: 导出的 GLB 文件名。
        source: 源模型路径。
    """
    reset()
    import_nodes(source)
    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and (obj.name.startswith("Icosphere") or len(obj.data.vertices) < 100):
            bpy.data.objects.remove(obj, do_unlink=True)
    arm = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE")
    arm.location.z -= mesh_lowest_z() - 0.012

    walk = bpy.data.actions.get("walk")
    run = bpy.data.actions.get("run")
    if walk is None or run is None:
        raise RuntimeError("源模型缺少 walk 或 run 动画")
    walk.name = "Walk"
    run.name = "Run"
    walk.use_fake_user = True
    run.use_fake_user = True
    bpy.context.scene.render.fps = 24
    if arm.animation_data:
        for track in arm.animation_data.nla_tracks:
            track.mute = True

    idle = bpy.data.actions.new("Idle")
    idle.use_fake_user = True
    bind_action(arm, idle)
    apply_relaxed(arm, 0.0, 0.0)
    key_pose(arm, 1)
    apply_relaxed(arm, 0.55, 0.35)
    key_pose(arm, 14)
    apply_relaxed(arm, 1.0, 0.75)
    key_pose(arm, 24)
    apply_relaxed(arm, 0.2, 0.15)
    key_pose(arm, 40)
    apply_relaxed(arm, -0.45, -0.35)
    key_pose(arm, 54)
    apply_relaxed(arm, -0.75, -0.7)
    key_pose(arm, 66)
    apply_relaxed(arm, -0.1, -0.1)
    key_pose(arm, 80)
    apply_relaxed(arm, 0.0, 0.0)
    key_pose(arm, 96)
    ease_action(idle)

    work = bpy.data.actions.new("Work")
    work.use_fake_user = True
    bind_action(arm, work)
    apply_work(arm)
    key_pose(arm, 1)
    apply_work(arm, 0.55, 0.0, 0.0, 0.0, 0.0)
    key_pose(arm, 10)
    apply_work(arm, 1.0, 0.1, 0.0, 0.18, 0.0)
    key_pose(arm, 18)
    apply_work(arm, 1.0, 0.48, 0.06, 0.4, -0.28)
    key_pose(arm, 26)
    apply_work(arm, 1.0, 0.82, 0.22, 0.7, 0.45)
    key_pose(arm, 34)
    apply_work(arm, 1.0, 0.78, 0.55, 0.22, -0.62)
    key_pose(arm, 42)
    apply_work(arm, 1.0, 0.7, 0.28, 0.55, 0.38)
    key_pose(arm, 50)
    apply_work(arm, 0.72, 0.18, 0.0, 0.12, 0.0)
    key_pose(arm, 60)
    apply_work(arm, 0.28, 0.0, 0.0, 0.0, 0.0)
    key_pose(arm, 70)
    apply_work(arm)
    key_pose(arm, 80)
    ease_action(work)
    bind_action(arm, idle)
    use_quaternion_pose(arm)
    bpy.context.scene.frame_set(22)
    bpy.context.view_layer.update()

    bpy.ops.object.light_add(type="SUN", location=(1.8, -2.4, 3.6))
    bpy.context.active_object.data.energy = 3.0
    world = bpy.data.worlds.new("worker_world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.46, 0.47, 0.48, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
    preview(
        PREVIEW / filename.replace(".glb", "-preview.png"),
        (1.7, -2.8, 1.15),
        (math.radians(78), 0.0, math.radians(28)),
        (640, 800),
    )
    for obj in list(bpy.data.objects):
        if obj.type in {"CAMERA", "LIGHT"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    export_glb(OUT / filename, animated=True)
    BLEND.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND / filename.replace(".glb", ".blend")))


def build_cloth():
    """建立带布纹的垂边布片，供手里、缸边和订单使用。"""
    reset()
    tex = ASSETS / "tex"
    cloth = pbr_material("cloth", tex / "fabric_pattern_07_Diffuse.jpg", tex / "fabric_pattern_07_nor_gl.jpg", tex / "fabric_pattern_07_Rough.jpg", scale=1.0)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=16, y_subdivisions=20, size=1.0, location=(0.0, 0.0, 0.0))
    obj = bpy.context.active_object
    obj.name = "cloth"
    obj.scale = (0.42, 0.56, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    for vertex in obj.data.vertices:
        edge = abs(vertex.co.x) / 0.21
        vertex.co.z -= 0.045 * edge * edge
        vertex.co.y += 0.016 * math.sin(vertex.co.x * 18.0)
    assign(obj, cloth)
    shade(obj)
    export_glb(OUT / "cloth.glb", animated=False)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    workers_only = "--workers-only" in sys.argv
    if not workers_only:
        build_yard()
    build_worker("worker-you.glb", ASSETS / "man-shirt.glb")
    build_worker("worker-rival.glb", ASSETS / "mechanic.glb")
    if not workers_only:
        build_cloth()
    print("indigo models exported")
