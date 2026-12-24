# 用 Blender 生成靛缸次第的现代染坊、布匹和两位师傅模型。
# 在仓库根目录运行：blender --background --python scripts/build-indigo-models.py

import math
from pathlib import Path

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release" / "public" / "indigo"
BLEND = ROOT / "scripts" / "indigo-models"
PREVIEW = Path("/tmp/indigo-previews")


def reset():
    """清空场景，准备重新建模。"""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, roughness=0.62, metallic=0.0, emission=None, alpha=1.0, transmission=0.0):
    """创建带基础色的材质。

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
        bsdf.inputs["Emission Strength"].default_value = 6.0
    if alpha < 1.0:
        mat.blend_method = "BLEND"
    return mat


def assign(obj, mat):
    """把材质赋给物体。"""
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def shade(obj):
    """打开平滑着色，让曲面更干净。"""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.shade_smooth()
    obj.select_set(False)


def bevel(obj, width=0.012, segments=2):
    """给硬表面加倒角。width 为倒角宽度，segments 为段数。"""
    modifier = obj.modifiers.new("bevel", "BEVEL")
    modifier.width = width
    modifier.segments = segments
    modifier.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def cube(name, loc, scale, mat, rot=(0.0, 0.0, 0.0), round_edge=0.0):
    """添加立方体。loc 为中心，scale 为三边全长。"""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    assign(obj, mat)
    if round_edge > 0:
        bevel(obj, round_edge, 3)
    return obj


def cylinder(name, loc, radius, depth, mat, rot=(0.0, 0.0, 0.0), vertices=32):
    """添加圆柱。"""
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    assign(obj, mat)
    shade(obj)
    return obj


def sphere(name, loc, radius, mat, scale=(1.0, 1.0, 1.0), segments=24):
    """添加球体。"""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=max(12, segments // 2), radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    assign(obj, mat)
    shade(obj)
    return obj


def limb(name, start, end, radius, mat):
    """在两点之间放一段圆柱肢体。start 和 end 为两端中心。"""
    start_point = Vector(start)
    end_point = Vector(end)
    direction = end_point - start_point
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=18,
        radius=radius,
        depth=max(direction.length, 0.02),
        location=(start_point + end_point) / 2,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = direction.to_track_quat("Z", "Y")
    assign(obj, mat)
    shade(obj)
    return obj


def open_top(obj):
    """去掉圆柱顶面，让缸口和染料露出来。"""
    mesh = obj.data
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for poly in mesh.polygons:
        if poly.center.z > 0.2:
            poly.select = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="FACE")
    bpy.ops.object.mode_set(mode="OBJECT")


def torus(name, loc, major, minor, mat, rot=(0.0, 0.0, 0.0)):
    """添加圆环，用作缸箍和盆沿。"""
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major,
        minor_radius=minor,
        major_segments=36,
        minor_segments=12,
        location=loc,
        rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    assign(obj, mat)
    shade(obj)
    return obj


def join(name, objects):
    """合并多个网格，保留第一个物体的名字。"""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    objects[0].name = name
    return objects[0]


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


def build_vat(name, x, wood, wood_dark, iron, dye):
    """建立一口带木板和铁箍的染缸。

    Args:
        name: 缸的物体名，需以 vat_ 开头。
        x: 缸心横坐标。
        wood: 木板材质。
        wood_dark: 深色木材质。
        iron: 铁箍材质。
        dye: 染料材质。
    Returns:
        合并后的缸体。
    """
    parts = []
    stave_count = 18
    radius = 0.70
    for index in range(stave_count):
        angle = index * math.tau / stave_count
        stave = cube(
            f"{name}_stave_{index}",
            (x + math.sin(angle) * radius, 1.35 + math.cos(angle) * radius, 0.46),
            (0.24, 0.055, 0.86),
            wood if index % 2 == 0 else wood_dark,
            rot=(0.0, 0.0, angle),
            round_edge=0.008,
        )
        parts.append(stave)
    inner = cylinder(f"{name}_inner", (x, 1.35, 0.42), 0.62, 0.78, wood_dark, vertices=36)
    open_top(inner)
    parts.append(inner)
    parts.append(torus(f"{name}_hoop_low", (x, 1.35, 0.18), 0.74, 0.028, iron))
    parts.append(torus(f"{name}_hoop_mid", (x, 1.35, 0.46), 0.75, 0.028, iron))
    parts.append(torus(f"{name}_rim", (x, 1.35, 0.90), 0.73, 0.034, iron))
    body = join(name, parts)
    liquid = cylinder(name.replace("vat", "dye"), (x, 1.35, 0.74), 0.58, 0.05, dye, vertices=40)
    liquid.name = name.replace("vat", "dye")
    foot = cylinder(f"{name}_foot", (x, 1.35, 0.04), 0.78, 0.08, wood_dark, vertices=36)
    foot.name = name + "_foot"
    return body


def build_yard():
    """建立现代染坊：木地板、白墙、落地窗、三口缸、漂盆、晾架和柜台。"""
    reset()
    oak = material("oak", (0.62, 0.46, 0.30), 0.48)
    oak_dark = material("oak_dark", (0.42, 0.28, 0.16), 0.55)
    walnut = material("walnut", (0.28, 0.16, 0.09), 0.46)
    plaster = material("plaster", (0.86, 0.84, 0.80), 0.78)
    charcoal = material("charcoal", (0.10, 0.10, 0.11), 0.42, 0.15)
    stone = material("stone", (0.72, 0.70, 0.66), 0.38)
    water = material("rinse_water", (0.22, 0.48, 0.58), 0.08, 0.0, None, 0.82, 0.35)
    indigo = material("dye_indigo", (0.05, 0.16, 0.46), 0.12)
    madder = material("dye_madder", (0.62, 0.10, 0.12), 0.14)
    weld = material("dye_weld", (0.82, 0.62, 0.10), 0.14)
    iron = material("iron", (0.08, 0.08, 0.09), 0.28, 0.82)
    glow = material("lamp", (1.0, 0.93, 0.82), 0.25, 0.0, (1.0, 0.90, 0.72))
    glass = material("glass", (0.62, 0.76, 0.84), 0.08, 0.0, None, 0.55, 0.2)
    cloth_plain = material("order_cloth", (0.93, 0.9, 0.84), 0.8)
    leaf = material("leaf", (0.18, 0.38, 0.22), 0.62)
    pot = material("pot", (0.55, 0.32, 0.22), 0.7)

    cube("floor", (0.0, 0.4, -0.05), (14.0, 10.2, 0.10), oak_dark)
    plank_count = 22
    for index in range(plank_count):
        x = -6.6 + index * 0.63
        cube(f"floor_{index}", (x, 0.4, 0.012), (0.58, 10.0, 0.024), oak if index % 2 == 0 else oak_dark, round_edge=0.004)

    cube("wall_back", (0.0, 4.6, 2.15), (14.0, 0.16, 4.3), plaster)
    cube("wall_left", (-6.9, 0.4, 2.15), (0.16, 10.2, 4.3), plaster)
    cube("wall_right", (6.9, 0.4, 2.15), (0.16, 10.2, 4.3), plaster)
    cube("base_back", (0.0, 4.48, 0.12), (13.7, 0.06, 0.24), charcoal)
    cube("base_left", (-6.78, 0.4, 0.12), (0.06, 9.9, 0.24), charcoal)
    cube("base_right", (6.78, 0.4, 0.12), (0.06, 9.9, 0.24), charcoal)
    cube("beam", (0.0, 4.35, 4.05), (13.6, 0.18, 0.16), charcoal)

    cube("window_frame", (-2.4, 4.48, 2.55), (4.6, 0.08, 2.3), charcoal, round_edge=0.01)
    cube("window_glass", (-2.4, 4.42, 2.55), (4.3, 0.03, 2.05), glass)
    cube("window_bar_v", (-2.4, 4.40, 2.55), (0.05, 0.04, 2.05), charcoal)
    cube("window_bar_h", (-2.4, 4.40, 2.55), (4.3, 0.04, 0.05), charcoal)
    cube("window_sill", (-2.4, 4.28, 1.36), (4.8, 0.28, 0.08), oak, round_edge=0.01)

    for index, x in enumerate((-5.4, -4.3, 3.6, 4.7)):
        cube(f"shelf_{index}", (x, 4.15, 1.55 + (index % 2) * 0.62), (0.92, 0.32, 0.05), oak, round_edge=0.008)
        jar = cylinder(f"jar_{index}", (x, 4.15, 1.78 + (index % 2) * 0.62), 0.09, 0.28, glass, vertices=20)
        lid = cylinder(f"jar_lid_{index}", (x, 4.15, 1.94 + (index % 2) * 0.62), 0.095, 0.04, charcoal, vertices=16)
        jar.name = f"jar_{index}"
        lid.name = f"jar_lid_{index}"

    build_vat("vat_indigo", -2.1, walnut, oak_dark, iron, indigo)
    build_vat("vat_madder", 0.0, walnut, oak_dark, iron, madder)
    build_vat("vat_weld", 2.1, walnut, oak_dark, iron, weld)

    basin = cylinder("rinse", (-4.7, -0.55, 0.30), 0.78, 0.52, stone, vertices=40)
    torus("rinse_rim", (-4.7, -0.55, 0.56), 0.78, 0.035, charcoal)
    rinse_water = cylinder("rinse_water", (-4.7, -0.55, 0.46), 0.66, 0.06, water, vertices=40)
    basin.name = "rinse"
    rinse_water.name = "rinse_water"
    cylinder("rinse_foot", (-4.7, -0.55, 0.05), 0.62, 0.10, charcoal, vertices=32)

    post_l = cylinder("rack_l", (-1.7, 2.55, 1.20), 0.045, 2.4, charcoal, vertices=16)
    post_r = cylinder("rack_r", (1.7, 2.55, 1.20), 0.045, 2.4, charcoal, vertices=16)
    bar_hi = cylinder("rack_hi", (0.0, 2.55, 2.22), 0.03, 3.5, charcoal, rot=(0.0, math.radians(90), 0.0), vertices=16)
    bar_lo = cylinder("rack_lo", (0.0, 2.55, 1.48), 0.03, 3.5, charcoal, rot=(0.0, math.radians(90), 0.0), vertices=16)
    join("dry", [post_l, post_r, bar_hi, bar_lo])
    for index, x in enumerate((-1.1, -0.35, 0.4, 1.15)):
        cube(f"rack_clip_{index}", (x, 2.55, 2.12), (0.04, 0.02, 0.12), iron)

    counter = cube("counter", (4.7, -0.15, 0.46), (2.35, 1.12, 0.92), charcoal, round_edge=0.02)
    top = cube("counter_top", (4.7, -0.15, 0.96), (2.5, 1.26, 0.08), stone, round_edge=0.012)
    drawer = cube("counter_drawer", (4.7, -0.68, 0.42), (1.6, 0.04, 0.28), oak, round_edge=0.008)
    handle = cylinder("counter_handle", (4.7, -0.72, 0.42), 0.018, 0.28, iron, rot=(0.0, math.radians(90), 0.0), vertices=12)
    join("counter", [counter, top, drawer, handle])
    for i, x in enumerate((4.15, 4.7, 5.25)):
        cloth = cube(f"order_{i}", (x, -0.55, 1.03), (0.36, 0.46, 0.02), cloth_plain, round_edge=0.006)
        cloth.name = f"order_{i}"

    for index, x in enumerate((-2.1, 0.0, 2.1)):
        cylinder(f"lamp_rod_{index}", (x, 1.35, 3.35), 0.012, 1.3, charcoal, vertices=10)
        cylinder(f"lamp_shade_{index}", (x, 1.35, 2.62), 0.16, 0.08, charcoal, vertices=20)
        sphere(f"lamp_bulb_{index}", (x, 1.35, 2.52), 0.06, glow, segments=16)

    cylinder("plant_pot", (-6.1, 3.3, 0.22), 0.22, 0.40, pot, vertices=20)
    sphere("plant_leaf_a", (-6.1, 3.3, 0.62), 0.22, leaf, (1.0, 0.8, 1.3))
    sphere("plant_leaf_b", (-5.95, 3.42, 0.78), 0.16, leaf, (0.8, 1.1, 1.2))

    bpy.ops.object.light_add(type="SUN", location=(2.4, -3.2, 7.5))
    sun = bpy.context.active_object
    sun.data.energy = 4.2
    sun.rotation_euler = Euler((math.radians(42), math.radians(-18), math.radians(24)))
    world = bpy.data.worlds.new("yard_world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.62, 0.66, 0.70, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    for x in (-2.1, 0.0, 2.1):
        bpy.ops.object.light_add(type="POINT", location=(x, 1.35, 2.45))
        bpy.context.active_object.data.energy = 40
        bpy.context.active_object.data.color = (1.0, 0.92, 0.78)
    preview(PREVIEW / "yard-preview.png", (0.2, -9.4, 5.8), (math.radians(68), 0.0, 0.0), (1280, 720))

    for obj in list(bpy.data.objects):
        if obj.type in {"CAMERA", "LIGHT"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    export_glb(OUT / "yard.glb", animated=False)
    BLEND.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND / "yard.blend"))


def add_bone(arm, name, head, tail, parent=None):
    """在编辑模式里加一根骨头。"""
    bone = arm.edit_bones.new(name)
    bone.head = Vector(head)
    bone.tail = Vector(tail)
    if parent is not None:
        bone.parent = parent
    return bone


def bind(obj, arm_obj, bone):
    """把整块网格绑到一根骨头上。"""
    group = obj.vertex_groups.new(name=bone)
    group.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    modifier = obj.modifiers.new("Armature", "ARMATURE")
    modifier.object = arm_obj
    world = obj.matrix_world.copy()
    obj.parent = arm_obj
    obj.matrix_world = world


def build_worker(filename, palette, older=False):
    """建立一位带走路动画、五官和围裙的师傅。

    Args:
        filename: 输出的 glb 文件名。
        palette: 皮肤、衣服、围裙、裤子、头发、鞋子和眼睛的颜色。
        older: 是否做成束发并带细纹的年长师傅。
    """
    reset()
    skin = material("skin", palette["skin"], 0.48)
    shirt = material("shirt", palette["shirt"], 0.62)
    apron = material("apron", palette["apron"], 0.58)
    pants = material("pants", palette["pants"], 0.7)
    hair = material("hair", palette["hair"], 0.42)
    shoe = material("shoe", palette["shoe"], 0.46)
    eye_white = material("eye_white", (0.95, 0.95, 0.93), 0.28)
    iris = material("iris", palette["iris"], 0.22)
    lip = material("lip", (0.62, 0.34, 0.30), 0.46)

    bpy.ops.object.armature_add(enter_editmode=True, location=(0.0, 0.0, 0.0))
    arm_obj = bpy.context.active_object
    arm_obj.name = "worker"
    arm = arm_obj.data
    arm.edit_bones.remove(arm.edit_bones[0])
    root = add_bone(arm, "root", (0, 0, 0.92), (0, 0, 1.08))
    spine = add_bone(arm, "spine", (0, 0, 1.08), (0, 0, 1.46), root)
    add_bone(arm, "head", (0, 0, 1.46), (0, 0, 1.78), spine)
    thigh_l = add_bone(arm, "thigh.L", (0.11, 0, 0.92), (0.11, 0, 0.50), root)
    shin_l = add_bone(arm, "shin.L", (0.11, 0, 0.50), (0.11, 0.02, 0.08), thigh_l)
    thigh_r = add_bone(arm, "thigh.R", (-0.11, 0, 0.92), (-0.11, 0, 0.50), root)
    shin_r = add_bone(arm, "shin.R", (-0.11, 0, 0.50), (-0.11, 0.02, 0.08), thigh_r)
    arm_l = add_bone(arm, "upper_arm.L", (0.22, 0, 1.40), (0.46, 0, 1.16), spine)
    add_bone(arm, "forearm.L", (0.46, 0, 1.16), (0.62, 0.02, 0.92), arm_l)
    arm_r = add_bone(arm, "upper_arm.R", (-0.22, 0, 1.40), (-0.46, 0, 1.16), spine)
    add_bone(arm, "forearm.R", (-0.46, 0, 1.16), (-0.62, 0.02, 0.92), arm_r)
    bpy.ops.object.mode_set(mode="OBJECT")

    parts = {
        "pelvis": cylinder("pelvis", (0, 0, 0.96), 0.16, 0.20, pants, vertices=20),
        "torso": cylinder("torso", (0, 0, 1.26), 0.17, 0.40, shirt, vertices=24),
        "collar": torus("collar", (0, 0, 1.45), 0.09, 0.018, shirt),
        "apron_body": cube("apron_body", (0, -0.145, 1.08), (0.30, 0.025, 0.52), apron, round_edge=0.01),
        "apron_bib": cube("apron_bib", (0, -0.145, 1.38), (0.18, 0.02, 0.16), apron, round_edge=0.008),
        "strap.L": cube("strap.L", (0.08, -0.08, 1.50), (0.035, 0.16, 0.03), apron),
        "strap.R": cube("strap.R", (-0.08, -0.08, 1.50), (0.035, 0.16, 0.03), apron),
        "neck": cylinder("neck", (0, 0, 1.50), 0.055, 0.10, skin, vertices=16),
        "skull": sphere("skull", (0, 0, 1.64), 0.125, skin, (0.92, 0.88, 1.08), 28),
        "ear.L": sphere("ear.L", (0.12, 0.0, 1.63), 0.035, skin, (0.55, 0.8, 1.0), 16),
        "ear.R": sphere("ear.R", (-0.12, 0.0, 1.63), 0.035, skin, (0.55, 0.8, 1.0), 16),
        "nose": sphere("nose", (0, -0.12, 1.62), 0.028, skin, (0.8, 1.1, 0.9), 16),
        "eye_white.L": sphere("eye_white.L", (0.042, -0.112, 1.648), 0.026, eye_white, (1.05, 0.72, 1.2), 16),
        "eye_white.R": sphere("eye_white.R", (-0.042, -0.112, 1.648), 0.026, eye_white, (1.05, 0.72, 1.2), 16),
        "iris.L": sphere("iris.L", (0.042, -0.130, 1.648), 0.013, iris, segments=12),
        "iris.R": sphere("iris.R", (-0.042, -0.130, 1.648), 0.013, iris, segments=12),
        "brow.L": cube("brow.L", (0.044, -0.118, 1.682), (0.048, 0.012, 0.01), hair),
        "brow.R": cube("brow.R", (-0.044, -0.118, 1.682), (0.048, 0.012, 0.01), hair),
        "mouth": cube("mouth", (0, -0.118, 1.572), (0.046, 0.012, 0.01), lip, round_edge=0.003),
        "hair_cap": sphere("hair_cap", (0, 0.02, 1.735), 0.128, hair, (1.02, 1.04, 0.62), 24),
        "shoulder.L": sphere("shoulder.L", (0.17, 0.0, 1.40), 0.055, shirt, segments=16),
        "shoulder.R": sphere("shoulder.R", (-0.17, 0.0, 1.40), 0.055, shirt, segments=16),
        "thigh_mesh.L": cylinder("thigh_mesh.L", (0.11, 0, 0.71), 0.07, 0.40, pants, vertices=18),
        "shin_mesh.L": cylinder("shin_mesh.L", (0.11, 0.01, 0.31), 0.055, 0.38, pants, vertices=18),
        "shoe_mesh.L": cube("shoe_mesh.L", (0.11, -0.04, 0.055), (0.11, 0.24, 0.08), shoe, round_edge=0.018),
        "sole.L": cube("sole.L", (0.11, -0.04, 0.018), (0.115, 0.25, 0.025), charcoal_sole(), round_edge=0.006),
        "thigh_mesh.R": cylinder("thigh_mesh.R", (-0.11, 0, 0.71), 0.07, 0.40, pants, vertices=18),
        "shin_mesh.R": cylinder("shin_mesh.R", (-0.11, 0.01, 0.31), 0.055, 0.38, pants, vertices=18),
        "shoe_mesh.R": cube("shoe_mesh.R", (-0.11, -0.04, 0.055), (0.11, 0.24, 0.08), shoe, round_edge=0.018),
        "sole.R": cube("sole.R", (-0.11, -0.04, 0.018), (0.115, 0.25, 0.025), charcoal_sole(), round_edge=0.006),
        "upper.L": limb("upper.L", (0.20, 0.0, 1.38), (0.33, 0.0, 1.16), 0.046, shirt),
        "fore.L": limb("fore.L", (0.33, 0.0, 1.16), (0.40, 0.02, 0.97), 0.038, skin),
        "hand.L": sphere("hand.L", (0.42, 0.03, 0.91), 0.046, skin, (0.8, 1.15, 0.72), 16),
        "upper.R": limb("upper.R", (-0.20, 0.0, 1.38), (-0.33, 0.0, 1.16), 0.046, shirt),
        "fore.R": limb("fore.R", (-0.33, 0.0, 1.16), (-0.40, 0.02, 0.97), 0.038, skin),
        "hand.R": sphere("hand.R", (-0.42, 0.03, 0.91), 0.046, skin, (0.8, 1.15, 0.72), 16),
    }
    parts["pelvis"].scale = (1.15, 0.85, 1.0)
    bpy.context.view_layer.objects.active = parts["pelvis"]
    bpy.ops.object.transform_apply(scale=True)
    parts["torso"].scale = (1.12, 0.82, 1.0)
    bpy.context.view_layer.objects.active = parts["torso"]
    bpy.ops.object.transform_apply(scale=True)

    if older:
        parts["bun"] = sphere("bun", (0, 0.12, 1.72), 0.065, hair, segments=16)
        parts["brow.L"].scale.z = 1.4
        parts["brow.R"].scale.z = 1.4

    bones = {
        "pelvis": "root",
        "torso": "spine",
        "collar": "spine",
        "apron_body": "spine",
        "apron_bib": "spine",
        "strap.L": "spine",
        "strap.R": "spine",
        "neck": "head",
        "skull": "head",
        "ear.L": "head",
        "ear.R": "head",
        "nose": "head",
        "eye_white.L": "head",
        "eye_white.R": "head",
        "iris.L": "head",
        "iris.R": "head",
        "brow.L": "head",
        "brow.R": "head",
        "mouth": "head",
        "hair_cap": "head",
        "shoulder.L": "spine",
        "shoulder.R": "spine",
        "bun": "head",
        "thigh_mesh.L": "thigh.L",
        "shin_mesh.L": "shin.L",
        "shoe_mesh.L": "shin.L",
        "sole.L": "shin.L",
        "thigh_mesh.R": "thigh.R",
        "shin_mesh.R": "shin.R",
        "shoe_mesh.R": "shin.R",
        "sole.R": "shin.R",
        "upper.L": "upper_arm.L",
        "fore.L": "forearm.L",
        "hand.L": "forearm.L",
        "upper.R": "upper_arm.R",
        "fore.R": "forearm.R",
        "hand.R": "forearm.R",
    }
    for name, obj in parts.items():
        bind(obj, arm_obj, bones[name])

    arm_obj.animation_data_create()
    idle = bpy.data.actions.new("Idle")
    walk = bpy.data.actions.new("Walk")
    arm_obj.animation_data.action = idle
    for bone in arm_obj.pose.bones:
        bone.rotation_mode = "XYZ"
        bone.rotation_euler = (0.0, 0.0, 0.0)
        bone.keyframe_insert("rotation_euler", frame=1)
        bone.keyframe_insert("rotation_euler", frame=24)
    arm_obj.pose.bones["spine"].location = (0.0, 0.0, 0.012)
    arm_obj.pose.bones["spine"].keyframe_insert("location", frame=12)
    arm_obj.pose.bones["spine"].location = (0.0, 0.0, 0.0)
    arm_obj.pose.bones["spine"].keyframe_insert("location", frame=24)

    arm_obj.animation_data.action = walk
    swing = {1: 0.55, 7: 0.0, 13: -0.55, 19: 0.0, 25: 0.55}
    for frame, angle in swing.items():
        arm_obj.pose.bones["thigh.L"].rotation_euler = (angle, 0.0, 0.0)
        arm_obj.pose.bones["thigh.R"].rotation_euler = (-angle, 0.0, 0.0)
        arm_obj.pose.bones["shin.L"].rotation_euler = (max(0.0, -angle) * 0.8, 0.0, 0.0)
        arm_obj.pose.bones["shin.R"].rotation_euler = (max(0.0, angle) * 0.8, 0.0, 0.0)
        arm_obj.pose.bones["upper_arm.L"].rotation_euler = (-angle * 0.7, 0.0, 0.0)
        arm_obj.pose.bones["upper_arm.R"].rotation_euler = (angle * 0.7, 0.0, 0.0)
        arm_obj.pose.bones["forearm.L"].rotation_euler = (-0.25, 0.0, 0.0)
        arm_obj.pose.bones["forearm.R"].rotation_euler = (-0.25, 0.0, 0.0)
        for name in ("thigh.L", "thigh.R", "shin.L", "shin.R", "upper_arm.L", "upper_arm.R", "forearm.L", "forearm.R"):
            arm_obj.pose.bones[name].keyframe_insert("rotation_euler", frame=frame)
    arm_obj.animation_data.action = idle

    bpy.ops.object.light_add(type="SUN", location=(1.8, -2.4, 3.6))
    bpy.context.active_object.data.energy = 3.4
    world = bpy.data.worlds.new("worker_world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.56, 0.58, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
    bpy.context.scene.frame_set(7)
    preview(
        PREVIEW / filename.replace(".glb", "-preview.png"),
        (1.35, -2.55, 1.35),
        (math.radians(74), 0.0, math.radians(28)),
        (640, 800),
    )
    for obj in list(bpy.data.objects):
        if obj.type in {"CAMERA", "LIGHT"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    export_glb(OUT / filename, animated=True)
    BLEND.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND / filename.replace(".glb", ".blend")))


def charcoal_sole():
    """返回鞋底材质。重复调用时复用同名材质。"""
    existing = bpy.data.materials.get("sole")
    if existing is not None:
        return existing
    return material("sole", (0.08, 0.08, 0.09), 0.7)


def build_cloth():
    """建立边缘略垂的布片，供手里、缸边和订单使用。"""
    reset()
    cloth = material("cloth", (0.95, 0.93, 0.88), 0.78)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=8, y_subdivisions=10, size=1.0, location=(0.0, 0.0, 0.0))
    obj = bpy.context.active_object
    obj.name = "cloth"
    obj.scale = (0.42, 0.56, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    for vertex in obj.data.vertices:
        edge = abs(vertex.co.x) / 0.21
        vertex.co.z -= 0.035 * edge * edge
        vertex.co.y += 0.012 * math.sin(vertex.co.x * 18.0)
    assign(obj, cloth)
    shade(obj)
    export_glb(OUT / "cloth.glb", animated=False)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    build_yard()
    build_worker(
        "worker-you.glb",
        {
            "skin": (0.80, 0.60, 0.46),
            "shirt": (0.90, 0.88, 0.84),
            "apron": (0.10, 0.22, 0.42),
            "pants": (0.16, 0.18, 0.22),
            "hair": (0.07, 0.06, 0.05),
            "shoe": (0.18, 0.20, 0.24),
            "iris": (0.22, 0.16, 0.10),
        },
        older=False,
    )
    build_worker(
        "worker-rival.glb",
        {
            "skin": (0.72, 0.54, 0.40),
            "shirt": (0.28, 0.30, 0.33),
            "apron": (0.48, 0.16, 0.14),
            "pants": (0.24, 0.22, 0.20),
            "hair": (0.55, 0.55, 0.56),
            "shoe": (0.20, 0.16, 0.12),
            "iris": (0.18, 0.20, 0.16),
        },
        older=True,
    )
    build_cloth()
    print("indigo models exported")
