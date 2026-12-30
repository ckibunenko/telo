"""Brz pregled mreža: učitava .npz (V, T, C po temenu) i renderuje zadate poglede u jednu sliku.

blender --background --factory-startup --python preview.py -- ulaz.npz izlaz_dir pogled[,pogled...]
Pogledi: ime:azimut:elevacija:cx:cz:visina  (azimut 0 = spreda, 180 = otpozadi)
"""
import math
import sys

import bpy
import numpy as np
from mathutils import Vector

src, out, views = sys.argv[sys.argv.index("--") + 1 :][:3]
z = np.load(src)
V, T, C = z["V"], z["T"], z["C"]

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
me = bpy.data.meshes.new("m")
me.vertices.add(len(V))
me.vertices.foreach_set("co", V.astype(np.float32).ravel())
me.loops.add(len(T) * 3)
me.loops.foreach_set("vertex_index", T.astype(np.int32).ravel())
me.polygons.add(len(T))
me.polygons.foreach_set("loop_start", np.arange(0, len(T) * 3, 3, dtype=np.int32))
me.polygons.foreach_set("use_smooth", np.ones(len(T), bool))
me.update(calc_edges=True)
ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
ca.data.foreach_set("color", np.c_[C, np.ones(len(C))].astype(np.float32).ravel())
me.color_attributes.active_color = ca
ob = bpy.data.objects.new("m", me)
sc = bpy.context.scene
sc.collection.objects.link(ob)

cd = bpy.data.cameras.new("c")
cd.type = "ORTHO"
cd.clip_end = 100
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.engine = "BLENDER_WORKBENCH"
sh = sc.display.shading
sh.light = "STUDIO"
sh.color_type = "VERTEX"
sh.show_cavity = True
sh.cavity_type = "BOTH"
sh.show_specular_highlight = False
sc.view_settings.view_transform = "Standard"
if sc.world is None:
    sc.world = bpy.data.worlds.new("w")
sc.world.color = (0.9, 0.9, 0.88)

for v in views.split(","):
    name, az, el, cx, cz, h = v.split(":")
    az, el, cx, cz, h = math.radians(float(az)), math.radians(float(el)), float(cx), float(cz), float(h)
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    c = Vector((cx, 0, cz))
    cam.location = c + d * 10
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    H = 1100
    W = int(H * (0.62 if h > 1.2 else 1.0))
    sc.render.resolution_x, sc.render.resolution_y = W, H
    cd.ortho_scale = h if h * W / H <= h else h * W / H
    sc.render.filepath = f"{out}/{name}.png"
    bpy.ops.render.render(write_still=True)
print("PREVIEW ok")
