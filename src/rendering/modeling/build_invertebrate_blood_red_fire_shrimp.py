"""Original Blood Red Fire Shrimp (Lysmata debelius) 3D asset (AQ-217).
Generates 512x512 procedural PBR maps (BaseColor, Normal, ORM), deep velvety blood-red
caridean body with crisp snow-white polka dots strictly across the cephalothorax carapace
and tail uropods (solid crimson abdomen, distinguishing L. debelius from L. amboinensis
and L. splendida), crimson upper walking legs transitioning into snow-white lower "socks",
3 pairs of long sweeping snow-white whip antennae, and a 13-bone looping animation rig.
"""

import importlib
import json
import math
import sys
from pathlib import Path

from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import invertebrate_common as ic  # noqa: E402

importlib.reload(ic)
import numpy as np  # noqa: E402

ASSET_ID = 'invertebrate-blood-red-fire-shrimp'
SPECIES_ID = 'blood-red-fire-shrimp'
CLIP_NAME = 'fire_shrimp_rock'


def build_fire_shrimp_textures(size=512):
    lin = (np.arange(size, dtype=np.float64) + 0.5) / size
    u, v = np.meshgrid(lin, lin)

    rgb = np.zeros((size, size, 3), dtype=np.float64)
    height = np.zeros((size, size), dtype=np.float64)
    rough = np.full((size, size), 0.24, dtype=np.float64)
    metal = np.zeros((size, size), dtype=np.float64)
    ao = np.full((size, size), 0.92, dtype=np.float64)

    crimson_bright = np.array([0.82, 0.032, 0.024])
    crimson_deep = np.array([0.46, 0.012, 0.014])
    crimson_velvet = np.array([0.66, 0.022, 0.020])
    white_col = np.array([0.97, 0.98, 1.00])

    # ------------------------------------------------------------------
    # 1. Body Carapace & Somites (u < 0.72, v >= 0.46)
    #    ub in [0, 0.44] = cephalothorax (carapace with crisp white polka dots!)
    #    ub in [0.44, 1.0] = 6 solid velvety blood-red abdominal somites
    # ------------------------------------------------------------------
    body_mask = (u < 0.72) & (v >= 0.46)
    ub = np.clip((u - 0.02) / 0.68, 0.0, 1.0)
    vb = np.clip((v - 0.46) / 0.50, 0.0, 1.0)  # 0=ventral, 1=dorsal ridge
    bn1 = ic.np_fbm(ub * 18.0, vb * 14.0, octaves=4, seed=411)
    bn2 = ic.np_fbm(ub * 54.0, vb * 42.0, octaves=3, seed=417)

    # Rich velvety blood-red gradient: glowing scarlet on dorsal crest, deep wine-garnet lower flank
    dorsal_glow = ic.np_smoothstep(0.18, 0.88, vb)
    body_rgb = (
        crimson_deep[None, None, :] * (1.0 - dorsal_glow[:, :, None])
        + crimson_bright[None, None, :] * dorsal_glow[:, :, None]
    )
    body_rgb = body_rgb * (0.88 + 0.22 * bn1[:, :, None])

    # Crisp snow-white polka dots scattered across the cephalothorax carapace (ub in [0.10, 0.43])
    # Diagnostic of Lysmata debelius: distinct round white dots on carapace & pleural edge, NOT abdomen!
    carapace_spots = [
        (0.15, 0.56, 0.022),
        (0.21, 0.34, 0.025),
        (0.22, 0.74, 0.021),
        (0.27, 0.50, 0.027),
        (0.29, 0.22, 0.022),
        (0.32, 0.80, 0.020),
        (0.34, 0.38, 0.026),
        (0.37, 0.62, 0.025),
        (0.40, 0.24, 0.022),
        (0.41, 0.48, 0.024),
        (0.43, 0.74, 0.019),
    ]
    dot_mask = np.zeros_like(ub)
    for su, sv, sr in carapace_spots:
        # Correct aspect ratio between ub (0.68 span) and vb (0.50 span) so dots are crisp circles
        d = np.hypot((ub - su) * 1.32, (vb - sv) * 0.96)
        dot = 1.0 - ic.np_smoothstep(sr * 0.62, sr, d)
        dot_mask = np.maximum(dot_mask, dot)
    # Tiny white spot near posterior 6th somite flank
    d_post = np.hypot((ub - 0.86) * 1.32, (vb - 0.42) * 0.96)
    dot_mask = np.maximum(dot_mask, 1.0 - ic.np_smoothstep(0.012, 0.020, d_post))

    body_rgb = body_rgb * (1.0 - dot_mask[:, :, None]) + white_col[None, None, :] * dot_mask[:, :, None]

    # Subtle abdominal somite groove darkening along ub > 0.44 (6 crisp somite plates)
    somite_t = (np.maximum(0.0, np.cos((ub - 0.44) * 12.0 * math.pi)) ** 10) * ic.np_smoothstep(0.38, 0.48, ub)
    body_rgb *= (1.0 - 0.34 * somite_t[:, :, None])
    body_h = 0.14 * bn2 - 0.38 * somite_t + 0.08 * dot_mask
    body_rough = 0.12 + 0.09 * bn2 - 0.02 * dot_mask
    body_ao = 0.93 - 0.28 * somite_t

    # ------------------------------------------------------------------
    # 2. 5-Lobed Velvety Blood-Red Tail Fan with Crisp White Tip Dots (u >= 0.72, v >= 0.46)
    # ------------------------------------------------------------------
    tail_mask = (u >= 0.72) & (v >= 0.46)
    ut = np.clip((u - 0.72) / 0.26, 0.0, 1.0)
    vt = np.clip((v - 0.46) / 0.50, 0.0, 1.0)
    # Crisp white marginal dots near the distal tips of outer/inner uropods & telson tip
    t_spots = [
        (0.14, 0.74, 0.055),
        (0.86, 0.74, 0.055),
        (0.32, 0.82, 0.045),
        (0.68, 0.82, 0.045),
        (0.50, 0.86, 0.042),
    ]
    tail_white = np.zeros_like(ut)
    for su, sv, sr in t_spots:
        tail_white = np.maximum(tail_white, 1.0 - ic.np_smoothstep(sr * 0.55, sr, np.hypot((ut - su) * 1.1, vt - sv)))
    tail_rgb = crimson_velvet[None, None, :] * (1.0 - tail_white[:, :, None]) + white_col[None, None, :] * tail_white[:, :, None]
    tail_h = 0.12 * np.sin(ut * 18.0 * math.pi)

    # ------------------------------------------------------------------
    # 3. Pure Snow-White Whip Antennae & Front Cleaning Chelipeds (u < 0.45, v < 0.46)
    # ------------------------------------------------------------------
    white_app_mask = (u < 0.45) & (v < 0.46)
    vw = np.clip(v / 0.46, 0.0, 1.0)
    wn = ic.np_fbm(u * 24.0, vw * 24.0, octaves=3, seed=431)
    white_app_rgb = np.array([0.97, 0.98, 1.00])[None, None, :] * (0.95 + 0.05 * wn[:, :, None])

    # ------------------------------------------------------------------
    # 4. Crimson Upper Walking Legs -> Crisp Snow-White Lower "Socks" (0.45 <= u < 0.78, v < 0.46)
    #    v runs along limb length: v=0.04 (proximal shoulder) -> v=0.42 (distal foot tip)
    # ------------------------------------------------------------------
    leg_mask = (u >= 0.45) & (u < 0.78) & (v < 0.46)
    vl = np.clip((v - 0.04) / 0.38, 0.0, 1.0)
    sock_t = ic.np_smoothstep(0.46, 0.56, vl)
    leg_rgb = crimson_bright[None, None, :] * (1.0 - sock_t[:, :, None]) + white_col[None, None, :] * sock_t[:, :, None]
    # Tiny white knee speck near proximal crimson segment
    knee_dot = 1.0 - ic.np_smoothstep(0.03, 0.06, np.abs(vl - 0.24))
    leg_rgb = leg_rgb * (1.0 - 0.35 * knee_dot[:, :, None]) + white_col[None, None, :] * (0.35 * knee_dot[:, :, None])

    # ------------------------------------------------------------------
    # 5. Glossy Obsidian Eyes (u >= 0.78, v < 0.24) & Crimson Rostrum (u >= 0.78, 0.24 <= v < 0.46)
    # ------------------------------------------------------------------
    eye_mask = (u >= 0.78) & (v < 0.24)
    eye_rgb = np.broadcast_to(np.array([0.012, 0.012, 0.022]), (size, size, 3))
    ros_mask = (u >= 0.78) & (v >= 0.24) & (v < 0.46)
    ros_rgb = np.broadcast_to(crimson_bright, (size, size, 3))

    for mask, r_vals, h_vals, rg_vals, ao_vals in (
        (body_mask, body_rgb, body_h, body_rough, body_ao),
        (tail_mask, tail_rgb, tail_h, np.full_like(u, 0.14), np.full_like(u, 0.92)),
        (white_app_mask, white_app_rgb, 0.04 * wn, np.full_like(u, 0.16), np.full_like(u, 0.95)),
        (leg_mask, leg_rgb, 0.06 * sock_t, np.full_like(u, 0.16), np.full_like(u, 0.92)),
        (eye_mask, eye_rgb, np.zeros_like(u), np.full_like(u, 0.04), np.full_like(u, 0.96)),
        (ros_mask, ros_rgb, np.zeros_like(u), np.full_like(u, 0.14), np.full_like(u, 0.92)),
    ):
        rgb[mask] = r_vals[mask]
        height[mask] = h_vals[mask]
        rough[mask] = np.clip(rg_vals[mask], 0.04, 0.96)
        ao[mask] = np.clip(ao_vals[mask], 0.2, 1.0)

    norm = ic.derive_normal_from_height(height, strength=2.6)
    return ic.create_and_pack_pbr_textures(ASSET_ID, rgb, norm, rough, metal, ao, size=size)


