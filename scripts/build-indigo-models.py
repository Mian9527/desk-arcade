# 用 Blender 整理靛缸次第的写实染坊、布匹和两位师傅模型。
# 在仓库根目录运行：blender --background --python scripts/build-indigo-models.py

import math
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


def clear_pose(arm):
    """把骨架恢复到绑定姿势。"""
    for bone in arm.pose.bones:
        bone.location = (0.0, 0.0, 0.0)
        bone.scale = (1.0, 1.0, 1.0)
        bone.rotation_mode = "QUATERNION"
        bone.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)


def key_pose(arm, frame):
    """在指定帧记下当前姿势。"""
    for bone in arm.pose.bones:
        bone.keyframe_insert("location", frame=frame)
        bone.keyframe_insert("rotation_quaternion", frame=frame)
        bone.keyframe_insert("scale", frame=frame)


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
    mesh = next(obj for obj in bpy.data.objects if obj.type == "MESH")
    lowest = min((mesh.matrix_world @ Vector(corner)).z for corner in mesh.bound_box)
    arm.location.z -= lowest

    walk = bpy.data.actions.get("walk")
    if walk is None:
        raise RuntimeError("源模型没有 walk 动画")
    walk.name = "Walk"
    if "run" in bpy.data.actions:
        bpy.data.actions.remove(bpy.data.actions["run"])

    arm.animation_data_create()
    idle = bpy.data.actions.new("Idle")
    arm.animation_data.action = idle
    clear_pose(arm)
    key_pose(arm, 1)
    spine = arm.pose.bones.get("Spine")
    if spine is not None:
        spine.location = (0.0, 0.012, 0.0)
        key_pose(arm, 16)
        spine.location = (0.0, 0.0, 0.0)
    key_pose(arm, 32)
    arm.animation_data.action = idle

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
    build_yard()
    build_worker("worker-you.glb", ASSETS / "man-shirt.glb")
    build_worker("worker-rival.glb", ASSETS / "mechanic.glb")
    build_cloth()
    print("indigo models exported")
