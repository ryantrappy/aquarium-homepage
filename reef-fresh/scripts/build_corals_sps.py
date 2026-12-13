"""Build SPS Acropora (with 3D radial corallites), Montipora plate, and Green Cushion coral."""

from __future__ import annotations

import os
import sys
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler, noise as m_noise
from mathutils.kdtree import KDTree

sys.path.insert(0, os.path.dirname(__file__))
import common


def _add_tube_segment(
    bm: bmesh.types.BMesh,
    points: list[Vector],
    radii: list[float],
    sides: int = 8,
) -> None:
    rings = []
    n_pts = len(points)
    prev_up = Vector((0.0, 1.0, 0.0))
    for i, (pt, rad) in enumerate(zip(points, radii)):
        if i == 0:
            tan = (points[1] - points[0]).normalized()
        elif i == n_pts - 1:
            tan = (points[-1] - points[-2]).normalized()
        else:
            tan = (points[i + 1] - points[i - 1]).normalized()
        if tan.length < 1e-6:
            tan = Vector((0.0, 0.0, 1.0))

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
            offset = (side * math.cos(ang) + up * math.sin(ang)) * rad
            ring.append(bm.verts.new(pt + offset))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    bm.faces.new(list(reversed(rings[0])))

    # Rounded 3-ring hemispherical dome cap at branch tip
    end_tan = (points[-1] - points[-2]).normalized()
    if end_tan.length < 1e-6:
        end_tan = Vector((0.0, 0.0, 1.0))
    cap_rad = radii[-1]
    prev_ring = rings[-1]
    for k in (1, 2, 3):
        phi = (k / 4.0) * (math.pi * 0.5)
        ring_k = []
        center_k = points[-1] + end_tan * (cap_rad * math.sin(phi) * 0.90)
        scale_k = math.cos(phi)
        for s in range(sides):
            radial = rings[-1][s].co - points[-1]
            ring_k.append(bm.verts.new(center_k + radial * scale_k))
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((prev_ring[s], prev_ring[sn], ring_k[sn], ring_k[s]))
        prev_ring = ring_k

    tip_center = bm.verts.new(points[-1] + end_tan * (cap_rad * 0.95))
    for s in range(sides):
        sn = (s + 1) % sides
        bm.faces.new((prev_ring[s], prev_ring[sn], tip_center))


def _add_corallite_cup(
    bm: bmesh.types.BMesh,
    pos: Vector,
    normal: Vector,
    cup_rad: float,
    cup_len: float,
) -> None:
    up_bias = Vector((0.0, 0.0, 1.15))
    axis = (normal + up_bias).normalized()
    ref = Vector((1.0, 0.0, 0.0)) if abs(axis.x) < 0.8 else Vector((0.0, 1.0, 0.0))
    u = axis.cross(ref).normalized()
    v = axis.cross(u).normalized()

    sides = 6
    base_ring = []
    rim_ring = []
    inner_ring = []
    base_p = pos - normal * (cup_rad * 0.45)
    rim_p = pos + axis * cup_len
    inner_p = pos + axis * (cup_len * 0.72)

    for s in range(sides):
        ang = (2.0 * math.pi * s) / sides
        dir_r = u * math.cos(ang) + v * math.sin(ang)
        base_ring.append(bm.verts.new(base_p + dir_r * (cup_rad * 1.15)))
        rim_ring.append(bm.verts.new(rim_p + dir_r * (cup_rad * 0.88)))
        inner_ring.append(bm.verts.new(inner_p + dir_r * (cup_rad * 0.38)))

    for s in range(sides):
        sn = (s + 1) % sides
        bm.faces.new((base_ring[s], base_ring[sn], rim_ring[sn], rim_ring[s]))
        bm.faces.new((rim_ring[s], rim_ring[sn], inner_ring[sn], inner_ring[s]))
    bm.faces.new(inner_ring)


