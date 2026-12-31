"""Solid viewport stand-ins. No lighting, shader detail or weights exported.

The head, hair and prop silhouettes come from the game's own meshes. Body
volumes follow the editable chains. Check skinned seams, cloth, palm twist,
individual fingers, eye reflections and final contact in the review viewer.
"""
import json
import struct

import bpy
from math import cos, sin, tau
from mathutils import Quaternion, Vector
import numpy as np

from face import unpack


def native(path, name, origin):
    data, _, v, count = unpack(path)
    size = struct.unpack_from("<I", data, 4)[0]
    part = next(p for p in json.loads(data[16:16+size]) if p["name"] == name)
    idx = np.cumsum(np.frombuffer(data, "<u4", count, len(data)-4*count), dtype=np.uint32)
    first = part["first"]
    chosen, links = np.unique(idx[first:first+part["count"]], return_inverse=True)
    points = v.view("<i2")[chosen, :3].astype(float) / 16
    return (points-np.array(origin))*.001, links.reshape((-1,3))


def loft(rows, lengthwise=False):
    """Elliptical sections as (distance, half width, half depth, centre)."""
    points, faces = [], []
    n = 18
    for i, (z, w, d, shift) in enumerate(rows):
        for j in range(n):
            x = .001*w*cos(tau*j/n)
            y = .001*(shift+d*sin(tau*j/n))
            points.append((x, .001*z, -y) if lengthwise else (x, y, .001*z))
            if i:
                a, b = (i-1)*n+j, (i-1)*n+(j+1)%n
                faces.append((a, b, b+n, a+n))
    faces += [tuple(reversed(range(n))), tuple(range(len(points)-n,len(points)))]
    return points, faces


# Half-width and half-height in the projected keyboard's local frame.
# The pitch splits the viewing angle between the two game cameras.
KEY_WIDTH = (.133, .009, -.002)
KEY_HEIGHT = (-.00573, .091, .0285)


