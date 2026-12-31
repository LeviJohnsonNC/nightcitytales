"""Run via Blender in background mode, from the repository root.

    blender -b --factory-startup --python-exit-code 1 -P tools/art/performance/bake.py -- --save /tmp/Three.blend
    blender -b /tmp/Three.blend --python-exit-code 1 -P tools/art/performance/bake.py -- --edited
"""
import argparse
import json
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from ember import SCORES
from face import head, read_face, export_head
from rig import animate, read_body
from standins import layout

ROOT = HERE.parents[2]


def library(actor, poses):
    """Keep named, single-frame pose assets as well as the working action."""
    data = actor.animation_data
    src = data.action
    for frame, title in poses.items():
        action = src.copy()
        action.name = actor.name + " | " + title
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in bag.fcurves:
                        value = curve.evaluate(frame)
                        curve.keyframe_points.clear()
                        curve.keyframe_points.insert(1, value)
        action.asset_mark()
        action.use_fake_user = True


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start = 0
    scene.frame_end = 582
    koa = animate("Koa")
    echo = animate("Echo")
    ember = head(ROOT / "public/images/people/models/totentanz/ember.bin")
    library(koa, {0: "Doorway", 71: "Check the cuff", 198: "Over there"})
    library(echo, {0: "Low carry", 15: "Collect", 30: "On sight"})
    keys = ember.data.shape_keys
    keys.name = "Ember"
    library(keys, {269: "Question", 310: "Challenge",
                   keys["read"]+15: "Measure", keys["release"]+73: "Exhale"})
    scene.timeline_markers.new("Echo / Sight", frame=30)
    scene.timeline_markers.new("Koa / Cuff", frame=71)
    scene.timeline_markers.new("Koa / Return", frame=157)
    scene.frame_set(0)
    layout(koa, echo, ember, ROOT / "public/images/people/models")
    return scene


def reduce_curve(data, tolerance):
    """Retain another sample wherever linear playback exceeds the tolerance."""
    def between(i, j):
        first, last = data[i], data[j]
        error, index = tolerance, None
        for k in range(i+1, j):
            t = (k-i)/(j-i)
            e = max(abs(x*(1-t)+y*t-z) for x, y, z in zip(first, last, data[k]))
            if e > error:
                error, index = e, k
        if index is None:
            return [i]
        return between(i, index) + between(index, j)

    frames = between(0, len(data)-1) + [len(data)-1]
    if len(frames) == 2 and max(abs(x-y) for x, y in zip(data[0], data[-1])) < 1e-5:
        frames = [0]
    return [[i, *[round(float(x), 5) or 0 for x in data[i]]] for i in frames]


def bake(scene):
    tolerances = dict(hip=.00065, belt=.13, chest=.13, head=.18, right=.0007, left=.0007,
                      grip=.00055, top=.003, fore=.003, aim=.0025, up=.003, face=.014,
                      neck=.00025, handle=.00025, pocket=.00025, cradle=.00025)
    output = {}
    for name, end in (("Koa", 240), ("Echo", 30)):
        tracks = {}
        obj = scene.objects[name]
        for f in range(end+1):
            scene.frame_set(f)
            for field, value in read_body(obj).items():
                tracks.setdefault(field, []).append(tuple(value))
        output[name.lower()] = {k: reduce_curve(v, tolerances.get(k, .006))
                                for k, v in tracks.items()}
    keys = scene.objects["Ember"].data.shape_keys
    output["ember"] = {}
    for clip, keys_at in SCORES.items():
        samples = []
        for f in range(max(keys_at)-min(keys_at)+1):
            scene.frame_set(int(keys[clip]) + f)
            samples.append(read_face(keys))
        output["ember"][clip] = reduce_curve(samples, .012)
    scene.frame_set(0)
    return output


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--edited", action="store_true")
    parser.add_argument("--save")
    parser.add_argument("--out", type=Path, default=ROOT / "src/features/likeness/performance/takes.json")
    parser.add_argument("--models", type=Path, default=ROOT / "public/images/people/models")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    scene = bpy.context.scene if args.edited else build()
    tracks = bake(scene)
    export_head(scene.objects["Ember"].data.shape_keys, ROOT / "public/images/people/models", args.models)
    with args.out.open("w") as dest:
        # One track per line keeps the diff local to the edited control.
        lines = []
        for name, channels in tracks.items():
            rows = [f'    "{k}": ' + json.dumps(v, separators=(",", ":"), allow_nan=False)
                    for k, v in channels.items()]
            lines.append(f'  "{name}": {{\n' + ",\n".join(rows) + "\n  }")
        dest.write("{\n" + ",\n".join(lines) + "\n}\n")
    if args.save:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=args.save, compress=True)
    print("Baked", args.out, args.out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
