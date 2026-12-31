"""Turn the existing fitted head into a shape-key rehearsal mesh.

The control curves, not a second copy of the dense head, go back to the
game. The packed lid and lip travel come from the shipped model. Broad
poses approximate expression.ts in the DCC. Lighting, iris motion and the
procedural forehead/cheek correctives remain the WebGL renderer's job.
"""
import gzip
import struct

import bpy
import numpy as np

from ember import SCORES
from rig import FACE


def fitted(path):
    # NCM 1, see features/likeness/models/format.ts. Only the original
    # face, brow fibres, eyes and lids are needed for pose editing.
    data = gzip.decompress(path.read_bytes())
    magic, size, n, length = struct.unpack_from("<IIII", data)
    assert magic == 0x014D434E
    start = 16 + (size + 3) // 4 * 4
    rows = np.frombuffer(data, np.uint8, n * 32, start).reshape(32, n)
    v = np.cumsum(rows, axis=1, dtype=np.uint8).T.copy()
    idx = np.frombuffer(data, '<u4', length, start + n * 32)
    idx = np.cumsum(idx, dtype=np.uint32).reshape(-1, 3)
    keep = np.isin(v[:, 22], [15, 20, 23, 76])
    visible = idx[keep[idx].all(axis=1)]
    # Both surface and shadow refer to these vertices.
    faces = np.unique((np.cumsum(keep) - 1)[visible], axis=0)
    return v[keep], faces


def head(path):
    v, faces = fitted(path)
    shorts = v.view('<i2')
    points = shorts[:, :3].astype(float) / 16
    points[:, 2] -= 1666
    mesh = bpy.data.meshes.new("Ember | Totentanz")
    mesh.from_pydata((points / 1000).tolist(), [], faces.tolist())
    mesh.update()
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
    obj = bpy.data.objects.new("Ember", mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = (1.2, 0, 1.49)
    obj.scale = (3., 3., 3.)
    obj.shape_key_add(name="Neutral")
    x, y, z = points.T
    u, w = shorts[:, 6:8].T / 8
    fx = v[:, 11].view(np.int8)
    travel = shorts[:, 12:15] / 32
    scrub = v[:, 22] == 23
    a = np.where(scrub, abs(x) / .321, abs(u - 447.5))
    b = np.where(scrub, 400 - z / .321, w)
    skin = ((v[:, 22] == 15) | scrub) * np.clip((y - 33) / 21, 0, 1)
    side = np.sign(x)
    zeros = np.zeros_like(x)
    brow = skin * np.exp(-((a-88)/74)**2 - ((b-340)/38)**2)
    corner = skin * np.exp(-((a-82)/54)**2 - ((b-607)/46)**2)
    cheek = skin * np.exp(-((a-113)/64)**2 - ((b-514)/72)**2)
    jaw = skin * np.exp(-((b-695)/87)**2) * np.clip((174-a)/112, 0, 1)
    open_mouth = (fx == -6)

    def key(name, xyz):
        k = obj.shape_key_add(name=name, from_mix=False)
        k.slider_min = -1
        out = ((points + np.column_stack(xyz)) * .001).astype(np.float32)
        k.data.foreach_set("co", out.ravel())
        return k

    blink = np.where((fx == 8)[:, None], travel, 0)
    key("Blink", blink.T)
    key("Brow", (.73*side*brow, -.48*brow, 4.65*brow))
    key("Arch", (zeros, -.36*side*brow, 4.6*side*brow*np.clip(a/113, .18, 1)))
    key("Corner", (side*3.9*corner, 2.1*cheek-2.69*corner, 6.3*corner+4.3*cheek))
    key("Jaw", (zeros, travel[:, 1]*open_mouth-1.73*jaw,
                travel[:, 2]*open_mouth-4.9*jaw*np.clip((b-614)/49, 0, 1)))
    keys = mesh.shape_keys
    for control in ("Look", "Down", "Near"):
        keys[control] = 0.
        keys.id_properties_ui(control).update(min=-1., max=1.)
    # Lay the reactions end-to-end so an animator can scrub all of
    # them without changing actions. Each clip gets its own export range.
    start = 250
    for clip, table in SCORES.items():
        keys[clip] = start
        bpy.context.scene.timeline_markers.new("Ember / " + clip, frame=start)
        for f, values in table.items():
            at = f - min(table) + start
            for control, weight in zip(FACE, values):
                k = keys.key_blocks.get(control)
                if k:
                    k.value = weight
                    k.keyframe_insert("value", frame=at)
                else:
                    keys[control] = weight
                    keys.keyframe_insert(data_path='["' + control + '"]', frame=at)
        start += max(table) - min(table) + 16
    keys.animation_data.action.name = "Ember | The rail"
    return obj


def read_face(keys):
    return [keys.key_blocks[k].value if k in keys.key_blocks else keys[k] for k in FACE]
