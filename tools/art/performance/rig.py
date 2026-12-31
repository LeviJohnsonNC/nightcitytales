"""Build the two editable body actions. No Blender code ships to the client."""

from math import radians, degrees

import bpy
from mathutils import Euler, Matrix, Vector

from blocking import KOA, ECHO

X, Y, Z = (Vector(v) for v in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
UPPER, FORE = .285, .262
DIGITS = ("Index", "Middle", "Ring", "Little")
FACE = ("Blink", "Look", "Brow", "Corner", "Down", "Arch", "Jaw", "Near")


def mm(vector):
    return Vector(vector) * .001


def turn(yaw, lean, roll):
    return Euler(tuple(map(radians, (-lean, roll, yaw))), 'YXZ').to_matrix()


def angles(matrix):
    x, y, z = map(degrees, matrix.to_euler('YXZ'))
    return z, -x, y


def frame(origin, rotation):
    matrix = rotation.to_4x4()
    matrix.translation = origin
    return matrix


def along(direction, normal):
    y = Vector(direction).normalized()
    x = y.cross(normal).normalized()
    return Matrix((x, y, x.cross(y))).transposed()


def armature(name):
    """Y is the local length axis, as it is for the game bones."""
    rig = bpy.data.objects.new(name, bpy.data.armatures.new(name))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    edit = rig.data.edit_bones

    def bone(label, pos, length, parent=None):
        b = edit.new(label)
        b.head = pos
        b.tail = Vector(pos) + length * Y
        if parent:
            b.parent = edit[parent]
        return b

    bone("Pelvis", (0, 0, .92), .121)
    bone("Chest", (0, 0, 1.325), .141, "Pelvis")
    bone("Head", (0, 0, 1.5), .145, "Chest")
    if name == "Echo":
        bone("Prop", (0, .32, 1.4), .404, "Chest")
    for side, s in (("R", 1), ("L", -1)):
        origin = Vector((.18 * s, 0, 1.43))
        fk = name == "Koa" and side == "R"
        bone("Clavicle." + side, origin, .063, "Chest")
        bone("Upper." + side, origin, UPPER, "Clavicle." + side)
        bone("Fore." + side, origin + Y * UPPER, FORE, "Upper." + side).use_connect = True
        if fk:
            bone("Palm.R", origin + Y * (UPPER + FORE), .112, "Fore.R").use_connect = True
        else:
            # A free prop can be keyed as a unit. Pocket contact is in belt space.
            bone("Wrist." + side, origin + (.32 * Y), .096,
                 "Pelvis" if name == "Koa" else "Prop")
            bone("Pole." + side, origin - .31 * Z, .088, "Clavicle." + side)
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.data.display_type = 'STICK'
    rig.show_in_front = True
    for side in ("R", "L"):
        if "Wrist." + side not in rig.pose.bones:
            continue
        ik = rig.pose.bones["Fore." + side].constraints.new('IK')
        ik.name = "Two links, fixed lengths"
        ik.target = ik.pole_target = rig
        ik.subtarget = "Wrist." + side
        ik.pole_subtarget = "Pole." + side
        ik.chain_count = 2
        ik.use_stretch = False
        ik.pole_angle = 0
    return rig


def animate(name):
    koa = name == "Koa"
    score = KOA if koa else ECHO
    obj = armature(name)
    obj.location.x = -1.25 if koa else 0
    p = obj.pose.bones
    for key in FACE + (DIGITS if koa else ()):
        obj[key] = 0.
        obj.id_properties_ui(key).update(min=-1. if key in FACE else 0., max=1.)

    def pose(bone, translation, rotation):
        b = p[bone]
        parent = b.parent
        local = b.bone.matrix_local
        if parent:
            local = parent.bone.matrix_local.inverted() @ local
        matrix = local.inverted() @ frame(translation, rotation)
        q = matrix.to_quaternion()
        if q.dot(b.rotation_quaternion) < 0:
            q.negate()
        b.rotation_quaternion = q
        if not b.bone.use_connect:
            b.location = matrix.translation
            b.keyframe_insert("location", frame=f)
        b.keyframe_insert("rotation_quaternion", frame=f)

    current = {}
    for f, entry in score.items():
        current.update(entry)
        c = current
        yaw, lean, roll = c["chest"]
        belt, drop = c["belt"]
        spine = turn(yaw, lean, roll)
        pelvis = turn(belt, lean * .45, drop)
        if "root" in entry or "belt" in entry or "chest" in entry:
            from math import sin
            pose("Pelvis", mm(c["root"]), pelvis)
            offset = Vector((.32 * sin(radians(drop)), -.012, .405))
            pose("Chest", pelvis.transposed() @ spine @ offset, pelvis.transposed() @ spine)
        if "head" in entry or "chest" in entry:
            h, nod, tilt = c["head"]
            pose("Head", Vector((0, -.012, .175)), turn(h, nod - .62 * lean, tilt + .36 * drop))

        for label, side in (("right", "R"), ("left", "L")):
            if label in entry:
                pose("Clavicle." + side, mm(c[label]), Matrix.Identity(3))

        if koa:
            if f == 0:
                pose("Wrist.L", mm((-201, 67, 130)), along((.287, .104, -1), (-1, .8, 0)))
                pose("Pole.L", Vector((-.158, -.465, -.14)), Matrix.Identity(3))
            if "upper" in entry or "lower" in entry or "chest" in entry:
                a, b = Vector(c["upper"]), Vector(c["lower"])
                plane = a.cross(b).normalized()
                top, fore = along(a, plane), along(b, plane)
                pose("Upper.R", Vector(), spine.transposed() @ top)
                pose("Fore.R", Y * UPPER, top.transposed() @ fore)
            if any(k in entry for k in ("fingers", "back", "upper", "lower")):
                hand = along(c["fingers"], c["back"])
                pose("Palm.R", Y * FORE, fore.transposed() @ hand)
        else:
            grip = along(c["aim"], Z)
            pose("Prop", spine.transposed() @ mm(c["grip"]), spine.transposed() @ grip)
            pose("Pole.R", Vector(c["rear"]) * .52, Matrix.Identity(3))
            pose("Pole.L", Vector(c["front"]) * .52, Matrix.Identity(3))
            if f == 0:
                pose("Wrist.R", mm((36, -87, -38)), along((-.13, 1, .1), X))
                pose("Wrist.L", mm((-76, 253, -21)), along((1, .29, .19), -Z))
        for group, names in (("curl", DIGITS), ("face", FACE)):
            if group in entry:
                for key, value in zip(names, c[group]):
                    obj[key] = value
                    obj.keyframe_insert(data_path='["' + key + '"]', frame=f)
    obj.animation_data.action.name = name + (" | Read cuff" if koa else " | Shoulder and settle")
    return obj


def read_body(obj):
    p = obj.pose.bones

    def relative(bone):
        b = p[bone]
        return b.parent.matrix.inverted() @ b.matrix

    def axis(bone, i=1):
        return p[bone].matrix.col[i].xyz.normalized()

    h, _, drop = angles(p["Pelvis"].matrix)
    turn, lean, roll = angles(p["Chest"].matrix)
    yaw, nod, tilt = angles(relative("Head"))
    out = dict(
        hip=p["Pelvis"].head, belt=(h, drop), chest=(turn, lean, roll),
        head=(yaw, nod + .62 * lean, tilt - .36 * drop),
        right=relative("Clavicle.R").translation, left=relative("Clavicle.L").translation,
        face=[obj[k] for k in FACE],
    )
    if obj.name == "Koa":
        out.update(
            top=axis("Upper.R"), fore=axis("Fore.R"), hand=axis("Palm.R"),
            back=axis("Palm.R", 2), curl=[obj[k] for k in DIGITS],
            pocket=relative("Wrist.L").translation, pole=relative("Pole.L").translation,
        )
    else:
        out.update(
            grip=p["Prop"].head - p["Chest"].head, aim=axis("Prop"),
            rear=relative("Pole.R").translation, front=relative("Pole.L").translation,
        )
    return out