def preview(obj, models):
    collection = bpy.data.collections.new(obj.name + " | silhouette")
    bpy.context.scene.collection.children.link(collection)
    koa = obj.name == "Koa"
    teal = (.056,.55,.65,1.)
    plum = (.44,.076,.22,1.)
    skin = (.47,.217,.151,1.) if koa else (.76,.49,.381,1.)
    ink, cloth = (.042,.061,.109,1.), (.127,.159,.243,1.)

    def mesh(bone, shape, colour):
        points, faces = shape
        data = bpy.data.meshes.new(obj.name+" / "+bone)
        data.from_pydata(list(points), [], list(faces))
        data.update()
        data.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
        piece = bpy.data.objects.new(data.name, data)
        collection.objects.link(piece)
        piece.parent, piece.parent_type, piece.parent_bone = obj, "BONE", bone
        piece.location.y = -obj.data.bones[bone].length
        piece.color = colour
        piece.hide_select = True
        return piece

    def solid(bone, rows, colour, long=False):
        return mesh(bone, loft(rows, long), colour)

    bulk = 1 if koa else .85
    torso = solid("Chest", [(-310,137,96,0),(-252,145,101,0),(-144,133,99,4),
                  (-8,176,117,10),(52,187,124,7),(98,175,104,-4),
                  (129,127,80,-13),(158,74,61,-16)], ink)
    torso.scale.x = bulk
    solid("Chest", [(133,87,85,-12),(195,89,83,-12),(201,84,81,-12)], plum)
    solid("Chest", [(173,58,54,-12),(278,52,49,-5)], skin)
    solid("Pelvis", [(-72,117,87,-10),(-27,168,119,-13),(74,162,106,3),
          (143,143,91,1)], cloth).scale.x = bulk
    solid("Pelvis", [(93,167,113,1),(138,159,110,0)], plum).scale.x = bulk
    label, hair = ("koa", "bun") if koa else ("lilac","bob")
    for pack, name, colour in [("board-"+label,"fitted-"+label+"-base",skin),
                               ("room-hair-"+hair,"hair-"+hair,teal if koa else plum)]:
        mesh("Head", native(models/(pack+".bin"), name, (0,-2,1666)), colour)
    if obj.name == "Netrunner":
        panel = [Vector(KEY_WIDTH)*x + Vector(KEY_HEIGHT)*y for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]
        mesh("Prop", (panel, [(0,1,2,3)]), teal).display_type = 'WIRE'
    elif obj.name == "Echo":
        mesh("Prop", native(models/"longarms.bin","rifle",(578.993,68.519,1040.993)), cloth)
    for s in ("R","L"):
        for bone, rows in [
            ("Upper", [(-58,9,9,0),(-39,51,56,0),(9,66,68,0),(119,54,61,0),
                       (188,57,61,-6),(268,39,38,0),(309,22,22,1)]),
            ("Fore", [(-23,19,18,0),(2,41,40,0),(61,50,54,0),(121,45,49,0),
                      (211,31,34,0),(263,27,26,0)])]:
            piece = solid(bone+"."+s, rows, skin, True)
            piece.scale.x = piece.scale.z = bulk
        solid("Fore."+s, [(213,38,41,0),(257,34,36,0)], plum, True)
        palm = "Palm.R" if koa and s=="R" else "Wrist."+s
        solid(palm, [(-10,27,24,0),(28,38,23,0),(86,42,17,3),
                     (116,38,12,16),(136 if koa else 118,30,8,29)], skin, True)
        solid("Thigh."+s,[(-59,51,51,0),(11,83,92,0),(126,87,94,0),
              (268,75,82,0),(436,51,54,0),(467,36,35,0)], cloth, True)
        solid("Shin."+s, [(-23,35,35,0),(24,56,54,0),(103,64,65,0),
              (211,56,56,0),(360,38,41,0),(429,43,41,0)], cloth, True)
        solid("Ankle."+s,[(-80,58,143,64),(-44,58,140,64),(-23,57,131,63),
                        (22,54,87,26),(94,54,62,0)], ink)
    for b in obj.data.bones:
        if b.name.startswith(("Wrist", "Palm", "Prop")):
            b.color.palette = "THEME04"
        elif b.name.startswith(("Pole", "Knee", "Ankle")):
            b.color.palette = "THEME03"
    obj.show_in_front = False


def layout(koa, echo, ember, models):
    preview(koa, models)
    preview(echo, models)
    ember.color = (.58,.316,.225,1.)
    ember.active_shape_key_index = 3
    for area in bpy.context.screen.areas:
        if area.type != 'VIEW_3D':
            continue
        view = area.spaces.active
        view.overlay.show_extras = False
        view.overlay.show_relationship_lines = False
        view.overlay.show_floor = False
        view.shading.color_type = "OBJECT"
        view.shading.show_cavity = True
        view.region_3d.view_perspective = 'ORTHO'
        view.region_3d.view_location = Vector((0,0,.99))
        view.region_3d.view_rotation = Quaternion((0,0,1), 3.27) @ Quaternion((1,0,0),1.47)
        view.region_3d.view_distance = 2.64
    bpy.context.view_layer.objects.active = koa
    koa.select_set(True)
    notes = bpy.data.texts.new("About these performances")
    notes.write("Koa 0–240  •  Echo 0–30  •  Ember from 250 at 30 fps.\n"
                "Scrub the timeline or choose a marked pose in the Asset Browser.\n"
                "Edit control bones in Pose Mode. Toggle In Front on the rig to see them through the solid stand-ins.\n"
                "Use the Ember mesh's shape keys and eye properties on its Key data. Rested sets the neutral relief.\n"
                "Silhouettes are for blocking. Review final skin, eyes, hands and light in the game.\n"
                "See docs/character-performance/REVIEW.md to bake an edited copy.\n")