def fire_shrimp_body_profile(s):
    """Slightly stockier, sleekly arched caridean profile characteristic of Lysmata debelius."""
    y = ic.lerp(-0.0195, 0.0260, s)
    if s < 0.43:
        t = s / 0.43
        z_center = 0.0142 + 0.0032 * math.sin(t * math.pi * 0.65)
        rx = 0.0013 + 0.0049 * (math.sin(t * math.pi * 0.58) ** 0.70)
        rz = 0.0012 + 0.0054 * (math.sin(t * math.pi * 0.60) ** 0.68)
    else:
        t = (s - 0.43) / 0.57
        z_center = 0.0172 + 0.0024 * math.sin(t * math.pi * 0.66) - 0.0114 * (t ** 1.45)
        rx = ic.lerp(0.0057, 0.0020, ic.smoothstep(0.0, 1.0, t ** 0.95))
        rz = ic.lerp(0.0061, 0.0018, ic.smoothstep(0.0, 1.0, t ** 0.95))
        somite_phase = (t * 6.0) % 1.0
        plate_step = 1.0 + 0.08 * math.sin(somite_phase * math.pi)
        rx *= plate_step
        rz *= plate_step
    return y, z_center, rx, rz


def shrimp_weights(s):
    if s < 0.36:
        return {'root': 1.0}
    if s < 0.56:
        f = (s - 0.36) / 0.20
        return {'root': 1.0 - f, 'abdomen_1': f}
    if s < 0.80:
        f = (s - 0.56) / 0.24
        return {'abdomen_1': 1.0 - f, 'abdomen_2': f}
    f = (s - 0.80) / 0.20
    return {'abdomen_2': 1.0 - f, 'tail_fan': f}


