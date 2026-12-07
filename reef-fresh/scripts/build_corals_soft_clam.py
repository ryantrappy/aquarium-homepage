"""Build all 5 Zoanthid colonies and hero fluted/scuted Tridacna clam with photo PBR maps."""

from __future__ import annotations

import os
import sys
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

sys.path.insert(0, os.path.dirname(__file__))
import common


def _add_zoanthid_polyp(
    bm: bmesh.types.BMesh,
    center: Vector,
    normal: Vector,
    radius: float,
    stalk_h: float,
    morph_id: float,
    polyp_rand: float,
    zone_list: list[float],
    morph_list: list[float],
    rand_list: list[float],
    n_tent: int = 20,
) -> None:
    n = normal.normalized()
    ref = Vector((0.0, 1.0, 0.0)) if abs(n.y) < 0.85 else Vector((1.0, 0.0, 0.0))
    u_ax = ref.cross(n).normalized()
    v_ax = n.cross(u_ax).normalized()

    # Plump, fleshy cupped button-polyp profile (thicker cushioned oral disc, smooth rolled lip!)
    sides = 18
    ring_defs = [
        (-0.014, radius * 0.62, 0.00),
        (stalk_h * 0.58, radius * 0.56, 0.04),
        (stalk_h * 0.96, radius * 0.86, 0.22),
        (stalk_h + 0.004, radius * 0.78, 0.36),
        (stalk_h + 0.001, radius * 0.54, 0.52),
        (stalk_h - 0.003, radius * 0.28, 0.74),
        (stalk_h + 0.003, radius * 0.10, 0.96),
    ]

    rings = []
    for z_off, rad, zone in ring_defs:
        ring = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            p = center + n * z_off + (u_ax * math.cos(ang) + v_ax * math.sin(ang)) * rad
            ring.append(bm.verts.new(p))
            zone_list.append(zone)
            morph_list.append(morph_id)
            rand_list.append(polyp_rand)
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    v_mouth = bm.verts.new(center + n * (stalk_h + 0.005))
    zone_list.append(1.0)
    morph_list.append(morph_id)
    rand_list.append(polyp_rand)
    for s in range(sides):
        sn = (s + 1) % sides
        bm.faces.new((rings[-1][s], rings[-1][sn], v_mouth))

    # Shorter, plush, gently upward-curling fleshy marginal lashes (kills spiky starburst needles!)
    n_lashes = 26
    for t in range(n_lashes):
        ang = (2.0 * math.pi * t) / n_lashes + 0.05 * math.sin(t * 2.7 + polyp_rand * 12.0)
        rad_dir = (u_ax * math.cos(ang) + v_ax * math.sin(ang)).normalized()
        tan_dir = n.cross(rad_dir).normalized()
        len_jit = 0.85 + 0.28 * (0.5 + 0.5 * math.sin(t * 4.3 + polyp_rand * 25.0))
        curl_z = 0.002 + 0.003 * math.cos(t * 3.1 + polyp_rand * 19.0)

        p0 = center + n * (stalk_h - 0.001) + rad_dir * (radius * 0.74)
        p1 = center + n * (stalk_h + 0.002 + curl_z * 0.5) + rad_dir * (radius * (0.89 + 0.04 * len_jit))
        p2 = center + n * (stalk_h + 0.001 + curl_z) + rad_dir * (radius * (0.95 + 0.10 * len_jit))
        w0 = radius * 0.095
        w1 = radius * 0.074
        w2 = radius * 0.044

        v_b0 = bm.verts.new(p0 - tan_dir * w0)
        v_b1 = bm.verts.new(p0 + tan_dir * w0)
        v_b2 = bm.verts.new(p0 + n * (w0 * 0.95))

        v_m0 = bm.verts.new(p1 - tan_dir * w1)
        v_m1 = bm.verts.new(p1 + tan_dir * w1)
        v_m2 = bm.verts.new(p1 + n * (w1 * 0.95))

        v_t0 = bm.verts.new(p2 - tan_dir * w2)
        v_t1 = bm.verts.new(p2 + tan_dir * w2)
        v_t2 = bm.verts.new(p2 + n * (w2 * 0.80))

        for _ in range(9):
            zone_list.append(0.15)
            morph_list.append(morph_id)
            rand_list.append(polyp_rand)

        bm.faces.new((v_b0, v_b1, v_m1, v_m0))
        bm.faces.new((v_b1, v_b2, v_m2, v_m1))
        bm.faces.new((v_b2, v_b0, v_m0, v_m2))
        bm.faces.new((v_m0, v_m1, v_t1, v_t0))
        bm.faces.new((v_m1, v_m2, v_t2, v_t1))
        bm.faces.new((v_m2, v_m0, v_t0, v_t2))
        bm.faces.new((v_t0, v_t1, v_t2))


