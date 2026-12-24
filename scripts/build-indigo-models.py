# 用 Blender 生成靛缸次第的染坊、布匹和两位师傅模型。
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


def material(name, color, roughness=0.62, metallic=0.0, emission=None):
    """创建带基础色的材质。

    Args:
        name: 材质名。
        color: RGB，分量 0 到 1。
        roughness: 粗糙度，0 到 1。
        metallic: 金属度，0 到 1。
        emission: 可选自发光 RGB。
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
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 4.0
    return mat


def assign(obj, mat):
    """把材质赋给物体。"""
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def cube(name, loc, scale, mat, rot=(0.0, 0.0, 0.0)):
    """添加立方体。loc 为中心，scale 为三边全长。"""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    assign(obj, mat)
    return obj


def cylinder(name, loc, radius, depth, mat, rot=(0.0, 0.0, 0.0), vertices=20):
    """添加圆柱。"""
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    assign(obj, mat)
    return obj


def sphere(name, loc, radius, mat, scale=(1.0, 1.0, 1.0)):
    """添加球体。"""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    assign(obj, mat)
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


def build_yard():
    """建立染坊：地板、墙、三口缸、漂盆、晾架和柜台。"""
    reset()
    wood = material("wood", (0.36, 0.22, 0.12), 0.7)
    wood_dark = material("wood_dark", (0.22, 0.13, 0.07), 0.74)
    plaster = material("plaster", (0.18, 0.16, 0.15), 0.9)
    stone = material("stone", (0.38, 0.36, 0.33), 0.85)
    water = material("rinse_water", (0.18, 0.38, 0.48), 0.18)
    indigo = material("dye_indigo", (0.08, 0.22, 0.55), 0.22)
    madder = material("dye_madder", (0.62, 0.12, 0.12), 0.24)
    weld = material("dye_weld", (0.78, 0.58, 0.08), 0.24)
    iron = material("iron", (0.12, 0.12, 0.13), 0.4, 0.6)
    glow = material("lantern", (1.0, 0.72, 0.32), 0.3, 0.0, (1.0, 0.62, 0.22))
    cloth_plain = material("order_cloth", (0.93, 0.9, 0.84), 0.8)

    floor = cube("floor", (0.0, 0.4, -0.06), (14.0, 10.2, 0.12), wood)
    cube("wall_back", (0.0, 4.6, 2.1), (14.0, 0.18, 4.2), plaster)
    cube("wall_left", (-6.9, 0.4, 2.1), (0.18, 10.2, 4.2), plaster)
    cube("wall_right", (6.9, 0.4, 2.1), (0.18, 10.2, 4.2), plaster)
    cube("beam", (0.0, 4.4, 3.7), (13.4, 0.22, 0.22), wood_dark)

    for index, x in enumerate((-4.6, -3.2, 3.4, 4.8)):
        cube(f"shelf_{index}", (x, 4.15, 1.5 + (index % 2) * 0.7), (1.1, 0.42, 0.08), wood_dark)
        cylinder(f"jar_{index}", (x, 4.15, 1.72 + (index % 2) * 0.7), 0.12, 0.28, stone)

    vats = (
        ("vat_indigo", -2.1, indigo),
        ("vat_madder", 0.0, madder),
        ("vat_weld", 2.1, weld),
    )
    for name, x, dye in vats:
        body = cylinder(name, (x, 1.35, 0.40), 0.74, 0.80, wood, vertices=28)
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.mode_set(mode="OBJECT")
        # 去掉顶面，让缸里的染料露出来。
        mesh = body.data
        top = [poly for poly in mesh.polygons if poly.center.z > 0.3]
        for poly in top:
            poly.select = True
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.delete(type="FACE")
        bpy.ops.object.mode_set(mode="OBJECT")
        bpy.ops.mesh.primitive_torus_add(major_radius=0.74, minor_radius=0.05, major_segments=28, minor_segments=10, location=(x, 1.35, 0.82))
        rim = bpy.context.active_object
        rim.name = name + "_rim"
        assign(rim, wood_dark)
        liquid = cylinder(name.replace("vat", "dye"), (x, 1.35, 0.72), 0.64, 0.05, dye, vertices=28)
        join(name, [body, rim])
        liquid.name = name.replace("vat", "dye")

    basin = cylinder("rinse", (-4.7, -0.55, 0.28), 0.78, 0.56, stone, vertices=24)
    rinse_water = cylinder("rinse_water", (-4.7, -0.55, 0.42), 0.64, 0.08, water, vertices=24)
    basin.name = "rinse"
    rinse_water.name = "rinse_water"

    post_l = cube("rack_l", (-1.7, 2.55, 1.15), (0.12, 0.12, 2.3), wood_dark)
    post_r = cube("rack_r", (1.7, 2.55, 1.15), (0.12, 0.12, 2.3), wood_dark)
    bar_hi = cube("rack_hi", (0.0, 2.55, 2.15), (3.6, 0.1, 0.1), wood)
    bar_lo = cube("rack_lo", (0.0, 2.55, 1.45), (3.6, 0.1, 0.1), wood)
    join("dry", [post_l, post_r, bar_hi, bar_lo])

    counter = cube("counter", (4.7, -0.15, 0.48), (2.3, 1.15, 0.96), wood)
    top = cube("counter_top", (4.7, -0.15, 1.0), (2.45, 1.28, 0.08), wood_dark)
    join("counter", [counter, top])
    for i, x in enumerate((4.15, 4.7, 5.25)):
        cube(f"order_{i}", (x, -0.55, 1.08), (0.38, 0.5, 0.03), cloth_plain)

    cube("lantern_arm", (6.2, 3.9, 3.1), (0.08, 0.7, 0.08), iron)
    sphere("lantern", (6.2, 3.45, 2.85), 0.16, glow)

    # 预览相机，不导出进游戏模型。
    bpy.ops.object.camera_add(location=(0.2, -8.6, 5.4), rotation=(math.radians(58), 0.0, 0.0))
    cam = bpy.context.active_object
    cam.name = "preview_camera"
    bpy.context.scene.camera = cam
    bpy.ops.object.light_add(type="SUN", location=(3.0, -4.0, 8.0))
    sun = bpy.context.active_object
    sun.data.energy = 6.0
    world = bpy.data.worlds.new("yard_world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.18, 0.16, 0.14, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.8
    sun.rotation_euler = Euler((math.radians(40), math.radians(-20), math.radians(30)))
    bpy.ops.object.light_add(type="POINT", location=(6.2, 3.45, 2.9))
    bpy.context.active_object.data.energy = 80
    bpy.context.active_object.data.color = (1.0, 0.72, 0.4)

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    PREVIEW.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(PREVIEW / "yard-preview.png")
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)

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


def build_worker(filename, palette, older=False):
    """建立一位带走路动画的师傅。

    Args:
        filename: 输出的 glb 文件名。
        palette: 衣服、围裙、头发和鞋子的颜色。
        older: 是否做成束发的年长师傅。
    """
    reset()
    skin = material("skin", palette["skin"], 0.55)
    shirt = material("shirt", palette["shirt"], 0.7)
    apron = material("apron", palette["apron"], 0.66)
    pants = material("pants", palette["pants"], 0.74)
    hair = material("hair", palette["hair"], 0.5)
    shoe = material("shoe", palette["shoe"], 0.6)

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

    parts = [
        cube("pelvis", (0, 0, 0.96), (0.34, 0.2, 0.18), pants),
        cube("torso", (0, 0, 1.26), (0.38, 0.22, 0.42), shirt),
        cube("apron_body", (0, -0.12, 1.12), (0.34, 0.04, 0.62), apron),
        cube("apron_bib", (0, -0.13, 1.40), (0.22, 0.03, 0.22), apron),
        sphere("skull", (0, 0, 1.62), 0.13, skin, (1.0, 0.92, 1.08)),
        sphere("hair_cap", (0, 0.01, 1.70), 0.135, hair, (1.02, 1.0, 0.72)),
        sphere("eye.L", (0.045, -0.11, 1.64), 0.018, hair),
        sphere("eye.R", (-0.045, -0.11, 1.64), 0.018, hair),
        cube("thigh_mesh.L", (0.11, 0, 0.71), (0.13, 0.14, 0.42), pants),
        cube("shin_mesh.L", (0.11, 0.01, 0.30), (0.11, 0.12, 0.40), pants),
        cube("shoe_mesh.L", (0.11, -0.05, 0.05), (0.12, 0.24, 0.08), shoe),
        cube("thigh_mesh.R", (-0.11, 0, 0.71), (0.13, 0.14, 0.42), pants),
        cube("shin_mesh.R", (-0.11, 0.01, 0.30), (0.11, 0.12, 0.40), pants),
        cube("shoe_mesh.R", (-0.11, -0.05, 0.05), (0.12, 0.24, 0.08), shoe),
        cube("upper.L", (0.30, 0, 1.28), (0.24, 0.11, 0.11), shirt),
        cube("fore.L", (0.46, 0.01, 1.06), (0.22, 0.1, 0.1), skin),
        sphere("hand.L", (0.58, 0.02, 0.94), 0.055, skin),
        cube("upper.R", (-0.30, 0, 1.28), (0.24, 0.11, 0.11), shirt),
        cube("fore.R", (-0.46, 0.01, 1.06), (0.22, 0.1, 0.1), skin),
        sphere("hand.R", (-0.58, 0.02, 0.94), 0.055, skin),
    ]
    if older:
        parts.append(sphere("bun", (0, 0.12, 1.68), 0.07, hair))
        parts.append(cube("brow", (0, -0.11, 1.66), (0.12, 0.02, 0.02), hair))
    bones = {
        "pelvis": "root",
        "torso": "spine",
        "apron_body": "spine",
        "apron_bib": "spine",
        "skull": "head",
        "hair_cap": "head",
        "eye.L": "head",
        "eye.R": "head",
        "bun": "head",
        "brow": "head",
        "thigh_mesh.L": "thigh.L",
        "shin_mesh.L": "shin.L",
        "shoe_mesh.L": "shin.L",
        "thigh_mesh.R": "thigh.R",
        "shin_mesh.R": "shin.R",
        "shoe_mesh.R": "shin.R",
        "upper.L": "upper_arm.L",
        "fore.L": "forearm.L",
        "hand.L": "forearm.L",
        "upper.R": "upper_arm.R",
        "fore.R": "forearm.R",
        "hand.R": "forearm.R",
    }
    for obj in parts:
        bone = bones[obj.name]
        group = obj.vertex_groups.new(name=bone)
        group.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
        modifier = obj.modifiers.new("Armature", "ARMATURE")
        modifier.object = arm_obj
        obj.parent = arm_obj

    arm_obj.animation_data_create()
    idle = bpy.data.actions.new("Idle")
    walk = bpy.data.actions.new("Walk")
    arm_obj.animation_data.action = idle
    for bone in arm_obj.pose.bones:
        bone.rotation_mode = "XYZ"
        bone.rotation_euler = (0.0, 0.0, 0.0)
        bone.keyframe_insert("rotation_euler", frame=1)
        bone.keyframe_insert("rotation_euler", frame=24)
    arm_obj.pose.bones["spine"].location = (0.0, 0.0, 0.015)
    arm_obj.pose.bones["spine"].keyframe_insert("location", frame=12)
    arm_obj.pose.bones["spine"].location = (0.0, 0.0, 0.0)
    arm_obj.pose.bones["spine"].keyframe_insert("location", frame=24)

    arm_obj.animation_data.action = walk
    swing = {
        1: 0.55,
        7: 0.0,
        13: -0.55,
        19: 0.0,
        25: 0.55,
    }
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

    bpy.ops.object.camera_add(location=(1.6, -2.8, 1.35), rotation=(math.radians(78), 0.0, math.radians(28)))
    bpy.context.scene.camera = bpy.context.active_object
    bpy.ops.object.light_add(type="SUN", location=(2.0, -2.0, 4.0))
    bpy.context.active_object.data.energy = 5.5
    world = bpy.data.worlds.new("worker_world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.22, 0.2, 0.18, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 640
    scene.render.resolution_y = 800
    PREVIEW.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(PREVIEW / filename.replace(".glb", "-preview.png"))
    scene.frame_set(7)
    bpy.ops.render.render(write_still=True)
    for obj in list(bpy.data.objects):
        if obj.type in {"CAMERA", "LIGHT"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    export_glb(OUT / filename, animated=True)
    BLEND.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND / filename.replace(".glb", ".blend")))


def build_cloth():
    """建立可染色的布片，供手里、缸边和订单使用。"""
    reset()
    cloth = material("cloth", (0.95, 0.93, 0.88), 0.82)
    cube("cloth", (0.0, 0.0, 0.0), (0.42, 0.04, 0.56), cloth)
    export_glb(OUT / "cloth.glb", animated=False)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    build_yard()
    build_worker(
        "worker-you.glb",
        {
            "skin": (0.76, 0.55, 0.40),
            "shirt": (0.86, 0.82, 0.74),
            "apron": (0.12, 0.24, 0.46),
            "pants": (0.16, 0.17, 0.2),
            "hair": (0.08, 0.07, 0.06),
            "shoe": (0.12, 0.14, 0.2),
        },
        older=False,
    )
    build_worker(
        "worker-rival.glb",
        {
            "skin": (0.70, 0.50, 0.38),
            "shirt": (0.22, 0.22, 0.24),
            "apron": (0.55, 0.16, 0.14),
            "pants": (0.32, 0.24, 0.16),
            "hair": (0.45, 0.45, 0.46),
            "shoe": (0.28, 0.18, 0.12),
        },
        older=True,
    )
    build_cloth()
    print("indigo models exported")
