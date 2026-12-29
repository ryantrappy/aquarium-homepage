"""Original $0 Blender 5.2.3 LTS Procedural Builder: Starlight Bristlenose (`starlight-bristlenose`).

Species: Ancistrus dolichopterus (Kner, 1854; hobby code L183), native to the Rio Negro basin.
FishBase max: 14.5 cm SL (~17 cm TL). Project render target: 5.0 in.
Authored completely procedurally in Blender 5.2.3 LTS with:
- Dorsoventrally flattened armored loricariid body, broad shovel-rounded snout, ventral sucker disk
- Iconic male branched snout sensory tentacles/bristles around the anterior snout rim
- Tall fan dorsal fin, slightly concave lunate caudal fin with sweeping tips, wide benthic wing pectorals & pelvics
- Procedural 1024x683 sRGB albedo + 603x402 dermal-plate Normal + ORM maps:
  velvety charcoal-black armored plates peppered with crisp pinpoint white starlight polka dots and
  unmistakable luminous white edging along the dorsal and caudal fin margins
- Canonical 11-bone rig + looping benthic wood-grazing/swimming clip
- Canonical single-mesh GLB repack to src/rendering/assets/freshwater/starlight-bristlenose.glb, overrides/,
  packed uncompressed .blend, 600x400 WebP thumbnail, inspection JSON, and Cycles studio render.
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

MODELING_DIR = str(Path(__file__).resolve().parent)
if MODELING_DIR not in sys.path:
    sys.path.insert(0, MODELING_DIR)

from fish_studio_profile_common import (
    BLEND_DIR,
    FPS,
    JOINT_NAMES,
    OVERRIDES_DIR,
    REPO_ROOT,
    SPINE_NAMES,
    SWIM_FRAMES,
    StudioFishSpec,
    _repack_canonical_glb,
    clamp,
    clear_scene,
    np_smoothstep,
    smoothstep,
    write_png,
)

SPECIES_ID = "starlight-bristlenose"
FRESHWATER_ASSETS_DIR = REPO_ROOT / "src/rendering/assets/freshwater"
PUBLIC_FRESHWATER_DIR = REPO_ROOT / "public/fish-freshwater"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/79583674-1c7c-4745-bb40-da246c49696a/scratch/aq211-debug")

W, H = 1206, 804
X_TAIL, X_SNOUT = 86.0, 1114.0
CY = 456.0
EYE_X, EYE_Y = 936.0, 398.0


def build_procedural_textures():
    """Paint velvety charcoal-black L183 armor with crisp white starlight spots & bright white dorsal/caudal seams."""
    y, x = np.mgrid[:H, :W].astype(np.float32)

    # Velvety deep obsidian-charcoal base with subtle warm dark-slate armor sheen
    base = np.zeros((H, W, 3), dtype=np.float32)
    base[:, :, 0] = 0.055 + 0.018 * np_smoothstep(540.0, 340.0, y)
    base[:, :, 1] = 0.058 + 0.018 * np_smoothstep(540.0, 340.0, y)
    base[:, :, 2] = 0.068 + 0.022 * np_smoothstep(540.0, 340.0, y)

    # Subtle organic armored dermal plate grain (restrained, never checkerboard)
    plate_u = x * 0.055 + 0.6 * np.sin(y * 0.03)
    plate_v = y * 0.065 + 0.4 * np.cos(x * 0.022)
    plate_h = 0.5 + 0.5 * np.sin(plate_u * math.pi) * np.cos(plate_v * math.pi)
    base += (0.006 * plate_h)[:, :, None]

    # Deterministic crisp pinpoint white "starlight" polka dots across body, head & fin bases
    rng = np.random.default_rng(1832026)
    n_spots = 620
    sx = rng.uniform(160.0, 1105.0, n_spots)
    sy = rng.uniform(210.0, 565.0, n_spots)
    sr = rng.uniform(2.8, 5.8, n_spots)
    # Smaller denser dots toward snout/head, slightly larger crisp dots on flanks & fins
    sr = np.where(sx > 880.0, sr * 0.72, sr)
    spot_acc = np.zeros((H, W), dtype=np.float32)
    for px, py, pr in zip(sx, sy, sr):
        x0, x1 = max(0, int(px - pr * 2.2)), min(W, int(px + pr * 2.2) + 1)
        y0, y1 = max(0, int(py - pr * 2.2)), min(H, int(py + pr * 2.2) + 1)
        sub_y, sub_x = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        d = np.hypot(sub_x - px, sub_y - py)
        dot = np.clip(1.0 - np.clip((d - pr * 0.55) / max(1.0, pr * 0.65), 0.0, 1.0), 0.0, 1.0)
        spot_acc[y0:y1, x0:x1] = np.maximum(spot_acc[y0:y1, x0:x1], dot)

    # Mask spots off the eye and off the crisp white fin borders
    star_white = np.array([0.92, 0.94, 0.96], dtype=np.float32)
    base = base * (1.0 - 0.88 * spot_acc[:, :, None]) + star_white[None, None, :] * (0.88 * spot_acc[:, :, None])

    # Iconic luminous WHITE SEAM along upper edge of dorsal fin & trailing edge of caudal fin (diagnostic L183!)
    # Dorsal fin outer arc passes near y = 212..255 across x = 490..770
    dorsal_arc_y = np.interp(x, [460, 540, 640, 760], [272, 206, 212, 278])
    dorsal_seam = np_smoothstep(dorsal_arc_y + 24.0, dorsal_arc_y + 6.0, y) * np_smoothstep(455.0, 495.0, x) * np_smoothstep(785.0, 735.0, x)
    # Caudal fin trailing lunate edge around x = 88..162, y = 290..585
    caudal_arc_x = 132.0 - 38.0 * np.abs((y - 436.0) / 145.0) ** 1.3
    caudal_seam = np_smoothstep(caudal_arc_x + 28.0, caudal_arc_x + 8.0, x) * np_smoothstep(275.0, 315.0, y) * np_smoothstep(598.0, 560.0, y)
    white_seam = np.clip(np.maximum(dorsal_seam, caudal_seam), 0.0, 1.0)
    seam_col = np.array([0.93, 0.95, 0.97], dtype=np.float32)
    base = base * (1.0 - white_seam[:, :, None]) + seam_col[None, None, :] * white_seam[:, :, None]

    # Compact bronze-amber iris & obsidian pupil strictly on lateral head (avoid stretching over dorsal midline!)
    ed = np.hypot((x - EYE_X) / 1.0, (y - (EYE_Y + 20.0)) / 0.88)
    iris_m = np_smoothstep(18.0, 13.5, ed)
    pupil_m = np_smoothstep(10.5, 7.5, ed)
    base = base * (1.0 - iris_m[:, :, None]) + np.array([0.46, 0.36, 0.22], dtype=np.float32)[None, None, :] * iris_m[:, :, None]
    base = base * (1.0 - pupil_m[:, :, None]) + np.array([0.015, 0.015, 0.02], dtype=np.float32)[None, None, :] * pupil_m[:, :, None]

    # Pectoral fin island [10..150, 10..180]: dark charcoal rays peppered with white pinpoint spots!
    py, px = np.mgrid[:140, :170].astype(np.float32)
    pang = np.arctan2(py - 70.0, px - 160.0)
    prays = 0.5 + 0.5 * np.sin(pang * 26.0)
    pect_patch = np.array([0.07, 0.075, 0.085], dtype=np.float32)[None, None, :] * (0.8 + 0.3 * prays[:, :, None])
    # Add fine white starlight spots on pectoral fins
    psx = rng.uniform(12.0, 158.0, 65)
    psy = rng.uniform(12.0, 128.0, 65)
    for qx, qy in zip(psx, psy):
        d = np.hypot(px - qx, py - qy)
        dot = np.clip(1.0 - d / 3.4, 0.0, 1.0)
        pect_patch = np.maximum(pect_patch, dot[:, :, None] * 0.88)
    base[10:150, 10:180] = np.clip(pect_patch, 0.0, 1.0)

    # Bristle/tentacle island [20..90, 980..1120]: velvety dark brown-charcoal
    base[20:90, 980:1120] = np.array([0.11, 0.095, 0.09], dtype=np.float32)

    # Normal & ORM at 603x402 (restrained dermal plate micro-relief)
    xs2, ys2 = x[::2, ::2], y[::2, ::2]
    ed2 = np.hypot(xs2 - EYE_X, ys2 - (EYE_Y + 20.0))
    cornea = np_smoothstep(17.0, 10.0, ed2)
    plate_h2 = np.sin((xs2 * 0.055 + 0.6 * np.sin(ys2 * 0.03)) * math.pi) * np.cos((ys2 * 0.065 + 0.4 * np.cos(xs2 * 0.022)) * math.pi) * 0.16
    dy, dx = np.gradient(plate_h2 * (1.0 - cornea))
    normal = np.stack((-dx * 1.1, dy * 1.1, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    # Velvety matte armor (0.64) + glossy cornea (0.07)
    rough = 0.62 * (1.0 - cornea) + 0.07 * cornea
    ao = np.clip(0.94 - 0.10 * np.exp(-((ed2 - 24.0) / 6.0) ** 2) - 0.06 * (0.5 - 0.5 * plate_h2), 0.72, 1.0)
    orm = np.stack((ao, rough, np.zeros_like(rough)), axis=-1)
    return np.clip(base, 0.0, 1.0), normal, orm


def build_starlight_bristlenose() -> dict:
    clear_scene()
    cx = 0.5 * (X_TAIL + X_SNOUT)
    half_len = 0.5 * (X_SNOUT - X_TAIL)

    def station(xv: float) -> float:
        return (cx - xv) / half_len

    def elevation(yv: float) -> float:
        return (CY - yv) / half_len

    spine_y = [-0.52, -0.22, 0.08, 0.36, 0.62, 0.84]

    def spine_weights(y_bl: float) -> dict[str, float]:
        if y_bl <= spine_y[0]:
            return {"spine_0": 1.0}
        for i in range(len(spine_y) - 1):
            y0, y1 = spine_y[i], spine_y[i + 1]
            if y0 <= y_bl <= y1:
                t = (y_bl - y0) / (y1 - y0)
                s = t * t * (3.0 - 2.0 * t)
                return {f"spine_{i}": 1.0 - s, f"spine_{i + 1}": s}
        return {"spine_5": 1.0}

    # Wide, flat dorsoventrally compressed loricariid pleco profile (snout->tail)
    sections_snout = [
        (1114.0, 488.0, 520.0, 0.060),
        (1090.0, 466.0, 526.0, 0.145),
        (1056.0, 438.0, 530.0, 0.220),
        (1012.0, 412.0, 532.0, 0.275),
        (956.0,  388.0, 534.0, 0.312),
        (890.0,  368.0, 536.0, 0.332),
        (816.0,  358.0, 536.0, 0.326),
        (738.0,  360.0, 534.0, 0.296),
        (654.0,  372.0, 528.0, 0.252),
        (566.0,  388.0, 520.0, 0.202),
        (478.0,  404.0, 510.0, 0.152),
        (396.0,  416.0, 498.0, 0.106),
        (324.0,  422.0, 488.0, 0.068),
        (274.0,  424.0, 482.0, 0.036),
    ]
    sections = np.array(sections_snout, dtype=np.float64)[::-1]

    def flank_radius_at(xv: float, yv: float) -> float:
        crown, belly, width = [float(np.interp(xv, sections[:, 0], col)) for col in sections.T[1:]]
        t = clamp((yv - crown) / max(1.0, belly - crown), 0.0, 1.0)
        # Broad flat-bottomed dome (very wide near belly for wood clinging)
        ang = math.acos(clamp(1.0 - 2.0 * t, -0.99, 0.99))
        return width * (math.sin(ang) ** 0.58) * (0.78 + 0.34 * smoothstep(0.35, 0.88, t))

    rgb, normal, orm = build_procedural_textures()
    tex_dir = BLEND_DIR / f"{SPECIES_ID}-textures"
    tex_dir.mkdir(parents=True, exist_ok=True)
    bake = bpy.data.images.new(f"{SPECIES_ID}_Color", width=W, height=H, float_buffer=True)
    out_rgba = np.ones((H, W, 4), dtype=np.float32)
    out_rgba[:, :, :3] = rgb
    bake.pixels.foreach_set(out_rgba[::-1].ravel())
    bake.scale(1024, 683)
    px1024 = np.empty(1024 * 683 * 4, dtype=np.float32)
    bake.pixels.foreach_get(px1024)
    bpy.data.images.remove(bake)
    base_path = tex_dir / f"{SPECIES_ID}-basecolor.png"
    norm_path = tex_dir / f"{SPECIES_ID}-normal.png"
    orm_path = tex_dir / f"{SPECIES_ID}-orm.png"
    write_png(base_path, px1024.reshape(683, 1024, 4)[::-1, :, :3])
    write_png(norm_path, 0.5 * normal + 0.5)
    write_png(orm_path, orm)

    verts, tris, uvs, weights, mat_idx = [], [], [], [], []

    def point(xv: float, yv: float, lateral: float, skin=None, uv=None) -> int:
        u, v = uv if uv is not None else (xv, yv)
        verts.append((lateral, station(xv), elevation(yv)))
        uvs.append((clamp(u / W, 0.002, 0.998), clamp(1.0 - v / H, 0.002, 0.998)))
        weights.append(skin if skin is not None else spine_weights(station(xv)))
        return len(verts) - 1

    def join(a: list[int], b: list[int], material: int = 0) -> None:
        for p, q, r, s in zip(a, a[1:], b[1:], b):
            for tri in ((p, q, r), (p, r, s)):
                if len(set(tri)) == 3:
                    tris.append(tri)
                    mat_idx.append(material)

    xs = [1114.0, 1102.0, 1084.0, 1060.0, 1032.0, 1000.0, 968.0, 948.0, 936.0, 922.0, 898.0,
          862.0, 816.0, 770.0, 720.0, 670.0, 616.0, 566.0, 518.0, 470.0, 424.0, 382.0, 344.0, 306.0, 274.0]
    steps = 30
    midline: dict[tuple[float, bool], int] = {}
    for side, suffix in ((1, "L"), (-1, "R")):
        prev = None
        for xv in xs:
            crown, belly, _ = [float(np.interp(xv, sections[:, 0], col)) for col in sections.T[1:]]
            row = []
            for i in range(steps + 1):
                if (i == 0 or i == steps) and side == -1:
                    row.append(midline[xv, i == steps])
                    continue
                f = i / steps
                ang = math.pi * f
                yv = crown + (belly - crown) * (0.5 - 0.5 * math.cos(ang))
                uv_y = crown + (belly - crown) * f
                r = flank_radius_at(xv, yv)
                eye = math.hypot((xv - EYE_X) / 22.0, (yv - EYE_Y) / 22.0)
                r += 0.015 * math.exp(-2.4 * eye ** 2)
                skin = spine_weights(station(xv))
                if xv > 1000.0 and f > 0.78:
                    jw = smoothstep(1000.0, 1070.0, xv) * smoothstep(0.78, 0.94, f)
                    skin = {"spine_0": 1.0 - jw, "jaw": jw}
                if 830.0 < xv < 910.0 and 410.0 < yv < 520.0:
                    gw = smoothstep(830.0, 855.0, xv) * smoothstep(910.0, 882.0, xv)
                    if gw > 0.02:
                        skin = {"spine_0": 1.0 - gw, f"operculum_{suffix}": gw}
                idx = point(xv, yv, side * r, skin, (xv, uv_y))
                if i == 0 or i == steps:
                    midline[xv, i == steps] = idx
                row.append(idx)
            if prev:
                join(prev, row)
            else:
                nose_row = row
            prev = row
        if side == 1:
            far_nose, far_tail = nose_row, prev
        else:
            join(far_nose, nose_row)
            join(far_tail, prev)

    # Iconic male Ancistrus branched snout bristles (14 curved sensory tentacles along anterior snout arch!)
    bristle_specs = [
        (1110.0, 492.0, 0.00, 32.0, -28.0, 0.00, 0.010),
        (1106.0, 488.0, 0.055, 28.0, -26.0, 0.035, 0.009),
        (1096.0, 478.0, 0.110, 24.0, -28.0, 0.055, 0.009),
        (1080.0, 468.0, 0.165, 18.0, -24.0, 0.062, 0.008),
        (1062.0, 460.0, 0.212, 12.0, -20.0, 0.055, 0.007),
        (1088.0, 466.0, 0.042, 18.0, -34.0, 0.022, 0.008),
        (1066.0, 450.0, 0.088, 12.0, -30.0, 0.036, 0.008),
    ]
    for side in (1, -1):
        for bx0, by0, br0, dx, dy, dr, thick in bristle_specs:
            if side == -1 and br0 == 0.0:
                continue
            rings = []
            for k in range(6):
                t = k / 5.0
                px = bx0 + dx * t
                py = by0 + dy * (t ** 1.1)
                pr = br0 + dr * t
                rad = thick * (1.0 - 0.72 * t)
                ring = []
                for s_i in range(5):
                    a = 2.0 * math.pi * s_i / 5.0
                    ring.append(point(px + math.cos(a) * rad * 160.0, py + math.sin(a) * rad * 160.0, side * (pr + math.cos(a) * rad), {"spine_0": 1.0}, (1040.0, 52.0)))
                ring.append(ring[0])
                if rings:
                    join(rings[-1], ring)
                rings.append(ring)

    def emit_fin(root, edge, thickness, base_fn, paired=False, paddle=False, ripple_amp=0.0016):
        for side, suffix in (((1, "L"), (-1, "R")) if paired else ((1, "L"),)):
            mat_i = 1 if paddle else 0
            surfaces = []
            for face in (1, -1):
                grid = []
                for i in range(7):
                    f = i / 6.0
                    row = []
                    for j, ((x0, y0), (x1, y1)) in enumerate(zip(root, edge)):
                        xv = x0 + f * (x1 - x0)
                        yv = y0 + f * (y1 - y0)
                        rip = ripple_amp * math.sin(j * 2.6) * math.sin(math.pi * f)
                        lat = base_fn(f, j) + face * thickness * (1.0 - 0.84 * f) + rip
                        uv = (xv, yv)
                        skin = None
                        if paddle:
                            uv = (10.0 + (xv - 540.0) * 0.55, 10.0 + (yv - 460.0) * 0.85)
                            bend = smoothstep(0.0, 0.55, f)
                            skin = {k: (1.0 - bend) * w for k, w in spine_weights(station(x0)).items()}
                            skin[f"pectoral_{suffix}"] = bend
                        row.append(point(xv, yv, side * lat, skin, uv))
                    if grid:
                        join(grid[-1], row, mat_i)
                    grid.append(row)
                surfaces.append(grid)
            for a, b in (surfaces, [list(zip(*g)) for g in surfaces]):
                for i in (0, -1):
                    join(a[i], b[i], mat_i)

    # Smooth rounded fan dorsal fin with luminous white seam
    dorsal_edge = [
        (780, 356), (768, 320), (754, 286), (736, 256), (714, 232), (690, 216),
        (664, 208), (636, 204), (608, 205), (580, 210), (552, 219), (526, 234),
        (504, 258), (486, 294), (474, 340), (464, 398),
    ]
    dorsal_root = [(776 - 20.8 * i, float(np.interp(776 - 20.8 * i, sections[:, 0], sections[:, 1])) + 14.0) for i in range(len(dorsal_edge))]
    emit_fin(dorsal_root, dorsal_edge, 0.0070, lambda f, j: 0.0)

    # Small adipose fin
    adip_edge = [(392, 412), (356, 378), (322, 390), (312, 422)]
    adip_root = [(390 - 26.0 * i, float(np.interp(390 - 26.0 * i, sections[:, 0], sections[:, 1])) + 10.0) for i in range(len(adip_edge))]
    emit_fin(adip_root, adip_edge, 0.0052, lambda f, j: 0.0, ripple_amp=0.0005)

    # Anal fin
    anal_edge = [(460, 514), (424, 574), (384, 574), (366, 510)]
    anal_root = [(458 - 28.0 * i, float(np.interp(458 - 28.0 * i, sections[:, 0], sections[:, 2])) - 10.0) for i in range(len(anal_edge))]
    emit_fin(anal_root, anal_edge, 0.0056, lambda f, j: 0.0)

    # Concave lunate caudal fin with luminous white trailing seam
    caudal_edge = [
        (280, 424), (222, 366), (146, 312), (94, 292), (108, 352), (126, 414),
        (130, 456), (118, 512), (96, 582), (154, 566), (226, 520), (280, 482),
    ]
    caudal_root = [(276.0, 426.0 + 54.0 * i / (len(caudal_edge) - 1)) for i in range(len(caudal_edge))]
    emit_fin(caudal_root, caudal_edge, 0.0062, lambda f, j: 0.0)

    # Wide horizontal benthic pelvic wings (paired)
    pelv_edge = [(678, 530), (620, 558), (546, 562), (508, 542), (534, 522)]
    pelv_root = [(676 - 30.0 * i, 526.0) for i in range(len(pelv_edge))]
    emit_fin(pelv_root, pelv_edge, 0.0056, lambda f, j: 0.14 + 0.24 * f, paired=True)

    # Wide wing-like benthic pectoral fins (paired, Material Slot 1)
    pect_edge = [(848, 512), (776, 512), (696, 524), (628, 544), (624, 570), (684, 584), (766, 574), (838, 548)]
    pect_root = [(850.0 - 2.0 * i, 512.0 + 4.0 * i) for i in range(len(pect_edge))]
    pect_r0 = [flank_radius_at(rx, ry) - 0.006 for (rx, ry) in pect_root]
    emit_fin(pect_root, pect_edge, 0.0052, lambda f, j: pect_r0[j] + 0.025 * math.sqrt(max(0.0, f)) + 0.28 * (f ** 1.02), paired=True, paddle=True)

    mesh = bpy.data.meshes.new(f"{SPECIES_ID}_Geo")
    mesh.from_pydata(verts, [], tris)
    mesh.update()
    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer
    for pi, poly in enumerate(mesh.polygons):
        poly.use_smooth = True
        poly.material_index = mat_idx[pi]
        for li in poly.loop_indices:
            uv_layer.data[li].uv = uvs[mesh.loops[li].vertex_index]
    mesh.update()

    mesh_obj = bpy.data.objects.new(f"{SPECIES_ID}_Mesh", mesh)
    bpy.context.scene.collection.objects.link(mesh_obj)
    bpy.context.view_layer.objects.active = mesh_obj
    mesh_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh_obj.select_set(False)
    mesh.update()

    img_b = bpy.data.images.load(str(base_path), check_existing=False)
    img_n = bpy.data.images.load(str(norm_path), check_existing=False)
    img_o = bpy.data.images.load(str(orm_path), check_existing=False)
    img_b.colorspace_settings.name = "sRGB"
    img_n.colorspace_settings.name = "Non-Color"
    img_o.colorspace_settings.name = "Non-Color"
    for img in (img_b, img_n, img_o):
        img.pack()

    def make_mat(name: str, blend: bool):
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.use_backface_culling = False
        nt = mat.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        tb, tn, to = (nt.nodes.new("ShaderNodeTexImage") for _ in range(3))
        tb.image, tn.image, to.image = img_b, img_n, img_o
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.85
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Alpha"].default_value = 0.90 if blend else 1.0
        if blend and hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
        nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(to.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        return mat

    mesh.materials.append(make_mat(f"{SPECIES_ID}_Mat", False))
    mesh.materials.append(make_mat(f"{SPECIES_ID}_pectoral_fin_Mat", True))

    arm_data = bpy.data.armatures.new(f"{SPECIES_ID}_Armature")
    arm_obj = bpy.data.objects.new(f"{SPECIES_ID}_Root", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    tails = spine_y[1:] + [1.02]
    ebs = {}
    for i, name in enumerate(SPINE_NAMES):
        eb = arm_data.edit_bones.new(name)
        eb.head = (0.0, spine_y[i], 0.0)
        eb.tail = (0.0, tails[i], 0.0)
        if i > 0:
            eb.parent = ebs[SPINE_NAMES[i - 1]]
        ebs[name] = eb
    prx = flank_radius_at(848.0, 524.0)
    pry, prz = station(848.0), elevation(524.0)
    for name, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * prx, pry, prz)
        eb.tail = (side * (prx + 0.22), pry + 0.26, prz - 0.02)
        eb.align_roll(Vector((0, 0, 1)))
        eb.parent = ebs["spine_1"]
        ebs[name] = eb
    eb_j = arm_data.edit_bones.new("jaw")
    eb_j.head = (0.0, station(1040.0), elevation(530.0))
    eb_j.tail = (0.0, -0.96, elevation(534.0))
    eb_j.align_roll(Vector((0, 0, 1)))
    eb_j.parent = ebs["spine_0"]
    ebs["jaw"] = eb_j
    ox, oy, oz = flank_radius_at(870.0, 460.0) * 0.9, station(870.0), elevation(460.0)
    for name, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
        eb = arm_data.edit_bones.new(name)
        eb.head = (side * ox, oy, oz)
        eb.tail = (side * (ox + 0.01), oy + 0.14, oz)
        eb.align_roll(Vector((0, 0, 1)))
        eb.parent = ebs["spine_0"]
        ebs[name] = eb
    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in JOINT_NAMES}
    for vi, wd in enumerate(weights):
        tot = sum(wd.values()) or 1.0
        for bn, w in wd.items():
            if w > 1e-5:
                vgs[bn].add([vi], w / tot, "REPLACE")

    def world_axis_quat(bn: str, axis: Vector, ang: float) -> Quaternion:
        rq = arm_obj.data.bones[bn].matrix_local.to_quaternion()
        return Quaternion((rq.inverted() @ axis.normalized()).normalized(), ang)

    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
    act = bpy.data.actions.new(name="starlight_bristlenose_swim")
    act.use_fake_user = True
    arm_obj.animation_data.action = act

    amps = [-0.4, 0.7, 2.4, 6.6, 13.5, 20.5]
    lags = [1.4, 0.4, 1.0, 1.65, 2.3, 3.0]
    for frame in range(SWIM_FRAMES + 1):
        ph = 2.0 * math.pi * (frame / SWIM_FRAMES)
        cum = [math.radians(a) * math.sin(2.0 * ph - l) for a, l in zip(amps, lags)]
        rels = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, 6)]
        for i, bn in enumerate(SPINE_NAMES):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), rels[i])
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        for bn, side in (("pectoral_L", 1.0), ("pectoral_R", -1.0)):
            sweep = math.radians(6.0 + 12.0 * (0.5 - 0.5 * math.cos(2.0 * ph)))
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), -side * sweep)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        pb_j = arm_obj.pose.bones["jaw"]
        pb_j.rotation_quaternion = world_axis_quat("jaw", Vector((1, 0, 0)), math.radians(2.2) * (0.5 - 0.5 * math.cos(2.0 * ph)))
        pb_j.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        op_r = math.radians(2.2) * (0.5 - 0.5 * math.cos(2.0 * ph - math.pi * 0.5))
        for bn, side in (("operculum_L", 1.0), ("operculum_R", -1.0)):
            pb = arm_obj.pose.bones[bn]
            pb.rotation_quaternion = world_axis_quat(bn, Vector((0, 0, 1)), -side * op_r)
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = SWIM_FRAMES
    bpy.context.scene.frame_set(0)

    dummy_spec = StudioFishSpec(
        species_id=SPECIES_ID,
        display_name="Starlight Bristlenose",
        scientific_name="Ancistrus dolichopterus",
        builder_file=Path(__file__),
        profile_path=base_path,
        profile_source_url="https://github.com/ryantrappy/aquarium-homepage/blob/main/src/rendering/modeling/build_fish_starlight_bristlenose.py",
        scratch_dir=SCRATCH_DIR,
        swim_clip_name="starlight_bristlenose_swim",
        attribution="Original $0 procedural sculpted, rigged, and animated Starlight bristlenose catfish (Ancistrus dolichopterus L183) authored in Blender 5.2.3 LTS for AQ-211.",
        x_tail=X_TAIL,
        x_snout=X_SNOUT,
        y_min_ref=206.0,
        y_max_ref=584.0,
        cy=CY,
        eye_x=EYE_X,
        eye_y=EYE_Y,
        pect_alpha=0.90,
        normal_strength=0.85,
    )

    with tempfile.TemporaryDirectory() as tmp:
        tmp_glb = Path(tmp) / "swim.glb"
        for o in bpy.context.selected_objects:
            o.select_set(False)
        arm_obj.select_set(True)
        mesh_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.export_scene.gltf(
            filepath=str(tmp_glb),
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_skins=True,
            export_animations=True,
            export_animation_mode="ACTIVE_ACTIONS",
            export_materials="EXPORT",
            export_image_format="AUTO",
        )
        recipe = f"blender --background --python {Path(__file__).relative_to(REPO_ROOT)}"
        glb_meta = _repack_canonical_glb(
            dummy_spec,
            tmp_glb,
            [FRESHWATER_ASSETS_DIR / f"{SPECIES_ID}.glb", OVERRIDES_DIR / f"{SPECIES_ID}.glb"],
            base_path,
            norm_path,
            orm_path,
            recipe,
        )

    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_FRESHWATER_DIR.mkdir(parents=True, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 8
    sc.cycles.use_denoising = True
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 4
    wd = bpy.data.worlds.new(f"{SPECIES_ID}_World")
    sc.world = wd
    wd.use_nodes = True
    bg = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.09, 0.05, 0.02, 1.0)
    bg.inputs[1].default_value = 0.85
    for name, off, en, sz, col in (
        ("Key", (-2.6, -1.2, 2.2), 52.0, 2.6, (1.0, 0.96, 0.88)),
        ("Fill", (-2.4, 1.3, 0.4), 28.0, 2.8, (0.95, 0.86, 0.72)),
        ("Rim", (0.8, 2.0, 2.0), 26.0, 2.2, (1.0, 0.92, 0.80)),
    ):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy, ld.size, ld.color = en, sz, col
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = Vector(off)
        lo.rotation_euler = (-lo.location).to_track_quat("-Z", "Y").to_euler()
    cd = bpy.data.cameras.new("Cam")
    cd.lens = 52.0
    cam = bpy.data.objects.new("Cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    cam.location = Vector((-3.2, -0.55, 1.15))
    cam.rotation_euler = (Vector((0, 0, -0.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x, sc.render.resolution_y = 900, 600
    sc.render.film_transparent = False
    prof_png = SCRATCH_DIR / f"{SPECIES_ID}-profile.png"
    sc.render.filepath = str(prof_png)
    bpy.ops.render.render(write_still=True)

    thumb_png = SCRATCH_DIR / f"{SPECIES_ID}-thumbnail.png"
    arm_obj.data.pose_position = "REST"
    cam.location = Vector((-3.4, -0.1, 0.55))
    cam.rotation_euler = (Vector((0, 0, -0.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 2.45
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.film_transparent = True
    sc.render.filepath = str(thumb_png)
    bpy.ops.render.render(write_still=True)
    arm_obj.data.pose_position = "POSE"

    webp_path = PUBLIC_FRESHWATER_DIR / f"{SPECIES_ID}.webp"
    cwebp = shutil.which("cwebp") or "/opt/homebrew/bin/cwebp"
    subprocess.run([cwebp, "-resize", "600", "400", "-q", "90", "-alpha_q", "100", "-m", "6", "-metadata", "none", str(thumb_png), "-o", str(webp_path)], check=True)
    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)

    for img in bpy.data.images:
        if img.packed_file:
            try:
                img.filepath = "//" + str(Path(img.filepath).relative_to(BLEND_DIR))
            except ValueError:
                pass
    BLEND_DIR.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / f"{SPECIES_ID}.blend"), compress=False)

    insp = {
        "extras": {"reefAsset": glb_meta["reefAsset"]},
        "rootTransform": {"translation": [0, 0, 0], "rotation": [0, 0, 0, 1], "scale": [1, 1, 1]},
        "boundsM": {"min": [round(x, 6) for x in glb_meta["boundsMin"]], "max": [round(x, 6) for x in glb_meta["boundsMax"]]},
        "primitives": [{"id": f"{SPECIES_ID.replace('-', '_')}_body", "role": "fish", "vertexCount": glb_meta["vertices"]}],
    }
    OVERRIDES_DIR.mkdir(parents=True, exist_ok=True)
    (OVERRIDES_DIR / f"fish-{SPECIES_ID}-inspection.json").write_text(json.dumps(insp, indent=2) + "\n", encoding="utf-8")
    print(f"PROCEDURAL_FISH_BUILT:{SPECIES_ID} " + json.dumps({"glb": glb_meta, "webp": str(webp_path)}, indent=2), flush=True)
    return glb_meta


if __name__ == "__main__":
    build_starlight_bristlenose()