def _create_acropora_material(
    name: str,
    base_col: tuple[float, float, float, float],
    mid_col: tuple[float, float, float, float],
    tip_col: tuple[float, float, float, float],
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    attr = nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "tip_fac"

    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 14
    ao.inputs["Distance"].default_value = 0.095
    # Deep warm zooxanthellae brown-plum interior shading inside dense branch cores & corallite sockets!
    ao_ramp = common.add_color_ramp(
        nodes,
        [
            (0.24, (0.18, 0.095, 0.12, 1.0)),
            (0.84, (1.0, 1.0, 1.0, 1.0)),
        ],
    )
    links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    tex_coord = nodes.new("ShaderNodeTexCoord")
    vor = nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 185.0
    links.new(tex_coord.outputs["Object"], vor.inputs["Vector"])

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 85.0
    noise.inputs["Detail"].default_value = 10.0
    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    # Darkened corallite pore centers (-28% value in pits) for crisp close-up stony porosity!
    pore_ramp = common.add_color_ramp(
        nodes,
        [
            (0.16, (0.24, 0.14, 0.18, 1.0)),
            (0.50, (0.94, 0.94, 0.94, 1.0)),
            (0.84, (1.0, 1.0, 1.0, 1.0)),
        ],
    )
    links.new(vor.outputs["Distance"], pore_ramp.inputs["Fac"])

    # 3-zone pigment ramp: deep zooxanthellae core -> rich mid-branch hue -> tight top 8-12% axial growth tip!
    ramp = common.add_color_ramp(
        nodes,
        [
            (0.00, base_col),
            (0.32, mid_col),
            (0.87, mid_col),
            (0.97, tip_col),
        ],
    )
    links.new(attr.outputs["Fac"], ramp.inputs["Fac"])

    mix_p = common.mix_color(nodes, links, 0.56, ramp.outputs["Color"], pore_ramp.outputs["Color"], blend_type="MULTIPLY")
    mix_n = common.mix_color(nodes, links, 0.18, mix_p.outputs[2], noise.outputs["Color"], blend_type="MULTIPLY")
    mix_ao = common.mix_color(nodes, links, 0.84, mix_n.outputs[2], ao_ramp.outputs["Color"], blend_type="MULTIPLY")
    links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])

    # Strictly matte porous stony coral finish (roughness 0.74 - 0.88, very low underwater specular!)
    rough_map = nodes.new("ShaderNodeMapRange")
    rough_map.clamp = True
    rough_map.inputs["From Min"].default_value = 0.10
    rough_map.inputs["From Max"].default_value = 0.80
    rough_map.inputs["To Min"].default_value = 0.74
    rough_map.inputs["To Max"].default_value = 0.88
    links.new(vor.outputs["Distance"], rough_map.inputs["Value"])
    links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    common.set_input(bsdf, "IOR", 1.13)
    common.set_input(bsdf, "Specular IOR Level", 0.09)
    common.set_input(bsdf, "Subsurface Weight", 0.24)
    common.set_input(bsdf, "Subsurface Scale", 0.007)
    common.set_input(bsdf, "Sheen Weight", 0.34)
    common.set_input(bsdf, "Sheen Roughness", 0.60)
    common.set_input(bsdf, "Coat Weight", 0.0)
    common.set_input(bsdf, "Coat Roughness", 0.5)

    mix_bmp = common.mix_color(nodes, links, 0.55, vor.outputs["Distance"], noise.outputs["Fac"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.85
    bump.inputs["Distance"].default_value = 0.004
    links.new(mix_bmp.outputs[2], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def build_acropora_colony(
    name: str,
    rock_obj: bpy.types.Object,
    pos_xy_z: tuple[float, float, float],
    scale: float,
    n_main_stems: int,
    spread_deg: float,
    max_depth: int,
    branch_len: float,
    base_rad: float,
    seed: int,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    bushy: bool = False,
    corallite_count: int = 1200,
) -> bpy.types.Object:
    """Build an organic open staghorn/corymbose Acropora with Y-bifurcations & sleek upward corallites."""
    r = common.rng(seed)
    snap_loc, _ = common.surface_snap_point(rock_obj, pos_xy_z[0], pos_xy_z[1], pos_xy_z[2], ray_from_above=True)
    origin = snap_loc - Vector((0.0, 0.0, 0.065 * scale))

    bm = bmesh.new()
    # Sleek organic encrusting skeletal holdfast apron hugging the live rock (never thick fused stalagmite trunks!)
    bmesh.ops.create_icosphere(
        bm,
        subdivisions=3,
        radius=base_rad * 1.90 * scale,
        matrix=Matrix.Translation((0.0, 0.0, 0.012 * scale)) @ Matrix.Diagonal((1.12, 0.88, 0.26, 1.0)),
    )
    for k_foot in range(4):
        ang_f = (2.0 * math.pi * k_foot) / 4.0 + r.uniform(-0.25, 0.25)
        dist_f = base_rad * r.uniform(1.25, 1.85) * scale
        bmesh.ops.create_icosphere(
            bm,
            subdivisions=2,
            radius=base_rad * r.uniform(0.70, 1.00) * scale,
            matrix=Matrix.Translation((math.cos(ang_f) * dist_f, math.sin(ang_f) * dist_f * 0.78, 0.005 * scale))
            @ Matrix.Scale(0.28, 4, (0, 0, 1)),
        )

    tip_positions: list[Vector] = []
    max_branch_z = 0.0

    def grow(p0: Vector, direction: Vector, length: float, rad0: float, depth: int) -> None:
        nonlocal max_branch_z
        n_steps = 7
        pts = [p0]
        rads = [rad0]
        cur_p = p0.copy()
        cur_d = direction.normalized()
        step_len = length / n_steps

        for s in range(1, n_steps + 1):
            t = s / n_steps
            up_pull = Vector((0.0, 0.0, 0.15 if not bushy else 0.22))
            jitter = Vector((r.normal(0, 0.11), r.normal(0, 0.08), r.normal(0, 0.05)))
            cur_d = (cur_d + up_pull * 0.24 + jitter * 0.20).normalized()
            cur_p = cur_p + cur_d * step_len
            pts.append(cur_p.copy())
            rad = rad0 * (1.0 - 0.30 * t)
            rads.append(max(rad, 0.0115 * scale))
            if cur_p.z > max_branch_z:
                max_branch_z = cur_p.z

        _add_tube_segment(bm, pts, rads, sides=8)

        if depth >= max_depth:
            tip_positions.append(cur_p.copy())
            return

        ref = Vector((1.0, 0.0, 0.0)) if abs(cur_d.x) < 0.8 else Vector((0.0, 1.0, 0.0))
        u = cur_d.cross(ref).normalized()
        v = cur_d.cross(u).normalized()
        base_az = r.uniform(0, 2 * math.pi)

        # Clean dichotomous Y-forks sweeping wide horizontally across the front silhouette plane
        for c in range(2):
            sp_p = pts[-1]
            sp_r = rads[-1] * 0.84
            az = base_az + c * math.pi + r.uniform(-0.32, 0.32)
            tilt = math.radians(r.uniform(30.0, 46.0) if not bushy else r.uniform(24.0, 40.0))
            lat_dir = u * math.cos(az) + v * math.sin(az)
            lat_dir = Vector((lat_dir.x * 1.24, lat_dir.y * 0.52, lat_dir.z)).normalized()
            child_d = (cur_d * math.cos(tilt) + lat_dir * math.sin(tilt)).normalized()
            child_len = length * r.uniform(0.72, 0.90)
            grow(sp_p, child_d, child_len, sp_r, depth + 1)

        # Staggered lateral staghorn side-spur branching out mid-limb
        if depth in (0, 1):
            spur_idx = int(r.choice([3, 4]))
            sp_p = pts[spur_idx]
            sp_r = rads[spur_idx] * 0.74
            spur_az = base_az + r.choice([math.pi * 0.5, -math.pi * 0.5]) + r.uniform(-0.28, 0.28)
            spur_tilt = math.radians(r.uniform(38.0, 54.0))
            spur_lat = u * math.cos(spur_az) + v * math.sin(spur_az)
            spur_lat = Vector((spur_lat.x * 1.20, spur_lat.y * 0.52, spur_lat.z)).normalized()
            spur_d = (cur_d * math.cos(spur_tilt) + spur_lat * math.sin(spur_tilt)).normalized()
            grow(sp_p, spur_d, length * r.uniform(0.42, 0.56), sp_r, max_depth)

    # Wide open horizontal radial fan with outer limbs sweeping outward to take generous tank width
    for i in range(n_main_stems):
        frac = (i + 0.5) / max(1, n_main_stems)
        az = -math.pi * 0.92 + frac * (2.0 * math.pi * 0.92) + r.uniform(-0.16, 0.16)
        edge_bias = abs(2.0 * frac - 1.0)
        min_tilt = 18.0 + 18.0 * edge_bias
        tilt = math.radians(r.uniform(min_tilt, max(min_tilt + 6.0, spread_deg)))
        d0 = Vector((
            math.sin(tilt) * math.cos(az) * 1.28,
            math.sin(tilt) * math.sin(az) * 0.54,
            math.cos(tilt),
        )).normalized()
        p_start = Vector((math.cos(az) * base_rad * 1.20 * scale, math.sin(az) * base_rad * 0.52 * scale, 0.015 * scale))
        grow(p_start, d0, branch_len * scale * r.uniform(0.88, 1.12), base_rad * scale, 0)

    skel_obj = common.create_mesh_object(f"{name}_Skel", bm, col)
    common.voxel_remesh(skel_obj, voxel_size=max(0.0032, 0.0038 * scale), adaptivity=0.0)
    common.smooth_shade(skel_obj)

    # Subtle organic surface modulation (clean stout cylindrical arms studded with discrete tubular corallites, not craggy twigs!)
    mesh = skel_obj.data
    n_verts = len(mesh.vertices)
    if n_verts > 0:
        bm_k = bmesh.new()
        bm_k.from_mesh(mesh)
        bm_k.normal_update()
        seed_off = Vector((seed * 0.13, seed * 0.29, seed * 0.07))
        bump_amp = 0.0009 * scale
        for v in bm_k.verts:
            p_n = v.co * (45.0 / max(scale, 0.5)) + seed_off
            knobby = m_noise.noise(p_n) * 0.65 + m_noise.noise(p_n * 2.1) * 0.35
            v.co += v.normal * (knobby * bump_amp)
        bm_k.normal_update()
        bm_k.to_mesh(mesh)
        bm_k.free()
        common.smooth_shade(skel_obj)

    if n_verts > 0 and corallite_count > 0:
        coords = np.empty(n_verts * 3, dtype=np.float32)
        normals = np.empty(n_verts * 3, dtype=np.float32)
        mesh.vertices.foreach_get("co", coords)
        mesh.vertices.foreach_get("normal", normals)
        coords = coords.reshape((-1, 3))
        normals = normals.reshape((-1, 3))

        valid_idx = np.where(coords[:, 2] > 0.055 * scale)[0]
        if len(valid_idx) > 0:
            pick = r.choice(valid_idx, size=min(corallite_count, len(valid_idx)), replace=False)
            cup_bm = bmesh.new()
            cup_rad = 0.0038 * scale
            cup_len = 0.0060 * scale
            for idx in pick:
                _add_corallite_cup(
                    cup_bm,
                    Vector(coords[idx]),
                    Vector(normals[idx]),
                    cup_rad=cup_rad,
                    cup_len=cup_len,
                )
            cups_obj = common.create_mesh_object(f"{name}_Cups", cup_bm, col)
            colony = common.join_objects([skel_obj, cups_obj], name, col)
        else:
            colony = skel_obj
            colony.name = name
    else:
        colony = skel_obj
        colony.name = name

    c_mesh = colony.data
    n_c = len(c_mesh.vertices)
    c_coords = np.empty(n_c * 3, dtype=np.float32)
    c_mesh.vertices.foreach_get("co", c_coords)
    c_coords = c_coords.reshape((-1, 3))

    if tip_positions:
        kd = KDTree(len(tip_positions))
        for i, tp in enumerate(tip_positions):
            kd.insert(tp, i)
        kd.balance()
        tip_fac = np.zeros(n_c, dtype=np.float32)
        tip_radius = 0.046 * scale
        z_norm = np.clip(c_coords[:, 2] / max(max_branch_z, 0.1), 0.0, 1.0)
        for i in range(n_c):
            _, _, dist = kd.find(Vector(c_coords[i]))
            near_tip = max(0.0, 1.0 - dist / tip_radius)
            tip_fac[i] = np.clip(0.30 * z_norm[i] + 0.78 * (near_tip ** 1.5), 0.0, 1.0)
    else:
        tip_fac = np.clip(c_coords[:, 2] / max(max_branch_z, 0.1), 0.0, 1.0)

    attr = c_mesh.attributes.new(name="tip_fac", type="FLOAT", domain="POINT")
    attr.data.foreach_set("value", tip_fac)

    colony.location = origin
    colony.data.materials.clear()
    colony.data.materials.append(mat)
    common.smooth_shade(colony)
    return colony


def build_montipora_plate(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Deeply scalloped Montipora capricornis shelf with concentric growth terraces & gradual chalice underside coning."""
    snap_loc, _ = common.surface_snap_point(rock_obj, -1.24, -0.06, 0.54, ray_from_above=True)
    # Nudged slightly right & forward so far-left rim clears Coral_04 and back deck clears live rock cleanly!
    origin = snap_loc + Vector((0.04, -0.10, 0.072))

    bm = bmesh.new()

    # Single deeply ruffled multi-lobed Montipora capricornis chalice shelf preserving gradual fluted underside coning
    tiers = [
        (Vector((0.0, 0.0, 0.015)), 0.355, 0.255, -2.0, 0.046, 0.220, 0.075, 51),
    ]

    for offset, rx, ry, rot_z, z_cup, cone_depth, apex_y_shift, seed in tiers:
        n_rad = 32
        n_ang = 112
        top_grid = []
        bot_grid = []
        rot = Matrix.Rotation(math.radians(rot_z), 3, "Z")

        for ir in range(n_rad):
            tr = 0.02 + 0.98 * (ir / (n_rad - 1))
            row_t = []
            row_b = []
            for ia in range(n_ang):
                ang = (2.0 * math.pi * ia) / n_ang
                # Higher-frequency asymmetric multi-scalloped ruffled Montipora margin (no symmetric 4-wave ceramic rim!)
                right_blunt = 1.0 - 0.09 * max(0.0, math.cos(ang)) ** 2
                left_clear = 1.0 - 0.07 * max(0.0, -math.cos(ang)) ** 2
                ruffle = (
                    1.0
                    + 0.062 * math.sin(ang * 7.0 + 0.4)
                    + 0.048 * math.cos(ang * 5.0 - 1.1)
                    + 0.036 * math.sin(ang * 11.0 + 1.4)
                    + 0.022 * math.cos(ang * 15.0 - 0.6)
                ) * right_blunt * left_clear
                rad_x = tr * rx * ruffle
                rad_y = tr * ry * ruffle
                # Crisp concentric terraced growth ridges + fine organic ruffled perimeter waves
                rear_curl = 0.015 * max(0.0, math.sin(ang)) ** 2 * (tr ** 1.4)
                terraces = 0.0055 * math.sin(tr * 36.0 + 0.6 * math.sin(ang * 5.0))
                nodules = 0.0024 * math.sin(ang * 32.0 + tr * 20.0) * math.cos(tr * 26.0) * (tr ** 0.8)
                wave_z = (
                    z_cup * (tr ** 1.55) * 0.62
                    + rear_curl
                    + 0.014 * (tr ** 1.60) * math.sin(ang * 7.0 + 0.4)
                    + 0.008 * (tr ** 1.80) * math.cos(ang * 11.0 - 0.7)
                    + terraces
                    + nodules
                )
                p_top = rot @ Vector((rad_x * math.cos(ang), rad_y * math.sin(ang), wave_z))
                p_top.z -= p_top.y * 0.12

                # Gradual chalice / funnel support coning on the underside (thinner crisp outer lip 6mm tapering down smoothly!)
                inv_r = 1.0 - tr
                edge_thick = 0.006 + 0.018 * (inv_r ** 0.85)
                flute_rib = 1.0 + 0.14 * math.sin(ang * 9.0 + seed) + 0.07 * math.cos(ang * 15.0 - seed * 0.5)
                cone_drop = cone_depth * (inv_r ** 2.15) * flute_rib
                # Taper underside slightly back toward the supporting rock slope as it cones down
                bot_scale = 0.52 + 0.48 * (tr ** 0.55)
                p_bot_xy = rot @ Vector((rad_x * bot_scale * math.cos(ang), rad_y * bot_scale * math.sin(ang), 0.0))
                p_bot_xy.y += apex_y_shift * (inv_r ** 1.5)
                p_bot = Vector((p_bot_xy.x, p_bot_xy.y, p_top.z - edge_thick - cone_drop))

                row_t.append(bm.verts.new(offset + p_top))
                row_b.append(bm.verts.new(offset + p_bot))
            top_grid.append(row_t)
            bot_grid.append(row_b)

        # Clean center pole caps for top saucer & bottom chalice cone tip
        vt_center = bm.verts.new(offset + Vector((0.0, 0.0, 0.0)))
        vb_center = bm.verts.new(offset + Vector((0.0, apex_y_shift, -0.025 - cone_depth)))
        for ia in range(n_ang):
            ian = (ia + 1) % n_ang
            bm.faces.new((vt_center, top_grid[0][ia], top_grid[0][ian]))
            bm.faces.new((vb_center, bot_grid[0][ian], bot_grid[0][ia]))

        for ir in range(n_rad - 1):
            for ia in range(n_ang):
                ian = (ia + 1) % n_ang
                bm.faces.new((top_grid[ir][ia], top_grid[ir + 1][ia], top_grid[ir + 1][ian], top_grid[ir][ian]))
                bm.faces.new((bot_grid[ir][ia], bot_grid[ir][ian], bot_grid[ir + 1][ian], bot_grid[ir + 1][ia]))
        for ia in range(n_ang):
            ian = (ia + 1) % n_ang
            bm.faces.new((top_grid[-1][ia], bot_grid[-1][ia], bot_grid[-1][ian], top_grid[-1][ian]))

    plate = common.create_mesh_object("Coral_03_Montipora_Plate_Left", bm, col)
    plate.location = origin
    # Sleek grazing shelf angle (14 deg) matching reference Montipora posture while preserving fluted chalice underside!
    plate.rotation_euler = Euler((math.radians(14.0), math.radians(-2.0), 0.0), "XYZ")

    mesh = plate.data
    n_v = len(mesh.vertices)
    coords = np.empty(n_v * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", coords)
    coords = coords.reshape((-1, 3))
    # Normalize by exact actual plate radii (0.355 / 0.255) so outer margin reaches 1.0 & shows crisp calcifying lip!
    r_norm = np.clip(np.sqrt((coords[:, 0] / 0.355) ** 2 + (coords[:, 1] / 0.255) ** 2), 0.0, 1.0)
    # Smoothly shade the gradual underside support cone darker terracotta/brown (z < -0.014 -> fades to 0)
    cone_mask = np.clip((coords[:, 2] + 0.042) / 0.030, 0.0, 1.0)
    r_norm = r_norm * cone_mask
    attr = mesh.attributes.new(name="rim_fac", type="FLOAT", domain="POINT")
    attr.data.foreach_set("value", r_norm)

    mat = bpy.data.materials.new("Mat_Montipora_Plate")
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    attr_n = nodes.new("ShaderNodeAttribute")
    attr_n.attribute_name = "rim_fac"
    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.6, 1.6, 1.6)
    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])

    tex_alb = nodes.new("ShaderNodeTexImage")
    tex_alb.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_montipora_plate.png"), "sRGB")
    tex_alb.projection = "BOX"
    tex_alb.projection_blend = 0.25
    links.new(mapping.outputs["Vector"], tex_alb.inputs["Vector"])

    tex_bmp = nodes.new("ShaderNodeTexImage")
    tex_bmp.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_montipora_plate_bump.png"), "Non-Color")
    tex_bmp.projection = "BOX"
    tex_bmp.projection_blend = 0.25
    links.new(mapping.outputs["Vector"], tex_bmp.inputs["Vector"])

    # Dense high-frequency Voronoi micro-polyp speckling across terracotta-rose Montipora dish!
    vor_m = nodes.new("ShaderNodeTexVoronoi")
    vor_m.inputs["Scale"].default_value = 310.0
    links.new(tex_coord.outputs["Object"], vor_m.inputs["Vector"])
    polyp_dot = common.add_color_ramp(nodes, [(0.0, (1.0, 1.0, 1.0, 1.0)), (0.28, (0.0, 0.0, 0.0, 1.0))])
    links.new(vor_m.outputs["Distance"], polyp_dot.inputs["Fac"])

    hsv_m = nodes.new("ShaderNodeHueSaturation")
    hsv_m.inputs["Hue"].default_value = 0.482
    hsv_m.inputs["Saturation"].default_value = 1.40
    hsv_m.inputs["Value"].default_value = 0.48
    links.new(tex_alb.outputs["Color"], hsv_m.inputs["Color"])
    mix_terra = common.mix_color(nodes, links, 0.50, hsv_m.outputs["Color"], (0.30, 0.056, 0.044, 1.0))

    # Concentric growth-ring value bands across deep brick-terracotta/rust-burgundy interior dish
    wave_ring = nodes.new("ShaderNodeTexWave")
    wave_ring.wave_type = "RINGS"
    wave_ring.rings_direction = "Z"
    wave_ring.inputs["Scale"].default_value = 9.5
    wave_ring.inputs["Distortion"].default_value = 2.4
    links.new(tex_coord.outputs["Object"], wave_ring.inputs["Vector"])
    ring_ramp = common.add_color_ramp(nodes, [(0.0, (0.70, 0.62, 0.60, 1.0)), (1.0, (1.12, 1.04, 1.02, 1.0))])
    links.new(wave_ring.outputs["Fac"], ring_ramp.inputs["Fac"])
    mix_rings = common.mix_color(nodes, links, 0.58, mix_terra.outputs[2], ring_ramp.outputs["Color"], blend_type="MULTIPLY")

    # Dense fine pale dusty-peach raised polyp papillae across upper platter
    math_dot = nodes.new("ShaderNodeMath")
    math_dot.operation = "MULTIPLY"
    math_dot.inputs[1].default_value = 0.42
    links.new(polyp_dot.outputs["Color"], math_dot.inputs[0])
    mix_polyp = common.mix_color(nodes, links, math_dot.outputs["Value"], mix_rings.outputs[2], (0.86, 0.64, 0.58, 1.0))

    # Cupped center & underside AO depth (warm terracotta-burgundy chalice ribs)
    under_ramp = common.add_color_ramp(nodes, [(0.0, (0.34, 0.14, 0.13, 1.0)), (0.14, (1.0, 1.0, 1.0, 1.0))])
    links.new(attr_n.outputs["Fac"], under_ramp.inputs["Fac"])
    mix_under = common.mix_color(nodes, links, 0.80, mix_polyp.outputs[2], under_ramp.outputs["Color"], blend_type="MULTIPLY")

    # Razor-delicate, organic noise-perturbed pale-ivory calcifying growth edge (~35% width, ZERO dipped-radish border!)
    n_rim = nodes.new("ShaderNodeTexNoise")
    n_rim.inputs["Scale"].default_value = 22.0
    n_rim.inputs["Detail"].default_value = 6.0
    n_rim.inputs["Distortion"].default_value = 1.4
    links.new(tex_coord.outputs["Object"], n_rim.inputs["Vector"])
    rim_jit = nodes.new("ShaderNodeMapRange")
    rim_jit.inputs["From Min"].default_value = 0.2
    rim_jit.inputs["From Max"].default_value = 0.8
    rim_jit.inputs["To Min"].default_value = -0.042
    rim_jit.inputs["To Max"].default_value = 0.038
    links.new(n_rim.outputs["Fac"], rim_jit.inputs["Value"])
    rim_add = nodes.new("ShaderNodeMath")
    rim_add.operation = "ADD"
    links.new(attr_n.outputs["Fac"], rim_add.inputs[0])
    links.new(rim_jit.outputs["Result"], rim_add.inputs[1])

    rim_ramp = common.add_color_ramp(
        nodes,
        [
            (0.910, (0.0, 0.0, 0.0, 1.0)),
            (0.978, (0.76, 0.76, 0.76, 1.0)),
        ],
    )
    links.new(rim_add.outputs["Value"], rim_ramp.inputs["Fac"])
    mix_rim = common.mix_color(nodes, links, rim_ramp.outputs["Color"], mix_under.outputs[2], (0.90, 0.78, 0.72, 1.0))
    links.new(mix_rim.outputs[2], bsdf.inputs["Base Color"])

    common.set_input(bsdf, "IOR", 1.13)
    common.set_input(bsdf, "Roughness", 0.74)
    common.set_input(bsdf, "Specular IOR Level", 0.14)
    common.set_input(bsdf, "Subsurface Weight", 0.22)
    common.set_input(bsdf, "Subsurface Scale", 0.006)

    mix_mbmp_0 = common.mix_color(nodes, links, 0.45, wave_ring.outputs["Fac"], tex_bmp.outputs["Color"])
    mix_mbmp = common.mix_color(nodes, links, 0.60, mix_mbmp_0.outputs[2], vor_m.outputs["Distance"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.88
    bump.inputs["Distance"].default_value = 0.006
    links.new(mix_mbmp.outputs[2], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    plate.data.materials.clear()
    plate.data.materials.append(mat)
    return plate


def build_green_cushion(rock_obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    """Rich deep-chlorophyll undulating velvety green cushion seated cleanly up-left of Coral_16 (zero overlap!)."""
    # Pulled cleanly up-left onto mid-right hump (x=0.84) so right margin NEVER touches or buries Coral_16!
    snap_loc, _ = common.surface_snap_point(rock_obj, 0.84, 0.05, 0.48, ray_from_above=True)
    origin = snap_loc + Vector((0.0, -0.01, 0.044))

    bm = bmesh.new()
    r = common.rng(606)
    # 34 tighter overlapping low-profile pillows forming cohesive undulating folds (kills 4-5 spherical broccoli lumps!)
    for i in range(34):
        ang = r.uniform(0, 2 * math.pi)
        rad_xy = math.sqrt(r.random()) * 0.185
        cx = math.cos(ang) * rad_xy * 1.14
        cy = math.sin(ang) * rad_xy * 0.70
        cz = 0.068 * (1.0 - (rad_xy / 0.22) ** 1.8) + r.uniform(-0.006, 0.012)
        lobe_r = r.uniform(0.044, 0.066)
        bmesh.ops.create_icosphere(
            bm,
            subdivisions=3,
            radius=lobe_r,
            matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Scale(0.64, 4, (0, 0, 1)),
        )

    cushion = common.create_mesh_object("Coral_13_Green_Cushion_RightMid", bm, col)
    common.voxel_remesh(cushion, voxel_size=0.0055, adaptivity=0.0)
    common.smooth_shade(cushion)

    mesh = cushion.data
    n_v = len(mesh.vertices)
    coords = np.empty(n_v * 3, dtype=np.float32)
    norms = np.empty(n_v * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", coords)
    mesh.vertices.foreach_get("normal", norms)
    coords = coords.reshape((-1, 3))
    norms = norms.reshape((-1, 3))

    # Fine meandering velvety cushion creases & shadowed undulating ripples
    x, y, z = coords[:, 0], coords[:, 1], coords[:, 2]
    macro_folds = np.abs(np.sin(x * 34.0 + np.cos(y * 30.0) * 1.5)) * 0.014
    bumps = (
        macro_folds
        + np.sin(x * 78.0 + y * 52.0) * np.cos(y * 74.0 - z * 42.0) * 0.0055
    )
    coords += norms * bumps[:, None]
    mesh.vertices.foreach_set("co", coords.ravel())
    mesh.update()

    # Plush, denser, shorter velvety micro-floret tufts (replaces sparse spiky thorns!)
    mesh.vertices.foreach_get("normal", norms.ravel())
    attr_base_fuzz = mesh.attributes.new(name="fuzz_tip", type="FLOAT", domain="POINT")
    attr_base_fuzz.data.foreach_set("value", np.zeros(n_v, dtype=np.float32))

    valid_idx = np.where(norms[:, 2] > -0.15)[0]
    if len(valid_idx) > 0:
        r_f = common.rng(3013)
        pick = r_f.choice(valid_idx, size=min(6200, len(valid_idx)), replace=False)
        fuzz_bm = bmesh.new()
        fuzz_tips: list[float] = []
        for idx in pick:
            p0 = Vector(coords[idx])
            n_dir = Vector(norms[idx])
            if n_dir.length < 1e-5:
                continue
            n_dir.normalize()
            ref = Vector((1.0, 0.0, 0.0)) if abs(n_dir.x) < 0.8 else Vector((0.0, 1.0, 0.0))
            u_ax = n_dir.cross(ref).normalized()
            v_ax = n_dir.cross(u_ax).normalized()

            t_len = r_f.uniform(0.0038, 0.0074)
            base_r = r_f.uniform(0.0028, 0.0040)
            sway = u_ax * r_f.normal(0.0, 0.0014) + v_ax * r_f.normal(0.0, 0.0014)

            p_mid = p0 + n_dir * (t_len * 0.58) + sway
            p_tip = p0 + n_dir * t_len + sway * 1.25

            ring0 = []
            ring1 = []
            for s in range(4):
                ang = (2.0 * math.pi * s) / 4.0
                dir_r = u_ax * math.cos(ang) + v_ax * math.sin(ang)
                ring0.append(fuzz_bm.verts.new(p0 + dir_r * base_r))
                ring1.append(fuzz_bm.verts.new(p_mid + dir_r * (base_r * 0.85)))
                fuzz_tips.append(0.0)
            for _ in range(4):
                fuzz_tips.append(0.60)
            v_top = fuzz_bm.verts.new(p_tip)
            fuzz_tips.append(1.0)

            for s in range(4):
                sn = (s + 1) % 4
                fuzz_bm.faces.new((ring0[s], ring0[sn], ring1[sn], ring1[s]))
                fuzz_bm.faces.new((ring1[s], ring1[sn], v_top))

        fuzz_obj = common.create_mesh_object("Coral_13_Green_Cushion_Fuzz", fuzz_bm, col)
        attr_fuzz = fuzz_obj.data.attributes.new(name="fuzz_tip", type="FLOAT", domain="POINT")
        attr_fuzz.data.foreach_set("value", np.array(fuzz_tips, dtype=np.float32))
        common.smooth_shade(fuzz_obj)
        cushion = common.join_objects([cushion, fuzz_obj], "Coral_13_Green_Cushion_RightMid", col)

    cushion.location = origin
    cushion.rotation_euler = Euler((math.radians(16.0), math.radians(6.0), math.radians(-8.0)), "XYZ")
    cushion.scale = Vector((1.02, 0.90, 0.94))

    mat = bpy.data.materials.new("Mat_Green_Cushion")
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    # Tight high-contrast AO plunging inter-lobe creases & polyp roots into deep mossy emerald-black shadow!
    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.068
    ao_ramp = common.add_color_ramp(
        nodes,
        [
            (0.28, (0.015, 0.048, 0.004, 1.0)),
            (0.84, (1.0, 1.0, 1.0, 1.0)),
        ],
    )
    links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (2.8, 2.8, 2.8)
    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])

    # Deep rich chlorophyll variation (pulled ~40% darker than blown-out pastel neon mint!)
    n_macro = nodes.new("ShaderNodeTexNoise")
    n_macro.inputs["Scale"].default_value = 6.5
    n_macro.inputs["Detail"].default_value = 4.0
    links.new(tex_coord.outputs["Object"], n_macro.inputs["Vector"])
    macro_ramp = common.add_color_ramp(
        nodes,
        [
            (0.24, (0.032, 0.115, 0.008, 1.0)),  # deep olive-forest trough
            (0.76, (0.240, 0.440, 0.018, 1.0)),  # rich golden-chartreuse sunlit crest
        ],
    )
    links.new(n_macro.outputs["Fac"], macro_ramp.inputs["Fac"])

    tex_alb = nodes.new("ShaderNodeTexImage")
    tex_alb.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_green_cushion.png"), "sRGB")
    tex_alb.projection = "BOX"
    tex_alb.projection_blend = 0.25
    links.new(mapping.outputs["Vector"], tex_alb.inputs["Vector"])

    tex_bmp = nodes.new("ShaderNodeTexImage")
    tex_bmp.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_green_cushion_bump.png"), "Non-Color")
    tex_bmp.projection = "BOX"
    tex_bmp.projection_blend = 0.25
    links.new(mapping.outputs["Vector"], tex_bmp.inputs["Vector"])

    hsv_gc = nodes.new("ShaderNodeHueSaturation")
    hsv_gc.inputs["Hue"].default_value = 0.470
    hsv_gc.inputs["Saturation"].default_value = 1.28
    hsv_gc.inputs["Value"].default_value = 0.46
    links.new(tex_alb.outputs["Color"], hsv_gc.inputs["Color"])

    mix_macro = common.mix_color(nodes, links, 0.48, hsv_gc.outputs["Color"], macro_ramp.outputs["Color"])

    attr_f = nodes.new("ShaderNodeAttribute")
    attr_f.attribute_name = "fuzz_tip"
    fuzz_ramp = common.add_color_ramp(
        nodes,
        [
            (0.0, (0.018, 0.068, 0.004, 1.0)),   # dark olive-emerald polyp root/mat
            (0.58, (0.095, 0.280, 0.010, 1.0)),  # rich emerald-olive mid tuft
            (1.0, (0.285, 0.520, 0.022, 1.0)),   # warm vibrant golden-chartreuse tip (NEVER blown-out white-mint!)
        ],
    )
    links.new(attr_f.outputs["Fac"], fuzz_ramp.inputs["Fac"])

    math_f = nodes.new("ShaderNodeMath")
    math_f.operation = "MULTIPLY"
    math_f.inputs[1].default_value = 0.72
    links.new(attr_f.outputs["Fac"], math_f.inputs[0])

    mix_base_fuzz = common.mix_color(nodes, links, math_f.outputs["Value"], mix_macro.outputs[2], fuzz_ramp.outputs["Color"])
    mix_final_ao = common.mix_color(nodes, links, 0.92, mix_base_fuzz.outputs[2], ao_ramp.outputs["Color"], blend_type="MULTIPLY")
    links.new(mix_final_ao.outputs[2], bsdf.inputs["Base Color"])

    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (0.22, 0.48, 0.015, 1.0)
        math_em = nodes.new("ShaderNodeMath")
        math_em.operation = "MULTIPLY"
        math_em.inputs[1].default_value = 0.02
        links.new(attr_f.outputs["Fac"], math_em.inputs[0])
        links.new(math_em.outputs["Value"], bsdf.inputs["Emission Strength"])

    # Modest velvety SSS so lit crests glow softly without blowing out pastel
    common.set_input(bsdf, "IOR", 1.10)
    common.set_input(bsdf, "Roughness", 0.50)
    common.set_input(bsdf, "Specular IOR Level", 0.14)
    common.set_input(bsdf, "Subsurface Weight", 0.24)
    common.set_input(bsdf, "Subsurface Scale", 0.008)
    common.set_input(bsdf, "Subsurface Radius", (0.50, 1.0, 0.16))
    common.set_input(bsdf, "Sheen Weight", 0.18)

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.65
    bump.inputs["Distance"].default_value = 0.006
    links.new(tex_bmp.outputs["Color"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    cushion.data.materials.clear()
    cushion.data.materials.append(mat)
    return cushion


def build_all_sps(rock_obj: bpy.types.Object) -> list[bpy.types.Object]:
    col = common.ensure_collection("Reef_Corals")
    out: list[bpy.types.Object] = []

    mat_violet_acro = _create_acropora_material(
        "Mat_Acro_Violet_Staghorn",
        base_col=(0.09, 0.032, 0.10, 1.0),    # warm dusky plum-brown core
        mid_col=(0.24, 0.110, 0.56, 1.0),     # rich royal blue-violet mid-shafts
        tip_col=(0.82, 0.92, 1.00, 1.0),      # crisp luminous icy cyan-lavender axial tips
    )
    mat_rose_acro = _create_acropora_material(
        "Mat_Acro_FarLeft_Rose",
        base_col=(0.20, 0.060, 0.070, 1.0),
        mid_col=(0.74, 0.26, 0.26, 1.0),
        tip_col=(1.00, 0.84, 0.76, 1.0),
    )
    mat_green_acro = _create_acropora_material(
        "Mat_Acro_SmallGreen",
        base_col=(0.08, 0.12, 0.015, 1.0),
        mid_col=(0.30, 0.36, 0.04, 1.0),
        tip_col=(0.78, 0.76, 0.24, 1.0),
    )
    mat_cream_acro = _create_acropora_material(
        "Mat_Acro_CreamOlive",
        base_col=(0.045, 0.075, 0.005, 1.0),  # deep golden-olive base (zero blue-channel bleaching under AgX!)
        mid_col=(0.190, 0.300, 0.012, 1.0),   # rich golden-olive / yellow-green chartreuse branches!
        tip_col=(0.460, 0.620, 0.045, 1.0),   # luminous warm chartreuse-gold axial tips (never bleached bone-white!)
    )
    mat_orchid_acro = _create_acropora_material(
        "Mat_Acro_OrchidPurple",
        base_col=(0.20, 0.020, 0.15, 1.0),
        mid_col=(0.80, 0.085, 0.46, 1.0),
        tip_col=(1.00, 0.64, 0.86, 1.0),
    )
    mat_pink_bush_acro = _create_acropora_material(
        "Mat_Acro_RightPinkBush",
        base_col=(0.22, 0.045, 0.070, 1.0),   # dusky warm brown-rose core
        mid_col=(0.86, 0.19, 0.33, 1.0),      # warm coral-rose/salmon-pink (pops cleanly off purple rock!)
        tip_col=(1.00, 0.80, 0.86, 1.0),      # luminous pale-rose axial tips
    )
    mat_farright_magenta = _create_acropora_material(
        "Mat_Acro_FarRight_Magenta",
        base_col=(0.20, 0.018, 0.17, 1.0),
        mid_col=(0.74, 0.095, 0.54, 1.0),     # vivid magenta-violet
        tip_col=(1.00, 0.68, 0.94, 1.0),      # luminous pale-lavender/magenta tips
    )

    # 1. Hero Left Staghorn Acropora (golden-middle sleek staghorn antlers with icy cyan-lavender tips!)
    out.append(build_acropora_colony(
        "Coral_01_Acropora_Staghorn_Left", rock_obj, (-1.32, 0.24, 0.65),
        scale=1.08, n_main_stems=8, spread_deg=50.0, max_depth=2, branch_len=0.208,
        base_rad=0.038, seed=1001, mat=mat_violet_acro, col=col, bushy=False, corallite_count=2100,
    ))
    # 2. Far-left Warm Rosy-Mauve Staghorn (nudged left & slightly compact for crisp separation from Coral_01!)
    out.append(build_acropora_colony(
        "Coral_02_Acropora_FarLeft_Rose", rock_obj, (-1.86, 0.20, 0.66),
        scale=0.88, n_main_stems=7, spread_deg=48.0, max_depth=2, branch_len=0.188,
        base_rad=0.038, seed=1002, mat=mat_rose_acro, col=col, bushy=False, corallite_count=1500,
    ))
    # 7. Fuller warm olive-gold branching mid-left cluster nestled cleanly behind Coral_08!
    out.append(build_acropora_colony(
        "Coral_07_Acropora_SmallGreen_LeftMid", rock_obj, (-0.86, 0.22, 0.62),
        scale=0.62, n_main_stems=7, spread_deg=50.0, max_depth=2, branch_len=0.104,
        base_rad=0.032, seed=1007, mat=mat_green_acro, col=col, bushy=False, corallite_count=700,
    ))
    # 10. Airy open radiating fan of golden-chartreuse fingers behind Coral_09 (eliminates cramped gnarled broccoli ball!)
    out.append(build_acropora_colony(
        "Coral_10_SmallBranching_BackLeftArch", rock_obj, (-0.30, 0.16, 0.49),
        scale=0.64, n_main_stems=8, spread_deg=54.0, max_depth=2, branch_len=0.130,
        base_rad=0.020, seed=1010, mat=mat_cream_acro, col=col, bushy=False, corallite_count=320,
    ))
    # 12. Sleek vivid orchid-magenta Acropora standing cleanly on right arch shoulder
    out.append(build_acropora_colony(
        "Coral_12_Acropora_Purple_MidRight", rock_obj, (0.56, 0.08, 0.60),
        scale=0.74, n_main_stems=6, spread_deg=40.0, max_depth=2, branch_len=0.145,
        base_rad=0.034, seed=1012, mat=mat_orchid_acro, col=col, bushy=False, corallite_count=900,
    ))
    # 15. Right Wide Airy Corymbose Coral-Rose Acropora Fan (slender finely-divided branches, zero thick fused trunks!)
    out.append(build_acropora_colony(
        "Coral_15_Acropora_Bush_RightTop", rock_obj, (1.26, 0.12, 0.54),
        scale=1.04, n_main_stems=13, spread_deg=76.0, max_depth=2, branch_len=0.158,
        base_rad=0.034, seed=1015, mat=mat_pink_bush_acro, col=col, bushy=True, corallite_count=2200,
    ))
    # 18. Far-right Vivid Magenta-Violet Acropora perched on connected right rock step
    out.append(build_acropora_colony(
        "Coral_18_Acropora_FarRight_Violet", rock_obj, (1.80, 0.06, 0.30),
        scale=0.88, n_main_stems=8, spread_deg=54.0, max_depth=2, branch_len=0.152,
        base_rad=0.034, seed=1018, mat=mat_farright_magenta, col=col, bushy=False, corallite_count=1200,
    ))

    # 3. Montipora Plate Left
    out.append(build_montipora_plate(rock_obj, col))
    # 13. Green Cushion Right-Mid
    out.append(build_green_cushion(rock_obj, col))

    print(f"[build_corals_sps] Built {len(out)} SPS/encrusting colonies")
    return out
