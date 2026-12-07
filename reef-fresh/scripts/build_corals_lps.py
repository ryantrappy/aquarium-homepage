"""Build hero high-presence fleshy & tentacled LPS corals (Torch, Hammer, Acan, Anemone)."""

from __future__ import annotations

import os
import sys
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler, noise as m_noise

sys.path.insert(0, os.path.dirname(__file__))
import common


def _add_tentacle(
    bm: bmesh.types.BMesh,
    base_pt: Vector,
    out_dir: Vector,
    length: float,
    base_rad: float,
    tip_bulb_scale: float,
    curl_vec: Vector,
    side_wave: Vector,
    hook_vec: Vector,
    tent_rand_val: float,
    n_seg: int = 13,
    sides: int = 8,
    taper_ratio: float = 0.12,
    tip_fac_list: list[float] | None = None,
    rand_list: list[float] | None = None,
    curl_exp: float = 2.25,
    wave_cycles: float = 1.65,
    wave_amp: float = 0.34,
    terminal_bead_rad: float = 0.0,
) -> None:
    """Gracefully arcing, drooping & curling organic tentacle with spherical dome cap and optional marble tip bead."""
    pts = []
    rads = []
    d = out_dir.normalized()
    for i in range(n_seg + 1):
        t = i / n_seg
        p = (
            base_pt
            + d * (length * t)
            + curl_vec * (length * (t ** curl_exp))
            + side_wave * (length * math.sin(t * math.pi * wave_cycles) * wave_amp)
            + hook_vec * (length * max(0.0, (t - 0.52) / 0.48) ** 2 * 0.32)
        )
        pts.append(p)
        if terminal_bead_rad > 0.0:
            rad = base_rad * (1.0 - taper_ratio * t)
        elif tip_bulb_scale > 1.35:
            if t < 0.84:
                rad = base_rad * (1.0 - taper_ratio * (t / 0.84))
            elif t < 0.90:
                rad = base_rad * (1.0 - taper_ratio) * 0.92
            elif t < 0.96:
                u = (t - 0.90) / 0.06
                neck_r = base_rad * (1.0 - taper_ratio) * 0.92
                rad = neck_r + (base_rad * tip_bulb_scale - neck_r) * math.sin(u * math.pi * 0.5)
            else:
                u = (t - 0.96) / 0.04
                rad = base_rad * tip_bulb_scale * max(0.72, math.cos(u * math.pi * 0.25))
        else:
            if t < 0.76:
                rad = base_rad * (1.0 - taper_ratio * (t / 0.76))
            elif t < 0.89:
                u = (t - 0.76) / 0.13
                base_t = 1.0 - taper_ratio
                rad = base_rad * (base_t + (tip_bulb_scale - base_t) * math.sin(u * math.pi * 0.5))
            else:
                u = (t - 0.89) / 0.11
                rad = base_rad * tip_bulb_scale * max(0.58, math.cos(u * math.pi * 0.30))
        rads.append(rad)

    shaft_tip_scale = 0.92 if terminal_bead_rad > 0.0 else 1.0
    rings = []
    prev_up = Vector((0.0, 1.0, 0.0))
    for i, (pt, rad) in enumerate(zip(pts, rads)):
        t = i / n_seg
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == n_seg:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        side = tan.cross(prev_up)
        if side.length < 1e-4:
            alt = Vector((1.0, 0.0, 0.0)) if abs(tan.x) < 0.8 else Vector((0.0, 1.0, 0.0))
            side = tan.cross(alt)
        side.normalize()
        up = side.cross(tan).normalized()
        prev_up = up

        ring = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            v = bm.verts.new(pt + (side * math.cos(ang) + up * math.sin(ang)) * rad)
            ring.append(v)
            if tip_fac_list is not None:
                tip_fac_list.append(t * shaft_tip_scale)
            if rand_list is not None:
                rand_list.append(tent_rand_val)
        rings.append(ring)

    for i in range(n_seg):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    # True 4-ring spherical dome cap
    end_tan = (pts[-1] - pts[-2]).normalized()
    cap_rad = rads[-1]
    prev_ring = rings[-1]
    for k in (1, 2, 3):
        phi = (k / 4.0) * (math.pi * 0.5)
        ring_k = []
        center_k = pts[-1] + end_tan * (cap_rad * math.sin(phi) * 0.88)
        scale_k = math.cos(phi)
        for s in range(sides):
            radial = rings[-1][s].co - pts[-1]
            v = bm.verts.new(center_k + radial * scale_k)
            ring_k.append(v)
            if tip_fac_list is not None:
                tip_fac_list.append(shaft_tip_scale)
            if rand_list is not None:
                rand_list.append(tent_rand_val)
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((prev_ring[s], prev_ring[sn], ring_k[sn], ring_k[s]))
        prev_ring = ring_k

    tip_center = bm.verts.new(pts[-1] + end_tan * (cap_rad * 0.90))
    if tip_fac_list is not None:
        tip_fac_list.append(shaft_tip_scale)
    if rand_list is not None:
        rand_list.append(tent_rand_val)
    for s in range(sides):
        sn = (s + 1) % sides
        bm.faces.new((prev_ring[s], prev_ring[sn], tip_center))

    if terminal_bead_rad > 0.0:
        bead_center = pts[-1] + end_tan * (terminal_bead_rad * 0.35)
        ret_bead = bmesh.ops.create_icosphere(
            bm,
            subdivisions=2,
            radius=terminal_bead_rad,
            matrix=Matrix.Translation(bead_center),
        )
        for _ in ret_bead["verts"]:
            if tip_fac_list is not None:
                tip_fac_list.append(1.0)
            if rand_list is not None:
                rand_list.append(tent_rand_val)


