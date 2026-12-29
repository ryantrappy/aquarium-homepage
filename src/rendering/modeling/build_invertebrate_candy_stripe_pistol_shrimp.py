"""Original Candy-Stripe Pistol Shrimp (Alpheus randalli) 3D asset (AQ-195).

Generates 512x512 procedural PBR maps (BaseColor, Normal, ORM), porcelain-white
carapace & 6 abdominal somites wrapped in vivid scarlet-crimson candy bands,
signature asymmetric oversized snapping claw (right major cheliped) + slender
sand-scooping left minor cheliped, hooded glossy eyes, 5-lobed banded tail fan,
long crimson-and-white ringed sensory antennae, 3 pairs of walking legs grounded
at z = 0, and a 13-bone bulldozing armature + seamless 49-frame Action.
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

ASSET_ID = 'invertebrate-candy-stripe-pistol-shrimp'
SPECIES_ID = 'candy-stripe-pistol-shrimp'
CLIP_NAME = 'pistol_shrimp_bulldoze'


def build_pistol_shrimp_textures(size=512):
    lin = (np.arange(size, dtype=np.float64) + 0.5) / size
    u, v = np.meshgrid(lin, lin)

    rgb = np.zeros((size, size, 3), dtype=np.float64)
    height = np.zeros((size, size), dtype=np.float64)
    rough = np.full((size, size), 0.24, dtype=np.float64)
    metal = np.zeros((size, size), dtype=np.float64)
    ao = np.full((size, size), 0.92, dtype=np.float64)

    pearl_white = np.array([0.96, 0.94, 0.90])
    warm_cream = np.array([0.92, 0.84, 0.72])
    crimson = np.array([0.84, 0.08, 0.06])
    deep_scarlet = np.array([0.62, 0.04, 0.04])
    amber_gold = np.array([0.92, 0.56, 0.16])

    # ------------------------------------------------------------------
    # 1. Candy-Striped Cephalothorax & 6 Abdominal Somites (u < 0.72, v >= 0.46)
    # ------------------------------------------------------------------
    body_mask = (u < 0.72) & (v >= 0.46)
    ub = np.clip((u - 0.02) / 0.68, 0.0, 1.0)
    vb = np.clip((v - 0.46) / 0.50, 0.0, 1.0)  # 0=ventral, 1=dorsal midline
    bn1 = ic.np_fbm(ub * 18.0, vb * 14.0, octaves=4, seed=411)
    bn2 = ic.np_fbm(ub * 48.0, vb * 36.0, octaves=3, seed=419)

    # Diagnostic Alpheus randalli transverse scarlet saddle bands over porcelain-white chitin
    # 5 bold red saddles along carapace + abdomen tapering cleanly toward ventral cream edge
    band_centers = (0.14, 0.34, 0.52, 0.68, 0.84)
    band_widths = (0.068, 0.072, 0.062, 0.056, 0.052)
    red_band = np.zeros_like(ub)
    for bc, bw in zip(band_centers, band_widths):
        # Slight organic diagonal sweep backward toward ventral margin
        dist = np.abs(ub - bc + 0.045 * (1.0 - vb) + 0.015 * (bn1 - 0.5))
        b = 1.0 - ic.np_smoothstep(bw * 0.58, bw * 1.05, dist)
        red_band = np.maximum(red_band, b)

    # Crisp dark-ruby rim along the edges of each crimson saddle, tapering slightly ventrally
    ventral_fade = ic.np_smoothstep(0.14, 0.38, vb)
    band_mask = np.clip(red_band * (0.28 + 0.72 * ventral_fade), 0.0, 1.0)
    band_edge = np.clip(4.0 * band_mask * (1.0 - band_mask), 0.0, 1.0)

    base_white = pearl_white[None, None, :] * (1.0 - 0.35 * bn1[:, :, None]) + warm_cream[None, None, :] * (0.35 * bn1[:, :, None])
    red_col = crimson[None, None, :] * (1.0 - 0.35 * bn2[:, :, None]) + deep_scarlet[None, None, :] * (0.35 * bn2[:, :, None])
    body_rgb = base_white * (1.0 - band_mask[:, :, None]) + red_col * band_mask[:, :, None]
    body_rgb = body_rgb * (1.0 - 0.25 * band_edge[:, :, None]) + deep_scarlet[None, None, :] * (0.25 * band_edge[:, :, None])

    # Crisp abdominal somite segment seams for ub > 0.38
    somite_t = (np.maximum(0.0, np.cos((ub - 0.38) * 11.0 * math.pi)) ** 10) * ic.np_smoothstep(0.32, 0.44, ub)
    body_rgb *= (1.0 - 0.24 * somite_t[:, :, None])
    body_h = 0.14 * bn2 - 0.34 * somite_t + 0.08 * band_mask
    body_rough = 0.16 + 0.10 * bn2
    body_ao = 0.93 - 0.26 * somite_t

    # ------------------------------------------------------------------
    # 2. 5-Lobed Crimson-Banded & Yellow-Edged Tail Fan (u >= 0.72, v >= 0.46)
    # ------------------------------------------------------------------
    tail_mask = (u >= 0.72) & (v >= 0.46)
    ut = np.clip((u - 0.72) / 0.26, 0.0, 1.0)
    vt = np.clip((v - 0.46) / 0.50, 0.0, 1.0)
    # White base, bold crimson middle crescent, golden-amber outer fringe
    tail_red = ic.np_smoothstep(0.24, 0.36, vt) * (1.0 - ic.np_smoothstep(0.74, 0.88, vt))
    tail_gold = ic.np_smoothstep(0.76, 0.90, vt)
    tail_rgb = pearl_white[None, None, :] * (1.0 - tail_red[:, :, None]) + crimson[None, None, :] * tail_red[:, :, None]
    tail_rgb = tail_rgb * (1.0 - 0.70 * tail_gold[:, :, None]) + amber_gold[None, None, :] * (0.70 * tail_gold[:, :, None])
    tail_h = 0.12 * np.sin(ut * 18.0 * math.pi)

    # ------------------------------------------------------------------
    # 3. Bold Candy-Striped Oversized Snapping Claw & Chelipeds (u < 0.45, v < 0.46)
    # ------------------------------------------------------------------
    claw_mask = (u < 0.45) & (v < 0.46)
    uc = np.clip(u / 0.45, 0.0, 1.0)
    vc = np.clip(v / 0.46, 0.0, 1.0)  # 0=base, 1=claw tip
    cn = ic.np_fbm(uc * 22.0, vc * 22.0, octaves=3, seed=433)
    # Alternating wide crimson & ivory rings along the snapping claw + warm amber pincer tips
    claw_stripe = ic.np_smoothstep(0.32, 0.68, 0.5 + 0.5 * np.sin((vc * 3.8 + 0.15 * cn) * 2.0 * math.pi))
    tip_gold = ic.np_smoothstep(0.80, 0.96, vc)
    claw_rgb = pearl_white[None, None, :] * (1.0 - claw_stripe[:, :, None]) + crimson[None, None, :] * claw_stripe[:, :, None]
    claw_rgb = claw_rgb * (1.0 - 0.55 * tip_gold[:, :, None]) + amber_gold[None, None, :] * (0.55 * tip_gold[:, :, None])
    claw_h = 0.16 * cn + 0.10 * np.sin(vc * 16.0 * math.pi)

    # ------------------------------------------------------------------
    # 4. Red-and-White Ringed Sensory Antennae & Coral Walking Legs (0.45 <= u < 0.78, v < 0.46)
    # ------------------------------------------------------------------
    leg_mask = (u >= 0.45) & (u < 0.78) & (v < 0.46)
    vl = np.clip(v / 0.46, 0.0, 1.0)
    ring_band = ic.np_smoothstep(0.35, 0.65, 0.5 + 0.5 * np.sin(vl * 18.0 * math.pi))
    leg_rgb = pearl_white[None, None, :] * (1.0 - 0.82 * ring_band[:, :, None]) + crimson[None, None, :] * (0.82 * ring_band[:, :, None])

    # ------------------------------------------------------------------
    # 5. Glossy Hooded Eyes (u >= 0.78, v < 0.24) & Rostrum/Carapace Hood (u >= 0.78, 0.24 <= v < 0.46)
    # ------------------------------------------------------------------
    eye_mask = (u >= 0.78) & (v < 0.24)
    eye_rgb = np.broadcast_to(np.array([0.015, 0.018, 0.028]), (size, size, 3))
    hood_mask = (u >= 0.78) & (v >= 0.24) & (v < 0.46)
    vh = np.clip((v - 0.24) / 0.22, 0.0, 1.0)
    hood_rgb = pearl_white[None, None, :] * (1.0 - 0.75 * vh[:, :, None]) + crimson[None, None, :] * (0.75 * vh[:, :, None])

    for mask, r_vals, h_vals, rg_vals, ao_vals in (
        (body_mask, body_rgb, body_h, body_rough, body_ao),
        (tail_mask, tail_rgb, tail_h, np.full_like(u, 0.18), np.full_like(u, 0.92)),
        (claw_mask, claw_rgb, claw_h, np.full_like(u, 0.16), np.full_like(u, 0.92)),
        (leg_mask, leg_rgb, 0.08 * ring_band, np.full_like(u, 0.20), np.full_like(u, 0.90)),
        (eye_mask, eye_rgb, np.zeros_like(u), np.full_like(u, 0.04), np.full_like(u, 0.96)),
        (hood_mask, hood_rgb, np.zeros_like(u), np.full_like(u, 0.18), np.full_like(u, 0.92)),
    ):
        rgb[mask] = r_vals[mask]
        height[mask] = h_vals[mask]
        rough[mask] = np.clip(rg_vals[mask], 0.04, 0.96)
        ao[mask] = np.clip(ao_vals[mask], 0.2, 1.0)

    norm = ic.derive_normal_from_height(height, strength=2.6)
    return ic.create_and_pack_pbr_textures(ASSET_ID, rgb, norm, rough, metal, ao, size=size)


def pistol_body_profile(s):
    """Evaluate stocky benthic Alpheus randalli cephalothorax + 6-somite curve in [0, 1]."""
    # Forward is -Y in Blender (becomes +Z in glTF), rear tail is +Y.
    y = ic.lerp(-0.0175, 0.0255, s)
    if s < 0.44:
        t = s / 0.44
        z_center = 0.0098 + 0.0022 * math.sin(t * math.pi * 0.70)
        rx = 0.0020 + 0.0046 * (math.sin(t * math.pi * 0.62) ** 0.70)
        rz = 0.0018 + 0.0044 * (math.sin(t * math.pi * 0.62) ** 0.72)
    else:
        t = (s - 0.44) / 0.56
        # Compact low-slung benthic abdomen curving smoothly down to tail fan
        z_center = 0.0118 + 0.0012 * math.sin(t * math.pi * 0.55) - 0.0066 * (t ** 1.35)
        rx = ic.lerp(0.0064, 0.0024, ic.smoothstep(0.0, 1.0, t ** 0.92))
        rz = ic.lerp(0.0058, 0.0020, ic.smoothstep(0.0, 1.0, t ** 0.92))
        somite_phase = (t * 6.0) % 1.0
        plate_step = 1.0 + 0.09 * math.sin(somite_phase * math.pi)
        rx *= plate_step
        rz *= plate_step
    return y, z_center, rx, rz


def pistol_weights(s):
    if s < 0.38:
        return {'root': 1.0}
    if s < 0.58:
        f = (s - 0.38) / 0.20
        return {'root': 1.0 - f, 'abdomen_1': f}
    if s < 0.80:
        f = (s - 0.58) / 0.22
        return {'abdomen_1': 1.0 - f, 'abdomen_2': f}
    f = (s - 0.80) / 0.20
    return {'abdomen_2': 1.0 - f, 'tail_fan': f}


def build_pistol_shrimp_geometry_and_rig(mat):
    verts, faces, loop_uvs, vert_weights = [], [], [], []

    # =========================================================================
    # 1. STOCKY BANDED CEPHALOTHORAX + 6 OVERLAPPING ABDOMINAL SOMITES
    # =========================================================================
    n_s = 36
    n_ring = 22
    body_grid, body_uvs, body_wts = [], [], []
    for i_s in range(n_s + 1):
        s = i_s / n_s
        y, z_c, rx, rz = pistol_body_profile(s)
        w_dict = pistol_weights(s)
        ds = 0.02
        y2, z2, _, _ = pistol_body_profile(min(1.0, s + ds))
        y1, z1, _, _ = pistol_body_profile(max(0.0, s - ds))
        tan = Vector((0.0, y2 - y1, z2 - z1)).normalized()
        up_n = Vector((0.0, -tan.z, tan.y)).normalized()

        row_pts, row_uvs, row_wts = [], [], []
        for ir in range(n_ring):
            th = 2.0 * math.pi * ir / n_ring
            sin_t = math.sin(th)
            cos_t = math.cos(th)
            local_x = rx * sin_t
            local_z = rz * cos_t * (1.02 if cos_t > 0 else 0.82)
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

    # Cap snout front & tail base rear
    nose_idx = len(verts)
    y0, z0, _, _ = pistol_body_profile(0.0)
    verts.append((0.0, y0 - 0.0014, z0 + 0.0004))
    vert_weights.append({'root': 1.0})
    for ir in range(n_ring):
        i0 = body_v_start + ir
        i1 = body_v_start + ((ir + 1) % n_ring)
        faces.append((nose_idx, i1, i0))
        loop_uvs.extend([(0.03, 0.78), body_uvs[0][ir], body_uvs[0][(ir + 1) % n_ring]])

    rear_idx = len(verts)
    y1, z1, _, _ = pistol_body_profile(1.0)
    verts.append((0.0, y1 + 0.0014, z1 - 0.0003))
    vert_weights.append({'tail_fan': 1.0})
    rear_base = body_v_start + n_s * n_ring
    for ir in range(n_ring):
        i0 = rear_base + ir
        i1 = rear_base + ((ir + 1) % n_ring)
        faces.append((rear_idx, i0, i1))
        loop_uvs.extend([(0.68, 0.78), body_uvs[-1][ir], body_uvs[-1][(ir + 1) % n_ring]])

    # =========================================================================
    # 2. SHORT ROSTRUM + HOODED GLOSSY BLACK EYES (ALPHEID ORBITAL HOODS)
    # =========================================================================
    ros_pts = [
        Vector((0.0, -0.0168, 0.0108)),
        Vector((0.0, -0.0205, 0.0112)),
        Vector((0.0, -0.0235, 0.0115)),
    ]
    ic.append_limb_tube(
        verts, faces, loop_uvs, vert_weights,
        ros_pts, [0.0012, 0.00075, 0.00024], (0.80, 0.96), (0.26, 0.44),
        [{'root': 1.0}] * 3, ring_seg=6, aspect=1.2,
    )
    for sign in (-1.0, 1.0):
        # Characteristic hooded alpheid eye bead tucked just beside short rostrum
        ic.append_ellipsoid(
            verts, faces, loop_uvs, vert_weights,
            center=(sign * 0.0026, -0.0182, 0.0114),
            radii=(0.0012, 0.0013, 0.0011),
            u_range=(0.80, 0.96), v_range=(0.04, 0.22),
            w_dict={'root': 1.0}, seg_u=12, seg_v=8,
        )

    # =========================================================================
    # 3. 5-LOBED BANDED TAIL FAN (TELSON + 4 UROPODS)
    # =========================================================================
    fan_root = Vector((0.0, 0.0250, 0.0054))
    lobe_specs = [
        (0.0, 0.0092, 0.0022, 0.82, 0.88),
        (24.0, 0.0098, 0.0028, 0.89, 0.94),
        (-24.0, 0.0098, 0.0028, 0.76, 0.81),
        (48.0, 0.0102, 0.0031, 0.92, 0.98),
        (-48.0, 0.0102, 0.0031, 0.72, 0.78),
    ]
    for yaw_deg, l_len, hw, u0, u1 in lobe_specs:
        ang = math.radians(yaw_deg)
        fwd = Vector((math.sin(ang), math.cos(ang), -0.26)).normalized()
        n_segs = 5
        lobe_pts, lobe_rads = [], []
        for k in range(n_segs):
            tf = k / (n_segs - 1)
            lobe_pts.append(fan_root + fwd * (l_len * tf))
            w_fac = math.sin(max(0.08, tf) * math.pi * 0.86)
            lobe_rads.append(hw * (0.30 + 0.70 * w_fac))
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            lobe_pts, lobe_rads, (u0, u1), (0.48, 0.94),
            [{'tail_fan': 1.0}] * n_segs, ring_seg=8, aspect=0.22,
        )

    # =========================================================================
    # 4. SIGNATURE ASYMMETRIC SNAPPING CLAW (RIGHT MAJOR) + SCOOPING CLAW (LEFT)
    # =========================================================================
    # Right Major Snapping Cheliped (-X side = Right in Blender when facing -Y)
    # Arm stem reaching forward and slightly out
    maj_arm = [
        Vector((-0.0040, -0.0135, 0.0076)),
        Vector((-0.0076, -0.0185, 0.0068)),
        Vector((-0.0072, -0.0235, 0.0074)),
    ]
    ic.append_limb_tube(
        verts, faces, loop_uvs, vert_weights,
        maj_arm, [0.0016, 0.0018, 0.0022], (0.04, 0.42), (0.04, 0.34),
        [{'root': 0.5, 'claw_R': 0.5}, {'claw_R': 1.0}, {'claw_R': 1.0}], ring_seg=8,
    )
    # Huge bulbous red-and-white banded snapping palm (nearly 40% of body length!)
    palm_pts = [
        Vector((-0.0070, -0.0225, 0.0074)),
        Vector((-0.0074, -0.0268, 0.0080)),
        Vector((-0.0070, -0.0318, 0.0084)),
        Vector((-0.0062, -0.0368, 0.0082)),
        Vector((-0.0052, -0.0408, 0.0076)),
        Vector((-0.0042, -0.0432, 0.0072)),
    ]
    palm_rads = [0.0024, 0.0046, 0.0054, 0.0044, 0.0026, 0.0009]
    ic.append_limb_tube(
        verts, faces, loop_uvs, vert_weights,
        palm_pts, palm_rads, (0.04, 0.42), (0.16, 0.96),
        [{'claw_R': 1.0}] * len(palm_pts), ring_seg=14, aspect=0.72,
    )
    # Articulated Hammer Dactylus (movable upper snapping finger cocked slightly open!)
    dact_pts = [
        Vector((-0.0058, -0.0355, 0.0102)),
        Vector((-0.0046, -0.0394, 0.0114)),
        Vector((-0.0038, -0.0426, 0.0104)),
        Vector((-0.0036, -0.0442, 0.0086)),
    ]
    ic.append_limb_tube(
        verts, faces, loop_uvs, vert_weights,
        dact_pts, [0.0017, 0.0015, 0.0011, 0.00045], (0.04, 0.42), (0.64, 0.98),
        [{'claw_R': 1.0}] * 4, ring_seg=8, aspect=0.82,
    )

    # Left Minor Bulldozing Cheliped (+X side = Left): smaller agile sand-pushing claw
    min_arm = [
        Vector((0.0038, -0.0135, 0.0074)),
        Vector((0.0074, -0.0195, 0.0058)),
        Vector((0.0066, -0.0272, 0.0056)),
        Vector((0.0050, -0.0338, 0.0058)),
        Vector((0.0036, -0.0372, 0.0060)),
    ]
    ic.append_limb_tube(
        verts, faces, loop_uvs, vert_weights,
        min_arm, [0.0013, 0.0014, 0.0018, 0.0015, 0.00055], (0.04, 0.42), (0.10, 0.94),
        [{'root': 0.5, 'claw_L': 0.5}, {'claw_L': 1.0}, {'claw_L': 1.0}, {'claw_L': 1.0}, {'claw_L': 1.0}],
        ring_seg=10, aspect=0.82,
    )
    # Minor claw opposing pincer finger
    min_dact = [
        Vector((0.0052, -0.0322, 0.0068)),
        Vector((0.0040, -0.0358, 0.0076)),
        Vector((0.0032, -0.0378, 0.0068)),
    ]
    ic.append_limb_tube(
        verts, faces, loop_uvs, vert_weights,
        min_dact, [0.0008, 0.0006, 0.00028], (0.04, 0.42), (0.68, 0.96),
        [{'claw_L': 1.0}] * 3, ring_seg=6,
    )

    # =========================================================================
    # 5. LONG RED-AND-WHITE BANDED SENSORY ANTENNAE (TACTILE GOBY SIGNAL WHIPS)
    # =========================================================================
    for side_label, sign in (('L', 1.0), ('R', -1.0)):
        b_mid = f'antenna_{side_label}'
        b_tip = f'antenna_{side_label}_tip'
        # Primary long tactile antennae sweeping far forward & out to tap sentinel goby
        a1_pts, a1_rads, a1_wts = [], [], []
        for ai in range(11):
            ua = ai / 10.0
            ax = sign * (0.0024 + 0.0220 * math.sin(ua * math.pi * 0.72) + 0.005 * (ua ** 2))
            ay = -0.0170 - 0.0360 * ua + 0.005 * math.sin(ua * math.pi)
            az = 0.0108 + 0.0150 * (ua ** 1.05) - 0.0030 * math.sin(ua * math.pi * 1.4)
            a1_pts.append(Vector((ax, ay, az)))
            a1_rads.append(ic.lerp(0.00056, 0.00020, ua))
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
            a1_pts, a1_rads, (0.48, 0.74), (0.04, 0.44),
            a1_wts, ring_seg=6,
        )
        # Secondary short forward antennules
        a2_pts = [
            Vector((sign * 0.0014, -0.0176, 0.0102)),
            Vector((sign * 0.0034, -0.0250, 0.0116)),
            Vector((sign * 0.0062, -0.0320, 0.0132)),
        ]
        ic.append_limb_tube(
            verts, faces, loop_uvs, vert_weights,
            a2_pts, [0.00036, 0.00026, 0.00014], (0.48, 0.74), (0.04, 0.42),
            [{'root': 1.0}, {b_mid: 0.5, 'root': 0.5}, {b_mid: 0.8, 'root': 0.2}], ring_seg=6,
        )

    # =========================================================================
    # 6. 3 PAIRS OF BANDED WALKING LEGS (GROUNDED AT Z = 0.0002) + PLEOPODS
    # =========================================================================
    walk_legs = [
        (-0.0085, 0.0128, -0.0110, 0.0160, -0.0130),
        (-0.0035, 0.0142, -0.0035, 0.0174, -0.0040),
        (0.0018, 0.0132, 0.0045, 0.0162, 0.0060),
    ]
    for side_label, sign in (('L', 1.0), ('R', -1.0)):
        b_leg = f'legs_{side_label}'
        for y_sh, x_kn, y_kn, x_ft, y_ft in walk_legs:
            pts = [
                Vector((sign * 0.0042, y_sh, 0.0074)),
                Vector((sign * (x_kn * 0.72), ic.lerp(y_sh, y_kn, 0.45), 0.0088)),
                Vector((sign * x_kn, y_kn, 0.0062)),
                Vector((sign * (x_ft * 0.94), ic.lerp(y_kn, y_ft, 0.7), 0.0028)),
                Vector((sign * x_ft, y_ft, 0.0002)),
            ]
            rads = [0.00080, 0.00084, 0.00068, 0.00050, 0.00022]
            ic.append_limb_tube(
                verts, faces, loop_uvs, vert_weights,
                pts, rads, (0.48, 0.74), (0.04, 0.44),
                [{'root': 0.65, b_leg: 0.35}, {'root': 0.2, b_leg: 0.8}, {b_leg: 1.0}, {b_leg: 1.0}, {b_leg: 1.0}],
                ring_seg=7,
            )

    # 5 Pairs of Ventral Pleopods (swimmerets)
    for k, y_p in enumerate((0.0045, 0.0082, 0.0118, 0.0154, 0.0190)):
        z_top = 0.0076 - 0.0005 * k
        for sign in (-1.0, 1.0):
            p_pts = [
                Vector((sign * 0.0020, y_p, z_top)),
                Vector((sign * 0.0026, y_p + 0.0014, z_top - 0.0024)),
                Vector((sign * 0.0030, y_p + 0.0028, z_top - 0.0042)),
            ]
            w_p = {'pleopods': 0.75, 'abdomen_1' if k < 3 else 'abdomen_2': 0.25}
            ic.append_limb_tube(
                verts, faces, loop_uvs, vert_weights,
                p_pts, [0.00052, 0.00042, 0.00020], (0.48, 0.74), (0.04, 0.40),
                [w_p, w_p, w_p], ring_seg=6, aspect=0.48,
            )

    # =========================================================================
    # 7. 13-BONE BULLDOZING ARMATURE + 49-FRAME LOOPING ACTION
    # =========================================================================
    bone_specs = [
        ('root', None, (0.0, -0.004, 0.010), (0.0, -0.016, 0.0105)),
        ('abdomen_1', 'root', (0.0, 0.003, 0.0115), (0.0, 0.013, 0.0105)),
        ('abdomen_2', 'abdomen_1', (0.0, 0.013, 0.0105), (0.0, 0.022, 0.0072)),
        ('tail_fan', 'abdomen_2', (0.0, 0.022, 0.0072), (0.0, 0.032, 0.0046)),
        ('antenna_L', 'root', (0.0024, -0.0170, 0.0108), (0.0170, -0.0330, 0.0165)),
        ('antenna_L_tip', 'antenna_L', (0.0170, -0.0330, 0.0165), (0.0265, -0.0520, 0.0245)),
        ('antenna_R', 'root', (-0.0024, -0.0170, 0.0108), (-0.0170, -0.0330, 0.0165)),
        ('antenna_R_tip', 'antenna_R', (-0.0170, -0.0330, 0.0165), (-0.0265, -0.0520, 0.0245)),
        ('claw_L', 'root', (0.0038, -0.0135, 0.0074), (0.0048, -0.0355, 0.0058)),
        ('claw_R', 'root', (-0.0040, -0.0135, 0.0076), (-0.0054, -0.0415, 0.0078)),
        ('pleopods', 'abdomen_1', (0.0, 0.009, 0.0076), (0.0, 0.013, 0.0038)),
        ('legs_L', 'root', (0.0042, -0.0035, 0.0074), (0.0165, -0.004, 0.0015)),
        ('legs_R', 'root', (-0.0042, -0.0035, 0.0074), (-0.0165, -0.004, 0.0015)),
    ]

    def animate_frame(phase):
        # Signature pistol shrimp sand-bulldozing shovel push + sweeping goby-contact antennae
        push = math.sin(phase)
        scoop = math.sin(phase * 2.0)
        return {
            'root': (math.radians(-3.2 * push), math.radians(1.8 * math.sin(phase * 2.0)), math.radians(2.2 * math.cos(phase))),
            'abdomen_1': (math.radians(3.0 * push), 0.0, math.radians(2.0 * math.cos(phase - 0.4))),
            'abdomen_2': (math.radians(3.8 * math.sin(phase - 0.8)), 0.0, math.radians(2.4 * math.cos(phase - 0.8))),
            'tail_fan': (math.radians(5.2 * math.sin(phase - 1.2)), 0.0, 0.0),
            # Long banded antennae sweep gracefully to stay in tactile contact with the sentinel goby
            'antenna_L': (math.radians(11.0 * math.sin(phase)), math.radians(4.5 * math.cos(phase)), math.radians(17.0 * math.sin(phase + 0.3))),
            'antenna_L_tip': (math.radians(14.0 * math.sin(phase - 0.5)), 0.0, math.radians(19.0 * math.sin(phase - 0.5))),
            'antenna_R': (math.radians(9.0 * math.sin(phase + 1.1)), math.radians(-4.0 * math.cos(phase + 1.1)), math.radians(-15.0 * math.sin(phase + 1.4))),
            'antenna_R_tip': (math.radians(12.0 * math.sin(phase + 0.6)), 0.0, math.radians(-16.0 * math.sin(phase + 0.7))),
            # Oversized snapping claw & left claw scoop forward pushing aragonite sand out of burrow
            'claw_R': (math.radians(-8.5 * push + 3.0 * scoop), 0.0, math.radians(6.5 * math.cos(phase))),
            'claw_L': (math.radians(-11.0 * push - 4.0 * scoop), 0.0, math.radians(-8.0 * math.cos(phase + 0.4))),
            'pleopods': (math.radians(16.0 * math.sin(phase * 2.0)), 0.0, 0.0),
            'legs_L': (0.0, math.radians(-3.2 * max(0.0, math.sin(phase * 2.0))), math.radians(5.0 * math.sin(phase * 2.0))),
            'legs_R': (0.0, math.radians(3.2 * max(0.0, math.sin(phase * 2.0 + math.pi))), math.radians(-5.0 * math.sin(phase * 2.0))),
        }

    return ic.assemble_rigged_invertebrate(
        'Candy_Stripe_Pistol_Shrimp',
        verts, faces, loop_uvs, vert_weights,
        bone_specs, mat, CLIP_NAME, animate_frame,
    )


def main():
    ic.clear_scene_and_setup(samples=24)
    albedo, norm, orm = build_pistol_shrimp_textures(size=512)
    mat = ic.build_invertebrate_pbr_material('Pistol_Shrimp_Mat', albedo, norm, orm, normal_strength=0.72, spec=0.66)
    arm_obj, mesh_obj, tris = build_pistol_shrimp_geometry_and_rig(mat)
    report = ic.save_export_and_render_thumbnail(
        ASSET_ID, SPECIES_ID, arm_obj, mesh_obj,
        elev_deg=22.0, yaw_deg=44.0, margin=1.08,
    )
    report['triangles'] = tris
    print('PISTOL_SHRIMP_BUILD_REPORT=' + json.dumps(report, sort_keys=True), flush=True)


if __name__ == '__main__':
    main()
