#!/usr/bin/env python3
"""Reduce the owner's baked Night City GLB to the Agent's display mesh.

Python 3.9+, no Blender or package dependencies. Run with the path to
night-city-complete.glb. This is an importer for that *one* export, not a
general glTF converter. Material indices and primitive ordering are its ABI.
The game ships only the small output. See docs/city-map.md.
"""
import argparse
import gzip
import hashlib
import json
import math
import struct
import sys
from array import array
from pathlib import Path

SOURCE = "522dd6e63dd84f536350cc440b92e490e3e86ab720a32063716277f8f5d6138e"
OUTPUT = Path(__file__).resolve().parents[2] / "public/models/atlas/relief-v1.bin"
SCALE = 1024
RIBBONS = {0, 50, 51, 52, 53}  # shoreline, three street classes, boundaries


def primitives(path):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != SOURCE:
        raise ValueError("Expected the complete, baked Night City model. Recheck material IDs.")
    n, = struct.unpack_from("<I", data, 12)
    scene = json.loads(data[20:20+n])
    binary = memoryview(data)[28+n:]

    def read(i):
        entry = scene["accessors"][i]
        view = scene["bufferViews"][entry["bufferView"]]
        offset = view.get("byteOffset", 0) + entry.get("byteOffset", 0)
        code = {5126: "f", 5123: "H", 5125: "I"}[entry["componentType"]]
        fmt = "<" + {"VEC3": "3", "SCALAR": ""}[entry["type"]] + code
        size = struct.calcsize(fmt) * entry["count"]
        return list(struct.iter_unpack(fmt, binary[offset:offset+size]))

    for node in scene["nodes"]:
        if "mesh" not in node or node["name"].startswith("table_"):
            continue
        for part in scene["meshes"][node["mesh"]]["primitives"]:
            kind = part["material"]
            name = scene["materials"][kind]["name"]
            # The tabletop and water are drawn by the renderer. Tiny dark panes
            # become a procedural window grid in the facade shader.
            if name.startswith(("table", "water")) or kind == 6:
                continue
            vertices = read(part["attributes"]["POSITION"])
            indices = [a for a, in read(part["indices"])]
            yield node["name"], name, kind, vertices, indices


def area_squared(a, b, c):
    """Squared magnitude of the cross product (twice the area, squared)."""
    x, y, z = (j-i for i, j in zip(a, b))
    u, v, w = (j-i for i, j in zip(a, c))
    return (y*w-v*z)**2 + (z*u-w*x)**2 + (x*v-u*y)**2


def threshold(node, name, kind):
    if name.startswith("district_") or kind >= 55 or kind in (5, 12, 24, 27):
        return 0  # never punch holes in land, lose lit signs, or change boundaries
    factor = {4: 1.8, 3: .72, 7: 1.35, 11: 1.9, 8: 1}.get(kind, .32)
    if node.startswith("landmark_"):
        factor *= .4
    if any(part in node for part in ("hot_zone", "landmark_d", "heywood_docks")):
        factor *= .45
    return (.00036 * factor)**2


def mesh(path):
    unique, indices, strips = {}, [], []
    for node, name, kind, points, faces in primitives(path):
        if kind in RIBBONS:
            # One extruded strip per 8 triangles. Keep centerline endpoints,
            # so light trails follow the precise segments that draw the roads.
            for i in range(0, len(faces), 24):
                a, b = points[faces[i]], points[faces[i+1]]
                ends = tuple(round(n * 100) for n in (a[0], a[2], b[0], b[2]))
                if ends[:2] != ends[2:]:
                    strips.append((kind, *ends))
            continue

        vertices = [(kind, *(round(c*SCALE) for c in p)) for p in points]
        limit = threshold(node, name, kind)
        boxes = limit and len(points) % 24 == 0 and len(faces) == len(points)//24*36
        # Remove subpixel details as complete boxes when possible. Three
        # perpendicular faces suffice for the exporter's six-quad primitives.
        for i in range(0, len(faces), 36 if boxes else 3):
            sample = (i, i+12, i+18) if boxes else (i,)
            if limit and all(area_squared(*(points[f] for f in faces[j:j+3])) < limit
                             for j in sample):
                continue
            for f in faces[i:i+(36 if boxes else 3)]:
                indices.append(unique.setdefault(vertices[f], len(unique)))
    return unique, indices, strips


def pack_columns(rows):
    """Column-major deltas, modulo 16 bits to allow a jump across the city."""
    words = array("H")
    for column in zip(*rows):
        last = 0
        for value in column:
            words.append((value-last) & 0xffff)
            last = value
    return words.tobytes()


def pack_indices(indices):
    # Distance behind the next unseen vertex. New vertices cost a zero.
    words = array("H")
    cursor = 0
    for index in indices:
        words.append(cursor-index)
        cursor = max(cursor, index+1)
    return words.tobytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    if sys.byteorder != "little":
        raise RuntimeError("Build on a little-endian machine")
    vertices, indices, strips = mesh(args.source)
    head = struct.pack("<4sIII", b"NCR1", len(vertices), len(indices), len(strips))
    stream = head + pack_columns(vertices) + pack_indices(indices) + pack_columns(strips)
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with args.output.open("wb") as output:
        with gzip.GzipFile(filename="", fileobj=output, mode="wb",
                           compresslevel=8, mtime=0) as file:
            file.write(stream)
    print(len(vertices), "vertices,", len(indices)//3, "triangles,", len(strips), "strips,",
          args.output.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