def build_torch_euphyllia(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Lush balanced hemispherical globe of 720 supple translucent copper-amber-to-emerald Torch tentacles."""
    # Grounded lower & slightly rightward (-1.49, +0.028 Z) so ZERO exposed stalk bases show & left globe stays inside frame!
    snap_loc, _ = common.surface_snap_point(rock_obj, -1.49, -0.34, 0.24, ray_from_above=False)
    origin = snap_loc + Vector((0.0, -0.03, 0.028))

    r = common.rng(2004)
    bm = bmesh.new()
    tip_facs: list[float] = []
    rand_vals: list[float] = []

    # Compact tucked head centers hidden deep inside the drooping lower skirt (ZERO hanging onion-bulb stalks!)
    head_centers = [
        Vector((0.0, 0.0, 0.01)),
        Vector((-0.07, -0.01, 0.00)),
        Vector((0.07, -0.01, 0.00)),
        Vector((-0.03, 0.03, 0.02)),
        Vector((0.03, 0.03, 0.02)),
        Vector((0.0, 0.00, 0.00)),
    ]
    ret_core = bmesh.ops.create_icosphere(
        bm, subdivisions=2, radius=0.022,
        matrix=Matrix.Translation((0.0, 0.03, 0.01)) @ Matrix.Scale(0.55, 4, (0, 0, 1)),
    )
    for _ in ret_core["verts"]:
        tip_facs.append(0.0)
        rand_vals.append(0.0)

    n_tent = 720
    golden_angle = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(n_tent):
        hc = head_centers[i % len(head_centers)]
        u = (i + 0.5) / n_tent
        # Extend lower perimeter skirt down to -0.24 rad to drape snugly over rock & hide all basal stalks!
        elev = math.asin(u * 0.98) * 1.16 - 0.24 + r.uniform(-0.04, 0.04)
        az = i * golden_angle + r.uniform(-0.06, 0.06)

        # Balanced rounded hemispherical starburst globe framed cleanly inside left border!
        out_dir = Vector((
            math.cos(elev) * math.cos(az) * 0.64,
            math.cos(elev) * math.sin(az) * 0.54,
            math.sin(elev) + 1.08,
        )).normalized()

        base_pt = hc + out_dir * r.uniform(0.020, 0.038)
        # Keep upper-right & back strictly clear of Montipora plate & Coral_05 while forming a lush rounded globe!
        plate_guard = 0.64 if ((math.cos(az) > 0.04 and elev > 0.16) or math.sin(az) > 0.34) else 1.0
        right_guard = 0.72 if math.cos(az) > 0.35 else 1.0
        lower_guard = 0.78 if elev < 0.0 else 1.0
        length = r.uniform(0.34, 0.45) * (1.0 - 0.05 * max(0.0, math.sin(elev))) * plate_guard * right_guard * lower_guard
        # Neutralized leftward drift (-0.02) so globe centers naturally without sweeping off the left frame!
        curl = Vector((
            0.44 * math.cos(az) - 0.02 + r.normal(0, 0.07),
            0.30 * math.sin(az) - 0.08 + r.normal(0, 0.07),
            -0.56 * math.cos(max(0.0, elev)) - 0.06 + r.normal(0, 0.06),
        ))
        side_wave = Vector((r.normal(0, 0.28), r.normal(0, 0.24), r.normal(0, 0.14)))
        hook_vec = Vector((r.normal(0, 0.16), r.normal(0, 0.16), r.uniform(0.30, 0.62)))
        # Taper smoothly from thicker fleshy base to sleek supple mid-shaft with subtly bulbous rounded teardrop tip!
        base_r = r.uniform(0.0056, 0.0068)
        _add_tentacle(
            bm, base_pt, out_dir, length=length,
            base_rad=base_r,
            tip_bulb_scale=1.0,
            curl_vec=curl,
            side_wave=side_wave,
            hook_vec=hook_vec,
            tent_rand_val=float(r.random()),
            n_seg=24, sides=8,
            taper_ratio=0.34,
            tip_fac_list=tip_facs, rand_list=rand_vals,
            curl_exp=1.95,
            wave_cycles=1.65,
            wave_amp=0.36,
            terminal_bead_rad=base_r * (1.0 - 0.34) * r.uniform(1.12, 1.24),
        )

    torch = common.create_mesh_object("Coral_04_Torch_Euphyllia_Left", bm, col)
    torch.location = origin

    mesh = torch.data
    attr_t = mesh.attributes.new(name="tip_fac", type="FLOAT", domain="POINT")
    attr_t.data.foreach_set("value", np.array(tip_facs, dtype=np.float32))
    attr_r = mesh.attributes.new(name="tent_rand", type="FLOAT", domain="POINT")
    attr_r.data.foreach_set("value", np.array(rand_vals, dtype=np.float32))

    mat = bpy.data.materials.new("Mat_Torch_Euphyllia")
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    attr_tn = nodes.new("ShaderNodeAttribute")
    attr_tn.attribute_name = "tip_fac"

    # Rich translucent coppery-amber stalk bases -> smooth glowing fluorescent emerald-green tips!
    ramp = common.add_color_ramp(
        nodes,
        [
            (0.00, (0.24, 0.060, 0.006, 1.0)),  # deep coppery-amber translucent base
            (0.55, (0.58, 0.185, 0.016, 1.0)),  # warm honey-copper backlit lower stalk
            (0.76, (0.30, 0.380, 0.022, 1.0)),  # warm olive-emerald transition
            (0.88, (0.07, 0.580, 0.048, 1.0)),  # vivid fluorescent emerald upper shaft
            (0.96, (0.09, 0.780, 0.160, 1.0)),  # glowing emerald-mint feather
            (1.00, (0.24, 0.920, 0.340, 1.0)),  # glowing fluorescent emerald-mint teardrop tip (ZERO hard white dot!)
        ],
    )
    links.new(attr_tn.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    common.set_input(bsdf, "IOR", 1.08)
    common.set_input(bsdf, "Roughness", 0.24)
    common.set_input(bsdf, "Specular IOR Level", 0.15)
    common.set_input(bsdf, "Subsurface Weight", 0.64)
    common.set_input(bsdf, "Subsurface Scale", 0.022)
    common.set_input(bsdf, "Subsurface Radius", (0.72, 0.95, 0.22))
    common.set_input(bsdf, "Coat Weight", 0.0)
    common.set_input(bsdf, "Coat Roughness", 0.5)

    emit_ramp = common.add_color_ramp(
        nodes,
        [
            (0.78, (0.03, 0.015, 0.001, 1.0)),
            (0.91, (0.06, 0.400, 0.055, 1.0)),
            (1.00, (0.14, 0.840, 0.260, 1.0)),
        ],
    )
    links.new(attr_tn.outputs["Fac"], emit_ramp.inputs["Fac"])
    if "Emission Color" in bsdf.inputs:
        links.new(emit_ramp.outputs["Color"], bsdf.inputs["Emission Color"])
        common.set_input(bsdf, "Emission Strength", 0.18)

    # Mix 24% Translucent BSDF for authentic backlit water-filled underwater tentacles!
    translucent = nodes.new("ShaderNodeBsdfTranslucent")
    links.new(ramp.outputs["Color"], translucent.inputs["Color"])
    mix_sh = nodes.new("ShaderNodeMixShader")
    mix_sh.inputs["Fac"].default_value = 0.24
    out_n = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    links.new(bsdf.outputs["BSDF"], mix_sh.inputs[1])
    links.new(translucent.outputs["BSDF"], mix_sh.inputs[2])
    links.new(mix_sh.outputs["Shader"], out_n.inputs["Surface"])

    torch.data.materials.clear()
    torch.data.materials.append(mat)
    return torch


def _catmull_rom_chain(ctrl_pts: list[Vector], samples_per_seg: int = 24) -> list[Vector]:
    """Evaluate a smooth C1 Catmull-Rom spline through ctrl_pts with phantom endpoint tangents."""
    pts = [ctrl_pts[0] + (ctrl_pts[0] - ctrl_pts[1])] + list(ctrl_pts) + [ctrl_pts[-1] + (ctrl_pts[-1] - ctrl_pts[-2])]
    out: list[Vector] = []
    n_seg = len(ctrl_pts) - 1
    for i in range(n_seg):
        p0, p1, p2, p3 = pts[i], pts[i + 1], pts[i + 2], pts[i + 3]
        steps = samples_per_seg if i < n_seg - 1 else samples_per_seg + 1
        for k in range(steps):
            t = k / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            p = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(p)
    return out


def _dist_point_to_polyline_2d(px: float, py: float, poly: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    """Return (dist, arc_s, grad_x, grad_y) from 2D point (px, py) to a polyline."""
    best_d2 = 1e18
    best_s = 0.0
    best_gx = 0.0
    best_gy = 0.0
    acc_s = 0.0
    for i in range(len(poly) - 1):
        x0, y0 = poly[i]
        x1, y1 = poly[i + 1]
        dx = x1 - x0
        dy = y1 - y0
        seg_len2 = dx * dx + dy * dy
        seg_len = math.sqrt(max(seg_len2, 1e-12))
        t = ((px - x0) * dx + (py - y0) * dy) / max(seg_len2, 1e-12)
        t = max(0.0, min(1.0, t))
        cx = x0 + t * dx
        cy = y0 + t * dy
        vx = px - cx
        vy = py - cy
        d2 = vx * vx + vy * vy
        if d2 < best_d2:
            best_d2 = d2
            best_s = acc_s + t * seg_len
            d = math.sqrt(max(d2, 1e-12))
            best_gx = vx / d
            best_gy = vy / d
        acc_s += seg_len
    return math.sqrt(max(best_d2, 1e-12)), best_s, best_gx, best_gy


def _soft_clamp_upper(val: float, limit: float, softness: float) -> float:
    """Smooth C-infinity upper clamp approximating min(val, limit)."""
    k = max(softness, 1e-5)
    diff = (val - limit) / k
    if diff > 20.0:
        return limit
    if diff < -20.0:
        return val
    return limit - k * math.log1p(math.exp(-diff))


def _build_fleshy_acan_rosette_colony(
    name: str,
    rock_obj: bpy.types.Object,
    col: bpy.types.Collection,
    anchor_xyz: tuple[float, float, float],
    colony_normal: Vector,
    head_specs: list[dict],
    seed: int,
    n_theta: int = 160,
    n_prof: int = 52,
    rib_depth_frac: float = 0.072,
    bead_depth_frac: float = 0.036,
    overlap_margin: float = 0.012,
    base_drop: float = 0.075,
    base_inset: float = 0.72,
    add_subtle_inner_nubs: bool = False,
) -> bpy.types.Object:
    """Build ONE coherent colony of plump, water-inflated, overhanging 3D fleshy Acanthastrea/Lobophyllia cushions.

    Designed for ZERO stretching, ZERO unnatural warping, and ZERO porous sponge look:
      - Each fleshy head is a true 3D wide, convex, overhanging cushion parameterized along its exact
        curved 3D arc-length cross-section (tight shallow pinched mouth -> broad water-inflated crown ->
        rounded overhanging bolster cheek tucking cleanly under to a dark recessed stony pedicel)
      - Fat, plump, smoothly rounded fleshy radial lobules (septa) with gentle scrunched fleshy bead
        segments run at uniform physical arc-length along every cushion without stretching on flanks
      - Neighboring heads scrunch organically against one another along smooth 3D dividing planes with
        slight natural overlap & stepping, seated onto a dark recessed calcareous base hugging the rock.
    """
    r = common.rng(seed)
    snap_center, _ = common.surface_snap_point(
        rock_obj, anchor_xyz[0], anchor_xyz[1], anchor_xyz[2], ray_from_above=False
    )
    n_col = colony_normal.normalized()
    up_ref = Vector((0.0, 0.0, 1.0)) if abs(n_col.z) < 0.95 else Vector((1.0, 0.0, 0.0))
    u_col = up_ref.cross(n_col).normalized()
    v_col = n_col.cross(u_col).normalized()
    origin = snap_center

    # Resolve each head's 3D world position (blended smoothly onto curved rock) and individual 3D tilt frame
    heads: list[dict] = []
    for idx, sp in enumerate(head_specs):
        du, dv = sp["uv"]
        lift = sp.get("lift", 0.035)
        conform = sp.get("rock_conform", 0.55)
        plane_pt = origin + u_col * du + v_col * dv
        rock_pt, rock_n = common.surface_snap_point(
            rock_obj, plane_pt.x + n_col.x * 0.07, plane_pt.y + n_col.y * 0.07, plane_pt.z + n_col.z * 0.07,
            ray_from_above=False,
        )
        base_pt = plane_pt.lerp(rock_pt, conform)
        center_w = base_pt + n_col * lift

        tilt_u, tilt_v = sp.get("tilt", (0.0, 0.0))
        n_p = (n_col + u_col * tilt_u + v_col * tilt_v + rock_n * 0.10).normalized()
        rot_ang = sp.get("rot", float(r.uniform(0.0, 2.0 * math.pi)))
        u_tmp = u_col - n_p * u_col.dot(n_p)
        if u_tmp.length < 1e-4:
            u_tmp = Vector((1.0, 0.0, 0.0)).cross(n_p)
        u_tmp.normalize()
        v_tmp = n_p.cross(u_tmp).normalized()
        u_p = (u_tmp * math.cos(rot_ang) + v_tmp * math.sin(rot_ang)).normalized()
        v_p = n_p.cross(u_p).normalized()

        rx = sp["rx"]
        ry = sp["ry"]
        heads.append({
            "idx": idx,
            "center": center_w,
            "base_pt": base_pt,
            "u": u_p,
            "v": v_p,
            "n": n_p,
            "rx": rx,
            "ry": ry,
            "r_eff": 0.5 * (rx + ry),
            "h": sp["h"],
            "n_ribs": sp.get("n_ribs", 24),
            "n_beads": sp.get("n_beads", 6.5),
            "mouth_r_frac": sp.get("mouth_r_frac", 0.17),
            "cup_depth": sp.get("cup_depth", 0.32),
            "ruffle": sp.get("ruffle", 0.06),
            "kidney": sp.get("kidney", 0.0),
            "pinch_oval": sp.get("pinch_oval", 0.0),
            "phase": float(r.uniform(0.0, 2.0 * math.pi)),
            "rand_val": float(r.random()),
        })

    bm = bmesh.new()
    oral_facs: list[float] = []
    inner_ring_facs: list[float] = []
    rib_crest_facs: list[float] = []
    bead_facs: list[float] = []
    outer_rim_facs: list[float] = []
    crevice_facs: list[float] = []
    base_skel_facs: list[float] = []
    polyp_rands: list[float] = []

    def push_attrs(oral: float, iring: float, ribc: float, bead: float, orim: float, crev: float, bskel: float, prand: float) -> None:
        oral_facs.append(oral)
        inner_ring_facs.append(iring)
        rib_crest_facs.append(ribc)
        bead_facs.append(bead)
        outer_rim_facs.append(orim)
        crevice_facs.append(crev)
        base_skel_facs.append(bskel)
        polyp_rands.append(prand)

    def eval_cushion_rz(s: float, h: float, mouth_f: float, cup_d: float) -> tuple[float, float]:
        """Exact smooth water-inflated fleshy LPS cushion cross-section along uniform arc coordinate s in [0, 1].

        0.00 -> 0.16 : Shallow, tight, visibly lit oral center (ZERO deep black crater hole!)
        0.16 -> 0.68 : Wide, plump, convex water-inflated fleshy cushion crown arching smoothly outward
        0.68 -> 0.88 : Fat rounded overhanging outer bolster lip curling gracefully under!
        0.88 -> 1.00 : Recessed narrow fleshy-to-stony underside tucking back into shaded pedicel!
        """
        if s <= 0.16:
            t = s / 0.16
            r_f = mouth_f * t
            # Gently concave lit oral center with tiny raised central mouth lip
            z_v = h * (-cup_d + 0.06 * math.exp(-((t / 0.42) ** 2)) + (cup_d * 0.42) * (t ** 1.8))
        elif s <= 0.68:
            t = (s - 0.16) / 0.52
            # Broad, smoothly inflated dome-cushion peaking gracefully near t ~ 0.42 and rolling out to max width 1.0
            r_f = mouth_f + (1.00 - mouth_f) * math.sin(t * math.pi * 0.52) ** 0.92
            z_rise = h * (-(cup_d * 0.58) + (1.0 + cup_d * 0.58) * math.sin(t * math.pi * 0.68) ** 0.72)
            # Soft downward roll toward the plump outer equator
            z_v = z_rise - h * 0.24 * (max(0.0, t - 0.45) / 0.55) ** 1.75
        elif s <= 0.88:
            t = (s - 0.68) / 0.20
            # Fat convex overhanging bolster cheek curling smoothly BACK INWARD underneath!
            r_top = mouth_f + (1.00 - mouth_f) * math.sin(math.pi * 0.52) ** 0.92
            z_top = h * (-(cup_d * 0.58) + (1.0 + cup_d * 0.58) * math.sin(math.pi * 0.68) ** 0.72 - 0.24)
            r_f = r_top + 0.025 * math.sin(t * math.pi) - 0.36 * (t ** 1.65)
            z_v = z_top - h * 0.68 * (t ** 1.15)
        else:
            t = (s - 0.88) / 0.12
            # Tucked recessed stony pedicel underside disappearing seamlessly into colony base / rock
            r_start = mouth_f + (1.00 - mouth_f) * math.sin(math.pi * 0.52) ** 0.92 - 0.36
            z_start = h * (-(cup_d * 0.58) + (1.0 + cup_d * 0.58) * math.sin(math.pi * 0.68) ** 0.72 - 0.92)
            r_f = max(0.28, r_start * (1.0 - 0.38 * t))
            z_v = z_start - h * 0.42 * t
        return r_f, z_v

    def compress_against_neighbors(p_w: Vector, head: dict, s: float) -> tuple[Vector, float]:
        """Gently scrunch touching outer walls against neighboring heads (zero mouth penetration, natural overlap)."""
        if s < 0.28 or len(heads) <= 1:
            return p_w, 0.0
        w_wall = max(0.0, min(1.0, (s - 0.28) / 0.22))
        c_k = head["center"]
        r_k = head["r_eff"]
        p_out = p_w.copy()
        crev_max = 0.0
        for other in heads:
            if other["idx"] == head["idx"]:
                continue
            vec = other["center"] - c_k
            dist = vec.length
            if dist < 1e-4 or dist > (r_k + other["r_eff"]) * 1.45:
                continue
            # If heads are stepped significantly in height (e.g. overlapping tiers in Image 0!), allow natural lip overlap!
            height_diff = (c_k - other["center"]).dot(n_col)
            # Higher head naturally overhangs slightly further over lower head's back edge!
            tier_bias = max(-0.014, min(0.022, height_diff * 0.45))
            dir_kj = vec / dist
            r_j = other["r_eff"]
            rel = p_out - c_k
            proj = rel.dot(dir_kj)
            bound = dist * (r_k / (r_k + r_j)) + overlap_margin + tier_bias
            clamped = _soft_clamp_upper(proj, bound, softness=0.016)
            push = (proj - clamped) * w_wall
            if push > 0.0:
                p_out -= dir_kj * push
            # Only trigger seam shading when actually scrunched closely against neighbor
            dist_to_seam = max(0.0, bound - clamped)
            crev_j = math.exp(-((dist_to_seam / 0.015) ** 2)) * w_wall * (1.0 if proj > bound * 0.50 else 0.0)
            if crev_j > crev_max:
                crev_max = crev_j
        if crev_max > 0.01:
            p_out -= head["n"] * (crev_max * head["h"] * 0.14)
        return p_out, crev_max

    # 1. Build every individual plump fleshy 3D cushion head
    s_vals = [(ir + 1) / n_prof for ir in range(n_prof)]
    for head in heads:
        c_w = head["center"]
        u_p, v_p, n_p = head["u"], head["v"], head["n"]
        rx, ry = head["rx"], head["ry"]
        h = head["h"]
        n_ribs = head["n_ribs"]
        n_beads = head["n_beads"]
        mouth_f = head["mouth_r_frac"]
        cup_d = head["cup_depth"]
        ruffle = head["ruffle"]
        kidney = head["kidney"]
        pinch_oval = head["pinch_oval"]
        ph = head["phase"]
        prand = head["rand_val"]

        def eval_base_pt(theta: float, s: float) -> Vector:
            r_f, z_v = eval_cushion_rz(s, h, mouth_f, cup_d)
            # Gentle organic scalloped cushion wave (NEVER jagged origami boxes!)
            rad_mod = (
                1.0
                + ruffle * math.sin(theta * 2.0 + ph)
                + ruffle * 0.65 * math.cos(theta * 3.0 - ph * 1.3)
                + ruffle * 0.42 * math.sin(theta * 5.0 + ph * 0.7)
            )
            z_mod = (
                1.0
                + 0.08 * math.sin(theta * 2.0 - ph * 0.6)
                + 0.06 * math.cos(theta * 3.0 + ph * 1.2)
            )
            # Optional gentle kidney / ruffled horseshoe waist pinch for meandering green brain-Acan lobes!
            waist = 1.0 - pinch_oval * (math.sin(theta) ** 2) * max(0.0, min(1.0, (s - 0.12) / 0.50))
            lx = math.cos(theta) * rx * r_f * rad_mod
            ly = math.sin(theta) * ry * r_f * rad_mod * waist
            ly += kidney * rx * ((lx / max(rx, 1e-4)) ** 2 - 0.30) * max(0.0, min(1.0, s / 0.42))
            lz = z_v * (0.90 + 0.10 * z_mod if s < 0.20 else z_mod)
            return c_w + u_p * lx + v_p * ly + n_p * lz

        # Precompute smooth base surface grid to get exact analytical outward 3D surface normals
        base_grid = [[eval_base_pt((2.0 * math.pi * ia) / n_theta, s) for s in s_vals] for ia in range(n_theta)]

        # Center oral point
        _, z0 = eval_cushion_rz(0.0, h, mouth_f, cup_d)
        v_ctr = bm.verts.new(c_w + n_p * z0)
        push_attrs(1.0, 0.0, 0.15, 0.20, 0.0, 0.0, 0.0, prand)

        rings: list[list[bmesh.types.BMVert]] = []
        nub_anchors: list[tuple[Vector, Vector]] = []

        for ia in range(n_theta):
            theta = (2.0 * math.pi * ia) / n_theta
            ia_p = (ia - 1) % n_theta
            ia_n = (ia + 1) % n_theta

            # Gentle natural biological rib curve warp (subtle, never twisted!)
            th_w = (
                theta
                + 0.048 * math.sin(theta * 3.0 + ph)
                + 0.030 * math.cos(theta * 5.0 - ph * 1.1)
            )
            rib_ph = th_w * n_ribs + ph * 1.4
            rib_raw = 0.5 + 0.5 * math.cos(rib_ph)
            # Alternating primary (bolder, brighter frosted septa) & secondary (plump warm companion) lobules!
            is_primary = 0.5 + 0.5 * math.cos(rib_ph * 0.5)
            alt_amp = 0.80 + 0.20 * math.cos(rib_ph * 0.5)
            # Fat, plump, bouncy water-inflated fleshy lobule cross-section (smooth dome top, soft cleft between ribs!)
            rib_pillow = 1.0 - ((1.0 - rib_raw) ** 1.95)
            rib_stagger = 0.42 * math.sin(rib_ph * 0.5 + ph * 2.0) + 0.25 * math.cos(th_w * 7.0)

            ring_v: list[bmesh.types.BMVert] = []
            for ir, s in enumerate(s_vals):
                p0 = base_grid[ia][ir]
                tan_th = base_grid[ia_n][ir] - base_grid[ia_p][ir]
                if ir == 0:
                    tan_s = base_grid[ia][1] - (c_w + n_p * z0)
                elif ir == n_prof - 1:
                    tan_s = base_grid[ia][-1] - base_grid[ia][-2]
                else:
                    tan_s = base_grid[ia][ir + 1] - base_grid[ia][ir - 1]
                surf_n = tan_s.cross(tan_th)
                if surf_n.length < 1e-8:
                    surf_n = n_p
                else:
                    surf_n.normalize()
                    if surf_n.dot(p0 - (c_w - n_p * (h * 0.20))) < 0.0 and s > 0.28:
                        surf_n = -surf_n
                    elif s <= 0.28 and surf_n.dot(n_p) < -0.35:
                        surf_n = -surf_n

                p_comp, crev_f = compress_against_neighbors(p0, head, s)

                # Soft, plump, scrunched fleshy bead segments along uniform 3D profile arc s (ZERO stretching!)
                s_arc = max(0.0, s - 0.14) / 0.72
                bead_raw = 0.5 + 0.5 * math.cos(s_arc * n_beads * 2.0 * math.pi + rib_stagger)
                # Smooth plump pillow ripple along each fat radial lobule (soft water-filled vesicles, NOT sponge!)
                bead_pillow = 1.0 - ((1.0 - bead_raw) ** 1.60)
                var_org = 0.86 + 0.14 * math.sin(th_w * 9.0 + s * 16.0 + ph)

                # Full plump radial pleats across top & overhanging outer bolster (s=0.14..0.84), smooth on stony pedicel!
                if s < 0.14:
                    rib_env = 0.22 * (s / 0.14)
                elif s < 0.24:
                    u_e = (s - 0.14) / 0.10
                    rib_env = 0.22 + 0.78 * (u_e * u_e * (3.0 - 2.0 * u_e))
                elif s < 0.82:
                    rib_env = 1.0
                elif s < 0.91:
                    u_e = (s - 0.82) / 0.09
                    rib_env = 1.0 - (u_e * u_e * (3.0 - 2.0 * u_e))
                else:
                    rib_env = 0.0

                crev_damp = 1.0 - 0.45 * crev_f
                # Bold fat fleshy radial lobules + gentle scrunched plump bead ripples!
                disp_rib = (head["r_eff"] * rib_depth_frac) * (rib_pillow * alt_amp - 0.34) * rib_env * crev_damp
                disp_bead = (head["r_eff"] * bead_depth_frac) * (rib_pillow * bead_pillow * var_org - 0.30) * rib_env * crev_damp
                p_final = p_comp + surf_n * (disp_rib + disp_bead)

                ring_v.append(bm.verts.new(p_final))

                # Clean biological attributes aligned strictly to cushion anatomy (ZERO stretching!)
                oral_f = max(0.0, 1.0 - (s / 0.22)) ** 1.35
                inner_ring_f = math.exp(-(((s - 0.23) / 0.085) ** 2)) * (1.0 - 0.65 * crev_f)
                # Primary radial septal highlight crests (runs cleanly from center outward to outer scalloped lip like Image 0!)
                rib_c = (rib_raw ** 4.2) * (0.45 + 0.55 * is_primary) * (0.72 + 0.28 * bead_pillow) * rib_env
                bead_f = max(0.0, min(1.0, (0.45 * rib_pillow + 0.55 * rib_pillow * bead_pillow) * (0.25 + 0.75 * rib_env)))
                # Outer scalloped bolster lip band (s ~ 0.42..0.76) for crisp outer-edge cyan/mint piping!
                outer_rim_f = math.exp(-(((s - 0.58) / 0.17) ** 2)) * (1.0 - 0.70 * crev_f)
                # Recessed stony calcareous pedicel strictly underneath s > 0.86
                bskel_f = max(0.0, min(1.0, (s - 0.85) / 0.07))
                push_attrs(oral_f, inner_ring_f, rib_c, bead_f, outer_rim_f, crev_f, bskel_f, prand)

                if add_subtle_inner_nubs and ir in (10, 12) and crev_f < 0.35 and rib_raw > 0.82:
                    inward_d = (c_w + n_p * (h * 0.45) - p_final).normalized()
                    p_dir = (surf_n * 0.65 + n_p * 0.45 + inward_d * 0.35).normalized()
                    nub_anchors.append((p_final, p_dir))

            rings.append(ring_v)

        for ia in range(n_theta):
            ian = (ia + 1) % n_theta
            bm.faces.new((v_ctr, rings[ia][0], rings[ian][0]))
            for ir in range(n_prof - 1):
                bm.faces.new((rings[ia][ir], rings[ia][ir + 1], rings[ian][ir + 1], rings[ian][ir]))

        # Close watertight underside cleanly inside stony pedicel
        v_bot = bm.verts.new(c_w - n_p * (h * 0.95))
        push_attrs(0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, prand)
        for ia in range(n_theta):
            ian = (ia + 1) % n_theta
            bm.faces.new((v_bot, rings[ian][-1], rings[ia][-1]))

        # Subtle delicate translucent feeder tips tucked softly at inner mouth rim (optional, very small!)
        if add_subtle_inner_nubs and nub_anchors:
            step_n = max(1, len(nub_anchors) // 18)
            for p_b, p_dir in nub_anchors[::step_n][:20]:
                nr = 0.0018 * r.uniform(0.80, 1.20)
                nl = nr * r.uniform(1.3, 1.9)
                alt_ax = Vector((1.0, 0.0, 0.0)) if abs(p_dir.x) < 0.8 else Vector((0.0, 1.0, 0.0))
                t1 = p_dir.cross(alt_ax).normalized()
                t2 = p_dir.cross(t1).normalized()
                n_rings = []
                for frac, rsc in ((0.0, 0.95), (0.55, 0.85), (0.90, 0.50)):
                    ctr = p_b - p_dir * (nr * 0.3) + p_dir * (nl * frac)
                    rn = []
                    for si in range(6):
                        ang_s = (2.0 * math.pi * si) / 6
                        rn.append(bm.verts.new(ctr + (t1 * math.cos(ang_s) + t2 * math.sin(ang_s)) * (nr * rsc)))
                        push_attrs(0.15, 1.0, 0.95, 0.95, 0.30, 0.0, 0.0, prand)
                    n_rings.append(rn)
                for kr in range(len(n_rings) - 1):
                    for si in range(6):
                        sn = (si + 1) % 6
                        bm.faces.new((n_rings[kr][si], n_rings[kr][sn], n_rings[kr + 1][sn], n_rings[kr + 1][si]))
                vt = bm.verts.new(p_b - p_dir * (nr * 0.3) + p_dir * (nl * 1.05))
                push_attrs(0.15, 1.0, 1.0, 1.0, 0.35, 0.0, 0.0, prand)
                for si in range(6):
                    sn = (si + 1) % 6
                    bm.faces.new((n_rings[-1][si], n_rings[-1][sn], vt))

    # 2. Recessed dark calcareous stony base skeleton tucked snugly underneath overhanging fleshy cushions!
    # Inset by `base_inset` (~0.72) so plump overhanging cushions cast rich real undercut shadows onto dark skeleton!
    u_cs = [(hd["center"] - origin).dot(u_col) for hd in heads]
    v_cs = [(hd["center"] - origin).dot(v_col) for hd in heads]
    b_orig = origin + u_col * (0.5 * (min(u_cs) + max(u_cs))) + v_col * (0.5 * (min(v_cs) + max(v_cs)))

    n_ba = 56
    n_br = 12
    b_rads = []
    for ia in range(n_ba):
        ang = (2.0 * math.pi * ia) / n_ba
        ca, sa = math.cos(ang), math.sin(ang)
        rmax = 0.03
        for hd in heads:
            ru = (hd["center"] - b_orig).dot(u_col)
            rv = (hd["center"] - b_orig).dot(v_col)
            proj = ru * ca + rv * sa
            perp = abs(-ru * sa + rv * ca)
            rh = hd["r_eff"] * base_inset
            if perp < rh:
                reach = proj + math.sqrt(max(0.0, rh * rh - perp * perp))
                if reach > rmax:
                    rmax = reach
        b_rads.append(rmax)
    sm_br = []
    for ia in range(n_ba):
        acc = 0.0
        ws = 0.0
        for dk in range(-3, 4):
            w = math.exp(-0.5 * (dk / 1.8) ** 2)
            acc += b_rads[(ia + dk) % n_ba] * w
            ws += w
        sm_br.append(acc / ws)

    v_btop = bm.verts.new(b_orig + n_col * 0.008)
    push_attrs(0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.5)
    b_rings = []
    for ia in range(n_ba):
        ang = (2.0 * math.pi * ia) / n_ba
        ca, sa = math.cos(ang), math.sin(ang)
        rb = sm_br[ia]
        row_b = []
        for ir in range(n_br):
            t = (ir + 1) / n_br
            rad_t = rb * (t if t < 0.78 else (0.78 + 0.22 * math.sin(((t - 0.78) / 0.22) * math.pi * 0.5)))
            p_pr = b_orig + u_col * (ca * rad_t) + v_col * (sa * rad_t)
            r_sn, _ = common.surface_snap_point(rock_obj, p_pr.x, p_pr.y, p_pr.z + 0.05, ray_from_above=False)
            rdz = max(-0.06, min(0.05, (r_sn - p_pr).dot(n_col))) * 0.60
            zb = 0.008 - (t ** 1.55) * base_drop + rdz * t
            row_b.append(bm.verts.new(p_pr + n_col * zb))
            push_attrs(0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.5)
        b_rings.append(row_b)
    for ia in range(n_ba):
        ian = (ia + 1) % n_ba
        bm.faces.new((v_btop, b_rings[ia][0], b_rings[ian][0]))
        for ir in range(n_br - 1):
            bm.faces.new((b_rings[ia][ir], b_rings[ia][ir + 1], b_rings[ian][ir + 1], b_rings[ian][ir]))
    v_bbot = bm.verts.new(b_orig - n_col * (base_drop + 0.02))
    push_attrs(0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.5)
    for ia in range(n_ba):
        ian = (ia + 1) % n_ba
        bm.faces.new((v_bbot, b_rings[ian][-1], b_rings[ia][-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = common.create_mesh_object(name, bm, col)
    common.smooth_shade(obj)

    mesh = obj.data
    for attr_name, values in (
        ("oral_fac", oral_facs),
        ("inner_ring_fac", inner_ring_facs),
        ("rib_crest_fac", rib_crest_facs),
        ("bead_fac", bead_facs),
        ("outer_rim_fac", outer_rim_facs),
        ("crevice_fac", crevice_facs),
        ("base_skel_fac", base_skel_facs),
        ("polyp_rand", polyp_rands),
    ):
        attr = mesh.attributes.new(name=attr_name, type="FLOAT", domain="POINT")
        attr.data.foreach_set("value", np.array(values, dtype=np.float32))

    return obj


def build_hammer_lps(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Lush overhanging bouquet of plump golden-olive & seafoam-jade ruffled fleshy LPS lobes matching goal visual."""
    # 10 tightly scrunched, ruffled, kidney-folded fleshy cushions blooming over a dark recessed stony base!
    head_specs = [
        # Upper-back crown lobes
        {"uv": (-0.018,  0.048), "rx": 0.088, "ry": 0.068, "h": 0.056, "lift": 0.072, "tilt": (-0.04,  0.08), "n_ribs": 24, "n_beads": 5.5, "mouth_r_frac": 0.13, "cup_depth": 0.34, "ruffle": 0.11, "kidney":  0.18, "pinch_oval": 0.22, "rot": 0.35},
        {"uv": (-0.112,  0.058), "rx": 0.082, "ry": 0.064, "h": 0.052, "lift": 0.058, "tilt": (-0.28,  0.16), "n_ribs": 22, "n_beads": 5.2, "mouth_r_frac": 0.13, "cup_depth": 0.32, "ruffle": 0.11, "kidney": -0.16, "pinch_oval": 0.20, "rot": 1.25},
        {"uv": ( 0.085,  0.056), "rx": 0.084, "ry": 0.065, "h": 0.054, "lift": 0.060, "tilt": ( 0.24,  0.14), "n_ribs": 22, "n_beads": 5.4, "mouth_r_frac": 0.13, "cup_depth": 0.32, "ruffle": 0.11, "kidney":  0.16, "pinch_oval": 0.20, "rot": 2.15},
        # Mid-dome plump cascading folds
        {"uv": (-0.168, -0.012), "rx": 0.078, "ry": 0.062, "h": 0.050, "lift": 0.044, "tilt": (-0.42, -0.08), "n_ribs": 22, "n_beads": 5.0, "mouth_r_frac": 0.13, "cup_depth": 0.30, "ruffle": 0.12, "kidney": -0.18, "pinch_oval": 0.22, "rot": 0.85},
        {"uv": (-0.068, -0.028), "rx": 0.090, "ry": 0.068, "h": 0.058, "lift": 0.064, "tilt": (-0.12, -0.20), "n_ribs": 24, "n_beads": 5.6, "mouth_r_frac": 0.13, "cup_depth": 0.34, "ruffle": 0.12, "kidney":  0.20, "pinch_oval": 0.24, "rot": 2.75},
        {"uv": ( 0.055, -0.024), "rx": 0.090, "ry": 0.070, "h": 0.058, "lift": 0.064, "tilt": ( 0.16, -0.18), "n_ribs": 24, "n_beads": 5.6, "mouth_r_frac": 0.13, "cup_depth": 0.34, "ruffle": 0.12, "kidney": -0.18, "pinch_oval": 0.22, "rot": 1.65},
        {"uv": ( 0.148, -0.010), "rx": 0.076, "ry": 0.060, "h": 0.048, "lift": 0.042, "tilt": ( 0.38, -0.08), "n_ribs": 20, "n_beads": 5.0, "mouth_r_frac": 0.13, "cup_depth": 0.30, "ruffle": 0.11, "kidney":  0.16, "pinch_oval": 0.20, "rot": 0.25},
        # Overhanging front-lower ruffled lobes (casts crisp dark undercut shadow onto base just like goal visual!)
        {"uv": (-0.118, -0.092), "rx": 0.074, "ry": 0.058, "h": 0.048, "lift": 0.040, "tilt": (-0.28, -0.38), "n_ribs": 20, "n_beads": 4.8, "mouth_r_frac": 0.12, "cup_depth": 0.30, "ruffle": 0.11, "kidney":  0.16, "pinch_oval": 0.22, "rot": 1.95},
        {"uv": (-0.012, -0.104), "rx": 0.080, "ry": 0.062, "h": 0.052, "lift": 0.048, "tilt": ( 0.02, -0.40), "n_ribs": 22, "n_beads": 5.0, "mouth_r_frac": 0.12, "cup_depth": 0.32, "ruffle": 0.12, "kidney": -0.18, "pinch_oval": 0.22, "rot": 0.65},
        {"uv": ( 0.095, -0.090), "rx": 0.074, "ry": 0.058, "h": 0.048, "lift": 0.040, "tilt": ( 0.28, -0.36), "n_ribs": 20, "n_beads": 4.8, "mouth_r_frac": 0.12, "cup_depth": 0.30, "ruffle": 0.11, "kidney":  0.16, "pinch_oval": 0.20, "rot": 2.45},
    ]
    green_acan = _build_fleshy_acan_rosette_colony(
        "Coral_05_Hammer_LPS_LeftFront",
        rock_obj,
        col,
        anchor_xyz=(-1.04, -0.35, 0.25),
        colony_normal=Vector((-0.05, -0.60, 0.80)),
        head_specs=head_specs,
        seed=505,
        n_theta=144,
        n_prof=48,
        rib_depth_frac=0.082,
        bead_depth_frac=0.030,
        overlap_margin=0.014,
        base_drop=0.070,
        base_inset=0.66,
        add_subtle_inner_nubs=False,
    )

    mat = bpy.data.materials.new("Mat_Hammer_LPS")
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 14
    ao.inputs["Distance"].default_value = 0.062
    ao_ramp = common.add_color_ramp(nodes, [(0.14, (0.065, 0.042, 0.006, 1.0)), (0.84, (1.0, 1.0, 1.0, 1.0))])
    links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    attr_oral = nodes.new("ShaderNodeAttribute")
    attr_oral.attribute_name = "oral_fac"
    attr_iring = nodes.new("ShaderNodeAttribute")
    attr_iring.attribute_name = "inner_ring_fac"
    attr_rib = nodes.new("ShaderNodeAttribute")
    attr_rib.attribute_name = "rib_crest_fac"
    attr_bead = nodes.new("ShaderNodeAttribute")
    attr_bead.attribute_name = "bead_fac"
    attr_orim = nodes.new("ShaderNodeAttribute")
    attr_orim.attribute_name = "outer_rim_fac"
    attr_crev = nodes.new("ShaderNodeAttribute")
    attr_crev.attribute_name = "crevice_fac"
    attr_bskel = nodes.new("ShaderNodeAttribute")
    attr_bskel.attribute_name = "base_skel_fac"

    tc = nodes.new("ShaderNodeTexCoord")
    noise_mottle = nodes.new("ShaderNodeTexNoise")
    noise_mottle.inputs["Scale"].default_value = 26.0
    noise_mottle.inputs["Detail"].default_value = 5.0
    links.new(tc.outputs["Object"], noise_mottle.inputs["Vector"])

    noise_skin = nodes.new("ShaderNodeTexNoise")
    noise_skin.inputs["Scale"].default_value = 145.0
    noise_skin.inputs["Detail"].default_value = 6.0
    noise_skin.inputs["Roughness"].default_value = 0.55
    links.new(tc.outputs["Object"], noise_skin.inputs["Vector"])

    # EXACT goal visual left palette: rich warm golden-olive / honey-amber plump lobes!
    mix_bv = common.mix_color(nodes, links, 0.22, attr_bead.outputs["Fac"], noise_mottle.outputs["Fac"])
    body_ramp = common.add_color_ramp(
        nodes,
        [
            (0.10, (0.095, 0.062, 0.008, 1.0)),  # deep warm olive-bronze crease between pleats
            (0.45, (0.340, 0.245, 0.028, 1.0)),  # rich warm honey-olive / golden-ochre fleshy lobe
            (0.88, (0.450, 0.355, 0.045, 1.0)),  # warm sunlit golden-moss plump pillow top
        ],
    )
    links.new(mix_bv.outputs[2], body_ramp.inputs["Fac"])

    # Glowing electric mint-emerald / seafoam piping along ruffled fold valleys, inner rings & outer lip creases!
    math_mint_m = nodes.new("ShaderNodeMath")
    math_mint_m.operation = "MAXIMUM"
    links.new(attr_iring.outputs["Fac"], math_mint_m.inputs[0])
    math_orim_rib = nodes.new("ShaderNodeMath")
    math_orim_rib.operation = "MULTIPLY"
    links.new(attr_orim.outputs["Fac"], math_orim_rib.inputs[0])
    links.new(attr_rib.outputs["Fac"], math_orim_rib.inputs[1])
    links.new(math_orim_rib.outputs["Value"], math_mint_m.inputs[1])

    math_mint_s = nodes.new("ShaderNodeMath")
    math_mint_s.operation = "MULTIPLY"
    math_mint_s.inputs[1].default_value = 0.85
    links.new(math_mint_m.outputs["Value"], math_mint_s.inputs[0])
    mix_mint = common.mix_color(nodes, links, math_mint_s.outputs["Value"], body_ramp.outputs["Color"], (0.065, 0.620, 0.380, 1.0))

    # Crisp icy seafoam-mint highlights along primary radial rib lines on outer ruffled folds (EXACT Image 0 left!)
    math_rib_s = nodes.new("ShaderNodeMath")
    math_rib_s.operation = "MULTIPLY"
    math_rib_s.inputs[1].default_value = 0.62
    links.new(attr_rib.outputs["Fac"], math_rib_s.inputs[0])
    mix_ribs = common.mix_color(nodes, links, math_rib_s.outputs["Value"], mix_mint.outputs[2], (0.240, 0.820, 0.580, 1.0))

    # Recessed teal-emerald oral fold center + AO + shaded dark calcareous base skeleton
    math_oral = nodes.new("ShaderNodeMath")
    math_oral.operation = "MULTIPLY"
    math_oral.inputs[1].default_value = 0.78
    links.new(attr_oral.outputs["Fac"], math_oral.inputs[0])
    mix_oral = common.mix_color(nodes, links, math_oral.outputs["Value"], mix_ribs.outputs[2], (0.045, 0.240, 0.165, 1.0))

    mix_ao = common.mix_color(nodes, links, 0.84, mix_oral.outputs[2], ao_ramp.outputs["Color"], blend_type="MULTIPLY")
    math_crev = nodes.new("ShaderNodeMath")
    math_crev.operation = "MULTIPLY"
    math_crev.inputs[1].default_value = 0.82
    links.new(attr_crev.outputs["Fac"], math_crev.inputs[0])
    mix_crev = common.mix_color(nodes, links, math_crev.outputs["Value"], mix_ao.outputs[2], (0.024, 0.018, 0.004, 1.0))

    mix_skel = common.mix_color(nodes, links, attr_bskel.outputs["Fac"], mix_crev.outputs[2], (0.042, 0.032, 0.028, 1.0))
    links.new(mix_skel.outputs[2], bsdf.inputs["Base Color"])

    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (0.08, 0.62, 0.36, 1.0)
        math_em = nodes.new("ShaderNodeMath")
        math_em.operation = "MULTIPLY"
        math_em.inputs[1].default_value = 0.045
        links.new(math_mint_m.outputs["Value"], math_em.inputs[0])
        links.new(math_em.outputs["Value"], bsdf.inputs["Emission Strength"])

    # Plump, soft, gelatinous fleshy LPS tissue (ZERO sponge roughness, ZERO plastic lacquer!)
    rough_map = nodes.new("ShaderNodeMapRange")
    rough_map.clamp = True
    rough_map.inputs["From Min"].default_value = 0.0
    rough_map.inputs["From Max"].default_value = 1.0
    rough_map.inputs["To Min"].default_value = 0.48
    rough_map.inputs["To Max"].default_value = 0.26
    links.new(attr_bead.outputs["Fac"], rough_map.inputs["Value"])
    links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    common.set_input(bsdf, "IOR", 1.09)
    common.set_input(bsdf, "Specular IOR Level", 0.20)
    common.set_input(bsdf, "Subsurface Weight", 0.56)
    common.set_input(bsdf, "Subsurface Scale", 0.016)
    common.set_input(bsdf, "Subsurface Radius", (0.72, 0.95, 0.25))
    common.set_input(bsdf, "Coat Weight", 0.04)
    common.set_input(bsdf, "Coat Roughness", 0.22)

    # Gentle biological flesh micro-bump (soft wet skin — NOT porous sponge!)
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.0014
    links.new(noise_skin.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    green_acan.data.materials.clear()
    green_acan.data.materials.append(mat)
    return green_acan


def build_acanthastrea_cluster(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Cascading 6-head fiery coral-red Acanthastrea/Lobophyllia colony matching exact goal visual (Image 0) & Acan form."""
    # Exact stepped overlapping 6-head layout from goal visual:
    # Wide flaring back-left head + plump front-center head + high back-right head + big hero front-right rosette + cascading right head!
    head_specs = [
        # 1. Back-left wide flaring cushion tucked behind Coral_05, angled upward-forward
        {"uv": (-0.215,  0.090), "rx": 0.128, "ry": 0.104, "h": 0.062, "lift": 0.072, "tilt": (-0.18,  0.14), "n_ribs": 24, "n_beads": 6.5, "mouth_r_frac": 0.16, "cup_depth": 0.30, "ruffle": 0.07, "kidney":  0.06, "rot": 0.45},
        # 2. Upper-center crown cushion overlapping slightly behind front-center
        {"uv": (-0.065,  0.098), "rx": 0.122, "ry": 0.102, "h": 0.064, "lift": 0.080, "tilt": (-0.02,  0.10), "n_ribs": 24, "n_beads": 6.5, "mouth_r_frac": 0.16, "cup_depth": 0.30, "ruffle": 0.06, "kidney": -0.05, "rot": 1.85},
        # 3. Mid-left/center plump hero cushion stepped forward in front of back-left!
        {"uv": (-0.105, -0.005), "rx": 0.126, "ry": 0.108, "h": 0.068, "lift": 0.068, "tilt": (-0.08, -0.22), "n_ribs": 26, "n_beads": 7.0, "mouth_r_frac": 0.17, "cup_depth": 0.32, "ruffle": 0.07, "kidney":  0.05, "rot": 0.90},
        # 4. Back-right upper cushion sitting on the rock step behind the front-right pair
        {"uv": ( 0.095,  0.048), "rx": 0.114, "ry": 0.096, "h": 0.060, "lift": 0.058, "tilt": ( 0.18,  0.06), "n_ribs": 24, "n_beads": 6.5, "mouth_r_frac": 0.16, "cup_depth": 0.30, "ruffle": 0.06, "kidney": -0.04, "rot": 2.40},
        # 5. HERO front-right large deeply-pleated fleshy rosette facing boldly toward camera! (Matches Image 0 hero!)
        {"uv": ( 0.060, -0.068), "rx": 0.136, "ry": 0.120, "h": 0.074, "lift": 0.062, "tilt": ( 0.06, -0.34), "n_ribs": 26, "n_beads": 7.2, "mouth_r_frac": 0.17, "cup_depth": 0.34, "ruffle": 0.07, "kidney":  0.04, "rot": 1.15},
        # 6. Far-right cascading cushion curving gracefully down the right rock shoulder!
        {"uv": ( 0.195, -0.042), "rx": 0.118, "ry": 0.102, "h": 0.064, "lift": 0.042, "tilt": ( 0.34, -0.26), "n_ribs": 24, "n_beads": 6.5, "mouth_r_frac": 0.16, "cup_depth": 0.32, "ruffle": 0.07, "kidney": -0.06, "rot": 0.20},
    ]
    acan = _build_fleshy_acan_rosette_colony(
        "Coral_06_Acanthastrea_Cluster",
        rock_obj,
        col,
        anchor_xyz=(-0.58, -0.30, 0.31),
        colony_normal=Vector((0.04, -0.60, 0.80)),
        head_specs=head_specs,
        seed=606,
        n_theta=160,
        n_prof=52,
        rib_depth_frac=0.078,
        bead_depth_frac=0.032,
        overlap_margin=0.015,
        base_drop=0.082,
        base_inset=0.64,
        add_subtle_inner_nubs=True,
    )

    mat = bpy.data.materials.new("Mat_Acanthastrea")
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 14
    ao.inputs["Distance"].default_value = 0.068
    ao_ramp = common.add_color_ramp(nodes, [(0.14, (0.08, 0.008, 0.004, 1.0)), (0.84, (1.0, 1.0, 1.0, 1.0))])
    links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    attr_oral = nodes.new("ShaderNodeAttribute")
    attr_oral.attribute_name = "oral_fac"
    attr_iring = nodes.new("ShaderNodeAttribute")
    attr_iring.attribute_name = "inner_ring_fac"
    attr_rib = nodes.new("ShaderNodeAttribute")
    attr_rib.attribute_name = "rib_crest_fac"
    attr_bead = nodes.new("ShaderNodeAttribute")
    attr_bead.attribute_name = "bead_fac"
    attr_orim = nodes.new("ShaderNodeAttribute")
    attr_orim.attribute_name = "outer_rim_fac"
    attr_crev = nodes.new("ShaderNodeAttribute")
    attr_crev.attribute_name = "crevice_fac"
    attr_bskel = nodes.new("ShaderNodeAttribute")
    attr_bskel.attribute_name = "base_skel_fac"

    tc = nodes.new("ShaderNodeTexCoord")
    noise_mottle = nodes.new("ShaderNodeTexNoise")
    noise_mottle.inputs["Scale"].default_value = 28.0
    noise_mottle.inputs["Detail"].default_value = 5.0
    links.new(tc.outputs["Object"], noise_mottle.inputs["Vector"])

    noise_skin = nodes.new("ShaderNodeTexNoise")
    noise_skin.inputs["Scale"].default_value = 160.0
    noise_skin.inputs["Detail"].default_value = 6.0
    noise_skin.inputs["Roughness"].default_value = 0.55
    links.new(tc.outputs["Object"], noise_skin.inputs["Vector"])

    # EXACT goal visual right palette: luminous glowing fiery coral-orange-red plump fleshy lobules!
    mix_bv = common.mix_color(nodes, links, 0.20, attr_bead.outputs["Fac"], noise_mottle.outputs["Fac"])
    flesh_ramp = common.add_color_ramp(
        nodes,
        [
            (0.08, (0.140, 0.012, 0.004, 1.0)),  # deep velvety crimson cleft between plump radial folds
            (0.42, (0.640, 0.075, 0.008, 1.0)),  # vivid fiery crimson-orange coral flesh
            (0.78, (0.880, 0.145, 0.014, 1.0)),  # luminous glowing coral-orange-red cushion
            (0.96, (0.960, 0.230, 0.026, 1.0)),  # warm sunlit tangerine-coral highlight on fat rib tops
        ],
    )
    links.new(mix_bv.outputs[2], flesh_ramp.inputs["Fac"])

    # Crisp icy pale-cyan / frosty lavender-white radial septal streaks + outer scalloped rim accents (EXACT Image 0!)
    mottle_gate = common.add_color_ramp(nodes, [(0.22, (0.38, 0.38, 0.38, 1.0)), (0.68, (1.0, 1.0, 1.0, 1.0))])
    links.new(noise_mottle.outputs["Fac"], mottle_gate.inputs["Fac"])
    math_rib_m = nodes.new("ShaderNodeMath")
    math_rib_m.operation = "MULTIPLY"
    links.new(attr_rib.outputs["Fac"], math_rib_m.inputs[0])
    links.new(mottle_gate.outputs["Color"], math_rib_m.inputs[1])
    # Boost cyan-aqua intensity along outer scalloped bolster rim just like Image 0!
    math_rim_b = nodes.new("ShaderNodeMath")
    math_rim_b.operation = "MULTIPLY"
    links.new(attr_rib.outputs["Fac"], math_rim_b.inputs[0])
    links.new(attr_orim.outputs["Fac"], math_rim_b.inputs[1])
    math_rib_tot = nodes.new("ShaderNodeMath")
    math_rib_tot.operation = "MAXIMUM"
    links.new(math_rib_m.outputs["Value"], math_rib_tot.inputs[0])
    links.new(math_rim_b.outputs["Value"], math_rib_tot.inputs[1])
    math_rib_str = nodes.new("ShaderNodeMath")
    math_rib_str.operation = "MULTIPLY"
    math_rib_str.inputs[1].default_value = 0.78
    links.new(math_rib_tot.outputs["Value"], math_rib_str.inputs[0])
    # Outer rim tips shift cool icy turquoise-cyan; inner radial streaks stay frosty pale lavender-white!
    rib_col = common.mix_color(nodes, links, attr_orim.outputs["Fac"], (0.740, 0.860, 0.960, 1.0), (0.180, 0.820, 0.940, 1.0))
    mix_ribs = common.mix_color(nodes, links, math_rib_str.outputs["Value"], flesh_ramp.outputs["Color"], rib_col.outputs[2])

    # Soft cool frosty lavender-cyan pinched oral center & subtle violet inner collar (EXACT Image 0 — ZERO black pit!)
    math_iring = nodes.new("ShaderNodeMath")
    math_iring.operation = "MULTIPLY"
    math_iring.inputs[1].default_value = 0.42
    links.new(attr_iring.outputs["Fac"], math_iring.inputs[0])
    mix_iring = common.mix_color(nodes, links, math_iring.outputs["Value"], mix_ribs.outputs[2], (0.340, 0.460, 0.720, 1.0))

    math_oral = nodes.new("ShaderNodeMath")
    math_oral.operation = "MULTIPLY"
    math_oral.inputs[1].default_value = 0.82
    links.new(attr_oral.outputs["Fac"], math_oral.inputs[0])
    mix_oral = common.mix_color(nodes, links, math_oral.outputs["Value"], mix_iring.outputs[2], (0.420, 0.660, 0.760, 1.0))

    # AO + deep ruby contact shadow between overlapping heads + recessed dark stony pedicel base
    mix_ao = common.mix_color(nodes, links, 0.84, mix_oral.outputs[2], ao_ramp.outputs["Color"], blend_type="MULTIPLY")
    math_crev = nodes.new("ShaderNodeMath")
    math_crev.operation = "MULTIPLY"
    math_crev.inputs[1].default_value = 0.82
    links.new(attr_crev.outputs["Fac"], math_crev.inputs[0])
    mix_crev = common.mix_color(nodes, links, math_crev.outputs["Value"], mix_ao.outputs[2], (0.045, 0.005, 0.004, 1.0))

    mix_skel = common.mix_color(nodes, links, attr_bskel.outputs["Fac"], mix_crev.outputs[2], (0.055, 0.022, 0.026, 1.0))
    links.new(mix_skel.outputs[2], bsdf.inputs["Base Color"])

    # Gentle Normal.Z-masked warm coral biofluorescence on sunlit tops only (keeps deep shadowed under-rims rich!)
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (0.94, 0.16, 0.016, 1.0)
        geom_a = nodes.new("ShaderNodeNewGeometry")
        sep_na = nodes.new("ShaderNodeSeparateXYZ")
        links.new(geom_a.outputs["Normal"], sep_na.inputs["Vector"])
        nz_map = nodes.new("ShaderNodeMapRange")
        nz_map.clamp = True
        nz_map.inputs["From Min"].default_value = -0.05
        nz_map.inputs["From Max"].default_value = 0.55
        nz_map.inputs["To Min"].default_value = 0.0
        nz_map.inputs["To Max"].default_value = 1.0
        links.new(sep_na.outputs["Z"], nz_map.inputs["Value"])

        inv_sk = nodes.new("ShaderNodeMath")
        inv_sk.operation = "SUBTRACT"
        inv_sk.inputs[0].default_value = 1.0
        links.new(attr_bskel.outputs["Fac"], inv_sk.inputs[1])
        em_1 = nodes.new("ShaderNodeMath")
        em_1.operation = "MULTIPLY"
        links.new(inv_sk.outputs["Value"], em_1.inputs[0])
        links.new(ao.outputs["AO"], em_1.inputs[1])
        em_2 = nodes.new("ShaderNodeMath")
        em_2.operation = "MULTIPLY"
        links.new(em_1.outputs["Value"], em_2.inputs[0])
        links.new(nz_map.outputs["Result"], em_2.inputs[1])
        em_str = nodes.new("ShaderNodeMath")
        em_str.operation = "MULTIPLY"
        em_str.inputs[1].default_value = 0.055
        links.new(em_2.outputs["Value"], em_str.inputs[0])
        links.new(em_str.outputs["Value"], bsdf.inputs["Emission Strength"])

    # Soft, plump, water-inflated fleshy LPS optics (NO sponge pores, NO hard candy gloss!)
    rough_map = nodes.new("ShaderNodeMapRange")
    rough_map.clamp = True
    rough_map.inputs["From Min"].default_value = 0.0
    rough_map.inputs["From Max"].default_value = 1.0
    rough_map.inputs["To Min"].default_value = 0.48
    rough_map.inputs["To Max"].default_value = 0.28
    links.new(attr_bead.outputs["Fac"], rough_map.inputs["Value"])
    links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    common.set_input(bsdf, "IOR", 1.09)
    common.set_input(bsdf, "Specular IOR Level", 0.20)
    common.set_input(bsdf, "Subsurface Weight", 0.56)
    common.set_input(bsdf, "Subsurface Scale", 0.015)
    common.set_input(bsdf, "Subsurface Radius", (1.0, 0.18, 0.05))
    common.set_input(bsdf, "Coat Weight", 0.04)
    common.set_input(bsdf, "Coat Roughness", 0.22)

    # Gentle biological flesh micro-bump (smooth inflated coral skin — NOT sponge!)
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.18
    bump.inputs["Distance"].default_value = 0.0014
    links.new(noise_skin.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    acan.data.materials.clear()
    acan.data.materials.append(mat)
    return acan


def _add_flowing_tendril(
    bm: bmesh.types.BMesh,
    base_pt: Vector,
    init_dir: Vector,
    arch_axis: Vector,
    side_axis: Vector,
    length: float,
    base_rad: float,
    droop_angle: float,
    sway_angle: float,
    sway_phase: float,
    tip_curl_angle: float,
    tent_rand_val: float,
    n_seg: int = 20,
    sides: int = 8,
    tip_fac_list: list[float] | None = None,
    rand_list: list[float] | None = None,
) -> None:
    """True constant-arc-length tangent-integrated soft flowing anemone tendril with graceful S-waves."""
    pts = [base_pt.copy()]
    rads = [base_rad]
    ds = length / n_seg
    t_dir = init_dir.normalized()
    # Orthonormal frame along tendril
    a_ax = (arch_axis - t_dir * arch_axis.dot(t_dir))
    if a_ax.length < 1e-5:
        a_ax = Vector((0.0, 0.0, 1.0)).cross(t_dir)
    a_ax.normalize()
    s_ax = t_dir.cross(a_ax).normalized()
    if s_ax.dot(side_axis) < 0.0:
        s_ax = -s_ax

    p = base_pt.copy()
    for i in range(1, n_seg + 1):
        t = i / n_seg
        # Smooth progressive droop + continuous sinuous S-wave curvature + buoyant curled tip hook
        d_arch = (droop_angle * (0.45 + 1.10 * t) + tip_curl_angle * max(0.0, (t - 0.55) / 0.45) ** 1.4) / n_seg
        d_sway = (sway_angle * math.cos(t * math.pi * 1.85 + sway_phase) * 1.45) / n_seg
        # Rotate tangent cleanly around s_ax (arch/droop) and a_ax (S-sway) preserving exact unit length!
        rot_arch = Matrix.Rotation(d_arch, 3, s_ax)
        t_dir = (rot_arch @ t_dir).normalized()
        a_ax = (rot_arch @ a_ax).normalized()
        rot_sway = Matrix.Rotation(d_sway, 3, a_ax)
        t_dir = (rot_sway @ t_dir).normalized()
        s_ax = (rot_sway @ s_ax).normalized()

        p = p + t_dir * ds
        pts.append(p.copy())
        # Soft gentle taper with tiny plush rounded bead at tip (never bulbous or spiky)
        if t < 0.85:
            rad = base_rad * (1.0 - 0.14 * (t / 0.85))
        else:
            u = (t - 0.85) / 0.15
            rad = base_rad * (0.86 + 0.18 * math.sin(u * math.pi * 0.72))
        rads.append(rad)

    rings = []
    prev_up = Vector((0.0, 1.0, 0.0))
    for i, (pt, rad) in enumerate(zip(pts, rads)):
        t = i / n_seg
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == n_seg:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        side = tan.cross(prev_up)
        if side.length < 1e-4:
            alt = Vector((1.0, 0.0, 0.0)) if abs(tan.x) < 0.8 else Vector((0.0, 1.0, 0.0))
            side = tan.cross(alt)
        side.normalize()
        up = side.cross(tan).normalized()
        prev_up = up

        ring = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            v = bm.verts.new(pt + (side * math.cos(ang) + up * math.sin(ang)) * rad)
            ring.append(v)
            if tip_fac_list is not None:
                tip_fac_list.append(t * 0.94)
            if rand_list is not None:
                rand_list.append(tent_rand_val)
        rings.append(ring)

    for i in range(n_seg):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    # Smooth 3-ring rounded tip dome
    end_tan = (pts[-1] - pts[-2]).normalized()
    cap_rad = rads[-1]
    prev_ring = rings[-1]
    for k in (1, 2):
        phi = (k / 3.0) * (math.pi * 0.5)
        ring_k = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            v = bm.verts.new(
                pts[-1]
                + end_tan * (math.sin(phi) * cap_rad * 0.95)
                + (side * math.cos(ang) + up * math.sin(ang)) * (math.cos(phi) * cap_rad)
            )
            ring_k.append(v)
            if tip_fac_list is not None:
                tip_fac_list.append(0.96 + 0.02 * k)
            if rand_list is not None:
                rand_list.append(tent_rand_val)
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((prev_ring[s], prev_ring[sn], ring_k[sn], ring_k[s]))
        prev_ring = ring_k

    v_tip = bm.verts.new(pts[-1] + end_tan * (cap_rad * 1.02))
    if tip_fac_list is not None:
        tip_fac_list.append(1.0)
    if rand_list is not None:
        rand_list.append(tent_rand_val)
    for s in range(sides):
        sn = (s + 1) % sides
        bm.faces.new((prev_ring[s], prev_ring[sn], v_tip))


def build_anemone_goniopora(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Lush billowing dome of 900 softly flowing, constant-arc-length S-curved translucent peach-coral tendrils."""
    snap_loc, _ = common.surface_snap_point(rock_obj, 0.73, -0.34, 0.14, ray_from_above=False)
    # Recessed snugly into rock cradle so ZERO bare conical stalk shows underneath!
    origin = snap_loc + Vector((0.0, -0.02, -0.012))

    r = common.rng(2014)
    bm = bmesh.new()
    tip_facs: list[float] = []
    rand_vals: list[float] = []

    ret_core = bmesh.ops.create_icosphere(
        bm, subdivisions=2, radius=0.072,
        matrix=Matrix.Translation((0.0, 0.0, 0.032)) @ Matrix.Diagonal((1.08, 0.95, 0.72, 1.0)),
    )
    for _ in ret_core["verts"]:
        tip_facs.append(0.10)
        rand_vals.append(0.0)

    # Denser, finer, taller hemispherical puffball halo of 1,100 supple translucent salmon-coral anemone filaments!
    n_tent = 1100
    golden_angle = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(n_tent):
        u = (i + 0.5) / n_tent
        # Extend lower skirt down to -0.36 rad so basal stalks stay completely concealed on rock cradle!
        elev = math.asin(u * 0.99) * 1.28 - 0.36 + r.uniform(-0.04, 0.04)
        az = i * golden_angle + r.uniform(-0.12, 0.12)

        # Round puffball hemisphere hiding basal stalks cleanly
        x_scale = 0.52 if math.cos(az) > 0.0 else 0.64
        init_dir = Vector((
            math.cos(elev) * math.cos(az) * x_scale - 0.05,
            math.cos(elev) * math.sin(az) * 0.58,
            math.sin(elev) + 0.96,
        )).normalized()

        rad_horiz = Vector((math.cos(az), math.sin(az), 0.0))
        tan_swirl = Vector((-math.sin(az), math.cos(az), 0.0))
        arch_axis = (rad_horiz * 0.85 - Vector((0.0, 0.0, 0.55))).normalized()
        side_axis = (tan_swirl + Vector((-0.30, -0.10, 0.0))).normalized()

        base_pt = Vector((
            math.cos(az) * math.cos(elev),
            math.sin(az) * math.cos(elev),
            max(0.0, math.sin(elev)) * 0.64,
        )) * r.uniform(0.038, 0.080)
        # Keep right-facing tendrils clear of clam & cap high-elevation length so NO stray antenna shoots above dome!
        clam_guard = 0.84 if math.cos(az) > 0.20 else 1.0
        crown_cap = 0.88 if elev > 0.65 else 1.0
        length = r.uniform(0.24, 0.36) * clam_guard * crown_cap

        # Soft flowing current-swept S-curves
        droop_angle = r.uniform(0.84, 1.48) * (0.48 + 0.52 * math.cos(max(0.0, elev)))
        sway_sign = -1.0 if (i % 2 == 0) else 1.0
        sway_angle = sway_sign * r.uniform(1.15, 1.95)
        sway_phase = r.uniform(-0.7, 0.7)
        tip_curl = -r.uniform(0.72, 1.24) if elev < 0.45 else r.uniform(-0.50, 0.50)

        # ~25% finer supple filaments for plush anemone density!
        base_r = r.uniform(0.0036, 0.0046)
        _add_flowing_tendril(
            bm,
            base_pt=base_pt,
            init_dir=init_dir,
            arch_axis=arch_axis,
            side_axis=side_axis,
            length=length,
            base_rad=base_r,
            droop_angle=droop_angle,
            sway_angle=sway_angle,
            sway_phase=sway_phase,
            tip_curl_angle=tip_curl,
            tent_rand_val=float(r.random()),
            n_seg=20,
            sides=8,
            tip_fac_list=tip_facs,
            rand_list=rand_vals,
        )

    anemone = common.create_mesh_object("Coral_14_Anemone_Goniopora_RightFront", bm, col)
    anemone.location = origin

    mesh = anemone.data
    attr_t = mesh.attributes.new(name="tip_fac", type="FLOAT", domain="POINT")
    attr_t.data.foreach_set("value", np.array(tip_facs, dtype=np.float32))
    attr_r = mesh.attributes.new(name="tent_rand", type="FLOAT", domain="POINT")
    attr_r.data.foreach_set("value", np.array(rand_vals, dtype=np.float32))

    mat = bpy.data.materials.new("Mat_Anemone_RosePeach")
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    attr_tn = nodes.new("ShaderNodeAttribute")
    attr_tn.attribute_name = "tip_fac"

    # Warm dusty rose-salmon glow (deeper upper stops + lower emission stop sunlit crown from bleaching ivory-white!)
    ramp_rose = common.add_color_ramp(
        nodes,
        [
            (0.00, (0.44, 0.045, 0.022, 1.0)),  # deep glowing rose-terracotta core
            (0.46, (0.84, 0.145, 0.072, 1.0)),  # saturated warm salmon-coral shaft
            (0.84, (0.90, 0.220, 0.120, 1.0)),  # warm dusty rose-salmon upper filament
            (1.00, (0.78, 0.440, 0.380, 1.0)),  # soft translucent rose-peach rounded tip (zero ivory bleach!)
        ],
    )
    links.new(attr_tn.outputs["Fac"], ramp_rose.inputs["Fac"])
    links.new(ramp_rose.outputs["Color"], bsdf.inputs["Base Color"])

    common.set_input(bsdf, "IOR", 1.07)
    common.set_input(bsdf, "Roughness", 0.24)
    common.set_input(bsdf, "Specular IOR Level", 0.15)
    common.set_input(bsdf, "Subsurface Weight", 0.66)
    common.set_input(bsdf, "Subsurface Scale", 0.022)
    common.set_input(bsdf, "Subsurface Radius", (1.0, 0.34, 0.15))
    common.set_input(bsdf, "Coat Weight", 0.0)
    common.set_input(bsdf, "Coat Roughness", 0.5)

    emit_anem = common.add_color_ramp(
        nodes,
        [
            (0.40, (0.14, 0.022, 0.010, 1.0)),
            (0.88, (0.30, 0.110, 0.065, 1.0)),
            (1.00, (0.42, 0.620, 0.540, 1.0)),
        ],
    )
    links.new(attr_tn.outputs["Fac"], emit_anem.inputs["Fac"])
    if "Emission Color" in bsdf.inputs:
        links.new(emit_anem.outputs["Color"], bsdf.inputs["Emission Color"])
        common.set_input(bsdf, "Emission Strength", 0.08)

    # Mix 24% Translucent BSDF for authentic luminous backlit rose-peach tentacles (softens opaque self-shadows!)
    translucent_a = nodes.new("ShaderNodeBsdfTranslucent")
    links.new(ramp_rose.outputs["Color"], translucent_a.inputs["Color"])
    mix_sh_a = nodes.new("ShaderNodeMixShader")
    mix_sh_a.inputs["Fac"].default_value = 0.24
    out_na = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    links.new(bsdf.outputs["BSDF"], mix_sh_a.inputs[1])
    links.new(translucent_a.outputs["BSDF"], mix_sh_a.inputs[2])
    links.new(mix_sh_a.outputs["Shader"], out_na.inputs["Surface"])

    anemone.data.materials.clear()
    anemone.data.materials.append(mat)
    return anemone


def build_all_lps(rock_obj: bpy.types.Object) -> list[bpy.types.Object]:
    col = common.ensure_collection("Reef_Corals")
    out = [
        build_torch_euphyllia(rock_obj, col),
        build_hammer_lps(rock_obj, col),
        build_acanthastrea_cluster(rock_obj, col),
        build_anemone_goniopora(rock_obj, col),
    ]
    print(f"[build_corals_lps] Built {len(out)} LPS colonies")
    return out
