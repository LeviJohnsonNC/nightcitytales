"""Nine player gestures. Edit the wrist and elbow controls on each armature,
or adjust the marks here. See docs/character-performance/ROLES.md.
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
from rig import along, angles, armature, frame, mm, turn
from standins import preview

# Frames at 30 fps, relative to the second beat. The body keys are
# chest yaw, lean, roll, head turn and nod in degrees. Each active wrist
# has a finger direction, a knuckle normal, an elbow pole and positions
# in millimetres. The other hand stays on the actual outfit in the game.
TAKES = {
    "Rockerboy": dict(
        action="Catch the backbeat",
        body={0: (-7, 2, 1, 6, 1), 11: (-12, 1, -4, 10, -6), 18: (-10, 3, -3, 11, 5),
              28: (-8, 1, -5, 7, -4), 37: (-7, 2, -4, 8, 3), 62: (-5, 0, -2, 9, -3),
              81: (-3, 3, 0, 0, 0)},
        accent={0: .23, 13: 1, 19: .67, 29: .97, 39: .81, 60: .92, 76: .09},
        L=((-0.32, .12, .94), (-.44, -.89, -.05), (-.52, .09, -1),
           {0: (-309, 228, 1304), 12: (-257, 277, 1583), 19: (-316, 339, 1450),
            28: (-275, 292, 1554), 39: (-314, 330, 1449), 58: (-293, 320, 1496),
            78: (-338, 238, 1288)})),
    "Solo": dict(
        action="Set the shoulder",
        body={0: (-8, 4, 0, -3, 1), 13: (8, 3, -1, -26, 1),
              30: (13, 2, -3, -32, -2), 51: (11, 3, -2, -15, 0), 81: (-6, 4, 0, 9, 2)},
        accent={0: .12, 16: .33, 28: .94, 48: .73, 69: .08},
        R=((-1, -.08, .51), (-.4, 1, .2), (.45, -.12, -1),
           {0: (126, 273, 1183), 14: (-24, 171, 1369), 20: (-51, 147, 1362),
            30: (-40, 149, 1336), 50: (-37, 147, 1334), 68: (11, 232, 1295),
            81: (134, 283, 1159)})),
    "Tech": dict(
        action="Tune the switch",
        body={0: (-6, 4, 0, 2, 16), 15: (-5, 4, 1, 5, 24), 32: (-6, 5, 1, 8, 26),
              45: (-4, 3, 0, 5, 19), 59: (-5, 4, 1, 2, 24), 81: (-8, 4, 0, 7, 19)},
        accent={0: .28, 12: .96, 21: .62, 27: .65, 36: .95, 48: .87,
                54: .62, 60: .61, 70: .83, 79: .29},
        R=((-1, .42, .24), (.13, -.58, 1), (.68, -.26, -1),
           {0: (93, 296, 1176), 14: (57, 333, 1293), 27: (54, 335, 1287),
            44: (63, 323, 1300), 58: (59, 329, 1296), 81: (109, 282, 1151)}),
        L=((.95, .36, -.22), (-.22, .79, .56), (-.84, -.1, -.81),
           {0: (-194, 225, 1249), 12: (-97, 325, 1417), 21: (-66, 320, 1354),
            27: (-67, 320, 1349), 36: (-118, 320, 1412), 46: (-96, 334, 1409),
            54: (-55, 310, 1354), 61: (-58, 314, 1354), 77: (-202, 240, 1214)})),
    "Medtech": dict(
        action="Count a pulse",
        body={0: (9, 2, 0, -2, 16), 19: (8, 3, 2, -6, 27),
              40: (7, 3, 2, -9, 25), 57: (6, 3, 2, -9, 19), 81: (8, 2, 0, -3, 9)},
        accent={0: .36, 13: .96, 19: .78, 26: .8, 33: .76, 47: .81, 57: .78, 68: .94, 78: .42},
        L=((.97, .26, .16), (.11, .28, -.95), (-.5, -.32, -1),
           {0: (-98, 254, 1132), 14: (21, 334, 1229), 38: (22, 332, 1223),
            60: (13, 337, 1225), 81: (-74, 264, 1149)}),
        R=((-.91, .43, -.084), (0, .26, 1), (.94, -.23, -.77),
           {0: (204, 227, 1261), 11: (147, 287, 1367), 19: (156, 290, 1299),
            37: (157, 288, 1291), 61: (148, 292, 1293), 69: (144, 257, 1348),
            81: (195, 267, 1225)})),
    "Media": dict(
        action="Frame and capture",
        body={0: (5, 2, 2, -3, 11), 16: (4, 3, 1, -5, 14),
              32: (1, 4, 0, -3, 11), 46: (2, 4, 0, -2, 11),
              62: (-3, 4, 2, 4, 16), 81: (-4, 2, 0, 6, 7)},
        accent={0: .1, 15: .04, 29: .02, 33: .9, 36: .98, 43: .05, 69: .18},
        R=((-0.19, .31, .93), (.72, .74, .04), (.94, -.17, -1),
           {0: (210, 321, 1293), 15: (191, 399, 1379), 28: (214, 412, 1388),
            34: (216, 407, 1381), 44: (215, 412, 1386), 61: (234, 399, 1364),
            81: (227, 303, 1230)}),
        L=((.24, .31, .91), (-.72, .74, .04), (-.94, -.17, -1),
           {0: (-214, 312, 1284), 15: (-208, 415, 1361), 28: (-185, 409, 1384),
            34: (-184, 406, 1380), 44: (-185, 412, 1384), 61: (-158, 386, 1352),
            81: (-207, 294, 1218)})),
    "Exec": dict(
        action="Smooth a cuff",
        body={0: (4, 0, 0, 0, 18), 14: (8, 1, 1, 2, 24),
              36: (6, 1, 2, -6, 21), 55: (3, 0, 1, -10, -3), 81: (4, 0, 0, -5, -2)},
        accent={0: .06, 13: .21, 24: .97, 41: .74, 53: .4, 69: .01},
        L=((.94, .33, .06), (-.17, .4, 1), (-.32, -.35, -1),
           {0: (-118, 269, 1126), 14: (40, 305, 1284), 31: (57, 299, 1295),
            54: (53, 313, 1281), 65: (69, 325, 1273), 81: (-104, 282, 1138)}),
        R=((-.89, .22, -.012), (-.12, .76, .71), (.87, -.17, -.78),
           {0: (136, 242, 1342), 14: (79, 286, 1362), 23: (112, 286, 1322),
            38: (168, 317, 1332), 51: (183, 331, 1333), 67: (198, 295, 1319),
            81: (158, 244, 1280)})),
    "Lawman": dict(
        action="Listen and acknowledge",
        body={0: (4, 2, 0, -9, 3), 15: (5, 1, -5, -19, 3), 34: (4, 0, -6, -21, 0),
              44: (4, 2, -4, -18, 9), 51: (4, 1, -4, -17, 1), 79: (4, 3, 0, -4, 3)},
        accent={0: .2, 13: .88, 20: .71, 53: .76, 63: .94, 79: .28},
        L=((.31, -.65, .76), (-.96, -.16, .3), (-.71, .44, -1),
           {0: (-273, 274, 1351), 13: (-186, 177, 1526), 29: (-174, 164, 1529),
            44: (-167, 180, 1515), 55: (-173, 170, 1528), 66: (-224, 212, 1510),
            80: (-287, 286, 1281)})),
    "Fixer": dict(
        action="Weigh an offer",
        body={0: (-9, 2, 0, 3, 5), 15: (-8, 3, 4, 5, 8), 28: (-9, 3, 5, 6, 9),
              49: (-10, 2, 3, 11, 2), 63: (-11, 1, 2, 15, -2), 80: (-12, 2, 0, 12, 0)},
        accent={0: .17, 13: .83, 25: .92, 49: .75, 65: .41, 78: .05},
        R=((-0.32, -.39, .87), (.79, .65, .39), (.15, .2, -1),
           {0: (126, 244, 1338), 15: (109, 217, 1466), 25: (105, 212, 1462),
            49: (89, 189, 1470), 58: (93, 182, 1473), 75: (127, 233, 1350)})),
    "Nomad": dict(
        action="Ease a stiff neck",
        body={0: (-4, 3, 0, 5, 2), 15: (-9, 4, -5, 17, 6), 28: (-11, 5, -9, 19, 11),
              50: (-11, 2, -7, 20, -2), 61: (-9, 2, -3, 16, -1), 80: (-6, 3, 0, 10, 1)},
        accent={0: .02, 16: .25, 29: .89, 43: .68, 54: .95, 66: .19, 82: .03},
        R=((-.80, -.32, .41), (.3, -.05, .95), (.92, .81, -.21),
           {0: (306, 265, 1340), 12: (209, 208, 1516), 22: (139, 164, 1496),
            35: (127, 170, 1482), 52: (155, 158, 1487), 61: (195, 182, 1520),
            76: (294, 280, 1371)})),
}

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 0, 81
    for i, (name, take) in enumerate(TAKES.items()):
        obj = armature(name)
        obj.location.x = (4-i)*1.27
        bones = obj.pose.bones

        def pose(label, time, location, rotation=Matrix.Identity(3)):
            b = bones[label]
            rest = b.bone.matrix_local
            if b.parent:
                rest = b.parent.bone.matrix_local.inverted() @ rest
            m = rest.inverted() @ frame(location, rotation)
            b.location, b.rotation_quaternion = m.translation, m.to_quaternion()
            b.keyframe_insert("location", frame=time)
            b.keyframe_insert("rotation_quaternion", frame=time)

        pose("Pelvis", 0, mm((0, 6, 934)))
        for t, (yaw, lean, roll, swivel, nod) in take["body"].items():
            chest = turn(yaw, lean, roll)
            pose("Chest", t, chest @ mm((0, -12, 405)), chest)
            skull = turn(swivel, nod-.62*lean, 0)
            pose("Head", t, mm((0,-12,175)) + skull @ mm((0,22,150)), skull)
        for side, sign in (("R", 1), ("L", -1)):
            pose("Clavicle."+side, 0, mm((sign*171, -10, 108)))
            axis, back, pole, path = take.get(side, (
                (-sign*.3, .14, -1), (sign*.8, .5, 0), (sign*.6,-1,-.2),
                {0: (sign*205, 72, 1056)}))
            pose("Pole."+side, 0, Vector(pole)*.43)
            for t, p in path.items():
                pose("Wrist."+side, t, mm(p), along(axis, back))
        obj["Accent"] = 0.
        obj.id_properties_ui("Accent").update(min=0., max=1.)
        for t, amount in take["accent"].items():
            obj["Accent"] = amount
            obj.keyframe_insert(data_path='["Accent"]', frame=t)
        obj.animation_data.action.name = name+" | "+take["action"]
        library(obj, {16: "Arrive", 33: take["action"]+" | Contact", 69: "Release"})
        preview(obj, ROOT / "public/images/people/models")
    for t, label in ((0, "Lift"), (16, "Arrive"), (33, "Contact"), (69, "Release")):
        scene.timeline_markers.new(label, frame=t)
    scene.frame_set(33)
    return scene


def bake(scene):
    out = {name.lower(): dict(body=[], accent=[]) for name in TAKES}
    for t in range(82):
        scene.frame_set(t)
        for name, take in TAKES.items():
            data = out[name.lower()]
            obj = scene.objects[name]
            p = obj.pose.bones
            chest = p["Chest"].matrix
            yaw, lean, roll = angles(chest)
            swivel, nod, _ = angles(chest.inverted() @ p["Head"].matrix)
            data["body"].append((yaw, lean, roll, swivel, nod+.62*lean))
            data["accent"].append((obj["Accent"],))
            for side in ("R", "L"):
                if side not in take:
                    continue
                wrist = p["Wrist."+side]
                if not t:
                    def vec(values):
                        return [round(v, 5) or 0 for v in values]
                    data[side] = dict(axis=vec(wrist.matrix.col[1].xyz),
                                      back=vec(wrist.matrix.col[2].xyz), path=[],
                                      pole=vec((p["Clavicle."+side].matrix.inverted()
                                                @ p["Pole."+side].head) / .43))
                data[side]["path"].append(tuple(wrist.head))
    for data in out.values():
        data["body"] = reduce_curve(data["body"], .19)
        data["accent"] = reduce_curve(data["accent"], .02)
        for side in ("R", "L"):
            if side in data:
                data[side]["path"] = reduce_curve(data[side]["path"], .0013)
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--edited", action="store_true")
    parser.add_argument("--save")
    parser.add_argument("--out", type=Path, default=ROOT / "src/features/likeness/performance/roles.json")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    scene = bpy.context.scene if args.edited else build()
    result = bake(scene)
    with args.out.open("w") as dest:
        lines = []
        for role, tracks in result.items():
            items = [f'    "{k}": ' + json.dumps(v, separators=(",", ":"), allow_nan=False)
                     for k, v in tracks.items()]
            lines.append(f'  "{role}": {{\n' + ",\n".join(items) + "\n  }")
        dest.write("{\n" + ",\n".join(lines) + "\n}\n")
    if args.save:
        scene.frame_set(33)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=args.save, compress=True)
    print("Baked", args.out, args.out.stat().st_size, "bytes")
