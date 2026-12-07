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


def build_tridacna_clam(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Deeply fluted weathered Tridacna maxima clam with supple billowing iridescent velvet mantle & ZERO rock clipping."""
    # Nudged forward (-0.545) & clean of rubble so inner clam throat is 100% free of rock spurs!
    origin = Vector((1.35, -0.545, -0.006))

    # --- 1. Deep Rounded 5-Flute Bivalve Shell with Staggered Upward-Cupped Scalloped Scute Rows ---
    shell_bm = bmesh.new()
    n_u = 144
    n_v = 88
    clam_len = 0.50
    clam_h = 0.282

    def eval_shell(tu: float, tv: float, side: float, with_scutes: bool = True) -> tuple[Vector, float, float, float]:
        phi = (tu - 0.5) * math.pi
        end_close = max(0.0, math.cos(phi))
        # Broad flat-crowned natural clam arch
        arch_z = 0.72 + 0.28 * (end_close ** 0.35)
        end_wave = (0.44 + 0.56 * (end_close ** 0.34)) * (math.sin(tu * math.pi) ** 0.30)
        # Broad rounded sinusoidal flutes (power-softened peaks eliminate sharp triangular paper-crown zigzags!)
        raw_flute = math.cos(phi * 9.0)
        soft_flute = math.copysign(abs(raw_flute) ** 0.72, raw_flute) * end_wave
        rib_dir = soft_flute * side

        # Deep rounded radial bivalve bowl (~45-50% visible clam height!) tapering cleanly into sand
        x = math.sin(phi) * (clam_len * 0.50) * (0.46 + 0.54 * (tv ** 0.58))
        base_y = (0.092 * math.sin(tv * math.pi * 0.78) + 0.082 * (tv ** 0.85)) * (end_close ** 0.46)

        # 5 staggered, thinner upward-cupped scalloped scute rows (phase-shifted per flute -> ZERO uniform machine bands!)
        scute_ridge = 0.0
        scute_up = 0.0
        scute_shade = 0.5
        if with_scutes and tv > 0.10 and tv < 0.74:
            top_fade = 1.0 if tv < 0.64 else max(0.0, (0.74 - tv) / 0.10)
            crest = 0.18 + 0.82 * (max(0.0, rib_dir) ** 0.85)
            flute_phase = 0.42 * math.sin(phi * 4.5 + 0.6)
            s_wave = math.sin((tv * 4.8 + flute_phase) * 2.0 * math.pi)
            tier_wave = max(0.0, s_wave) ** 2.1
            scute_ridge = 0.032 * crest * tier_wave * (tv ** 0.45) * top_fade
            scute_up = 0.016 * crest * tier_wave * (tv ** 0.45) * top_fade
            scute_shade = 0.5 + 0.5 * s_wave

        # CRITICAL ZERO-CLIPPING CLEARANCE (for shell mesh only):
        # Keep shell strictly outside & 4.4 cm below the velvet mantle drape so ZERO inner shell walls ever poke through!
        if with_scutes:
            rib_y = 0.058 * (tv ** 0.84) * rib_dir
            if tv > 0.50:
                hi_t = (tv - 0.50) / 0.50
                rib_y = max(-0.015, rib_y) + 0.018 * (hi_t ** 1.3)
            tuck_f = max(0.0, (tv - 0.72) / 0.28)
            rim_tuck_z = -0.044 * (tuck_f ** 1.35)
        else:
            rib_y = 0.046 * (tv ** 0.84) * rib_dir
            rim_tuck_z = 0.0

        y = side * max(0.0, base_y + rib_y + scute_ridge)
        side_tilt_z = 0.014 * (tv ** 1.1) if side > 0 else -0.012 * (tv ** 1.1)
        # Softer, broader rounded upper scalloped waves (0.020 -> lush fleshy lobes, NEVER sharp paper-crown triangles!)
        z = arch_z * (tv ** 0.86) * clam_h + side_tilt_z + 0.020 * (tv ** 1.10) * rib_dir + scute_up + rim_tuck_z
        return Vector((x, y, z)), rib_dir, end_close, scute_shade

    shell_flute_vals: list[float] = []
    for side in (-1.0, 1.0):
        grid = []
        for iv in range(n_v):
            tv = iv / (n_v - 1)
            row = []
            for iu in range(n_u):
                tu = iu / (n_u - 1)
                p, r_dir, _, s_sh = eval_shell(tu, tv, side, with_scutes=True)
                row.append(shell_bm.verts.new(p))
                # High on convex fluted ribs & sunlit scute lips, low in deep vertical flute valleys & scute undersides
                shell_flute_vals.append(max(0.0, min(1.0, 0.50 + 0.34 * r_dir + 0.28 * (s_sh - 0.5))))
            grid.append(row)

        for iv in range(n_v - 1):
            for iu in range(n_u - 1):
                if side > 0:
                    shell_bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1]))
                else:
                    shell_bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))

    shell_obj = common.create_mesh_object("Coral_17_Tridacna_Shell", shell_bm, col)
    f_attr_pre = shell_obj.data.attributes.new(name="flute_shade", type="FLOAT", domain="POINT")
    f_attr_pre.data.foreach_set("value", np.array(shell_flute_vals, dtype=np.float32))
    # Thicken OUTWARD (+1.0) so inner shell wall NEVER protrudes inward into the dark mantle gape!
    sol = shell_obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    sol.thickness = 0.007
    sol.offset = 1.0
    bpy.context.view_layer.objects.active = shell_obj
    bpy.ops.object.modifier_apply(modifier=sol.name)

    # Ensure matching UVMap and mantle attributes on shell before joining
    if not shell_obj.data.uv_layers:
        shell_obj.data.uv_layers.new(name="UVMap")
    n_sv = len(shell_obj.data.vertices)
    for attr_name in ("siphon_dark", "rim_glow"):
        s_attr = shell_obj.data.attributes.new(name=attr_name, type="FLOAT", domain="POINT")
        s_attr.data.foreach_set("value", np.zeros(n_sv, dtype=np.float32))

    mat_shell = bpy.data.materials.new("Mat_Tridacna_Shell")
    bsdf_s = common.get_principled(mat_shell)
    nodes_s = mat_shell.node_tree.nodes
    links_s = mat_shell.node_tree.links

    ao_s = nodes_s.new("ShaderNodeAmbientOcclusion")
    ao_s.samples = 16
    ao_s.inputs["Distance"].default_value = 0.085
    # Deep dark warm-umber AO tucked beneath the overhanging mantle lip & scute undersides!
    ao_ramp_s = common.add_color_ramp(nodes_s, [(0.22, (0.09, 0.065, 0.038, 1.0)), (0.84, (1.0, 1.0, 1.0, 1.0))])
    links_s.new(ao_s.outputs["AO"], ao_ramp_s.inputs["Fac"])

    attr_flute = nodes_s.new("ShaderNodeAttribute")
    attr_flute.attribute_name = "flute_shade"

    tc_s = nodes_s.new("ShaderNodeTexCoord")
    n_s = nodes_s.new("ShaderNodeTexNoise")
    n_s.inputs["Scale"].default_value = 54.0
    n_s.inputs["Detail"].default_value = 11.0
    links_s.new(tc_s.outputs["Object"], n_s.inputs["Vector"])

    # Mottled olive-algae & dusty coralline reef fouling across weathered calcified shell!
    n_foul = nodes_s.new("ShaderNodeTexNoise")
    n_foul.inputs["Scale"].default_value = 12.0
    n_foul.inputs["Detail"].default_value = 6.0
    n_foul.inputs["Distortion"].default_value = 0.9
    links_s.new(tc_s.outputs["Object"], n_foul.inputs["Vector"])

    # Fine horizontal calcified growth grain + flaky scute bump
    wave_s = nodes_s.new("ShaderNodeTexWave")
    wave_s.wave_type = "BANDS"
    wave_s.bands_direction = "Z"
    wave_s.inputs["Scale"].default_value = 32.0
    wave_s.inputs["Distortion"].default_value = 3.2
    links_s.new(tc_s.outputs["Object"], wave_s.inputs["Vector"])

    mix_height = common.mix_color(nodes_s, links_s, 0.24, attr_flute.outputs["Fac"], n_s.outputs["Fac"])

    # Warmer weathered sandy-tan / creamy aragonite scute crests (eliminates cool slate-green cast!)
    ramp_s = common.add_color_ramp(
        nodes_s,
        [
            (0.18, (0.050, 0.032, 0.015, 1.0)),  # deep umber-brown flute & scute groove
            (0.55, (0.260, 0.190, 0.110, 1.0)),  # warm weathered tan aragonite wall
            (0.86, (0.520, 0.420, 0.280, 1.0)),  # warm creamy-sand flaky scute ridge highlight
        ],
    )
    links_s.new(mix_height.outputs[2], ramp_s.inputs["Fac"])

    foul_ramp = common.add_color_ramp(nodes_s, [(0.52, (0.0, 0.0, 0.0, 1.0)), (0.74, (0.36, 0.36, 0.36, 1.0))])
    links_s.new(n_foul.outputs["Fac"], foul_ramp.inputs["Fac"])
    mix_foul = common.mix_color(nodes_s, links_s, foul_ramp.outputs["Color"], ramp_s.outputs["Color"], (0.16, 0.065, 0.13, 1.0))

    mix_s = common.mix_color(nodes_s, links_s, 0.92, mix_foul.outputs[2], ao_ramp_s.outputs["Color"], blend_type="MULTIPLY")
    links_s.new(mix_s.outputs[2], bsdf_s.inputs["Base Color"])
    common.set_input(bsdf_s, "IOR", 1.10)
    common.set_input(bsdf_s, "Specular IOR Level", 0.10)
    common.set_input(bsdf_s, "Roughness", 0.90)
    mix_sbmp = common.mix_color(nodes_s, links_s, 0.45, n_s.outputs["Fac"], wave_s.outputs["Fac"])
    bump_s = nodes_s.new("ShaderNodeBump")
    bump_s.inputs["Strength"].default_value = 0.78
    bump_s.inputs["Distance"].default_value = 0.008
    links_s.new(mix_sbmp.outputs[2], bump_s.inputs["Height"])
    links_s.new(bump_s.outputs["Normal"], bsdf_s.inputs["Normal"])
    shell_obj.data.materials.clear()
    shell_obj.data.materials.append(mat_shell)

    # --- 2. Continuous 360° Watertight 5-Wave Scalloped Velvet Mantle Hugging the Fluted Valve Margin ---
    def eval_rim(theta: float) -> Vector:
        t_mod = theta % (2.0 * math.pi)
        if t_mod <= math.pi:
            p, _, _, _ = eval_shell(1.0 - t_mod / math.pi, 1.0, 1.0, with_scutes=False)
        else:
            p, _, _, _ = eval_shell((t_mod - math.pi) / math.pi, 1.0, -1.0, with_scutes=False)
        return p

    def sculpt_deck_siphons(p: Vector) -> tuple[Vector, float]:
        # Smooth organic velvet central siphon basin & subtle raised tubular/slit openings
        d_trough = math.sqrt((p.x / 0.18) ** 2 + (p.y / 0.088) ** 2)
        trough_dark = max(0.0, 1.0 - d_trough) ** 1.35 * 0.80

        dx_in = p.x - (-0.056)
        dy_in = p.y
        d_in = math.sqrt((dx_in / 0.052) ** 2 + (dy_in / 0.020) ** 2)
        siphon_in = 0.0
        if d_in < 1.40:
            lip = 0.010 * math.exp(-(((d_in - 1.0) / 0.28) ** 2))
            p.z += lip
            if d_in < 0.84:
                siphon_in = (1.0 - d_in / 0.84) ** 1.25 * 0.85
                p.z -= 0.024 * ((1.0 - d_in / 0.84) ** 1.5)

        dx_ex = p.x - 0.072
        dy_ex = p.y
        d_ex = math.sqrt(dx_ex ** 2 + dy_ex ** 2) / 0.022
        siphon_ex = 0.0
        if d_ex < 1.45:
            chimney = 0.016 * math.exp(-(((d_ex - 0.88) / 0.34) ** 2))
            p.z += chimney
            if d_ex < 0.62:
                siphon_ex = (1.0 - d_ex / 0.62) ** 1.25 * 0.80
                p.z -= 0.016 * ((1.0 - d_ex / 0.62) ** 1.4)

        return p, min(1.0, max(trough_dark, siphon_in, siphon_ex))

    def mantle_uv(p: Vector) -> tuple[float, float]:
        u = min(0.98, max(0.02, 0.5 + p.y / 0.56))
        v = min(0.98, max(0.02, 0.5 + p.x / (clam_len * 1.24)))
        return (u, v)

    mantle_bm = bmesh.new()
    uv_layer = mantle_bm.loops.layers.uv.new("UVMap")
    n_theta = 176
    n_r = 46

    center_p, center_dark = sculpt_deck_siphons(Vector((0.0, 0.0, 0.112)))
    v_center = mantle_bm.verts.new(center_p)
    uv_center = mantle_uv(center_p)
    siphon_darks: list[float] = [center_dark]
    rim_glows: list[float] = [0.0]

    rings = []
    ring_uvs = []
    for itheta in range(n_theta):
        theta = (itheta / n_theta) * 2.0 * math.pi
        rim_p = eval_rim(theta)
        rx, ry, rz = rim_p.x, rim_p.y, rim_p.z

        out_dir = Vector((rx / (clam_len * 0.5), ry / 0.22, 0.0))
        if out_dir.length > 1e-6:
            out_dir.normalize()
        else:
            out_dir = Vector((1.0, 0.0, 0.0))

        end_taper = abs(math.sin(theta)) ** 0.54
        # Soft gentle organic margin undulation
        ruffle = (0.007 * math.sin(theta * 10.0) + 0.003 * math.cos(theta * 16.0 + 0.5)) * end_taper

        # Smooth rounded velvet inner slope (softened convergence at corners eliminates corner pinch slits!)
        mean_rz = 0.244 + (0.007 if ry > 0 else -0.007)
        deck_rz = mean_rz * 0.76 + rz * 0.24 + 0.016
        smooth_ry = (0.142 if ry >= 0 else -0.142) * (abs(math.sin(theta)) ** 0.62)
        deck_ry = smooth_ry * 0.62 + ry * 0.38
        p_deck_edge = Vector((rx * 0.74, deck_ry * 0.76, deck_rz))
        # Supple continuous S-roll fleshy mantle draping outward & softly down over the fluted shell lip!
        flare = 0.040 * end_taper + 0.014
        p_crest = Vector((rx + out_dir.x * flare, ry + out_dir.y * flare, rz + 0.007 * (0.45 + 0.55 * end_taper) + ruffle))
        p_tuck = Vector((rx + out_dir.x * (flare * 0.54), ry + out_dir.y * (flare * 0.54), rz - 0.044 * (0.50 + 0.50 * end_taper) + ruffle * 0.30))

        col_verts = []
        col_uvs = []
        for ir in range(n_r):
            r = (ir + 1) / n_r
            s_dark = 0.0
            # Smooth center-to-rim biological mask (0 in dark inner throat -> 1 across outer scalloped cobalt margin!)
            r_glow = max(0.0, min(1.0, (r - 0.38) / 0.50)) ** 1.35
            if r <= 0.50:
                u = r / 0.50
                p = Vector((
                    p_deck_edge.x * u,
                    p_deck_edge.y * u,
                    0.112 * (1.0 - (u ** 1.65)) + p_deck_edge.z * (u ** 1.65),
                ))
                p, s_dark = sculpt_deck_siphons(p)
            elif r <= 0.78:
                u = (r - 0.50) / 0.28
                p = p_deck_edge.lerp(p_crest, u)
                p.z += 0.015 * math.sin(u * math.pi) * (0.4 + 0.6 * end_taper)
            else:
                u = (r - 0.78) / 0.22
                p = p_crest.lerp(p_tuck, u)
                curl = math.sin(u * math.pi) * 0.016
                p.x += out_dir.x * curl
                p.y += out_dir.y * curl

            col_verts.append(mantle_bm.verts.new(p))
            col_uvs.append(mantle_uv(p))
            siphon_darks.append(s_dark)
            rim_glows.append(r_glow)

        rings.append(col_verts)
        ring_uvs.append(col_uvs)

    for itheta in range(n_theta):
        it_next = (itheta + 1) % n_theta
        f = mantle_bm.faces.new((v_center, rings[itheta][0], rings[it_next][0]))
        f.loops[0][uv_layer].uv = uv_center
        f.loops[1][uv_layer].uv = ring_uvs[itheta][0]
        f.loops[2][uv_layer].uv = ring_uvs[it_next][0]

    for itheta in range(n_theta):
        it_next = (itheta + 1) % n_theta
        for ir in range(n_r - 1):
            f = mantle_bm.faces.new((
                rings[itheta][ir],
                rings[itheta][ir + 1],
                rings[it_next][ir + 1],
                rings[it_next][ir],
            ))
            f.loops[0][uv_layer].uv = ring_uvs[itheta][ir]
            f.loops[1][uv_layer].uv = ring_uvs[itheta][ir + 1]
            f.loops[2][uv_layer].uv = ring_uvs[it_next][ir + 1]
            f.loops[3][uv_layer].uv = ring_uvs[it_next][ir]

    mantle_obj = common.create_mesh_object("Coral_17_Tridacna_Mantle", mantle_bm, col)
    sm_m = mantle_obj.modifiers.new("SmoothMantle", type="SMOOTH")
    sm_m.factor = 0.48
    sm_m.iterations = 3
    bpy.context.view_layer.objects.active = mantle_obj
    bpy.ops.object.modifier_apply(modifier=sm_m.name)
    m_attr = mantle_obj.data.attributes.new(name="siphon_dark", type="FLOAT", domain="POINT")
    m_attr.data.foreach_set("value", np.array(siphon_darks, dtype=np.float32))
    r_attr = mantle_obj.data.attributes.new(name="rim_glow", type="FLOAT", domain="POINT")
    r_attr.data.foreach_set("value", np.array(rim_glows, dtype=np.float32))
    mf_attr = mantle_obj.data.attributes.new(name="flute_shade", type="FLOAT", domain="POINT")
    mf_attr.data.foreach_set("value", np.full(len(mantle_obj.data.vertices), 0.5, dtype=np.float32))
    # Supple 6.0mm rolled velvet mantle lip (eliminates corner self-intersection pinch slits!)
    sol_m = mantle_obj.modifiers.new("SolidifyMantle", type="SOLIDIFY")
    sol_m.thickness = 0.0060
    sol_m.offset = -1.0
    bpy.ops.object.modifier_apply(modifier=sol_m.name)

    mat_mantle = bpy.data.materials.new("Mat_Tridacna_Mantle")
    bsdf_m = common.get_principled(mat_mantle)
    nodes_m = mat_mantle.node_tree.nodes
    links_m = mat_mantle.node_tree.links

    uv_node = nodes_m.new("ShaderNodeUVMap")
    uv_node.uv_map = "UVMap"

    tex_col = nodes_m.new("ShaderNodeTexImage")
    tex_col.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_tridacna_mantle_v2.png"), "sRGB")
    links_m.new(uv_node.outputs["UV"], tex_col.inputs["Vector"])

    tex_bump = nodes_m.new("ShaderNodeTexImage")
    tex_bump.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_tridacna_mantle_v2_bump.png"), "Non-Color")
    links_m.new(uv_node.outputs["UV"], tex_bump.inputs["Vector"])

    attr_siphon = nodes_m.new("ShaderNodeAttribute")
    attr_siphon.attribute_name = "siphon_dark"
    attr_rim = nodes_m.new("ShaderNodeAttribute")
    attr_rim.attribute_name = "rim_glow"

    # Center-to-Rim Biological Tridacna Mantle (ZERO uniform procedural zebra stripes!):
    # Inner throat/core: velvety dark indigo-charcoal mottled with warm olive-bronze zooxanthellae patches;
    # Outer scalloped margins & crests: photo reticulated royal-cobalt + scattered ocelli + noise-broken iridescence!
    tc_m = nodes_m.new("ShaderNodeTexCoord")

    n_zoox = nodes_m.new("ShaderNodeTexNoise")
    n_zoox.inputs["Scale"].default_value = 14.0
    n_zoox.inputs["Detail"].default_value = 6.0
    n_zoox.inputs["Distortion"].default_value = 1.6
    links_m.new(tc_m.outputs["Object"], n_zoox.inputs["Vector"])

    # Bold leopard-reticulated Tridacna markings (lower scale 18 + distortion 3.8 = unmistakable biological blotches!)
    n_retic = nodes_m.new("ShaderNodeTexNoise")
    n_retic.inputs["Scale"].default_value = 18.0
    n_retic.inputs["Detail"].default_value = 8.0
    n_retic.inputs["Distortion"].default_value = 3.8
    links_m.new(tc_m.outputs["Object"], n_retic.inputs["Vector"])

    vor_ocelli = nodes_m.new("ShaderNodeTexVoronoi")
    vor_ocelli.inputs["Scale"].default_value = 82.0
    links_m.new(tc_m.outputs["Object"], vor_ocelli.inputs["Vector"])
    ocelli_ramp = common.add_color_ramp(nodes_m, [(0.0, (1.0, 1.0, 1.0, 1.0)), (0.24, (0.0, 0.0, 0.0, 1.0))])
    links_m.new(vor_ocelli.outputs["Distance"], ocelli_ramp.inputs["Fac"])

    n_wrinkle = nodes_m.new("ShaderNodeTexNoise")
    n_wrinkle.inputs["Scale"].default_value = 125.0
    n_wrinkle.inputs["Detail"].default_value = 8.0
    n_wrinkle.inputs["Roughness"].default_value = 0.65
    links_m.new(tc_m.outputs["Object"], n_wrinkle.inputs["Vector"])

    # Inner mantle: dark velvety slate-navy mottled with warm olive-bronze zooxanthellae
    zoox_ramp = common.add_color_ramp(nodes_m, [(0.38, (0.0, 0.0, 0.0, 1.0)), (0.68, (0.62, 0.62, 0.62, 1.0))])
    links_m.new(n_zoox.outputs["Fac"], zoox_ramp.inputs["Fac"])
    inner_mantle = common.mix_color(nodes_m, links_m, zoox_ramp.outputs["Color"], (0.006, 0.009, 0.028, 1.0), (0.095, 0.070, 0.026, 1.0))

    # Outer scalloped rim: rich bold leopard-reticulated midnight-indigo + luminous royal-cobalt/electric-cyan iridescence!
    tex_contrast = nodes_m.new("ShaderNodeBrightContrast")
    tex_contrast.inputs["Bright"].default_value = -0.18
    tex_contrast.inputs["Contrast"].default_value = 0.42
    links_m.new(tex_col.outputs["Color"], tex_contrast.inputs["Color"])

    lw = nodes_m.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.36
    mix_irid_fac = common.mix_color(nodes_m, links_m, 0.42, lw.outputs["Facing"], n_retic.outputs["Fac"])
    irid_col = common.mix_color(nodes_m, links_m, mix_irid_fac.outputs[2], (0.008, 0.065, 0.58, 1.0), (0.04, 0.64, 1.00, 1.0))

    outer_base = common.mix_color(nodes_m, links_m, 0.54, tex_contrast.outputs["Color"], irid_col.outputs[2])
    # High-contrast midnight-indigo/black leopard-reticulated blotches cutting boldly across outer folds!
    vein_mask = common.add_color_ramp(nodes_m, [(0.38, (0.04, 0.04, 0.04, 1.0)), (0.56, (1.0, 1.0, 1.0, 1.0))])
    links_m.new(n_retic.outputs["Fac"], vein_mask.inputs["Fac"])
    outer_veined = common.mix_color(nodes_m, links_m, 0.88, outer_base.outputs[2], vein_mask.outputs["Color"], blend_type="MULTIPLY")

    # Bright electric-cyan beaded ocelli concentrated along outer scalloped margin
    math_oc = nodes_m.new("ShaderNodeMath")
    math_oc.operation = "MULTIPLY"
    links_m.new(ocelli_ramp.outputs["Color"], math_oc.inputs[0])
    links_m.new(attr_rim.outputs["Fac"], math_oc.inputs[1])
    math_oc_s = nodes_m.new("ShaderNodeMath")
    math_oc_s.operation = "MULTIPLY"
    math_oc_s.inputs[1].default_value = 0.64
    links_m.new(math_oc.outputs["Value"], math_oc_s.inputs[0])
    outer_spotted = common.mix_color(nodes_m, links_m, math_oc_s.outputs["Value"], outer_veined.outputs[2], (0.14, 0.82, 1.00, 1.0))

    # Blend smoothly from dark velvet olive-indigo inner throat -> high-contrast cobalt/cyan outer margins!
    mix_center_rim = common.mix_color(nodes_m, links_m, attr_rim.outputs["Fac"], inner_mantle.outputs[2], outer_spotted.outputs[2])

    ao_m = nodes_m.new("ShaderNodeAmbientOcclusion")
    ao_m.samples = 14
    ao_m.inputs["Distance"].default_value = 0.085
    ao_mramp = common.add_color_ramp(nodes_m, [(0.16, (0.10, 0.08, 0.16, 1.0)), (0.84, (1.0, 1.0, 1.0, 1.0))])
    links_m.new(ao_m.outputs["AO"], ao_mramp.inputs["Fac"])
    mix_mao = common.mix_color(nodes_m, links_m, 0.80, mix_center_rim.outputs[2], ao_mramp.outputs["Color"], blend_type="MULTIPLY")

    mix_siphon = common.mix_color(nodes_m, links_m, attr_siphon.outputs["Fac"], mix_mao.outputs[2], (0.003, 0.005, 0.018, 1.0))
    links_m.new(mix_siphon.outputs[2], bsdf_m.inputs["Base Color"])

    # Narrow bright electric-cyan margin + ocelli biofluorescence (keeps dark leopard blotches velvety black-indigo!)
    if "Emission Color" in bsdf_m.inputs:
        bsdf_m.inputs["Emission Color"].default_value = (0.06, 0.66, 1.00, 1.0)
        edge_em_ramp = common.add_color_ramp(nodes_m, [(0.84, (0.0, 0.0, 0.0, 1.0)), (0.98, (1.0, 1.0, 1.0, 1.0))])
        links_m.new(attr_rim.outputs["Fac"], edge_em_ramp.inputs["Fac"])
        em_comb = nodes_m.new("ShaderNodeMath")
        em_comb.operation = "MAXIMUM"
        links_m.new(edge_em_ramp.outputs["Color"], em_comb.inputs[0])
        links_m.new(math_oc.outputs["Value"], em_comb.inputs[1])
        math_em_m = nodes_m.new("ShaderNodeMath")
        math_em_m.operation = "MULTIPLY"
        math_em_m.inputs[1].default_value = 0.11
        links_m.new(em_comb.outputs["Value"], math_em_m.inputs[0])
        links_m.new(math_em_m.outputs["Value"], bsdf_m.inputs["Emission Strength"])

    # Velvety-wet submerged mantle (kills powdery denim Sheen 0.54 -> 0.08, Roughness 0.26..0.44 modulated!)
    m_rough = nodes_m.new("ShaderNodeMapRange")
    m_rough.clamp = True
    m_rough.inputs["From Min"].default_value = 0.20
    m_rough.inputs["From Max"].default_value = 0.80
    m_rough.inputs["To Min"].default_value = 0.26
    m_rough.inputs["To Max"].default_value = 0.44
    links_m.new(n_wrinkle.outputs["Fac"], m_rough.inputs["Value"])
    links_m.new(m_rough.outputs["Result"], bsdf_m.inputs["Roughness"])

    common.set_input(bsdf_m, "IOR", 1.09)
    common.set_input(bsdf_m, "Specular IOR Level", 0.16)
    common.set_input(bsdf_m, "Subsurface Weight", 0.18)
    common.set_input(bsdf_m, "Subsurface Scale", 0.007)
    common.set_input(bsdf_m, "Sheen Weight", 0.08)
    common.set_input(bsdf_m, "Sheen Roughness", 0.50)
    common.set_input(bsdf_m, "Coat Weight", 0.0)
    common.set_input(bsdf_m, "Coat Roughness", 0.5)

    # Fine velvety biological wrinkle micro-bump
    mix_mbmp = common.mix_color(nodes_m, links_m, 0.50, n_wrinkle.outputs["Fac"], tex_bump.outputs["Color"])
    bump_m = nodes_m.new("ShaderNodeBump")
    bump_m.inputs["Strength"].default_value = 0.34
    bump_m.inputs["Distance"].default_value = 0.0035
    links_m.new(mix_mbmp.outputs[2], bump_m.inputs["Height"])
    links_m.new(bump_m.outputs["Normal"], bsdf_m.inputs["Normal"])

    mantle_obj.data.materials.clear()
    mantle_obj.data.materials.append(mat_mantle)

    clam = common.join_objects([shell_obj, mantle_obj], "Coral_17_Tridacna_Clam_RightFront", col)
    if clam.data.uv_layers:
        clam.data.uv_layers[0].active = True
        clam.data.uv_layers[0].active_render = True
    clam.location = origin
    clam.rotation_euler = Euler((math.radians(13.0), math.radians(-3.0), math.radians(-10.0)), "XYZ")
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
