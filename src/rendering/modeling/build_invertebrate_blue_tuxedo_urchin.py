"""Original Blue Tuxedo Sea Urchin (Mespilia globulus) 3D asset (AQ-217).
Generates 512x512 procedural PBR maps (BaseColor, Normal, ORM), pentaradial globular test
with 5 velvety cobalt-blue ambulacral bands alternating with 5 dark espresso-burgundy
spine-bearing interambulacral tracks, ~240 dense short fine radiating spines with pale tips,
subtle translucent tube feet, natural reef rubble/shell camouflage hat bits, and a 7-bone
radial grazing rig.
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

ASSET_ID = 'invertebrate-blue-tuxedo-urchin'
SPECIES_ID = 'blue-tuxedo-urchin'
CLIP_NAME = 'tuxedo_urchin_graze'


def build_tuxedo_urchin_textures(size=512):
    lin = (np.arange(size, dtype=np.float64) + 0.5) / size
    u, v = np.meshgrid(lin, lin)

    rgb = np.zeros((size, size, 3), dtype=np.float64)
    height = np.zeros((size, size), dtype=np.float64)
    rough = np.full((size, size), 0.52, dtype=np.float64)
    metal = np.zeros((size, size), dtype=np.float64)
    ao = np.full((size, size), 0.90, dtype=np.float64)

    # ------------------------------------------------------------------
    # 1. Globular Test (v >= 0.44): 5 velvety cobalt-blue bands alternating with
    #    5 rich dark burgundy-espresso interambulacral tracks (pentaradial u*5)
    # ------------------------------------------------------------------
    test_mask = v >= 0.44
    ut = u  # 0..1 around 2*pi azimuth
    vt = np.clip((v - 0.44) / 0.54, 0.0, 1.0)  # 0=oral bottom, 0.5=equator, 1=aboral apex
    tn1 = ic.np_fbm(ut * 25.0, vt * 16.0, octaves=4, seed=701)
    tn2 = ic.np_fbm(ut * 80.0, vt * 52.0, octaves=3, seed=709)

    # 5 alternating vertical meridians: cos(5 * 2*pi * u)
    # Positive lobe (~44% of circumference) = velvety cobalt-royal blue bare ambulacral strip
    # Negative lobe (~56% of circumference) = deep burgundy-espresso spine field
    meridian = np.cos(ut * 5.0 * 2.0 * math.pi)
    blue_band = ic.np_smoothstep(-0.06, 0.24, meridian + 0.08 * (tn1 - 0.5))
    # Narrow darker royal-indigo suture line bisecting the center of each cobalt band
    center_suture = ic.np_smoothstep(0.92, 0.995, meridian) * (1.0 - ic.np_smoothstep(0.84, 0.98, vt))
    # Pale calcareous periproct ring right at apex (vt > 0.90)
    apex_ring = ic.np_smoothstep(0.88, 0.97, vt)

    cobalt_rich = np.array([0.07, 0.24, 0.78])
    cobalt_glow = np.array([0.15, 0.44, 0.94])
    indigo_suture = np.array([0.03, 0.08, 0.28])
    espresso_burgundy = np.array([0.22, 0.07, 0.07])
    dark_track = np.array([0.11, 0.04, 0.05])
    apex_col = np.array([0.20, 0.24, 0.34])

    blue_rgb = (
        cobalt_rich[None, None, :] * (1.0 - 0.55 * tn1[:, :, None])
        + cobalt_glow[None, None, :] * (0.55 * tn1[:, :, None])
    )
    blue_rgb = blue_rgb * (1.0 - 0.65 * center_suture[:, :, None]) + indigo_suture[None, None, :] * (0.65 * center_suture[:, :, None])

    spine_bed_rgb = (
        dark_track[None, None, :] * (1.0 - 0.60 * tn1[:, :, None])
        + espresso_burgundy[None, None, :] * (0.60 * tn1[:, :, None])
    )
    test_rgb = spine_bed_rgb * (1.0 - blue_band[:, :, None]) + blue_rgb * blue_band[:, :, None]
    test_rgb = test_rgb * (1.0 - 0.55 * apex_ring[:, :, None]) + apex_col[None, None, :] * (0.55 * apex_ring[:, :, None])

    # Fine calcified tubercles / velvety pebble bump across the test
    tubercles = 0.5 + 0.5 * np.sin(ut * 110.0 * math.pi) * np.sin(vt * 44.0 * math.pi)
    test_h = 0.32 * tubercles * (1.0 - 0.4 * blue_band) + 0.18 * tn2 - 0.22 * center_suture
    test_rough = 0.56 + 0.18 * blue_band + 0.12 * tn2
    test_ao = 0.84 + 0.12 * blue_band - 0.18 * center_suture

    # ------------------------------------------------------------------
    # 2. Dense Short Radiating Spines (u < 0.55, v < 0.44)
    #    v runs along spine length: 0.03 = dark wine-burgundy root -> 0.41 = warm olive/ivory tip
    # ------------------------------------------------------------------
    spine_mask = (u < 0.55) & (v < 0.44)
    vs = np.clip((v - 0.03) / 0.38, 0.0, 1.0)
    sn = ic.np_fbm(u * 32.0, vs * 20.0, octaves=3, seed=727)
    spine_root = np.array([0.20, 0.05, 0.05])
    spine_mid = np.array([0.42, 0.17, 0.11])
    spine_tip = np.array([0.78, 0.72, 0.58])
    # Subtle micro-banding along each spine shaft + crisp pale ivory tip
    band = 0.5 + 0.5 * np.sin(vs * 14.0 * math.pi)
    shaft_col = spine_root[None, None, :] * (1.0 - vs[:, :, None]) + spine_mid[None, None, :] * vs[:, :, None]
    shaft_col = shaft_col * (0.86 + 0.24 * band[:, :, None])
    tip_t = ic.np_smoothstep(0.82, 0.98, vs)
    spine_rgb = shaft_col * (1.0 - tip_t[:, :, None]) + spine_tip[None, None, :] * tip_t[:, :, None]
    spine_h = 0.22 * np.sin(u * 120.0 * math.pi) + 0.10 * band
    spine_rough = 0.36 + 0.14 * sn

    # ------------------------------------------------------------------
    # 3. Translucent Pale Tube Feet (0.55 <= u < 0.76, v < 0.44)
    # ------------------------------------------------------------------
    tube_mask = (u >= 0.55) & (u < 0.76) & (v < 0.44)
    vtf = np.clip((v - 0.03) / 0.38, 0.0, 1.0)
    tf_base = np.array([0.28, 0.38, 0.58])
    tf_sucker = np.array([0.76, 0.78, 0.80])
    tf_tip = ic.np_smoothstep(0.76, 0.95, vtf)
    tube_rgb = tf_base[None, None, :] * (1.0 - tf_tip[:, :, None]) + tf_sucker[None, None, :] * tf_tip[:, :, None]

    # ------------------------------------------------------------------
    # 4. Reef Rubble & Pink Coralline Shell Camouflage Bits (u >= 0.76, v < 0.44)
    # ------------------------------------------------------------------
    rubble_mask = (u >= 0.76) & (v < 0.44)
    rn1 = ic.np_fbm(u * 28.0, v * 28.0, octaves=4, seed=751)
    limestone = np.array([0.82, 0.78, 0.68])
    coralline = np.array([0.74, 0.42, 0.54])
    cor_t = ic.np_smoothstep(0.45, 0.72, rn1)
    rubble_rgb = limestone[None, None, :] * (1.0 - 0.65 * cor_t[:, :, None]) + coralline[None, None, :] * (0.65 * cor_t[:, :, None])

    for mask, r_vals, h_vals, rg_vals, ao_vals in (
        (test_mask, test_rgb, test_h, test_rough, test_ao),
        (spine_mask, spine_rgb, spine_h, spine_rough, np.full_like(u, 0.90)),
        (tube_mask, tube_rgb, np.zeros_like(u), np.full_like(u, 0.18), np.full_like(u, 0.94)),
        (rubble_mask, rubble_rgb, 0.35 * rn1, np.full_like(u, 0.78), np.full_like(u, 0.88)),
    ):
        rgb[mask] = r_vals[mask]
        height[mask] = h_vals[mask]
        rough[mask] = np.clip(rg_vals[mask], 0.05, 0.96)
        ao[mask] = np.clip(ao_vals[mask], 0.2, 1.0)

    norm = ic.derive_normal_from_height(height, strength=3.0)
    return ic.create_and_pack_pbr_textures(ASSET_ID, rgb, norm, rough, metal, ao, size=size)


def sector_weight_for_angle(theta):
    """Map azimuth theta in [0, 2*pi) smoothly to one of the 5 pentaradial bones."""
    idx = int(math.floor(((theta % (2.0 * math.pi)) / (2.0 * math.pi)) * 5.0)) % 5
    return {f'sector_{idx}': 0.82, 'test_crown': 0.18}


def build_tuxedo_urchin_geometry_and_rig(mat):
    verts, faces, loop_uvs, vert_weights = [], [], [], []

    # ------------------------------------------------------------------
    # 1. Oblate Pentaradial Globular Test (grounded cleanly at z = 0)
    # ------------------------------------------------------------------
    rx_test = 0.0215
    rz_test = 0.0178
    z_center = 0.0172  # bottom pole flattens right onto z = 0.0005
    n_lat = 20
    n_lon = 50  # exact multiple of 5 so 5 cobalt bands & 5 dark beds align crisply!

    test_grid, test_uvs, test_wts = [], [], []
    for il in range(1, n_lat):
        # phi from -pi/2 (oral base) to +pi/2 (aboral apex)
        frac = il / n_lat
        phi = -0.48 * math.pi + 0.96 * math.pi * frac
        cp = math.cos(phi)
        sp = math.sin(phi)
        row_pts, row_uvs, row_wts = [], [], []
        for io in range(n_lon):
            th = 2.0 * math.pi * io / n_lon
            # Subtle 5-lobed pentaradial fullness (interambulacral spine cushions bulge ~3.5%)
            penta = 1.0 - 0.032 * math.cos(5.0 * th) * (cp ** 1.2)
            r = rx_test * cp * penta
            z = z_center + rz_test * sp
            if z < 0.0006:
                z = 0.0006
            row_pts.append(Vector((r * math.cos(th), r * math.sin(th), z)))
            row_uvs.append((io / n_lon, 0.45 + 0.52 * frac))
            w_crown = ic.smoothstep(0.004, 0.014, z)
            row_wts.append({'root': 1.0 - 0.72 * w_crown, 'test_crown': 0.72 * w_crown})
        test_grid.append(row_pts)
        test_uvs.append(row_uvs)
        test_wts.append(row_wts)

    v_start = len(verts)
    ic.append_surface_grid(verts, faces, loop_uvs, vert_weights, test_grid, test_uvs, test_wts, closed_u=False, closed_v=True)

    # Cap oral underside & aboral apex cleanly (closed watertight manifold)
    bot_idx = len(verts)
    verts.append((0.0, 0.0, 0.0002))
    vert_weights.append({'root': 1.0})
    for io in range(n_lon):
        i0 = v_start + io
        i1 = v_start + ((io + 1) % n_lon)
        faces.append((bot_idx, i1, i0))
        loop_uvs.extend([(io / n_lon, 0.45), test_uvs[0][io], test_uvs[0][(io + 1) % n_lon]])

    top_idx = len(verts)
    verts.append((0.0, 0.0, z_center + rz_test))
    vert_weights.append({'test_crown': 0.85, 'root': 0.15})
    top_ring = v_start + (len(test_grid) - 1) * n_lon
    for io in range(n_lon):
        i0 = top_ring + io
        i1 = top_ring + ((io + 1) % n_lon)
        faces.append((top_idx, i0, i1))
        loop_uvs.extend([(io / n_lon, 0.97), test_uvs[-1][io], test_uvs[-1][(io + 1) % n_lon]])

    # ------------------------------------------------------------------
    # 2. ~345 Dense Short Fine Radiating Spines along the 5 Interambulacral Zones
    #    (Leaving the 5 royal-blue ambulacral bands unmistakably clear & vivid!)
    # ------------------------------------------------------------------
    # Interambulacral centers lie where cos(5*theta) == -1 -> theta = (2k+1)*pi/5
    spine_rows = [
        (-0.30, 8, 0.0068),
        (-0.16, 9, 0.0080),
        (-0.02, 9, 0.0086),
        (0.12,  9, 0.0088),
        (0.26,  9, 0.0085),
        (0.40,  8, 0.0078),
        (0.54,  7, 0.0070),
        (0.68,  6, 0.0062),
        (0.82,  4, 0.0052),
    ]
    for sector in range(5):
        center_th = (2 * sector + 1) * math.pi / 5.0
        half_span = math.radians(18.5)
        w_sec = {f'sector_{sector}': 0.85, 'test_crown': 0.15}
        for row_idx, (phi_frac, count_in_row, base_len) in enumerate(spine_rows):
            phi = phi_frac * (math.pi * 0.5)
            cp, sp = math.cos(phi), math.sin(phi)
            for k in range(count_in_row):
                frac_k = (k + 0.5) / count_in_row - 0.5  # [-0.5, +0.5]
                # Stagger odd rows for organic velvet density
                jitter = (0.048 if (row_idx % 2 == 1) else -0.048)
                th = center_th + (frac_k * 2.0 + jitter) * half_span
                # Slight organic length & angle variation
                h_var = 0.88 + 0.24 * abs(math.sin(sector * 3.7 + row_idx * 5.3 + k * 2.9))
                s_len = base_len * h_var
                base_pt = Vector((rx_test * 0.96 * cp * math.cos(th), rx_test * 0.96 * cp * math.sin(th), z_center + rz_test * 0.96 * sp))
                radial = Vector((cp * math.cos(th), cp * math.sin(th), sp * 1.12)).normalized()
                tip_pt = base_pt + radial * s_len
                if tip_pt.z < 0.0004:
                    tip_pt.z = 0.0004
                mid_pt = base_pt.lerp(tip_pt, 0.55)
                u_s = 0.04 + 0.48 * ((sector * 7 + k) % 11) / 10.0
                ic.append_limb_tube(
                    verts, faces, loop_uvs, vert_weights,
                    [base_pt, mid_pt, tip_pt],
                    [0.00056, 0.00040, 0.00014],
                    (u_s, min(0.54, u_s + 0.04)), (0.04, 0.42),
                    [{'test_crown': 0.65, f'sector_{sector}': 0.35}, w_sec, w_sec],
                    ring_seg=5,
                )

    # ------------------------------------------------------------------
    # 3. Delicate Translucent Tube Feet Along Cobalt Band Margins (30 tube feet)
    # ------------------------------------------------------------------
    for sector in range(5):
        blue_center = (2 * sector) * math.pi / 5.0
        w_sec = {f'sector_{sector}': 0.90, 'test_crown': 0.10}
        for edge_sign in (-1.0, 1.0):
            th = blue_center + edge_sign * math.radians(14.5)
            for phi_f in (-0.16, 0.18, 0.50):
                phi = phi_f * (math.pi * 0.5)
                cp, sp = math.cos(phi), math.sin(phi)
                p0 = Vector((rx_test * 0.94 * cp * math.cos(th), rx_test * 0.94 * cp * math.sin(th), z_center + rz_test * 0.94 * sp))
                nrm = Vector((cp * math.cos(th), cp * math.sin(th), sp)).normalized()
                tang = Vector((-math.sin(th), math.cos(th), 0.12)).normalized()
                p1 = p0 + nrm * 0.0038 + tang * (0.0008 * edge_sign)
                p2 = p0 + nrm * 0.0068 + tang * (0.0014 * edge_sign)
                if p2.z < 0.0008:
                    p2.z = 0.0008
                ic.append_limb_tube(
                    verts, faces, loop_uvs, vert_weights,
                    [p0, p1, p2], [0.00022, 0.00018, 0.00030],
                    (0.58, 0.74), (0.04, 0.42),
                    [{'test_crown': 0.5, f'sector_{sector}': 0.5}, w_sec, w_sec],
                    ring_seg=5,
                )

    # ------------------------------------------------------------------
    # 4. Authentic "Decorating" Camouflage Rubble & Coralline Shell Bits on Crown
    # ------------------------------------------------------------------
    hat_bits = [
        ((0.0075, -0.0065, z_center + rz_test + 0.0038), (0.0052, 0.0036, 0.0018), (0.28, -0.34, 0.42)),
        ((-0.0085, 0.0055, z_center + rz_test + 0.0026), (0.0044, 0.0030, 0.0016), (-0.36, 0.25, -0.82)),
        ((0.0015, 0.0105, z_center + rz_test + 0.0016), (0.0038, 0.0026, 0.0014), (-0.42, -0.18, 1.15)),
    ]
    for center, radii, rot in hat_bits:
        ic.append_ellipsoid(
            verts, faces, loop_uvs, vert_weights,
            center=center, radii=radii,
            u_range=(0.78, 0.97), v_range=(0.04, 0.40),
            w_dict={'test_crown': 0.85, 'root': 0.15},
            seg_u=10, seg_v=7,
            rot_euler=rot,
        )

    # ------------------------------------------------------------------
    # 5. 7-Bone Pentaradial Grazing Armature + 49-Frame Looping Clip
    # ------------------------------------------------------------------
    bone_specs = [
        ('root', None, (0.0, 0.0, 0.004), (0.0, -0.008, 0.004)),
        ('test_crown', 'root', (0.0, 0.0, 0.008), (0.0, 0.0, 0.028)),
    ]
    for sector in range(5):
        ang = (2 * sector + 1) * math.pi / 5.0
        hx, hy = 0.006 * math.cos(ang), 0.006 * math.sin(ang)
        tx, ty = 0.022 * math.cos(ang), 0.022 * math.sin(ang)
        bone_specs.append((f'sector_{sector}', 'test_crown', (hx, hy, 0.017), (tx, ty, 0.020)))

    def animate_frame(phase):
        pose = {
            'root': (math.radians(1.0 * math.sin(phase)), math.radians(1.2 * math.cos(phase)), math.radians(1.6 * math.sin(phase))),
            'test_crown': (math.radians(2.2 * math.sin(phase)), math.radians(2.2 * math.cos(phase)), math.radians(2.0 * math.sin(phase * 0.5))),
        }
        # Traveling radial wave across the 5 spine/tube-foot sectors
        for sector in range(5):
            off = sector * (2.0 * math.pi / 5.0)
            pose[f'sector_{sector}'] = (
                math.radians(3.4 * math.sin(phase + off)),
                math.radians(2.8 * math.cos(phase + off)),
                math.radians(3.0 * math.sin(phase * 2.0 + off)),
            )
        return pose

    return ic.assemble_rigged_invertebrate(
        'Blue_Tuxedo_Urchin',
        verts, faces, loop_uvs, vert_weights,
        bone_specs, mat, CLIP_NAME, animate_frame,
    )


def main():
    ic.clear_scene_and_setup(samples=24)
    albedo, norm, orm = build_tuxedo_urchin_textures(size=512)
    mat = ic.build_invertebrate_pbr_material('Tuxedo_Urchin_Mat', albedo, norm, orm, normal_strength=0.78, spec=0.45)
    arm_obj, mesh_obj, tris = build_tuxedo_urchin_geometry_and_rig(mat)
    report = ic.save_export_and_render_thumbnail(
        ASSET_ID, SPECIES_ID, arm_obj, mesh_obj,
        elev_deg=26.0, yaw_deg=36.0, margin=1.14,
    )
    report['triangles'] = tris
    print('TUXEDO_URCHIN_BUILD_REPORT=' + json.dumps(report, sort_keys=True), flush=True)


if __name__ == '__main__':
    main()
