"""The working part of the Netrunner idle. Export only the hand targets.
Run from the project root with Blender as described in NETRUNNER.md.
"""
import argparse
import json
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from bake import ROOT, library, reduce_curve
from rig import along, armature, frame, mm, turn
from standins import KEY_WIDTH, KEY_HEIGHT, preview

# Frames at 30 fps, starting two seconds into the Role's beat.
# Move the panel with both hands. Type in panel space. Two quick keys,
# a pause to read, one deliberate confirmation, then peel the hand away.
BOARD = {
    0: (-34, 368, 1205), 11: (-17, 402, 1254), 19: (-21, 396, 1249),
    33: (-23, 393, 1243), 48: (-13, 404, 1250), 62: (-15, 401, 1247),
    71: (-18, 397, 1248), 81: (-24, 363, 1200),
}
# Wrist in mm, then extension of the index. The other fingers follow loosely.
TOUCH = {
    0: (211, -158, 57, .50), 12: (167, -118, 86, .88),
    16: (143, -113, 78, .94), 20: (146, -124, 44, .62),
    22: (146, -124, 44, .62),
    26: (125, -106, 74, .87), 30: (86, -92, 59, .65),
    36: (79, -101, 79, .91), 46: (84, -112, 76, .86),
    53: (124, -93, 90, .96), 58: (126, -70, 70, .61),
    62: (126, -70, 70, .63), 68: (142, -108, 78, .92),
    77: (201, -138, 62, .50),
}


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 0, 81
    rig = armature("Netrunner")
    bones = rig.pose.bones
    rig["Index"] = .5
    rig.id_properties_ui("Index").update(min=0., max=1.)

    def set_mark(name, time, point, rotation=Matrix.Identity(3)):
        b = bones[name]
        rest = b.bone.matrix_local
        if b.parent:
            rest = b.parent.bone.matrix_local.inverted() @ rest
        m = rest.inverted() @ frame(point, rotation)
        b.location, b.rotation_quaternion = m.translation, m.to_quaternion()
        b.keyframe_insert("location", frame=time)
        b.keyframe_insert("rotation_quaternion", frame=time)

    # The game fits the torso, elbow poles and the entry/exit to the player.
    # This silhouette supplies a reference for working on the two IK targets.
    hip = mm((-14, 6, 939))
    chest = turn(7, 5, -1)
    ribs = chest @ mm((0, -12, 405))
    set_mark("Pelvis", 0, hip)
    set_mark("Chest", 0, ribs, chest)
    set_mark("Head", 0, mm((0, 59, 300)), turn(-5, 32, 0))
    for side, sign in (("R", 1), ("L", -1)):
        set_mark("Clavicle."+side, 0, mm((sign*171, 19, 102)))
        set_mark("Pole."+side, 0, mm((sign*142, -125, -450)))
    for t, point in BOARD.items():
        set_mark("Prop", t, chest.transposed() @ (mm(point) - hip - ribs), chest.transposed())
    set_mark("Wrist.L", 0, mm((-100, -87, -92)), along((.57, .82, .09), (-.21, 0, -1)))
    for t, (x, y, z, extension) in TOUCH.items():
        set_mark("Wrist.R", t, mm((x, y, z)), along((-.68, .715, -.064), (-.365, -.225, 1)))
        rig["Index"] = extension
        rig.keyframe_insert(data_path='["Index"]', frame=t)
    rig.animation_data.action.name = "Netrunner | Phantom keys"
    poses = {12: "Present", 21: "Select", 30: "Route", 46: "Read", 58: "Confirm", 71: "Release"}
    library(rig, poses)
    for t, name in poses.items():
        scene.timeline_markers.new(name, frame=t)
    preview(rig, ROOT / "public/images/people/models")
    scene.frame_set(30)
    return scene


def bake(scene):
    actor = scene.objects["Netrunner"]
    p = actor.pose.bones
    support, touch = [], []
    for t in range(82):
        scene.frame_set(t)
        support.append(tuple(p["Wrist.L"].head))
        touch.append((*p["Wrist.R"].head, actor["Index"]))
    # Grip and palm orientation stay fixed in the working part of the
    # take. Finger extension and the two wrists carry the changes.
    def vec(values):
        return [round(v, 6) or 0 for v in values]

    def palm(side):
        axes = p["Wrist."+side].matrix.col
        return dict(axis=vec(axes[1].xyz), back=vec(axes[2].xyz))

    return dict(offset=vec(p["Prop"].head - p["Wrist.L"].head),
                across=KEY_WIDTH, up=KEY_HEIGHT, left=palm("L"), right=palm("R"),
                support=reduce_curve(support, .0007), touch=reduce_curve(touch, .0018))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--edited", action="store_true")
    parser.add_argument("--save")
    parser.add_argument("--out", type=Path, default=ROOT / "src/features/likeness/performance/keys.json")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    scene = bpy.context.scene if args.edited else build()
    data = bake(scene)
    with args.out.open("w") as dest:
        lines = [f'  "{k}": ' + json.dumps(v, separators=(",", ":"), allow_nan=False)
                 for k, v in data.items()]
        dest.write("{\n" + ",\n".join(lines) + "\n}\n")
    if args.save:
        scene.frame_set(30)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=args.save, compress=True)
    print("Baked", args.out, args.out.stat().st_size, "bytes")
