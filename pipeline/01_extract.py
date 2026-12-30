"""Korak 1: iz izvornog atlasa izdvaja jedan sistem (mišići, pripoji, kosti...) u .npz.

Objekti se učitavaju iz .blend fajla u praznu scenu, pa se izvorna scena (7000+ objekata)
nikad ne evaluira. Pokreće se po jednom za svaki sistem, može paralelno:

blender --background --factory-startup --disable-autoexec \
        --python 01_extract.py -- Startup.blend muscle izlaz_dir
"""
import json
import sys
import time

import bpy
import numpy as np

src, kind, out_dir = sys.argv[sys.argv.index("--") + 1 :][:3]
t0 = time.time()

TOPS = {
    "bone": "1: Skeletal system",
    "insertion": "2: Muscular insertions",
    "joint": "3: Joints",
    "muscle": "4: Muscular system",
    "viscera": "8: Visceral systems",
    "region": "9: Regions of human body",
}


def log(*a):
    print("EXTRACT", kind, *a, round(time.time() - t0, 1), "s", flush=True)


with bpy.data.libraries.load(src, link=False) as (have, want):
    want.collections = [TOPS[kind]]
top = want.collections[0]
log("loaded")

picked = {}


def walk(col, path):
    for o in col.objects:
        if o.type == "MESH" and o.name not in picked:
            picked[o.name] = (o, path)
    for c in col.children:
        walk(c, path + [c.name])


walk(top, [])

scene = bpy.context.scene
for o in list(scene.collection.objects):
    scene.collection.objects.unlink(o)
flat = bpy.data.collections.new("flat")
scene.collection.children.link(flat)
for o, _ in picked.values():
    flat.objects.link(o)
    o.hide_viewport = False
    for m in o.modifiers:
        if m.type == "SUBSURF":  # gustinu mreže određujemo sami kasnije
            m.levels = 0
            m.render_levels = 0
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
log("evaluated", len(picked), "objects")

arrays, manifest = {}, []
for name, (o, path) in picked.items():
    ev = o.evaluated_get(deps)
    me = ev.to_mesh()
    if me is None or len(me.polygons) == 0:
        ev.to_mesh_clear()
        continue
    me.calc_loop_triangles()
    nv, nt = len(me.vertices), len(me.loop_triangles)
    co = np.empty(nv * 3, np.float32)
    me.vertices.foreach_get("co", co)
    tri = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", tri)
    mat = np.empty(nt, np.int32)
    me.loop_triangles.foreach_get("material_index", mat)
    mw = np.array(o.matrix_world, dtype=np.float64)
    co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    tri = tri.reshape(-1, 3)
    if np.linalg.det(mw[:3, :3]) < 0:
        tri = tri[:, ::-1]
    i = len(manifest)
    arrays[f"v{i}"] = co.astype(np.float32)
    arrays[f"t{i}"] = tri.astype(np.int32)
    arrays[f"m{i}"] = mat.astype(np.int16)
    manifest.append(
        {
            "i": i,
            "name": name,
            "path": path,
            "verts": nv,
            "tris": nt,
            "materials": [s.material.name if s.material else None for s in o.material_slots],
            "mods": [m.type for m in o.modifiers],
            "lo": [round(float(x), 4) for x in co.min(0)],
            "hi": [round(float(x), 4) for x in co.max(0)],
        }
    )
    ev.to_mesh_clear()

np.savez(f"{out_dir}/{kind}.npz", **arrays)
json.dump(manifest, open(f"{out_dir}/{kind}.json", "w"), ensure_ascii=False, indent=0)
log("saved", len(manifest), "meshes", sum(m["tris"] for m in manifest), "tris")