def build_fire_shrimp_geometry_and_rig(mat):
    verts, faces, loop_uvs, vert_weights = [], [], [], []

    # 1. Cephalothorax + 6 Abdominal Somites
    n_s = 36
    n_ring = 22
    body_grid, body_uvs, body_wts = [], [], []
    for i_s in range(n_s + 1):
        s = i_s / n_s
        y, z_c, rx, rz = fire_shrimp_body_profile(s)
        w_dict = shrimp_weights(s)
        ds = 0.02
        y2, z2, _, _ = fire_shrimp_body_profile(min(1.0, s + ds))
        y1, z1, _, _ = fire_shrimp_body_profile(max(0.0, s - ds))
        tan = Vector((0.0, y2 - y1, z2 - z1)).normalized()
        up_n = Vector((0.0, -tan.z, tan.y)).normalized()

        row_pts, row_uvs, row_wts = [], [], []
        for ir in range(n_ring):
            th = 2.0 * math.pi * ir / n_ring
            sin_t, cos_t = math.sin(th), math.cos(th)
            local_x = rx * sin_t
            local_z = rz * cos_t * (1.06 if cos_t > 0 else 0.92)
            pos = Vector((local_x, y, z_c)) + up_n * local_z
            row_pts.append(pos)
            dorsal_dist = abs(math.atan2(sin_t, cos_t)) / math.pi
            v_uv = 0.96 - 0.46 * dorsal_dist
            u_uv = 0.03 + 0.66 * s
            row_uvs.append((u_uv, v_uv))
            row_wts.append(w_dict)
        body_grid.append(row_pts)
        body_uvs.append(row_uvs)
        body_wts.append(row_wts)

    body_v_start = len(verts)
    ic.append_surface_grid(verts, faces, loop_uvs, vert_weights, body_grid, body_uvs, body_wts, closed_u=False, closed_v=True)

    nose_idx = len(verts)
    y0, z0, _, _ = fire_shrimp_body_profile(0.0)
    verts.append((0.0, y0 - 0.0012, z0 + 0.0005))
    vert_weights.append({'root': 1.0})
    for ir in range(n_ring):
        i0 = body_v_start + ir
        i1 = body_v_start + ((ir + 1) % n_ring)
        faces.append((nose_idx, i1, i0))
        loop_uvs.extend([(0.03, 0.78), body_uvs[0][ir], body_uvs[0][(ir + 1) % n_ring]])

    rear_idx = len(verts)
    y1, z1, _, _ = fire_shrimp_body_profile(1.0)
    verts.append((0.0, y1 + 0.0012, z1 - 0.0004))
    vert_weights.append({'tail_fan': 1.0})
    rear_base = body_v_start + n_s * n_ring
    for ir in range(n_ring):
        i0 = rear_base + ir
        i1 = rear_base + ((ir + 1) % n_ring)
        faces.append((rear_idx, i0, i1))
        loop_uvs.extend([(0.68, 0.78), body_uvs[-1][ir], body_uvs[-1][(ir + 1) % n_ring]])

    # 2. Serrated Crimson Rostrum + Stalked Glossy Obsidian Eyes
    ros_pts = [
        Vector((0.0, -0.0170, 0.0152)),
        Vector((0.0, -0.0222, 0.0165)),
        Vector((0.0, -0.0272, 0.0182)),
        Vector((0.0, -0.0312, 0.0195)),
    ]
    ic.append_limb_tube(
        verts, faces, loop_uvs, vert_weights,
        ros_pts, [0.0011, 0.00075, 0.00048, 0.00018], (0.80, 0.96), (0.26, 0.44),
        [{'root': 1.0}] * 4, ring_seg=6, aspect=1.55,
    )
    for sign in (-1.0, 1.0):
        st_pts = [
            Vector((sign * 0.0015, -0.0180, 0.0146)),
            Vector((sign * 0.0030, -0.0205, 0.0160)),
        ]
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            st_pts, [0.00070, 0.00065], (0.80, 0.94), (0.26, 0.34),
            [{'root': 1.0}, {'root': 1.0}], ring_seg=6,
        )
        ic.append_ellipsoid(
            verts, faces, loop_uvs, vert_weights,
            center=(sign * 0.0033, -0.0209, 0.0163),
            radii=(0.00120, 0.00120, 0.00110),
            u_range=(0.80, 0.96), v_range=(0.04, 0.22),
            w_dict={'root': 1.0}, seg_u=12, seg_v=8,
        )

    # 3. 5-Lobed Crimson Tail Fan with Crisp White Distal Spots
    fan_root = Vector((0.0, 0.0254, 0.0078))
    lobe_specs = [
        (0.0, 0.0095, 0.0019, 0.82, 0.88),
        (22.0, 0.0102, 0.0026, 0.89, 0.94),
        (-22.0, 0.0102, 0.0026, 0.76, 0.81),
        (46.0, 0.0108, 0.0029, 0.92, 0.98),
        (-46.0, 0.0108, 0.0029, 0.72, 0.78),
    ]
    for yaw_deg, l_len, hw, u0, u1 in lobe_specs:
        ang = math.radians(yaw_deg)
        fwd = Vector((math.sin(ang), math.cos(ang), -0.34)).normalized()
        n_segs = 5
        lobe_pts = [fan_root + fwd * (l_len * (k / (n_segs - 1))) for k in range(n_segs)]
        lobe_rads = [hw * (0.28 + 0.72 * math.sin(max(0.08, k / (n_segs - 1)) * math.pi * 0.86)) for k in range(n_segs)]
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            lobe_pts, lobe_rads, (u0, u1), (0.48, 0.94),
            [{'tail_fan': 1.0}] * n_segs, ring_seg=8, aspect=0.22,
        )

    # 4. Dramatic Long Snow-White Whip Antennae (3 Pairs) & Snow-White Front Chelipeds
    for side_label, sign in (('L', 1.0), ('R', -1.0)):
        b_mid = f'antenna_{side_label}'
        b_tip = f'antenna_{side_label}_tip'
        # Pair 1: Extra-long sweeping snow-white fire-shrimp whips
        a1_pts, a1_rads, a1_wts = [], [], []
        for ai in range(12):
            ua = ai / 11.0
            ax = sign * (0.0022 + 0.0255 * math.sin(ua * math.pi * 0.72) + 0.0055 * (ua ** 2))
            ay = -0.0180 - 0.0360 * ua + 0.007 * math.sin(ua * math.pi)
            az = 0.0136 + 0.0175 * (ua ** 1.15) - 0.0035 * math.sin(ua * math.pi * 1.4)
            a1_pts.append(Vector((ax, ay, az)))
            a1_rads.append(ic.lerp(0.00054, 0.00018, ua))
            if ua < 0.16:
                a1_wts.append({'root': 0.7, b_mid: 0.3})
            elif ua < 0.55:
                f = (ua - 0.16) / 0.39
                a1_wts.append({b_mid: 1.0 - 0.4 * f, b_tip: 0.4 * f})
            else:
                f = (ua - 0.55) / 0.45
                a1_wts.append({b_mid: 0.6 * (1.0 - f), b_tip: 0.4 + 0.6 * f})
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            a1_pts, a1_rads, (0.04, 0.42), (0.04, 0.42),
            a1_wts, ring_seg=6,
        )

        # Pair 2: Sweeping high-arching white antennules
        a2_pts, a2_wts = [], []
        for ai in range(8):
            ua = ai / 7.0
            ax = sign * (0.0014 + 0.0135 * ua)
            ay = -0.0185 - 0.0155 * math.sin(ua * math.pi * 0.55) + 0.0210 * (ua ** 2)
            az = 0.0148 + 0.0225 * (ua ** 0.90)
            a2_pts.append(Vector((ax, ay, az)))
            a2_wts.append({'root': 0.8, b_mid: 0.2} if ua < 0.2 else {b_mid: 0.7, b_tip: 0.3})
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            a2_pts, [ic.lerp(0.00034, 0.00013, i / 7.0) for i in range(8)], (0.04, 0.42), (0.04, 0.42),
            a2_wts, ring_seg=6,
        )

        # Pair 3: Forward-down delicate sensory antennules
        a3_pts = [
            Vector((sign * 0.0010, -0.0185, 0.0130)),
            Vector((sign * 0.0024, -0.0272, 0.0118)),
            Vector((sign * 0.0044, -0.0360, 0.0128)),
        ]
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            a3_pts, [0.00032, 0.00022, 0.00012], (0.04, 0.42), (0.04, 0.42),
            [{'root': 1.0}, {b_mid: 0.5, 'root': 0.5}, {b_mid: 0.8, 'root': 0.2}], ring_seg=6,
        )

        # Snow-white slender front cleaning chelipeds
        b_claw = f'claw_{side_label}'
        cl_pts = [
            Vector((sign * 0.0026, -0.0146, 0.0104)),
            Vector((sign * 0.0056, -0.0205, 0.0068)),
            Vector((sign * 0.0040, -0.0282, 0.0086)),
            Vector((sign * 0.0028, -0.0328, 0.0104)),
        ]
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            cl_pts, [0.00064, 0.00058, 0.00050, 0.00024], (0.04, 0.42), (0.04, 0.42),
            [{'root': 0.7, b_claw: 0.3}, {'root': 0.2, b_claw: 0.8}, {b_claw: 1.0}, {b_claw: 1.0}],
            ring_seg=7,
        )

    # 5. 3 Pairs of Crimson-to-White-Sock Walking Legs (touching z = 0) + Crimson Pleopods
    walk_legs = [
        (-0.0115, 0.0132, -0.0150, 0.0162, -0.0178),
        (-0.0070, 0.0152, -0.0075, 0.0182, -0.0080),
        (-0.0025, 0.0142, 0.0010, 0.0172, 0.0026),
    ]
    for side_label, sign in (('L', 1.0), ('R', -1.0)):
        b_leg = f'legs_{side_label}'
        for y_sh, x_kn, y_kn, x_ft, y_ft in walk_legs:
            pts = [
                Vector((sign * 0.0032, y_sh, 0.0110)),
                Vector((sign * (x_kn * 0.72), ic.lerp(y_sh, y_kn, 0.45), 0.0128)),
                Vector((sign * x_kn, y_kn, 0.0088)),
                Vector((sign * (x_ft * 0.94), ic.lerp(y_kn, y_ft, 0.7), 0.0036)),
                Vector((sign * x_ft, y_ft, 0.0002)),
            ]
            rads = [0.00066, 0.00072, 0.00058, 0.00044, 0.00020]
            ic.append_limb_tube(
                verts, faces, loop_uvs, vert_weights,
                pts, rads, (0.48, 0.74), (0.04, 0.42),
                [{'root': 0.65, b_leg: 0.35}, {'root': 0.2, b_leg: 0.8}, {b_leg: 1.0}, {b_leg: 1.0}, {b_leg: 1.0}],
                ring_seg=7,
            )

    for k, y_p in enumerate((0.0035, 0.0072, 0.0110, 0.0148, 0.0185)):
        z_top = 0.0116 - 0.0006 * k
        for sign in (-1.0, 1.0):
            p_pts = [
                Vector((sign * 0.0019, y_p, z_top)),
                Vector((sign * 0.0025, y_p + 0.0014, z_top - 0.0030)),
                Vector((sign * 0.0029, y_p + 0.0030, z_top - 0.0054)),
            ]
            w_p = {'pleopods': 0.75, 'abdomen_1' if k < 3 else 'abdomen_2': 0.25}
            ic.append_limb_tube(
                verts, faces, loop_uvs, vert_weights,
                p_pts, [0.00048, 0.00040, 0.00018], (0.48, 0.74), (0.04, 0.20),
                [w_p, w_p, w_p], ring_seg=6, aspect=0.45,
            )

    # 6. 13-Bone Cave-Ledge Cleaner Sway Armature + 49-Frame Looping Clip
    bone_specs = [
        ('root', None, (0.0, -0.006, 0.014), (0.0, -0.018, 0.0145)),
        ('abdomen_1', 'root', (0.0, 0.002, 0.016), (0.0, 0.012, 0.0155)),
        ('abdomen_2', 'abdomen_1', (0.0, 0.012, 0.0155), (0.0, 0.022, 0.0105)),
        ('tail_fan', 'abdomen_2', (0.0, 0.022, 0.0105), (0.0, 0.032, 0.0065)),
        ('antenna_L', 'root', (0.0022, -0.0180, 0.0136), (0.0190, -0.0340, 0.0200)),
        ('antenna_L_tip', 'antenna_L', (0.0190, -0.0340, 0.0200), (0.0290, -0.0520, 0.0290)),
        ('antenna_R', 'root', (-0.0022, -0.0180, 0.0136), (-0.0190, -0.0340, 0.0200)),
        ('antenna_R_tip', 'antenna_R', (-0.0190, -0.0340, 0.0200), (-0.0290, -0.0520, 0.0290)),
        ('claw_L', 'root', (0.0026, -0.0146, 0.0104), (0.0028, -0.0325, 0.0104)),
        ('claw_R', 'root', (-0.0026, -0.0146, 0.0104), (-0.0028, -0.0325, 0.0104)),
        ('pleopods', 'abdomen_1', (0.0, 0.009, 0.0114), (0.0, 0.013, 0.0062)),
        ('legs_L', 'root', (0.0032, -0.007, 0.0110), (0.0165, -0.008, 0.002)),
        ('legs_R', 'root', (-0.0032, -0.007, 0.0110), (-0.0165, -0.008, 0.002)),
    ]

    def animate_frame(phase):
        return {
            'root': (math.radians(1.8 * math.sin(phase * 2.0)), math.radians(3.6 * math.sin(phase)), math.radians(2.8 * math.cos(phase))),
            'abdomen_1': (math.radians(3.0 * math.sin(phase - 0.5)), 0.0, math.radians(2.2 * math.cos(phase - 0.4))),
            'abdomen_2': (math.radians(4.2 * math.sin(phase - 1.0)), 0.0, math.radians(2.8 * math.cos(phase - 0.9))),
            'tail_fan': (math.radians(5.8 * math.sin(phase - 1.5)), 0.0, 0.0),
            'antenna_L': (math.radians(11.0 * math.sin(phase)), math.radians(5.0 * math.cos(phase)), math.radians(18.0 * math.sin(phase + 0.4))),
            'antenna_L_tip': (math.radians(15.0 * math.sin(phase - 0.6)), 0.0, math.radians(20.0 * math.sin(phase - 0.5))),
            'antenna_R': (math.radians(11.0 * math.sin(phase + 1.4)), math.radians(-5.0 * math.cos(phase + 1.4)), math.radians(-18.0 * math.sin(phase + 1.8))),
            'antenna_R_tip': (math.radians(15.0 * math.sin(phase + 0.8)), 0.0, math.radians(-20.0 * math.sin(phase + 0.9))),
            'claw_L': (math.radians(9.0 * math.sin(phase * 2.0)), 0.0, math.radians(5.5 * math.cos(phase))),
            'claw_R': (math.radians(9.0 * math.sin(phase * 2.0 + 1.2)), 0.0, math.radians(-5.5 * math.cos(phase + 1.2))),
            'pleopods': (math.radians(16.0 * math.sin(phase * 2.0)), 0.0, 0.0),
            'legs_L': (0.0, math.radians(-3.0 * max(0.0, math.sin(phase))), math.radians(3.2 * math.sin(phase))),
            'legs_R': (0.0, math.radians(3.0 * max(0.0, math.sin(phase + math.pi))), math.radians(-3.2 * math.sin(phase))),
        }

    return ic.assemble_rigged_invertebrate(
        'Blood_Red_Fire_Shrimp',
        verts, faces, loop_uvs, vert_weights,
        bone_specs, mat, CLIP_NAME, animate_frame,
    )


def main():
    ic.clear_scene_and_setup(samples=24)
    albedo, norm, orm = build_fire_shrimp_textures(size=512)
    mat = ic.build_invertebrate_pbr_material('Fire_Shrimp_Mat', albedo, norm, orm, normal_strength=0.68, spec=0.68)
    arm_obj, mesh_obj, tris = build_fire_shrimp_geometry_and_rig(mat)
    report = ic.save_export_and_render_thumbnail(
        ASSET_ID, SPECIES_ID, arm_obj, mesh_obj,
        elev_deg=22.0, yaw_deg=44.0, margin=1.18,
    )
    report['triangles'] = tris
    print('FIRE_SHRIMP_BUILD_REPORT=' + json.dumps(report, sort_keys=True), flush=True)


if __name__ == '__main__':
    main()
