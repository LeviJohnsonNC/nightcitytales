"""Turn the existing fitted head into a shape-key rehearsal mesh.

The neutral sculpt and control curves return to the game. The packed
lid and lip travel come from the original model. Broad
poses approximate expression.ts in the DCC. Lighting, iris motion and the
procedural forehead/cheek correctives remain the WebGL renderer's job.
"""
import gzip
import struct

import bpy
import numpy as np

from ember import SCORES
from rig import FACE


def unpack(path):
    # NCM 1, see features/likeness/models/format.ts. Only the original
    # face, brow fibres, eyes and lids are needed for pose editing.
    data = gzip.decompress(path.read_bytes())
    magic, size, n, length = struct.unpack_from("<IIII", data)
    assert magic == 0x014D434E
    start = 16 + (size + 3) // 4 * 4
    rows = np.frombuffer(data, np.uint8, n * 32, start).reshape(32, n)
    v = np.cumsum(rows, axis=1, dtype=np.uint8).T.copy()
    return data, start, v, length


def fitted(path):
    data, start, v, length = unpack(path)
    idx = np.frombuffer(data, '<u4', length, start + v.size)
    idx = np.cumsum(idx, dtype=np.uint32).reshape(-1, 3)
    keep = np.isin(v[:, 22], [15, 20, 23, 76])
    visible = idx[keep[idx].all(axis=1)]
    # Both surface and shadow refer to these vertices.
    faces = np.unique((np.cumsum(keep) - 1)[visible], axis=0)
    return v[keep], faces


def relief(x, y, z, material):
    """A separate neutral sculpt. Preserve the hairline, ports, tear
    ducts and outer canthi. Relax the inside brow and redistribute the
    jaw into the cheek and mental pad. Measurements in bind millimetres."""
    front = np.clip((y+7)/51, 0, 1)
    front *= front*(3-2*front)*np.isin(material, [15, 23])
    d = abs(x)
    def spot(a,b,w,h):
        return np.exp(-((d-a)/w)**2 - ((z-b)/h)**2) * front
    jaw = spot(51, -87, 32, 36)
    cheek = spot(40, -37, 22, 22)
    pad = spot(0, -100, 28, 19)
    lower = spot(6, -69, 16, 8)
    edge = spot(24, -65, 13, 9)
    arch = spot(17, 19, 13, 9)
    brow = spot(41, 25, 16, 9)
    side = np.tanh(x / 9)
    return np.column_stack((
        side*(-4.9*jaw+1.15*cheek-.74*pad+1.13*edge+.5*arch),
        1.5*cheek+.81*pad+.52*lower-.92*edge-.66*arch,
        2.5*pad+1.45*jaw+1.42*edge+2.29*arch-1.48*brow+.41*side*edge,
    ))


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

    key("Rested", relief(x,y,z,v[:,22]).T).value = 1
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


def carry_normals(v, keep, original, shift, idx):
    """Rotate smooth shading with the change of surface tangent. Replacing
    normals with triangle averages would lose the groomed lip and ear seams."""
    used = keep & (v[:,22] == 15)
    faces = (np.cumsum(keep)-1)[idx[used[idx].all(axis=1)]]
    def normals(points):
        a, b, c = points[faces].transpose(1, 0, 2)
        area = np.cross(b-a, c-a)
        result = np.zeros_like(points)
        for i in range(3):
            np.add.at(result, faces[:,i], area)
        return result / np.maximum(np.linalg.norm(result, axis=1)[:,None], 1.e-9)

    before, after = normals(original), normals(original+shift)
    axis = np.cross(before, after)
    cosine = np.sum(before*after, axis=1)
    old = v[keep,8:11].view(np.int8).astype(float)
    # Only the small, smooth rotation. Preserve isolated poles and
    # degenerate triangles in the original packed mesh.
    active = (cosine > .8) & (cosine < .999999)
    cross = np.cross(axis, old)
    new = old + cross + np.cross(axis, cross) / np.maximum(.01, 1+cosine[:,None])
    old[active] = new[active]
    v[keep,8:11] = np.clip(np.rint(old), -127, 127).astype(np.int8).view(np.uint8)


def export_head(keys, root, directory):
    """Write native alternate fittings. No new renderer format or runtime
    mesh patching. Project edits back to the sparse board mesh as well."""
    from mathutils.kdtree import KDTree

    def coords(name):
        source = keys.key_blocks[name].data
        xyz = np.empty(len(source)*3, dtype=np.float32)
        source.foreach_get("co", xyz)
        return xyz.reshape(-1,3).astype(float)*1000

    base = coords("Neutral")
    delta = (coords("Rested") - base) * keys.key_blocks["Rested"].value
    for prefix in ("", "board-"):
        source = root / (prefix+"totentanz") / "ember.bin"
        data, start, v, count = unpack(source)
        keep = np.isin(v[:,22], [15,20,23,76])
        original = v.view("<i2")[keep,:3].astype(float) / 16
        original[:,2] -= 1666
        if prefix:
            tree = KDTree(len(base))
            for i, point in enumerate(base):
                tree.insert(point, i)
            tree.balance()
            # Transfer the displacement, never the vertex position. Fixed
            # eye geometry cannot pick up motion from a nearby eyebrow.
            shift = np.zeros_like(original)
            for i in np.flatnonzero(v[keep,22] == 15):
                hits = tree.find_n(original[i], 4)
                weights = [1/(.001 + d*d) for _, _, d in hits]
                shift[i] = np.average(delta[[j for _,j,_ in hits]], axis=0, weights=weights)
        else:
            assert np.max(abs(original-base)) < .001
            shift = delta
        idx = np.frombuffer(data, '<u4', count, start+v.size)
        carry_normals(v, keep, original, shift, np.cumsum(idx, dtype=np.uint32).reshape(-1,3))
        v.view("<i2")[keep,:3] += np.rint(shift*16).astype("<i2")
        # Preserve all flex fields, the fitted UVs and the original triangles.
        planes = np.diff(v.T, axis=1, prepend=np.zeros((32,1), dtype=np.uint8))
        dest = directory / (prefix+"performance") / "ember.bin"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(gzip.compress(data[:start] + planes.tobytes() +
                                       data[start+v.size:], compresslevel=9, mtime=0))
