"""Export the medium/high quality tier (?reefQuality=medium or ?reefQuality=high) into public/reef-fresh-medium/:

- `public/reef-fresh-medium/reef-fresh-liverock-medium.glb`:
    71,968-tri strictly watertight live rock (uncompressed lossless float32 geometry so buildMeshCollider
    passes with 0 defects) + 4096x4096 WebP q=92 Albedo+AO & Normal + 2048x2048 WebP Roughness.
- `public/reef-fresh-medium/reef-fresh-rubble-medium.glb`:
    Full high-res karst rubble + 2048x2048 WebP q=92 textures.
- `public/reef-fresh-medium/corals/Coral_XX_*.glb` (ONLY the 10 corals that were decimated in standard):
    100% zero-decimation original geometry compressed with Draco (pos=15, norm=11, uv=13, col=10) + WebP q=94,
    preserving TEXCOORD_1 (`MotionUV`) and COLOR_0.
    The other 9 corals are already at 100% geometry in `src/rendering/assets/reef-fresh/corals/` and are reused directly!
- `public/reef-fresh-medium/manifest.json`:
    Exact metadata, sizes, SHA-256, and round-trip watertight verification diagnostics.
"""

from __future__ import annotations

import hashlib
import json
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import common
import export_web_runtime as web_exp

REPO_ROOT = web_exp.REPO_ROOT
HQ_DIR = os.path.join(REPO_ROOT, "public", "reef-fresh-hq")
MED_DIR = os.path.join(REPO_ROOT, "public", "reef-fresh-medium")
MED_CORALS_DIR = os.path.join(MED_DIR, "corals")
SRC_CORALS_DIR = os.path.join(common.EXPORTS_DIR, "corals")
SRC_CORALS_MANIFEST = web_exp.SRC_CORALS_MANIFEST

# Exactly the 10 corals that were decimated (< 1.0) in the standard pack; the other 9 are already 100% full geometry!
ZERO_DECIMATE_UPGRADE_PREFIXES = {
    prefix for prefix, ratio in web_exp.WEB_DECIMATE_RATIOS.items() if ratio < 0.999
}


def export_medium_rock_and_rubble() -> dict:
    hq_rock = os.path.join(HQ_DIR, "reef-fresh-liverock-hq.glb")
    hq_rubble = os.path.join(HQ_DIR, "reef-fresh-rubble-hq.glb")
    if not os.path.exists(hq_rock) or not os.path.exists(hq_rubble):
        raise FileNotFoundError("Missing public/reef-fresh-hq rock/rubble GLBs; run export_web_runtime_hq.py first.")

    os.makedirs(MED_DIR, exist_ok=True)
    med_rock = os.path.join(MED_DIR, "reef-fresh-liverock-medium.glb")
    med_rubble = os.path.join(MED_DIR, "reef-fresh-rubble-medium.glb")

    # 1. Re-export 72k-tri 4K live rock with WebP q=92 textures + lossless float32 geometry
    common.reset_scene()
    bpy.ops.import_scene.gltf(filepath=hq_rock)
    rock_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if len(rock_meshes) != 1:
        raise RuntimeError(f"Expected 1 rock mesh from {hq_rock}, got {len(rock_meshes)}")
    rock = rock_meshes[0]
    rock.name = "reef_fresh_live_rock"
    rock.data.name = "reef_fresh_live_rock"
    bpy.ops.object.select_all(action="DESELECT")
    rock.select_set(True)
    bpy.context.view_layer.objects.active = rock
    bpy.ops.export_scene.gltf(
        filepath=med_rock,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=92,
        export_draco_mesh_compression_enable=False,
    )

    # Round-trip watertight verification on medium 4K WebP rock!
    common.reset_scene()
    bpy.ops.import_scene.gltf(filepath=med_rock)
    rt_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    rt_diag = web_exp.validate_mesh_collider_topology(rt_meshes[0].data, scale=web_exp.REEF_FRESH_WIDE_SCALE)
    print(f"[Medium 4K WebP rock round-trip watertight] {rt_diag}")
    if not rt_diag["ready"] or rt_diag["components"] != 1:
        raise RuntimeError(f"Medium live rock FAILED round-trip collider gate: {rt_diag}")
    eel_clearance = web_exp._verify_eel_cave_clearance(rt_meshes[0])

    # 2. Re-export full high-res rubble with WebP q=92 textures
    common.reset_scene()
    bpy.ops.import_scene.gltf(filepath=hq_rubble)
    rubble_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    rubble = rubble_meshes[0]
    rubble.name = "reef_fresh_rubble"
    rubble.data.name = "reef_fresh_rubble"
    rubble.data.calc_loop_triangles()
    rubble_tris = len(rubble.data.loop_triangles)
    bpy.ops.object.select_all(action="DESELECT")
    rubble.select_set(True)
    bpy.context.view_layer.objects.active = rubble
    bpy.ops.export_scene.gltf(
        filepath=med_rubble,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=92,
        export_draco_mesh_compression_enable=False,
    )

    rock_sz = os.path.getsize(med_rock)
    rubble_sz = os.path.getsize(med_rubble)
    print(f"[Medium rock]   {rock_sz/1024/1024:.2f} MB (4096px WebP q=92, {rt_diag['triangles']} tris)")
    print(f"[Medium rubble] {rubble_sz/1024/1024:.2f} MB (2048px WebP q=92, {rubble_tris} tris)")

    return {
        "liverock": {
            "path": "reef-fresh-liverock-medium.glb",
            "bytes": rock_sz,
            "sha256": hashlib.sha256(open(med_rock, "rb").read()).hexdigest(),
            "texture_res": 4096,
            "image_format": "WEBP",
            "watertight": rt_diag,
        },
        "rubble": {
            "path": "reef-fresh-rubble-medium.glb",
            "bytes": rubble_sz,
            "triangles": rubble_tris,
            "texture_res": 2048,
            "image_format": "WEBP",
        },
        "eel_cave": eel_clearance,
    }


