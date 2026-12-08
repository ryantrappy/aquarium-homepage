"""Export maximum-resolution (?reefQuality=max) reef-fresh web assets into public/reef-fresh-hq/:

1. `public/reef-fresh-hq/reef-fresh-liverock-hq.glb`:
   - Strictly watertight closed 2-manifold live rock (~72,000 tris — 2.25x default mesh density,
     safely inside buildMeshCollider's 100k-tri / 20M-work caps).
   - 4096x4096 lossless PNG Albedo+AO, 4096x4096 lossless PNG Tangent Normal, 2048x2048 Roughness.
   - Uncompressed lossless float32 geometry; verified round-trip against the exact mesh-collision gate
     and snowflake moray eel cave clearance.
2. `public/reef-fresh-hq/reef-fresh-rubble-hq.glb`:
   - Full high-res karst rubble (~18k tris) with 2048x2048 lossless PNG Albedo+AO & Normal + 1024x1024 Roughness.
3. `public/reef-fresh-hq/corals/Coral_XX_*.glb`:
   - Exact zero-decimation, lossless-PNG, float32 master standalone coral GLBs copied directly from
     `reef-fresh/exports/corals/` (preserving TEXCOORD_1 / MotionUV on all 11 movable species).
4. `public/reef-fresh-hq/manifest.json`:
   - Full asset metadata, SHA-256, triangle counts, and watertight verification diagnostics.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import shutil
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import common
import export_web_runtime as web_exp

REPO_ROOT = web_exp.REPO_ROOT
HQ_OUT_DIR = os.path.join(REPO_ROOT, "public", "reef-fresh-hq")
HQ_CORALS_DIR = os.path.join(HQ_OUT_DIR, "corals")
WEB_ROCK_BLEND = web_exp.WEB_ROCK_BLEND
SRC_CORALS_DIR = os.path.join(common.EXPORTS_DIR, "corals")
SRC_CORALS_MANIFEST = web_exp.SRC_CORALS_MANIFEST


def _make_hq_watertight_rock(rock_hi: bpy.types.Object, target_tris: int = 72000) -> tuple[bpy.types.Object, dict]:
    """Create a ~72k-tri strictly closed 2-manifold HQ live rock mesh."""
    for attempt, voxel_sz in enumerate((0.0155, 0.0165, 0.018, 0.020)):
        rock_hq = rock_hi.copy()
        rock_hq.data = rock_hi.data.copy()
        rock_hq.name = "reef_fresh_live_rock"
        rock_hq.data.name = "reef_fresh_live_rock"
        bpy.context.scene.collection.objects.link(rock_hq)

        common.voxel_remesh(rock_hq, voxel_size=voxel_sz, adaptivity=0.0)

        bpy.context.view_layer.objects.active = rock_hq
        rock_hq.select_set(True)
        sm = rock_hq.modifiers.new("SmoothHQ", type="SMOOTH")
        sm.factor = 0.10
        sm.iterations = 1
        bpy.ops.object.modifier_apply(modifier=sm.name)

        rock_hq.data.calc_loop_triangles()
        cur_tris = len(rock_hq.data.loop_triangles)
        if cur_tris > target_tris:
            ratio = max(0.25, min(0.98, target_tris / cur_tris))
            dec = rock_hq.modifiers.new("DecimateRockHQ", type="DECIMATE")
            dec.decimate_type = "COLLAPSE"
            dec.ratio = ratio
            dec.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=dec.name)
        rock_hq.select_set(False)

        web_exp._keep_largest_component_and_clean(rock_hq, merge_dist=1.5e-4)
        common.smooth_shade(rock_hq)

        diag = web_exp.validate_mesh_collider_topology(rock_hq.data, scale=web_exp.REEF_FRESH_WIDE_SCALE)
        print(f"[HQ watertight attempt {attempt+1} voxel={voxel_sz}] {diag}")
        if diag["ready"] and diag["components"] == 1 and diag["triangles"] <= 85_000:
            return rock_hq, diag

        bpy.data.objects.remove(rock_hq, do_unlink=True)

    raise RuntimeError("Failed to generate strictly watertight HQ live rock mesh under 85k tris")


def build_hq_liverock_and_rubble() -> dict:
    if not os.path.exists(WEB_ROCK_BLEND):
        raise FileNotFoundError(f"Missing {WEB_ROCK_BLEND}; run export_web_runtime.py --only rock first.")

    bpy.ops.wm.open_mainfile(filepath=WEB_ROCK_BLEND)
    rock_hi = bpy.data.objects.get("Reef_LiveRock_Hi")
    rubble_hi = bpy.data.objects.get("Reef_LiveRock_Rubble_Hi")
    if rock_hi is None or rubble_hi is None:
        raise RuntimeError("Reef_LiveRock_Hi or Reef_LiveRock_Rubble_Hi missing from web_liverock_eel_cave.blend")

    mat_hi = rock_hi.data.materials[0]

    # Hide previously baked low-poly meshes so self-bake AO sees only the active HQ mesh
    for name in ("reef_fresh_live_rock", "reef_fresh_rubble"):
        old = bpy.data.objects.get(name)
        if old is not None:
            bpy.data.objects.remove(old, do_unlink=True)

    # 1. Build ~72k-tri strictly watertight HQ live rock & verify eel cave clearance
    rock_hq, _diag = _make_hq_watertight_rock(rock_hi, target_tris=72000)
    eel_clearance = web_exp._verify_eel_cave_clearance(rock_hq)

    # 2. Smart UV unwrap & self-bake 4096x4096 Albedo+AO, 4096x4096 Normal, 2048x2048 Roughness
    web_exp._smart_uv_unwrap(rock_hq, margin=0.003)
    web_exp._bake_pbr_maps(
        rock_hi,
        rock_hq,
        mat_hi,
        "hq_liverock",
        albedo_res=4096,
        normal_res=4096,
        rough_res=2048,
    )

    # 3. Full high-res karst rubble (100% un-decimated!) with 2048x2048 Albedo+AO & Normal
    rubble_hq = rubble_hi.copy()
    rubble_hq.data = rubble_hi.data.copy()
    rubble_hq.name = "reef_fresh_rubble"
    rubble_hq.data.name = "reef_fresh_rubble"
    bpy.context.scene.collection.objects.link(rubble_hq)
    common.smooth_shade(rubble_hq)
    rubble_hq.data.calc_loop_triangles()
    rubble_tris = len(rubble_hq.data.loop_triangles)
    web_exp._smart_uv_unwrap(rubble_hq, margin=0.004)
    web_exp._bake_pbr_maps(
        rubble_hi,
        rubble_hq,
        mat_hi,
        "hq_rubble",
        albedo_res=2048,
        normal_res=2048,
        rough_res=1024,
    )

    os.makedirs(HQ_OUT_DIR, exist_ok=True)
    rock_glb = os.path.join(HQ_OUT_DIR, "reef-fresh-liverock-hq.glb")
    rubble_glb = os.path.join(HQ_OUT_DIR, "reef-fresh-rubble-hq.glb")

    # Export lossless PNG + uncompressed float32 geometry
    bpy.ops.object.select_all(action="DESELECT")
    rock_hq.select_set(True)
    bpy.context.view_layer.objects.active = rock_hq
    bpy.ops.export_scene.gltf(
        filepath=rock_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_draco_mesh_compression_enable=False,
    )

    bpy.ops.object.select_all(action="DESELECT")
    rubble_hq.select_set(True)
    bpy.context.view_layer.objects.active = rubble_hq
    bpy.ops.export_scene.gltf(
        filepath=rubble_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_draco_mesh_compression_enable=False,
    )

    # Round-trip watertight verification of exported HQ rock GLB!
    common.reset_scene()
    bpy.ops.import_scene.gltf(filepath=rock_glb)
    imported = [o for o in bpy.data.objects if o.type == "MESH"]
    if len(imported) != 1:
        raise RuntimeError(f"Expected 1 HQ rock mesh, found {len(imported)}")
    rt_diag = web_exp.validate_mesh_collider_topology(imported[0].data, scale=web_exp.REEF_FRESH_WIDE_SCALE)
    print(f"[HQ round-trip GLB watertight check] {rt_diag}")
    if not rt_diag["ready"] or rt_diag["components"] != 1:
        raise RuntimeError(f"HQ liverock GLB FAILED round-trip collider gate! {rt_diag}")

    return {
        "liverock": {
            "path": "reef-fresh-liverock-hq.glb",
            "bytes": os.path.getsize(rock_glb),
            "sha256": hashlib.sha256(open(rock_glb, "rb").read()).hexdigest(),
            "texture_res": 4096,
            "image_format": "PNG",
            "watertight": rt_diag,
        },
        "rubble": {
            "path": "reef-fresh-rubble-hq.glb",
            "bytes": os.path.getsize(rubble_glb),
            "triangles": rubble_tris,
            "texture_res": 2048,
            "image_format": "PNG",
        },
        "eel_cave": eel_clearance,
    }


def stage_hq_lossless_corals() -> list[dict]:
    """Copy exact zero-decimation, lossless-PNG master standalone corals from reef-fresh/exports/corals/."""
    with open(SRC_CORALS_MANIFEST, "r") as f:
        src_manifest = json.load(f)

    os.makedirs(HQ_CORALS_DIR, exist_ok=True)
    hq_corals: list[dict] = []
    total_bytes = 0
    for item in src_manifest["corals"]:
        name = item["name"]
        src_glb = os.path.join(SRC_CORALS_DIR, f"{name}.glb")
        dst_glb = os.path.join(HQ_CORALS_DIR, f"{name}.glb")
        if not os.path.exists(src_glb):
            raise FileNotFoundError(f"Missing master standalone coral GLB: {src_glb}")
        shutil.copy2(src_glb, dst_glb)

        glb_json = web_exp._inspect_glb_json(dst_glb)
        attrs = set()
        for m in glb_json.get("meshes", []):
            for prim in m.get("primitives", []):
                attrs.update(prim.get("attributes", {}).keys())
        if item["motion"]["enabled"] and "TEXCOORD_1" not in attrs:
            raise RuntimeError(f"HQ coral {name} missing TEXCOORD_1! attrs={attrs}")

        sz = os.path.getsize(dst_glb)
        total_bytes += sz
        hq_corals.append({
            "id": item["id"],
            "name": name,
            "glb_path": f"corals/{name}.glb",
            "bytes": sz,
            "vertices": item["vertices"],
            "faces": item["faces"],
            "attributes": sorted(attrs),
        })
        print(f"[HQ coral] {name:40s} faces={item['faces']:7d} size={sz/1024/1024:6.2f} MB attrs={sorted(attrs)}")

    print(f"[HQ corals total] count={len(hq_corals)} size={total_bytes/1024/1024:.2f} MB")
    return hq_corals


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=("all", "rock", "corals"), default="all")
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    args = parser.parse_args(argv)

    manifest_path = os.path.join(HQ_OUT_DIR, "manifest.json")
    existing: dict = {}
    if os.path.exists(manifest_path):
        with open(manifest_path, "r") as f:
            existing = json.load(f)

    info = (
        build_hq_liverock_and_rubble()
        if args.only in ("all", "rock")
        else {
            "liverock": existing["liverock"],
            "rubble": existing["rubble"],
            "eel_cave": existing["eel_cave"],
        }
    )
    corals = stage_hq_lossless_corals() if args.only in ("all", "corals") else existing.get("corals", [])
    total_bytes = info["liverock"]["bytes"] + info["rubble"]["bytes"] + sum(c["bytes"] for c in corals)
    manifest = {
        "version": 1,
        "quality": "max",
        "description": "Zero-decimation lossless PNG + 4K live rock max-quality pack (?reefQuality=max)",
        **info,
        "corals": corals,
        "total_bytes": total_bytes,
        "total_mb": round(total_bytes / (1024 * 1024), 2),
    }
    os.makedirs(HQ_OUT_DIR, exist_ok=True)
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)
    print(f"[HQ manifest written] {manifest_path} (total={manifest['total_mb']:.2f} MB)")


if __name__ == "__main__":
    main()