def _create_zoanthid_material(
    name: str,
    skirt_col: tuple[float, float, float, float],
    ring_col: tuple[float, float, float, float],
    disc_col: tuple[float, float, float, float],
    mouth_col: tuple[float, float, float, float],
    alt_disc_col: tuple[float, float, float, float] | None = None,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    attr_z = nodes.new("ShaderNodeAttribute")
    attr_z.attribute_name = "zoa_zone"

    # Perturb zoa_zone with 3D organic micro-noise so ring/disc edges look fleshy & dappled (ZERO vector cartoon bullseyes!)
    tc_z = nodes.new("ShaderNodeTexCoord")
    n_zbreak = nodes.new("ShaderNodeTexNoise")
    n_zbreak.inputs["Scale"].default_value = 140.0
    n_zbreak.inputs["Detail"].default_value = 6.0
    links.new(tc_z.outputs["Object"], n_zbreak.inputs["Vector"])
    z_jit = nodes.new("ShaderNodeMapRange")
    z_jit.inputs["From Min"].default_value = 0.0
    z_jit.inputs["From Max"].default_value = 1.0
    z_jit.inputs["To Min"].default_value = -0.055
    z_jit.inputs["To Max"].default_value = 0.055
    links.new(n_zbreak.outputs["Fac"], z_jit.inputs["Value"])
    z_pert = nodes.new("ShaderNodeMath")
    z_pert.operation = "ADD"
    z_pert.use_clamp = True
    links.new(attr_z.outputs["Fac"], z_pert.inputs[0])
    links.new(z_jit.outputs["Result"], z_pert.inputs[1])

    ramp = common.add_color_ramp(
        nodes,
        [
            (0.00, (0.12, 0.07, 0.14, 1.0)),
            (0.15, skirt_col),
            (0.45, ring_col),
            (0.68, disc_col),
            (0.95, mouth_col),
        ],
    )
    links.new(z_pert.outputs["Value"], ramp.inputs["Fac"])

    if alt_disc_col is not None:
        attr_m = nodes.new("ShaderNodeAttribute")
        attr_m.attribute_name = "zoa_morph"
        ramp2 = common.add_color_ramp(
            nodes,
            [
                (0.00, (0.12, 0.07, 0.14, 1.0)),
                (0.15, (0.34, 0.06, 0.045, 1.0)),
                (0.45, ring_col),
                (0.68, alt_disc_col),
                (0.95, mouth_col),
            ],
        )
        links.new(z_pert.outputs["Value"], ramp2.inputs["Fac"])
        mix_m = common.mix_color(nodes, links, attr_m.outputs["Fac"], ramp.outputs["Color"], ramp2.outputs["Color"])
        col_out = mix_m.outputs[2]
    else:
        col_out = ramp.outputs["Color"]

    # True per-polyp hue/value/saturation variation (constant per polyp via polyp_rand attribute -> kills cloned-icon look!)
    attr_pr = nodes.new("ShaderNodeAttribute")
    attr_pr.attribute_name = "polyp_rand"

    val_map = nodes.new("ShaderNodeMapRange")
    val_map.clamp = True
    val_map.inputs["From Min"].default_value = 0.0
    val_map.inputs["From Max"].default_value = 1.0
    val_map.inputs["To Min"].default_value = 0.62
    val_map.inputs["To Max"].default_value = 1.08
    links.new(attr_pr.outputs["Fac"], val_map.inputs["Value"])

    hue_map = nodes.new("ShaderNodeMapRange")
    hue_map.clamp = True
    hue_map.inputs["From Min"].default_value = 0.0
    hue_map.inputs["From Max"].default_value = 1.0
    hue_map.inputs["To Min"].default_value = 0.468
    hue_map.inputs["To Max"].default_value = 0.532
    links.new(attr_pr.outputs["Fac"], hue_map.inputs["Value"])

    sat_map = nodes.new("ShaderNodeMapRange")
    sat_map.clamp = True
    sat_map.inputs["From Min"].default_value = 0.0
    sat_map.inputs["From Max"].default_value = 1.0
    sat_map.inputs["To Min"].default_value = 0.86
    sat_map.inputs["To Max"].default_value = 1.14
    links.new(attr_pr.outputs["Fac"], sat_map.inputs["Value"])

    hsv_z = nodes.new("ShaderNodeHueSaturation")
    links.new(hue_map.outputs["Result"], hsv_z.inputs["Hue"])
    links.new(sat_map.outputs["Result"], hsv_z.inputs["Saturation"])
    links.new(val_map.outputs["Result"], hsv_z.inputs["Value"])
    links.new(col_out, hsv_z.inputs["Color"])

    # Heavy AO rooting outer stalks darkly into fleshy coenenchyme mat on the rock!
    ao_z = nodes.new("ShaderNodeAmbientOcclusion")
    ao_z.samples = 14
    ao_z.inputs["Distance"].default_value = 0.065
    ao_zramp = common.add_color_ramp(nodes, [(0.16, (0.10, 0.05, 0.09, 1.0)), (0.82, (1.0, 1.0, 1.0, 1.0))])
    links.new(ao_z.outputs["AO"], ao_zramp.inputs["Fac"])
    mix_zao = common.mix_color(nodes, links, 0.90, hsv_z.outputs["Color"], ao_zramp.outputs["Color"], blend_type="MULTIPLY")
    links.new(mix_zao.outputs[2], bsdf.inputs["Base Color"])

    # Modest SSS (stops thin skirts from blowing out pale cream-yellow!) + organic fleshy micro-bump!
    common.set_input(bsdf, "IOR", 1.10)
    common.set_input(bsdf, "Roughness", 0.46)
    common.set_input(bsdf, "Specular IOR Level", 0.14)
    common.set_input(bsdf, "Subsurface Weight", 0.28)
    common.set_input(bsdf, "Subsurface Scale", 0.006)
    common.set_input(bsdf, "Coat Weight", 0.0)
    common.set_input(bsdf, "Coat Roughness", 0.5)

    n_zbmp = nodes.new("ShaderNodeTexNoise")
    n_zbmp.inputs["Scale"].default_value = 220.0
    n_zbmp.inputs["Detail"].default_value = 7.0
    links.new(tc_z.outputs["Object"], n_zbmp.inputs["Vector"])
    zbmp = nodes.new("ShaderNodeBump")
    zbmp.inputs["Strength"].default_value = 0.28
    zbmp.inputs["Distance"].default_value = 0.002
    links.new(n_zbmp.outputs["Fac"], zbmp.inputs["Height"])
    links.new(zbmp.outputs["Normal"], bsdf.inputs["Normal"])

    emit_ramp = common.add_color_ramp(
        nodes,
        [
            (0.05, (0.0, 0.0, 0.0, 1.0)),
            (0.16, (skirt_col[0] * 0.08, skirt_col[1] * 0.08, skirt_col[2] * 0.08, 1.0)),
            (0.45, (0.0, 0.0, 0.0, 1.0)),
            (0.68, (disc_col[0] * 0.16, disc_col[1] * 0.16, disc_col[2] * 0.16, 1.0)),
            (0.96, (mouth_col[0] * 0.18, mouth_col[1] * 0.18, mouth_col[2] * 0.18, 1.0)),
        ],
    )
    links.new(z_pert.outputs["Value"], emit_ramp.inputs["Fac"])
    if "Emission Color" in bsdf.inputs:
        links.new(emit_ramp.outputs["Color"], bsdf.inputs["Emission Color"])
        common.set_input(bsdf, "Emission Strength", 0.03)

    return mat


def build_zoanthid_colony(
    name: str,
    rock_obj: bpy.types.Object,
    center_xyz: tuple[float, float, float],
    spread_x: float,
    spread_y: float,
    n_polyps: int,
    polyp_rad: float,
    seed: int,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    mixed_morph: bool = False,
    ray_from_above: bool = True,
    stalk_scale: float = 1.0,
    max_drop_z: float = 0.14,
    dome_height: float = 0.0,
    max_z: float | None = None,
    forward_cant: float = 0.50,
) -> bpy.types.Object:
    r = common.rng(seed)
    bm = bmesh.new()
    zones: list[float] = []
    morphs: list[float] = []
    prands: list[float] = []

    center_loc, _ = common.surface_snap_point(
        rock_obj, center_xyz[0], center_xyz[1], center_xyz[2], ray_from_above=ray_from_above
    )
    # No bulky coenenchyme sphere blob (polyps pack densely directly onto contoured live rock!)
    placed: list[Vector] = []
    # Dense natural reef-carpet packing (0.92 * radius) with zero bare rock gaps!
    min_dist = polyp_rad * 0.92
    attempts = 0
    while len(placed) < n_polyps and attempts < n_polyps * 46:
        attempts += 1
        ang = r.uniform(0, 2 * math.pi)
        rad_f = math.sqrt(r.random())
        tx = center_xyz[0] + math.cos(ang) * rad_f * spread_x
        if ray_from_above:
            ty = center_xyz[1] + math.sin(ang) * rad_f * spread_y
            tz = center_xyz[2]
        else:
            ty = center_xyz[1]
            tz = center_xyz[2] + math.sin(ang) * rad_f * spread_y
        loc, norm = common.surface_snap_point(rock_obj, tx, ty, tz, ray_from_above=ray_from_above)
        if ray_from_above and (loc.z < center_loc.z - max_drop_z or norm.z < 0.30):
            continue
        if max_z is not None and loc.z > max_z:
            continue
        if not ray_from_above and (loc - center_loc).length > max(spread_x, spread_y) * 1.45:
            continue
        # Bend perimeter polyps gently inward so zero outer stalks protrude off rock edges!
        inward_bias = Vector((center_loc.x - loc.x, center_loc.y - loc.y, 0.0))
        if inward_bias.length > 1e-4:
            inward_bias.normalize()
        cam_bias = Vector((0.0, -forward_cant, max(0.35, 1.0 - forward_cant * 0.55))).normalized()
        tilt_norm = (norm * 0.42 + cam_bias * 0.58 + inward_bias * (0.24 * rad_f)).normalized()

        if any((loc - p).length < min_dist for p in placed):
            continue
        placed.append(loc)
        morph_id = 1.0 if (mixed_morph and r.random() < 0.48) else 0.0
        # Domed cushion height achieved purely through denser taller central polyps (ZERO protruding bald sphere!)
        crown_boost = 1.0 + (stalk_scale - 1.0) * (1.0 - 0.65 * (rad_f ** 1.4))
        _add_zoanthid_polyp(
            bm,
            center=loc + tilt_norm * 0.005,
            normal=tilt_norm,
            radius=polyp_rad * r.uniform(0.80, 1.22),
            stalk_h=r.uniform(0.013, 0.022) * crown_boost + dome_height * max(0.0, 1.0 - rad_f ** 1.6),
            morph_id=morph_id,
            polyp_rand=float(r.random()),
            zone_list=zones,
            morph_list=morphs,
            rand_list=prands,
            n_tent=28,
        )

    zoa = common.create_mesh_object(name, bm, col)
    mesh = zoa.data
    az = mesh.attributes.new(name="zoa_zone", type="FLOAT", domain="POINT")
    az.data.foreach_set("value", np.array(zones, dtype=np.float32))
    am = mesh.attributes.new(name="zoa_morph", type="FLOAT", domain="POINT")
    am.data.foreach_set("value", np.array(morphs, dtype=np.float32))
    ap = mesh.attributes.new(name="polyp_rand", type="FLOAT", domain="POINT")
    ap.data.foreach_set("value", np.array(prands, dtype=np.float32))
    zoa.data.materials.clear()
    zoa.data.materials.append(mat)
    return zoa


def _load_gray_height_array(path: str) -> np.ndarray | None:
    """Load grayscale PNG as top-down float32 [0, 1] array (row 0 = v=1 top, row H-1 = v=0 bottom)."""
    if not os.path.exists(path):
        return None
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = np.flipud(buf.reshape((h, w, 4)))[..., 0].copy()
    bpy.data.images.remove(img)
    return arr


def _sample_height_bilinear(arr: np.ndarray, u: float, v: float, wrap_u: bool = True) -> float:
    """Bilinear sample where u in [0,1] wraps horizontally and v=0 is bottom (row H-1), v=1 is top (row 0)."""
    h, w = arr.shape
    uu = (u % 1.0) if wrap_u else max(0.0, min(1.0, u))
    vv = max(0.0, min(1.0, v))
    fx = uu * (w if wrap_u else (w - 1))
    fy = (1.0 - vv) * (h - 1)
    x0 = int(math.floor(fx)) % w if wrap_u else min(w - 1, max(0, int(math.floor(fx))))
    x1 = (x0 + 1) % w if wrap_u else min(w - 1, x0 + 1)
    y0 = min(h - 1, max(0, int(math.floor(fy))))
    y1 = min(h - 1, y0 + 1)
    tx = fx - math.floor(fx)
    ty = fy - y0
    v00 = float(arr[y0, x0])
    v10 = float(arr[y0, x1])
    v01 = float(arr[y1, x0])
    v11 = float(arr[y1, x1])
    return (v00 * (1.0 - tx) + v10 * tx) * (1.0 - ty) + (v01 * (1.0 - tx) + v11 * tx) * ty


def build_tridacna_clam(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Photorealistic Tridacna maxima clam with 5-flute stepped papery scuted shell, plump draped velvet mantle,
    isotropic zero-stretch arc-length UVs mapped to 1024x1024 macro textures, ringed ocelli rim, and anatomical siphons."""
    origin = Vector((1.35, -0.545, -0.010))

    shell_bump_arr = _load_gray_height_array(os.path.join(common.TEXTURES_DIR, "tex_tridacna_shell_bump.png"))
    mantle_bump_arr = _load_gray_height_array(os.path.join(common.TEXTURES_DIR, "tex_tridacna_mantle_v3_bump.png"))

    clam_len = 0.515
    clam_h = 0.254

    # Broad, plush, softly rounded organic bivalve flutes (ZERO sharp triangular peaks or pinched V-notches!)
    def eval_flute(tu: float, side: float) -> tuple[float, float, float, float]:
        phi = (tu - 0.5) * math.pi
        end_close = max(0.0, math.cos(phi))
        # Gentle natural asymmetry so scallops feel grown, not mirror-stamped
        phi_org = phi + 0.055 * math.sin(phi * 2.0 + 0.42) + 0.022 * math.cos(phi * 3.0 - 0.55)
        end_wave = (0.28 + 0.72 * (end_close ** 0.42)) * (math.sin(tu * math.pi) ** 0.42)
        # Smooth sinusoidal flutes (~4-5 broad rounded lobes per valve -> lush billowing waves, zero crease pinching!)
        rib_smooth = math.cos(phi_org * 8.2) * side * end_wave
        arch_z = 0.68 + 0.32 * (end_close ** 0.36)
        return phi, end_close, rib_smooth, arch_z

    # --- 1. Deep Fluted Calcified Bivalve Shell with Pixel-Locked Papery Scutes (ZERO Mantle Clipping!) ---
    shell_bm = bmesh.new()
    shell_uv_layer = shell_bm.loops.layers.uv.new("UVMap")
    n_u = 184
    n_v = 136

    def eval_shell(tu: float, tv: float, side: float, with_scutes: bool = True) -> tuple[Vector, float, float, tuple[float, float]]:
        phi, end_close, rib_dir, arch_z = eval_flute(tu, side)

        x = math.sin(phi) * (clam_len * 0.50) * (0.44 + 0.56 * (tv ** 0.56))
        base_y = (0.088 * math.sin(tv * math.pi * 0.78) + 0.072 * (tv ** 0.86)) * (end_close ** 0.44)

        u_sh = (tu * 1.45 + (0.0 if side < 0 else 0.41)) % 1.0
        v_sh = tv

        scute_out = 0.0
        scute_up = 0.0
        h_tex = 0.5
        if with_scutes and tv > 0.06:
            # Fade scutes smoothly to 0 across tv=0.60..0.74 so ZERO scutes ever poke through the draped velvet skirt!
            top_fade = 1.0 if tv < 0.60 else max(0.0, (0.74 - tv) / 0.14)
            bot_fade = min(1.0, (tv - 0.06) / 0.10)
            rib_boost = 0.36 + 0.64 * (max(0.0, rib_dir) ** 0.75)
            if shell_bump_arr is not None:
                h_tex = _sample_height_bilinear(shell_bump_arr, u_sh, v_sh, wrap_u=True)
            else:
                h_tex = 0.5 + 0.5 * math.sin(tv * 9.0 * 2.0 * math.pi)
            scute_shape = max(0.0, h_tex - 0.20) ** 1.38
            # Crisp upturned fluted scute frills along convex ribs (matching Ref 2!)
            scute_out = 0.029 * rib_boost * scute_shape * (0.50 + 0.50 * (tv ** 0.48)) * top_fade * bot_fade
            scute_up = 0.015 * rib_boost * scute_shape * (0.50 + 0.50 * (tv ** 0.48)) * top_fade * bot_fade

        if with_scutes:
            rib_y = 0.052 * (tv ** 0.80) * rib_dir
            tuck_f = max(0.0, (tv - 0.72) / 0.28)
            rim_tuck_z = -0.026 * (tuck_f ** 1.30)
            rim_tuck_y = -0.014 * (tuck_f ** 1.35)
        else:
            rib_y = 0.036 * (tv ** 0.84) * rib_dir
            rim_tuck_z = 0.0
            rim_tuck_y = 0.0

        y = side * max(0.002, base_y + rib_y + scute_out + rim_tuck_y)
        side_tilt_z = 0.012 * (tv ** 1.05) if side > 0 else -0.014 * (tv ** 1.05)
        # Bold sinuous undulating front waves (0.024 on front, 0.016 on back -> plush Ref 2 / Goal Visual scallops!)
        z_amp = 0.024 if side < 0 else 0.016
        z = arch_z * (tv ** 0.85) * clam_h + side_tilt_z + z_amp * (tv ** 1.10) * rib_dir + scute_up + rim_tuck_z
        return Vector((x, y, z)), rib_dir, h_tex, (u_sh, v_sh)

    shell_flute_vals: list[float] = []
    for side in (-1.0, 1.0):
        grid = []
        grid_uv = []
        for iv in range(n_v):
            tv = iv / (n_v - 1)
            row = []
            row_uv = []
            for iu in range(n_u):
                tu = iu / (n_u - 1)
                p, r_dir, h_tex, _ = eval_shell(tu, tv, side, with_scutes=True)
                row.append(shell_bm.verts.new(p))
                u_unwrapped = tu * 1.45 + (0.0 if side < 0 else 0.41)
                row_uv.append((u_unwrapped, tv))
                shell_flute_vals.append(max(0.0, min(1.0, 0.52 + 0.36 * r_dir + 0.16 * (h_tex - 0.5))))
            grid.append(row)
            grid_uv.append(row_uv)

        for iv in range(n_v - 1):
            for iu in range(n_u - 1):
                if side > 0:
                    f = shell_bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1]))
                    uvs = (grid_uv[iv][iu], grid_uv[iv + 1][iu], grid_uv[iv + 1][iu + 1], grid_uv[iv][iu + 1])
                else:
                    f = shell_bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
                    uvs = (grid_uv[iv][iu], grid_uv[iv][iu + 1], grid_uv[iv + 1][iu + 1], grid_uv[iv + 1][iu])
                for lp, uv_val in zip(f.loops, uvs):
                    lp[shell_uv_layer].uv = uv_val

    shell_obj = common.create_mesh_object("Coral_17_Tridacna_Shell", shell_bm, col)
    f_attr_pre = shell_obj.data.attributes.new(name="flute_shade", type="FLOAT", domain="POINT")
    f_attr_pre.data.foreach_set("value", np.array(shell_flute_vals, dtype=np.float32))
    sol = shell_obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.0045
    sol.offset = 1.0
    bpy.context.view_layer.objects.active = shell_obj
    bpy.ops.object.modifier_apply(modifier=sol.name)

    n_sv = len(shell_obj.data.vertices)
    for attr_name in ("siphon_dark", "siphon_lip", "rim_glow"):
        s_attr = shell_obj.data.attributes.new(name=attr_name, type="FLOAT", domain="POINT")
        s_attr.data.foreach_set("value", np.zeros(n_sv, dtype=np.float32))

    # Photo-Mapped Warm Weathered Golden-Tan / Parchment-Ivory / Umber Calcified Shell Material (matching Ref 2!)
    mat_shell = bpy.data.materials.new("Mat_Tridacna_Shell")
    bsdf_s = common.get_principled(mat_shell)
    nodes_s = mat_shell.node_tree.nodes
    links_s = mat_shell.node_tree.links

    uv_s = nodes_s.new("ShaderNodeUVMap")
    uv_s.uv_map = "UVMap"

    tex_sh_col = nodes_s.new("ShaderNodeTexImage")
    tex_sh_col.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_tridacna_shell.png"), "sRGB")
    tex_sh_col.interpolation = "Cubic"
    links_s.new(uv_s.outputs["UV"], tex_sh_col.inputs["Vector"])

    tex_sh_bmp = nodes_s.new("ShaderNodeTexImage")
    tex_sh_bmp.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_tridacna_shell_bump.png"), "Non-Color")
    tex_sh_bmp.interpolation = "Cubic"
    links_s.new(uv_s.outputs["UV"], tex_sh_bmp.inputs["Vector"])

    # Warm golden-parchment compensation so calcified shell stays rich earthy tan/ivory under 16000K blue reef LEDs!
    sh_warm = common.mix_color(nodes_s, links_s, 1.0, tex_sh_col.outputs["Color"], (1.58, 1.20, 0.74, 1.0), blend_type="MULTIPLY")

    attr_flute = nodes_s.new("ShaderNodeAttribute")
    attr_flute.attribute_name = "flute_shade"
    flute_ramp = common.add_color_ramp(
        nodes_s,
        [
            (0.14, (0.34, 0.23, 0.12, 1.0)),
            (0.55, (1.06, 0.98, 0.84, 1.0)),
            (0.86, (1.48, 1.36, 1.14, 1.0)),
        ],
    )
    links_s.new(attr_flute.outputs["Fac"], flute_ramp.inputs["Fac"])
    sh_fluted = common.mix_color(nodes_s, links_s, 0.88, sh_warm.outputs[2], flute_ramp.outputs["Color"], blend_type="MULTIPLY")

    tc_s = nodes_s.new("ShaderNodeTexCoord")
    n_foul = nodes_s.new("ShaderNodeTexNoise")
    n_foul.inputs["Scale"].default_value = 11.0
    n_foul.inputs["Detail"].default_value = 6.0
    n_foul.inputs["Distortion"].default_value = 1.1
    links_s.new(tc_s.outputs["Object"], n_foul.inputs["Vector"])
    foul_ramp = common.add_color_ramp(nodes_s, [(0.56, (0.0, 0.0, 0.0, 1.0)), (0.78, (0.24, 0.24, 0.24, 1.0))])
    links_s.new(n_foul.outputs["Fac"], foul_ramp.inputs["Fac"])
    sh_fouled = common.mix_color(nodes_s, links_s, foul_ramp.outputs["Color"], sh_fluted.outputs[2], (0.22, 0.16, 0.075, 1.0))

    ao_s = nodes_s.new("ShaderNodeAmbientOcclusion")
    ao_s.samples = 16
    ao_s.inputs["Distance"].default_value = 0.070
    ao_ramp_s = common.add_color_ramp(nodes_s, [(0.16, (0.10, 0.065, 0.028, 1.0)), (0.80, (1.0, 1.0, 1.0, 1.0))])
    links_s.new(ao_s.outputs["AO"], ao_ramp_s.inputs["Fac"])
    sh_final = common.mix_color(nodes_s, links_s, 0.92, sh_fouled.outputs[2], ao_ramp_s.outputs["Color"], blend_type="MULTIPLY")
    links_s.new(sh_final.outputs[2], bsdf_s.inputs["Base Color"])

    sh_rough = nodes_s.new("ShaderNodeMapRange")
    sh_rough.clamp = True
    sh_rough.inputs["From Min"].default_value = 0.15
    sh_rough.inputs["From Max"].default_value = 0.90
    sh_rough.inputs["To Min"].default_value = 0.94
    sh_rough.inputs["To Max"].default_value = 0.72
    links_s.new(tex_sh_bmp.outputs["Color"], sh_rough.inputs["Value"])
    links_s.new(sh_rough.outputs["Result"], bsdf_s.inputs["Roughness"])

    common.set_input(bsdf_s, "IOR", 1.12)
    common.set_input(bsdf_s, "Specular IOR Level", 0.12)
    bump_s = nodes_s.new("ShaderNodeBump")
    bump_s.inputs["Strength"].default_value = 0.86
    bump_s.inputs["Distance"].default_value = 0.0065
    links_s.new(tex_sh_bmp.outputs["Color"], bump_s.inputs["Height"])
    links_s.new(bump_s.outputs["Normal"], bsdf_s.inputs["Normal"])
    shell_obj.data.materials.clear()
    shell_obj.data.materials.append(mat_shell)

    # --- 2. Plump Draped Velvet Tridacna Mantle with Open Rolling Waves, Crisp Siphons & Isotropic 1:1 Arc-Length UVs ---
    def eval_rim(theta: float) -> tuple[Vector, float]:
        t_mod = theta % (2.0 * math.pi)
        if t_mod <= math.pi:
            p, r_dir, _, _ = eval_shell(1.0 - t_mod / math.pi, 1.0, 1.0, with_scutes=False)
        else:
            p, r_dir, _, _ = eval_shell((t_mod - math.pi) / math.pi, 1.0, -1.0, with_scutes=False)
        return p, r_dir

    def sculpt_siphons(p: Vector) -> tuple[Vector, float, float]:
        """Sculpt narrow elongated axial gape, crisp beaded incurrent slit lip, and velvety dark-indigo excurrent chimney."""
        d_trough = math.sqrt((p.x / 0.165) ** 2 + (p.y / 0.042) ** 2)
        trough_dark = max(0.0, 1.0 - d_trough) ** 1.55 * 0.45

        # Razor-crisp elongated incurrent slit bordered by delicate tiny shimmering cyan-white sensory beads (Ref 1!)
        dx_in = p.x - (-0.046)
        dy_in = p.y
        d_in = math.sqrt((dx_in / 0.072) ** 2 + (dy_in / 0.011) ** 2)
        siphon_in = 0.0
        lip_glow = 0.0
        if d_in < 1.35:
            # Thin crisp lip border (0.11 width -> razor delicate beaded fringe, ZERO blurry white fog!)
            lip_env = math.exp(-(((d_in - 1.00) / 0.11) ** 2))
            beads = (0.5 + 0.5 * math.sin(p.x * 360.0 + p.y * 120.0)) ** 2.2
            p.z += 0.0055 * lip_env * (0.55 + 0.45 * beads)
            lip_glow = max(lip_glow, lip_env * (0.28 + 0.62 * beads))
            if d_in < 0.85:
                f_in = 1.0 - d_in / 0.85
                siphon_in = (f_in ** 1.15) * 0.94
                p.z -= 0.022 * (f_in ** 1.4)

        # Excurrent (exhalant) smooth velvety translucent chimney cone (retains rich royal-indigo mantle color!)
        dx_ex = p.x - 0.084
        dy_ex = p.y - 0.004
        d_ex = math.sqrt((dx_ex / 0.019) ** 2 + (dy_ex / 0.016) ** 2)
        siphon_ex = 0.0
        if d_ex < 1.50:
            chimney = 0.016 * math.exp(-(((d_ex - 0.84) / 0.34) ** 2))
            p.z += chimney
            if d_ex < 0.62:
                f_ex = 1.0 - d_ex / 0.62
                siphon_ex = (f_ex ** 1.15) * 0.92
                p.z -= 0.018 * (f_ex ** 1.4)

        return p, min(1.0, max(trough_dark, siphon_in, siphon_ex)), min(1.0, lip_glow)

    mantle_bm = bmesh.new()
    m_uv_layer = mantle_bm.loops.layers.uv.new("UVMap")
    n_theta = 220
    n_r = 56
    ir_edge = 49
    # Isotropic UV wrap (6.0x around ~1.38m perimeter -> crisp tiny jewel-like circular ocelli & razor-sharp stippling!)
    u_repeats = 6.0

    rim_pts: list[Vector] = []
    rim_rdirs: list[float] = []
    for itheta in range(n_theta):
        theta = (itheta / n_theta) * 2.0 * math.pi
        rp, r_dir = eval_rim(theta)
        rim_pts.append(rp)
        rim_rdirs.append(r_dir)

    perim_s = [0.0]
    for itheta in range(n_theta):
        p0 = rim_pts[itheta]
        p1 = rim_pts[(itheta + 1) % n_theta]
        perim_s.append(perim_s[-1] + (p1 - p0).length)
    total_perim = max(perim_s[-1], 1e-6)

    slices_pts: list[list[Vector]] = []
    slices_sdark: list[list[float]] = []
    slices_slip: list[list[float]] = []
    slices_rglow: list[list[float]] = []

    for itheta in range(n_theta):
        theta = (itheta / n_theta) * 2.0 * math.pi
        rim_p = rim_pts[itheta]
        r_dir = rim_rdirs[itheta]
        rx, ry, rz = rim_p.x, rim_p.y, rim_p.z

        out_dir = Vector((rx / (clam_len * 0.52), ry / 0.19, 0.0))
        if out_dir.length > 1e-6:
            out_dir.normalize()
        else:
            out_dir = Vector((1.0, 0.0, 0.0))

        # Smooth linear-like taper into left/right shell hinges so mantle wraps snugly with ZERO protruding side wings!
        side_taper = abs(math.sin(theta)) ** 0.95
        is_front = ry < 0.0

        x_sp = 0.138 * math.cos(theta)
        y_sp = 0.0022 * math.sin(theta)
        z_sp = 0.148 + 0.022 * (math.cos(theta) ** 2)
        p_spine = Vector((x_sp, y_sp, z_sp))

        # Follow the fluted valve wave faithfully (72% rz!) so the front mantle forms bold undulating W-arches like Ref 2!
        lobe_pos = max(0.0, r_dir)
        shoulder_z = (0.205 + (0.010 if not is_front else -0.010)) * 0.28 + (rz + 0.014) * 0.72 + 0.003 * lobe_pos
        p_shoulder = Vector((
            x_sp + (rx - x_sp) * 0.72,
            ry * 0.64,
            shoulder_z,
        ))

        # Delicate silk-like organic margin ruffles
        ruffle_z = (0.0065 * math.sin(theta * 11.0 + 0.5) + 0.0032 * math.cos(theta * 18.0 - 0.8)) * side_taper
        ruffle_out = (0.0060 * math.cos(theta * 11.0 - 0.3) + 0.0030 * math.sin(theta * 17.0 + 1.1)) * side_taper

        # Snug clean hinge tips (0.008 min flare at tips) & plush rounded front/back scalloped pillows!
        flare_base = (0.038 if is_front else 0.040) + 0.012 * r_dir
        flare = max(0.008, flare_base * side_taper + 0.008 + ruffle_out)

        p_crest = Vector((
            rx + out_dir.x * (flare * 0.76),
            ry + out_dir.y * (flare * 0.76),
            rz + (0.010 if not is_front else 0.008) * (0.35 + 0.65 * side_taper) + ruffle_z * 0.40,
        ))

        # Supple front & back skirt draping ~2.6-3.6cm down over upper shell (leaves lower ~50% fluted scuted shell proudly visible!)
        drape_drop = (0.026 if is_front else 0.032) * (0.45 + 0.55 * side_taper) + 0.008 * lobe_pos
        p_edge = Vector((
            rx + out_dir.x * (flare * 1.10),
            ry + out_dir.y * (flare * 1.10),
            rz - drape_drop + ruffle_z,
        ))

        p_under = Vector((
            rx + out_dir.x * (flare * 0.44),
            ry + out_dir.y * (flare * 0.44),
            p_edge.z - 0.0040,
        ))

        raw_pts: list[Vector] = []
        raw_sdark: list[float] = []
        raw_slip: list[float] = []
        raw_rglow: list[float] = []

        for ir in range(n_r):
            if ir <= ir_edge:
                r = ir / ir_edge
                s_dark = 0.0
                s_lip = 0.0
                r_glow = max(0.0, min(1.0, (r - 0.84) / 0.16)) ** 1.5
                if r <= 0.48:
                    u = r / 0.48
                    u_z = u * u * (3.0 - 2.0 * u)
                    p = Vector((
                        p_spine.x + (p_shoulder.x - p_spine.x) * u,
                        p_spine.y + (p_shoulder.y - p_spine.y) * (u ** 0.94),
                        p_spine.z + (p_shoulder.z - p_spine.z) * u_z + 0.008 * math.sin(u * math.pi) * side_taper,
                    ))
                    p, s_dark, s_lip = sculpt_siphons(p)
                elif r <= 0.76:
                    u = (r - 0.48) / 0.28
                    u_s = u * u * (3.0 - 2.0 * u)
                    p = p_shoulder.lerp(p_crest, u_s)
                    p.z += 0.013 * math.sin(u * math.pi) * (0.42 + 0.58 * side_taper)
                else:
                    u = (r - 0.76) / 0.24
                    u_s = u * u * (3.0 - 2.0 * u)
                    p = p_crest.lerp(p_edge, u_s)
                    mid_puff = math.sin(u * math.pi) * 0.008 * side_taper
                    edge_flare = (u ** 3.0) * 0.005 * side_taper
                    p.x += out_dir.x * (mid_puff + edge_flare)
                    p.y += out_dir.y * (mid_puff + edge_flare)
                    p.z += (u ** 2.5) * 0.0045 * side_taper
            else:
                u = (ir - ir_edge) / (n_r - 1 - ir_edge)
                ang_lip = u * math.pi
                p = p_edge.lerp(p_under, u)
                p.x += out_dir.x * (math.sin(ang_lip) * 0.0020)
                p.y += out_dir.y * (math.sin(ang_lip) * 0.0020)
                p.z -= math.sin(ang_lip * 0.5) * 0.0028
                s_dark = 0.0
                s_lip = 0.0
                r_glow = max(0.0, 1.0 - u * 1.5)

            raw_pts.append(p)
            raw_sdark.append(s_dark)
            raw_slip.append(s_lip)
            raw_rglow.append(r_glow)

        slices_pts.append(raw_pts)
        slices_sdark.append(raw_sdark)
        slices_slip.append(raw_slip)
        slices_rglow.append(raw_rglow)

    # Tangential relaxation along theta on outer cushioned/draped rings (ir >= 14) guarantees 100% open flowing folds & ZERO valley pinch creases!
    for _ in range(8):
        smoothed = [[p.copy() for p in sl] for sl in slices_pts]
        for itheta in range(n_theta):
            im = (itheta - 1) % n_theta
            ip = (itheta + 1) % n_theta
            for ir in range(14, n_r):
                w_sm = 0.34 if ir <= ir_edge else 0.24
                avg = (slices_pts[im][ir] + slices_pts[ip][ir]) * 0.5
                smoothed[itheta][ir] = slices_pts[itheta][ir].lerp(avg, w_sm)
        slices_pts = smoothed

    # Recompute exact 3D arc-length UVs + pixel-locked micro-relief AFTER smoothing so UVs & geometry match 1-to-1!
    slices_uv: list[list[tuple[float, float]]] = []
    # Recompute smoothed outer perimeter arc-length along ir_edge for exact isotropic U spacing
    edge_s = [0.0]
    for itheta in range(n_theta):
        p0 = slices_pts[itheta][ir_edge]
        p1 = slices_pts[(itheta + 1) % n_theta][ir_edge]
        edge_s.append(edge_s[-1] + (p1 - p0).length)
    edge_total = max(edge_s[-1], 1e-6)

    for itheta in range(n_theta):
        raw_pts = slices_pts[itheta]
        cum_s = [0.0]
        for ir in range(1, ir_edge + 1):
            cum_s.append(cum_s[-1] + (raw_pts[ir] - raw_pts[ir - 1]).length)
        arc_total = max(cum_s[-1], 1e-6)

        u_coord = (edge_s[itheta] / edge_total) * u_repeats + 0.17
        slice_uvs: list[tuple[float, float]] = []
        for ir in range(n_r):
            if ir <= ir_edge:
                s_norm = cum_s[ir] / arc_total
                # Exponent 1.32 pulls glowing electric-cyan blotches & leopard spots right over the front scalloped arches
                # while keeping the crisp ringed ocelli necklace & electric-blue hairline rim neatly along the outer ~16% skirt!
                v_coord = 0.015 + 0.980 * (s_norm ** 1.32)
            else:
                u_back = (ir - ir_edge) / (n_r - 1 - ir_edge)
                v_coord = 0.995 - 0.06 * u_back
            slice_uvs.append((u_coord, v_coord))

        if mantle_bump_arr is not None:
            rim_p = rim_pts[itheta]
            out_dir = Vector((rim_p.x / (clam_len * 0.52), rim_p.y / 0.19, 0.0))
            if out_dir.length > 1e-6:
                out_dir.normalize()
            for ir in range(2, ir_edge):
                h_m = _sample_height_bilinear(mantle_bump_arr, slice_uvs[ir][0], slice_uvs[ir][1], wrap_u=True)
                disp = (h_m - 0.5) * 0.0018
                raw_pts[ir].z += disp * 0.72
                raw_pts[ir].x += out_dir.x * (disp * 0.45)
                raw_pts[ir].y += out_dir.y * (disp * 0.45)

        slices_uv.append(slice_uvs)

    rings: list[list[bmesh.types.BMVert]] = []
    siphon_darks: list[float] = []
    siphon_lips: list[float] = []
    rim_glows: list[float] = []
    for itheta in range(n_theta):
        col_v = []
        for ir in range(n_r):
            col_v.append(mantle_bm.verts.new(slices_pts[itheta][ir]))
            siphon_darks.append(slices_sdark[itheta][ir])
            siphon_lips.append(slices_slip[itheta][ir])
            rim_glows.append(slices_rglow[itheta][ir])
        rings.append(col_v)

    for itheta in range(n_theta):
        it_next = (itheta + 1) % n_theta
        wrap_u_fix = u_repeats if it_next == 0 else 0.0
        for ir in range(n_r - 1):
            f = mantle_bm.faces.new((
                rings[itheta][ir],
                rings[itheta][ir + 1],
                rings[it_next][ir + 1],
                rings[it_next][ir],
            ))
            uv00 = slices_uv[itheta][ir]
            uv01 = slices_uv[itheta][ir + 1]
            uv11 = (slices_uv[it_next][ir + 1][0] + wrap_u_fix, slices_uv[it_next][ir + 1][1])
            uv10 = (slices_uv[it_next][ir][0] + wrap_u_fix, slices_uv[it_next][ir][1])
            f.loops[0][m_uv_layer].uv = uv00
            f.loops[1][m_uv_layer].uv = uv01
            f.loops[2][m_uv_layer].uv = uv11
            f.loops[3][m_uv_layer].uv = uv10

    half_t = n_theta // 2
    for i in range(half_t):
        i_top_a = i
        i_top_b = i + 1
        i_bot_a = (n_theta - i) % n_theta
        i_bot_b = n_theta - (i + 1)
        if i == 0:
            f = mantle_bm.faces.new((rings[0][0], rings[n_theta - 1][0], rings[1][0]))
            f.loops[0][m_uv_layer].uv = slices_uv[0][0]
            f.loops[1][m_uv_layer].uv = (slices_uv[n_theta - 1][0][0], slices_uv[n_theta - 1][0][1])
            f.loops[2][m_uv_layer].uv = slices_uv[1][0]
        elif i == half_t - 1:
            f = mantle_bm.faces.new((rings[i_top_a][0], rings[i_bot_a][0], rings[half_t][0]))
            f.loops[0][m_uv_layer].uv = slices_uv[i_top_a][0]
            f.loops[1][m_uv_layer].uv = slices_uv[i_bot_a][0]
            f.loops[2][m_uv_layer].uv = slices_uv[half_t][0]
        else:
            f = mantle_bm.faces.new((rings[i_top_a][0], rings[i_bot_a][0], rings[i_bot_b][0], rings[i_top_b][0]))
            f.loops[0][m_uv_layer].uv = slices_uv[i_top_a][0]
            f.loops[1][m_uv_layer].uv = slices_uv[i_bot_a][0]
            f.loops[2][m_uv_layer].uv = slices_uv[i_bot_b][0]
            f.loops[3][m_uv_layer].uv = slices_uv[i_top_b][0]

    bmesh.ops.recalc_face_normals(mantle_bm, faces=mantle_bm.faces)
    mantle_obj = common.create_mesh_object("Coral_17_Tridacna_Mantle", mantle_bm, col)
    sm_m = mantle_obj.modifiers.new("SmoothMantle", type="SMOOTH")
    sm_m.factor = 0.38
    sm_m.iterations = 2
    bpy.context.view_layer.objects.active = mantle_obj
    bpy.ops.object.modifier_apply(modifier=sm_m.name)

    m_attr = mantle_obj.data.attributes.new(name="siphon_dark", type="FLOAT", domain="POINT")
    m_attr.data.foreach_set("value", np.array(siphon_darks, dtype=np.float32))
    sl_attr = mantle_obj.data.attributes.new(name="siphon_lip", type="FLOAT", domain="POINT")
    sl_attr.data.foreach_set("value", np.array(siphon_lips, dtype=np.float32))
    r_attr = mantle_obj.data.attributes.new(name="rim_glow", type="FLOAT", domain="POINT")
    r_attr.data.foreach_set("value", np.array(rim_glows, dtype=np.float32))
    mf_attr = mantle_obj.data.attributes.new(name="flute_shade", type="FLOAT", domain="POINT")
    mf_attr.data.foreach_set("value", np.full(len(mantle_obj.data.vertices), 0.5, dtype=np.float32))

    # --- 3. Deep Velvety Photographic PBR Iridescent Tridacna Mantle Material ---
    mat_mantle = bpy.data.materials.new("Mat_Tridacna_Mantle")
    bsdf_m = common.get_principled(mat_mantle)
    nodes_m = mat_mantle.node_tree.nodes
    links_m = mat_mantle.node_tree.links

    uv_node = nodes_m.new("ShaderNodeUVMap")
    uv_node.uv_map = "UVMap"

    tex_col = nodes_m.new("ShaderNodeTexImage")
    tex_col.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_tridacna_mantle_v3.png"), "sRGB")
    tex_col.interpolation = "Cubic"
    links_m.new(uv_node.outputs["UV"], tex_col.inputs["Vector"])

    tex_bump = nodes_m.new("ShaderNodeTexImage")
    tex_bump.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_tridacna_mantle_v3_bump.png"), "Non-Color")
    tex_bump.interpolation = "Cubic"
    links_m.new(uv_node.outputs["UV"], tex_bump.inputs["Vector"])

    attr_siphon = nodes_m.new("ShaderNodeAttribute")
    attr_siphon.attribute_name = "siphon_dark"
    attr_slip = nodes_m.new("ShaderNodeAttribute")
    attr_slip.attribute_name = "siphon_lip"
    attr_rim = nodes_m.new("ShaderNodeAttribute")
    attr_rim.attribute_name = "rim_glow"

    # Deepen velvet saturation & preserve plum-violet undertones alongside electric sapphire/cyan under overhead reef LED!
    gamma_m = nodes_m.new("ShaderNodeGamma")
    gamma_m.inputs["Gamma"].default_value = 1.20
    links_m.new(tex_col.outputs["Color"], gamma_m.inputs["Color"])

    hsv_m = nodes_m.new("ShaderNodeHueSaturation")
    hsv_m.inputs["Hue"].default_value = 0.50
    hsv_m.inputs["Saturation"].default_value = 1.14
    hsv_m.inputs["Value"].default_value = 0.68
    links_m.new(gamma_m.outputs["Color"], hsv_m.inputs["Color"])

    sep_col = nodes_m.new("ShaderNodeSeparateColor")
    links_m.new(tex_col.outputs["Color"], sep_col.inputs["Color"])
    irid_mask = common.add_color_ramp(nodes_m, [(0.26, (0.0, 0.0, 0.0, 1.0)), (0.68, (1.0, 1.0, 1.0, 1.0))])
    links_m.new(sep_col.outputs["Green"], irid_mask.inputs["Fac"])

    lw = nodes_m.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.34
    irid_boost = nodes_m.new("ShaderNodeHueSaturation")
    irid_boost.inputs["Hue"].default_value = 0.495
    irid_boost.inputs["Saturation"].default_value = 1.15
    irid_boost.inputs["Value"].default_value = 1.32
    links_m.new(hsv_m.outputs["Color"], irid_boost.inputs["Color"])

    irid_fac = nodes_m.new("ShaderNodeMath")
    irid_fac.operation = "MULTIPLY"
    links_m.new(lw.outputs["Facing"], irid_fac.inputs[0])
    links_m.new(irid_mask.outputs["Color"], irid_fac.inputs[1])
    irid_fac_s = nodes_m.new("ShaderNodeMath")
    irid_fac_s.operation = "MULTIPLY"
    irid_fac_s.inputs[1].default_value = 0.50
    links_m.new(irid_fac.outputs["Value"], irid_fac_s.inputs[0])

    mantle_irid = common.mix_color(nodes_m, links_m, irid_fac_s.outputs["Value"], hsv_m.outputs["Color"], irid_boost.outputs["Color"])

    ao_m = nodes_m.new("ShaderNodeAmbientOcclusion")
    ao_m.samples = 16
    ao_m.inputs["Distance"].default_value = 0.068
    ao_mramp = common.add_color_ramp(nodes_m, [(0.14, (0.20, 0.10, 0.28, 1.0)), (0.82, (1.0, 1.0, 1.0, 1.0))])
    links_m.new(ao_m.outputs["AO"], ao_mramp.inputs["Fac"])
    mix_mao = common.mix_color(nodes_m, links_m, 0.78, mantle_irid.outputs[2], ao_mramp.outputs["Color"], blend_type="MULTIPLY")

    # Delicate crisp pale-cyan/white beaded fringe strictly on the thin incurrent slit edge (matching Ref 1!)
    lip_scale = nodes_m.new("ShaderNodeMath")
    lip_scale.operation = "MULTIPLY"
    lip_scale.inputs[1].default_value = 0.68
    links_m.new(attr_slip.outputs["Fac"], lip_scale.inputs[0])
    mix_lip = common.mix_color(nodes_m, links_m, lip_scale.outputs["Value"], mix_mao.outputs[2], (0.50, 0.84, 1.00, 1.0))

    mix_siphon = common.mix_color(nodes_m, links_m, attr_siphon.outputs["Fac"], mix_lip.outputs[2], (0.004, 0.006, 0.024, 1.0))
    links_m.new(mix_siphon.outputs[2], bsdf_m.inputs["Base Color"])

    # Subtle actinic biofluorescence strictly on electric-cyan iridophores, ocelli halos & thin rim hairline!
    if "Emission Color" in bsdf_m.inputs:
        links_m.new(mix_siphon.outputs[2], bsdf_m.inputs["Emission Color"])
        em_rim = nodes_m.new("ShaderNodeMath")
        em_rim.operation = "MAXIMUM"
        links_m.new(irid_mask.outputs["Color"], em_rim.inputs[0])
        links_m.new(lip_scale.outputs["Value"], em_rim.inputs[1])
        em_rim2 = nodes_m.new("ShaderNodeMath")
        em_rim2.operation = "MAXIMUM"
        links_m.new(em_rim.outputs["Value"], em_rim2.inputs[0])
        links_m.new(attr_rim.outputs["Fac"], em_rim2.inputs[1])
        em_str = nodes_m.new("ShaderNodeMath")
        em_str.operation = "MULTIPLY"
        em_str.inputs[1].default_value = 0.085
        links_m.new(em_rim2.outputs["Value"], em_str.inputs[0])
        links_m.new(em_str.outputs["Value"], bsdf_m.inputs["Emission Strength"])

    tc_m = nodes_m.new("ShaderNodeTexCoord")
    n_micro = nodes_m.new("ShaderNodeTexNoise")
    n_micro.inputs["Scale"].default_value = 260.0
    n_micro.inputs["Detail"].default_value = 7.0
    n_micro.inputs["Roughness"].default_value = 0.62
    links_m.new(tc_m.outputs["Object"], n_micro.inputs["Vector"])

    m_rough = nodes_m.new("ShaderNodeMapRange")
    m_rough.clamp = True
    m_rough.inputs["From Min"].default_value = 0.18
    m_rough.inputs["From Max"].default_value = 0.85
    m_rough.inputs["To Min"].default_value = 0.25
    m_rough.inputs["To Max"].default_value = 0.44
    links_m.new(tex_bump.outputs["Color"], m_rough.inputs["Value"])
    links_m.new(m_rough.outputs["Result"], bsdf_m.inputs["Roughness"])

    common.set_input(bsdf_m, "IOR", 1.09)
    common.set_input(bsdf_m, "Specular IOR Level", 0.16)
    common.set_input(bsdf_m, "Subsurface Weight", 0.20)
    common.set_input(bsdf_m, "Subsurface Scale", 0.0050)
    common.set_input(bsdf_m, "Sheen Weight", 0.05)
    common.set_input(bsdf_m, "Sheen Roughness", 0.48)
    common.set_input(bsdf_m, "Coat Weight", 0.04)
    common.set_input(bsdf_m, "Coat Roughness", 0.30)

    mix_mbmp = common.mix_color(nodes_m, links_m, 0.20, tex_bump.outputs["Color"], n_micro.outputs["Fac"])
    bump_m = nodes_m.new("ShaderNodeBump")
    bump_m.inputs["Strength"].default_value = 0.36
    bump_m.inputs["Distance"].default_value = 0.0026
    links_m.new(mix_mbmp.outputs[2], bump_m.inputs["Height"])
    links_m.new(bump_m.outputs["Normal"], bsdf_m.inputs["Normal"])

    mantle_obj.data.materials.clear()
    mantle_obj.data.materials.append(mat_mantle)

    clam = common.join_objects([shell_obj, mantle_obj], "Coral_17_Tridacna_Clam_RightFront", col)
    if clam.data.uv_layers:
        clam.data.uv_layers[0].active = True
        clam.data.uv_layers[0].active_render = True
    clam.location = origin
    clam.rotation_euler = Euler((math.radians(17.5), math.radians(-2.5), math.radians(-11.0)), "XYZ")
    return clam


def build_all_soft_and_clam(rock_obj: bpy.types.Object) -> list[bpy.types.Object]:
    col = common.ensure_collection("Reef_Corals")
    out: list[bpy.types.Object] = []

    mat_zoa_orange_aqua = _create_zoanthid_material(
        "Mat_Zoa_OrangeAqua",
        skirt_col=(0.64, 0.10, 0.008, 1.0),   # deeper burnt-tangerine / rusty-orange skirt (kills marigold yellow!)
        ring_col=(0.025, 0.012, 0.018, 1.0),
        disc_col=(0.05, 0.30, 0.32, 1.0),
        mouth_col=(0.74, 0.18, 0.015, 1.0),
    )
    mat_zoa_mint = _create_zoanthid_material(
        "Mat_Zoa_MintGold",
        skirt_col=(0.075, 0.125, 0.045, 1.0),  # dark muted olive-sage skirt (kills pale straw-khaki wash!)
        ring_col=(0.015, 0.040, 0.025, 1.0),
        disc_col=(0.045, 0.420, 0.260, 1.0),   # crisp luminous seafoam-jade oral disc
        mouth_col=(0.160, 0.480, 0.240, 1.0),
    )
    mat_zoa_arch_mix = _create_zoanthid_material(
        "Mat_Zoa_ArchMix",
        skirt_col=(0.340, 0.055, 0.014, 1.0),  # deeper velvety terracotta skirt (holds saturation under overhead key!)
        ring_col=(0.020, 0.010, 0.015, 1.0),
        disc_col=(0.035, 0.260, 0.220, 1.0),   # deep seafoam-teal disc
        mouth_col=(0.480, 0.100, 0.015, 1.0),
        alt_disc_col=(0.090, 0.260, 0.095, 1.0), # rich mossy olive-sage morph
    )
    mat_zoa_right_lime = _create_zoanthid_material(
        "Mat_Zoa_RightTangerineLime",
        skirt_col=(0.66, 0.11, 0.008, 1.0),   # rich burnt-tangerine/rust skirt (kills graphic yellow daisies!)
        ring_col=(0.022, 0.010, 0.010, 1.0),
        disc_col=(0.12, 0.44, 0.16, 1.0),
        mouth_col=(0.76, 0.20, 0.018, 1.0),
    )
    mat_zoa_violet_teal = _create_zoanthid_material(
        "Mat_Zoa_VioletTeal",
        skirt_col=(0.38, 0.14, 0.48, 1.0),
        ring_col=(0.03, 0.015, 0.05, 1.0),
        disc_col=(0.08, 0.40, 0.40, 1.0),
        mouth_col=(0.66, 0.26, 0.44, 1.0),
    )

    # 8. Zoanthids Upper-Left (dense packed medium-small burnt-tangerine & seafoam button carpet!)
    out.append(build_zoanthid_colony(
        "Coral_08_Zoanthids_UpperLeft", rock_obj, (-0.72, -0.02, 0.58),
        spread_x=0.150, spread_y=0.098, n_polyps=92, polyp_rad=0.024, seed=4008, mat=mat_zoa_orange_aqua, col=col,
        ray_from_above=True, max_drop_z=0.10, dome_height=0.014, forward_cant=0.58,
    ))
    # 9. Zoanthids Left Arch Shoulder (compact proud seafoam-olive dome cleanly separated in front of Coral_10!)
    out.append(build_zoanthid_colony(
        "Coral_09_Zoanthids_LeftArchShoulder", rock_obj, (-0.43, -0.12, 0.52),
        spread_x=0.125, spread_y=0.082, n_polyps=88, polyp_rad=0.024, seed=4009, mat=mat_zoa_mint, col=col,
        ray_from_above=True, stalk_scale=1.60, max_drop_z=0.09, dome_height=0.034, forward_cant=0.68,
    ))
    # 11. Zoanthids Arch Crest (proud compact domed terracotta/seafoam cushion centered cleanly on arch keystone!)
    out.append(build_zoanthid_colony(
        "Coral_11_Zoanthids_ArchCrest", rock_obj, (0.08, -0.05, 0.68),
        spread_x=0.195, spread_y=0.115, n_polyps=145, polyp_rad=0.025, seed=4011, mat=mat_zoa_arch_mix, col=col,
        mixed_morph=True, ray_from_above=True, stalk_scale=1.80, max_drop_z=0.09, dome_height=0.044, forward_cant=0.62,
    ))
    # 16. Zoanthids Right Low (prominent taller domed orange-green cushion cleanly visible between Coral_13 & Coral_17!)
    out.append(build_zoanthid_colony(
        "Coral_16_Zoanthids_RightLow", rock_obj, (1.20, -0.20, 0.40),
        spread_x=0.185, spread_y=0.125, n_polyps=115, polyp_rad=0.025, seed=4016, mat=mat_zoa_right_lime, col=col,
        ray_from_above=True, stalk_scale=1.65, max_drop_z=0.10, dome_height=0.042, max_z=0.52, forward_cant=0.72,
    ))
    # 19. Zoanthids Far-Left Mid accent
    out.append(build_zoanthid_colony(
        "Coral_19_Zoanthids_FarLeftMid", rock_obj, (-1.82, -0.10, 0.50),
        spread_x=0.085, spread_y=0.065, n_polyps=32, polyp_rad=0.019, seed=4019, mat=mat_zoa_violet_teal, col=col,
    ))

    # 17. Hero Tridacna Clam
    out.append(build_tridacna_clam(rock_obj, col))

    print(f"[build_corals_soft_clam] Built {len(out)} soft/clam colonies")
    return out