def export_medium_zero_decimation_corals() -> tuple[list[dict], list[str]]:
    """Export ONLY the 10 corals that were decimated in standard at 100% zero decimation (Draco pos=15 + WebP q=94)."""
    with open(SRC_CORALS_MANIFEST, "r") as f:
        src_manifest = json.load(f)

    os.makedirs(MED_CORALS_DIR, exist_ok=True)
    upgraded: list[dict] = []
    reused_ids: list[str] = []
    total_bytes = 0

    for item in src_manifest["corals"]:
        name = item["name"]
        prefix = "_".join(name.split("_")[:2])
        if prefix not in ZERO_DECIMATE_UPGRADE_PREFIXES:
            reused_ids.append(item["id"])
            continue

        src_glb = os.path.join(SRC_CORALS_DIR, f"{name}.glb")
        out_glb = os.path.join(MED_CORALS_DIR, f"{name}.glb")

        common.reset_scene()
        bpy.ops.import_scene.gltf(filepath=src_glb)
        meshes = [o for o in bpy.data.objects if o.type == "MESH"]
        obj = meshes[0]
        if len(meshes) > 1:
            bpy.ops.object.select_all(action="DESELECT")
            for m in meshes:
                m.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.join()

        obj.data.validate(verbose=False)
        obj.data.calc_loop_triangles()
        tris = len(obj.data.loop_triangles)
        verts = len(obj.data.vertices)

        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj

        has_vcol = any(attr.data_type in ("BYTE_COLOR", "FLOAT_COLOR") for attr in obj.data.attributes)
        bpy.ops.export_scene.gltf(
            filepath=out_glb,
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_yup=True,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_vertex_color="MATERIAL" if has_vcol else "NONE",
            export_attributes=False,
            export_image_format="WEBP",
            export_image_quality=94,
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
            export_draco_position_quantization=15,
            export_draco_normal_quantization=11,
            export_draco_texcoord_quantization=13,
            export_draco_color_quantization=10,
        )

        glb_json = web_exp._inspect_glb_json(out_glb)
        attrs = set()
        for m in glb_json.get("meshes", []):
            for prim in m.get("primitives", []):
                attrs.update(prim.get("attributes", {}).keys())
        exts = set(glb_json.get("extensionsUsed", []))
        if item["motion"]["enabled"] and "TEXCOORD_1" not in attrs:
            raise RuntimeError(f"Medium coral {name} lost TEXCOORD_1! attrs={attrs}")
        if "KHR_draco_mesh_compression" not in exts:
            raise RuntimeError(f"Medium coral {name} missing Draco! exts={exts}")

        sz = os.path.getsize(out_glb)
        total_bytes += sz
        upgraded.append({
            "id": item["id"],
            "name": name,
            "glb_path": f"corals/{name}.glb",
            "bytes": sz,
            "triangles": tris,
            "vertices": verts,
            "attributes": sorted(attrs),
        })
        print(f"[Medium coral 100%] {name:40s} tris={tris:7d} size={sz/1024/1024:5.2f} MB attrs={sorted(attrs)}")

    print(f"[Medium corals] upgraded={len(upgraded)} ({total_bytes/1024/1024:.2f} MB), reused_from_standard={len(reused_ids)}")
    return upgraded, reused_ids


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=("all", "rock", "corals"), default="all")
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    args = parser.parse_args(argv)

    manifest_path = os.path.join(MED_DIR, "manifest.json")
    existing: dict = {}
    if os.path.exists(manifest_path):
        with open(manifest_path, "r") as f:
            existing = json.load(f)

    info = (
        export_medium_rock_and_rubble()
        if args.only in ("all", "rock")
        else {
            "liverock": existing["liverock"],
            "rubble": existing["rubble"],
            "eel_cave": existing["eel_cave"],
        }
    )
    if args.only in ("all", "corals"):
        upgraded_corals, reused_ids = export_medium_zero_decimation_corals()
    else:
        upgraded_corals = existing.get("upgraded_corals", [])
        reused_ids = existing.get("reused_standard_coral_ids", [])

    total_bytes = info["liverock"]["bytes"] + info["rubble"]["bytes"] + sum(c["bytes"] for c in upgraded_corals)
    manifest = {
        "version": 1,
        "quality": "medium",
        "description": "Zero-decimation Draco+WebP corals + 72k-tri 4K WebP live rock (?reefQuality=medium or ?reefQuality=high)",
        **info,
        "upgraded_corals": upgraded_corals,
        "reused_standard_coral_ids": reused_ids,
        "extra_disk_bytes": total_bytes,
        "extra_disk_mb": round(total_bytes / (1024 * 1024), 2),
    }
    os.makedirs(MED_DIR, exist_ok=True)
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)
    print(f"[Medium manifest written] {manifest_path} (extra_disk={manifest['extra_disk_mb']:.2f} MB)")


if __name__ == "__main__":
    main()
