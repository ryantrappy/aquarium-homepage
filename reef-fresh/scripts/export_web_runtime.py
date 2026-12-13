"""Build & export web-runtime reef-fresh assets into src/rendering/assets/reef-fresh/:

1. Watertight closed 2-manifold live rock (`reef-fresh-liverock.glb`, ~30k tris,
   uncompressed lossless float32 geometry + 2048x2048 WebP PBR maps) with a carved
   right-side blind cave tailored for the snowflake moray eel (`snowflake-moray-eel.glb`).
   Validated via an exact Python port of `src/simulation/mesh-collision.ts` AFTER
   glTF export/import round-trip!
2. Baked porous live-rock rubble (`reef-fresh-rubble.glb`, ~5k tris, WebP PBR)
   with front cave approach stones cleared.
3. All 19 standalone corals (`src/rendering/assets/reef-fresh/corals/*.glb`) compressed
   with Draco + WebP while preserving close-up fidelity, vertex colors, and TEXCOORD_1
   (`MotionUV`) GPU sway weights on all 11 movable species.
4. `src/rendering/assets/reef-fresh/manifest.json` with exact metadata, eel cave pose,
   watertight diagnostics, and coral catalog.
5. Diagnostic visual check render (`scratch/web_eel_cave_check.png`) showing the real
   snowflake moray eel peeking out of the carved right-side cave alongside Corals 14/16/17/18.

Leaves reef-fresh/blend/reef_master.blend, reef-fresh/exports/reef_structure.glb,
and reef-fresh/exports/corals/ completely untouched.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import struct
import sys
import time
from collections import defaultdict

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_liverock
import common

REPO_ROOT = os.path.abspath(os.path.join(common.REEF_FRESH_DIR, ".."))
WEB_ASSETS_DIR = os.path.join(REPO_ROOT, "src", "rendering", "assets", "reef-fresh")
WEB_CORALS_DIR = os.path.join(WEB_ASSETS_DIR, "corals")
SRC_CORALS_MANIFEST = os.path.join(common.EXPORTS_DIR, "corals", "manifest.json")
EEL_GLB_PATH = os.path.join(REPO_ROOT, "src", "rendering", "assets", "fish", "snowflake-moray-eel.glb")
WEB_ROCK_BLEND = os.path.join(common.BLEND_DIR, "web_liverock_eel_cave.blend")
SCRATCH_DIR = "/Users/ryantrapp/.gemini/antigravity/brain/d9fe2395-f615-4fc5-b896-fc4ccfc834ba/scratch"

# Website scaling & snowflake moray eel constants (matched identically in src/rendering/scene/reef-fresh.ts)
REEF_FRESH_WIDE_SCALE = 2.48
REEF_FRESH_WIDE_ORIGIN = (0.0, -2.74, -1.60)  # Three.js (x, y, z)
EEL_MODEL_SCALE = (9.0 * 0.16) / 2.0055999756  # 0.71799 world units per bind unit
EEL_HEAD_BONE_Z = 1.56
EEL_SNOUT_Z = 2.0055999755859375
EEL_HEAD_COLLISION_RADIUS_WORLD = 0.105  # conservative (> fishBodyRadiusM + 0.02)

# Right-side blind eel cave in Blender coordinates (under Coral_18 z_min=0.383, cleanly right of Coral_17 clam sightline)
EEL_YAW_THREE = -0.24  # rad: looks slightly left (-X) and forward (+Z Three.js = -Y Blender)
EEL_ROOT_BLENDER = Vector((2.04, 0.26, 0.185))  # Cut rear (bind z=0) deep inside closed dark pocket

# Per-coral collapse decimation ratio for web-runtime smoothness while preserving hero silhouette & delicate tips
WEB_DECIMATE_RATIOS: dict[str, float] = {
    "Coral_01": 0.45,  # Heavy voxel SPS branches (132k -> ~60k tris)
    "Coral_02": 0.50,  # Heavy voxel SPS branches (97k -> ~48k tris)
    "Coral_03": 1.00,  # Light Montipora plate (7k) - untouched
    "Coral_04": 0.58,  # Heavy Torch tentacles (219k -> ~127k tris)
    "Coral_05": 0.65,  # Hammer LPS (83k -> ~54k tris)
    "Coral_06": 0.65,  # Acanthastrea LPS (58k -> ~38k tris)
    "Coral_07": 1.00,  # Small SPS (29k) - untouched
    "Coral_08": 1.00,  # Zoanthids delicate lashes (28k) - untouched
    "Coral_09": 1.00,  # Zoanthids delicate lashes (21k) - untouched
    "Coral_10": 1.00,  # Small SPS (31k) - untouched
    "Coral_11": 1.00,  # Zoanthids delicate lashes (41k) - untouched
    "Coral_12": 0.80,  # Mid-right purple SPS (49k -> ~39k tris)
    "Coral_13": 1.00,  # Green Cushion micro-florets (65k) - untouched
    "Coral_14": 0.58,  # Heavy Hero Anemone tentacles (202k -> ~117k tris)
    "Coral_15": 0.45,  # Heavy right-top SPS bush (122k -> ~55k tris)
    "Coral_16": 1.00,  # Zoanthids delicate lashes (35k) - untouched
    "Coral_17": 0.42,  # Clam: shell ONLY decimated to 0.42, velvet mantle kept at 100%!
    "Coral_18": 0.50,  # Far-right violet SPS (80k -> ~40k tris)
    "Coral_19": 1.00,  # Far-left Zoanthids (10k) - untouched
}


def eel_forward_blender() -> Vector:
    """Three.js forward (+sin(yaw), 0, +cos(yaw)) mapped to Blender (+x, -z_three, +y_three)."""
    return Vector((math.sin(EEL_YAW_THREE), -math.cos(EEL_YAW_THREE), 0.0)).normalized()


def eel_right_blender() -> Vector:
    """Right vector perpendicular to eel_forward_blender in Blender XY plane."""
    return Vector((math.cos(EEL_YAW_THREE), math.sin(EEL_YAW_THREE), 0.0)).normalized()


def blender_to_three_local(v: Vector) -> list[float]:
    """glTF +Y up conversion: Blender (x, y, z) -> glTF/Three (x, z, -y)."""
    return [round(float(v.x), 5), round(float(v.z), 5), round(float(-v.y), 5)]


def validate_mesh_collider_topology(mesh: bpy.types.Mesh, scale: float = 1.0) -> dict:
    """Exact Python port of src/simulation/mesh-collision.ts buildMeshCollider topology checks."""
    mesh.calc_loop_triangles()
    verts = mesh.vertices
    tris = mesh.loop_triangles

    vertex_ids: dict[tuple[float, float, float], int] = {}
    face_keys: set[tuple[int, int, int]] = set()
    edges: dict[tuple[int, int], list[int]] = {}  # (lo, hi) -> [count, direction_sum, first_face]
    links: dict[int, list[tuple[int, int]]] = defaultdict(list)

    n_tris = len(tris)
    parent = list(range(n_tris))
    rank = [0] * n_tris

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    def unite(a: int, b: int) -> None:
        a, b = find(a), find(b)
        if a == b:
            return
        if rank[a] < rank[b]:
            a, b = b, a
        parent[b] = a
        if rank[a] == rank[b]:
            rank[a] += 1

    degenerate_faces = 0
    duplicate_faces = 0
    valid_tris = 0

    for idx, lt in enumerate(tris):
        va = verts[lt.vertices[0]].co * scale
        vb = verts[lt.vertices[1]].co * scale
        vc = verts[lt.vertices[2]].co * scale
        cross_len = (vb - va).cross(vc - va).length
        if cross_len <= 1e-12:
            degenerate_faces += 1
            continue
        valid_tris += 1
        ids = []
        for p in (va, vb, vc):
            # Use float32-equivalent key matching GLB float32 position buffer
            key = (float(np.float32(p.x)), float(np.float32(p.y)), float(np.float32(p.z)))
            vid = vertex_ids.get(key)
            if vid is None:
                vid = len(vertex_ids)
                vertex_ids[key] = vid
            ids.append(vid)

        fkey = tuple(sorted(ids))
        if fkey in face_keys:
            duplicate_faces += 1
        face_keys.add(fkey)

        for i in range(3):
            x = ids[i]
            y = ids[(i + 1) % 3]
            z = ids[(i + 2) % 3]
            ekey = (x, y) if x < y else (y, x)
            direction = 1 if x < y else -1
            ed = edges.get(ekey)
            if ed is not None:
                ed[0] += 1
                ed[1] += direction
                unite(idx, ed[2])
            else:
                edges[ekey] = [1, direction, idx]
            links[x].append((y, z))

    boundary_edges = 0
    non_manifold_edges = 0
    inconsistent_edges = 0
    for count, direction_sum, _ in edges.values():
        if count == 1:
            boundary_edges += 1
        elif count != 2:
            non_manifold_edges += 1
        elif direction_sum != 0:
            inconsistent_edges += 1

    non_manifold_vertices = 0
    for link in links.values():
        graph: dict[int, list[int]] = defaultdict(list)
        for a, b in link:
            graph[a].append(b)
            graph[b].append(a)
        start = next(iter(graph))
        pending = [start]
        seen: set[int] = set()
        while pending:
            v = pending.pop()
            if v not in seen:
                seen.add(v)
                for nb in graph[v]:
                    pending.append(nb)
        if len(seen) != len(graph) or any(len(nbs) != 2 for nbs in graph.values()):
            non_manifold_vertices += 1

    roots = {find(i) for i in range(n_tris)}
    return {
        "triangles": valid_tris,
        "vertices": len(vertex_ids),
        "components": len(roots),
        "boundaryEdges": boundary_edges,
        "nonManifoldEdges": non_manifold_edges,
        "nonManifoldVertices": non_manifold_vertices,
        "inconsistentEdges": inconsistent_edges,
        "duplicateFaces": duplicate_faces,
        "degenerateFaces": degenerate_faces,
        "ready": (
            1 <= valid_tris <= 100_000
            and len(roots) <= 64
            and boundary_edges == 0
            and non_manifold_edges == 0
            and non_manifold_vertices == 0
            and inconsistent_edges == 0
            and duplicate_faces == 0
            and degenerate_faces == 0
        ),
    }


def _carve_eel_cave(obj: bpy.types.Object) -> None:
    """Carve a natural vaulted blind reef sea cave into the right lower cliff for the snowflake moray eel."""
    fwd = eel_forward_blender()
    right = eel_right_blender()
    up = Vector((0.0, 0.0, 1.0))

    # Build a smooth vaulted tunnel solid from s = -0.04m (behind eel cut rear, still 0.25m inside solid rock!)
    # out to s = +0.62m (cleanly breaking open past the front right cliff face).
    bm = bmesh.new()
    n_rings = 24
    n_seg = 24
    s_min = -0.04
    s_max = 0.62
    r = common.rng(9104)

    ring_verts: list[list[bmesh.types.BMVert]] = []
    for ri in range(n_rings + 1):
        t = ri / n_rings
        s = s_min + (s_max - s_min) * t
        # Closed rounded hemispherical dome at the back (t=0..0.14), gently flaring craggy mouth at front (t>0.65)
        if t < 0.14:
            u = t / 0.14
            profile = math.sin(u * math.pi * 0.5)
            profile = max(profile, 0.12)
        elif t > 0.68:
            u = (t - 0.68) / 0.32
            profile = 1.0 + 0.24 * (u ** 1.4)
        else:
            profile = 1.0

        # Subtle organic vertical arch bend + irregular limestone ribbing
        center = EEL_ROOT_BLENDER + fwd * s + up * (0.012 * math.sin(t * math.pi))
        rx = 0.135 * profile
        rz_top = 0.125 * profile
        rz_bot = 0.072 * profile  # Flatter cave floor at z ~ 0.073m, vaulted arch roof at z ~ 0.270m

        ring = []
        for si in range(n_seg):
            ang = 2.0 * math.pi * si / n_seg
            ca = math.cos(ang)
            sa = math.sin(ang)
            # Natural eroded limestone undulations on ceiling & walls (keep core clearance strictly generous)
            crag = 1.0 + 0.07 * math.sin(ang * 3.0 + s * 14.0) + 0.05 * math.cos(ang * 5.0 - s * 11.0)
            rz = rz_top if sa >= 0.0 else rz_bot
            # Gently flatten the floor bottom so eel rests above natural ledge
            z_off = sa * rz * crag
            if sa < -0.5:
                z_off = max(z_off, -rz_bot * 0.92)
            x_off = ca * rx * crag
            p = center + right * x_off + up * z_off
            ring.append(bm.verts.new(p))
        ring_verts.append(ring)

    # Connect rings
    for ri in range(n_rings):
        r0 = ring_verts[ri]
        r1 = ring_verts[ri + 1]
        for si in range(n_seg):
            sn = (si + 1) % n_seg
            bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))

    # Cap back dome & front end so cutter is a clean closed solid
    back_center = bm.verts.new(EEL_ROOT_BLENDER + fwd * (s_min - 0.035))
    for si in range(n_seg):
        sn = (si + 1) % n_seg
        bm.faces.new((back_center, ring_verts[0][sn], ring_verts[0][si]))

    front_center = bm.verts.new(EEL_ROOT_BLENDER + fwd * (s_max + 0.03))
    for si in range(n_seg):
        sn = (si + 1) % n_seg
        bm.faces.new((front_center, ring_verts[-1][si], ring_verts[-1][sn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cutter_mesh = bpy.data.meshes.new("_EelCaveCutter")
    bm.to_mesh(cutter_mesh)
    bm.free()

    cutter = bpy.data.objects.new("_EelCaveCutter", cutter_mesh)
    bpy.context.scene.collection.objects.link(cutter)

    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new(name="CarveEelCave", type="BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.object = cutter
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)

    bpy.data.objects.remove(cutter, do_unlink=True)
    bpy.data.meshes.remove(cutter_mesh, do_unlink=True)


def _keep_largest_component_and_clean(obj: bpy.types.Object, merge_dist: float = 1e-4) -> None:
    """Keep only the largest connected manifold component and remove degenerate/loose geometry."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
    bmesh.ops.dissolve_degenerate(bm, dist=merge_dist, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method="BEAUTY", ngon_method="BEAUTY")

    # Connected component BFS on faces via shared vertices
    bm.faces.ensure_lookup_table()
    visited: set[int] = set()
    components: list[list[bmesh.types.BMFace]] = []
    for f in bm.faces:
        if f.index in visited:
            continue
        comp = []
        stack = [f]
        visited.add(f.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.edges:
                for lf in e.link_faces:
                    if lf.index not in visited:
                        visited.add(lf.index)
                        stack.append(lf)
        components.append(comp)

    if len(components) > 1:
        components.sort(key=len, reverse=True)
        drop_faces = [f for comp in components[1:] for f in comp]
        bmesh.ops.delete(bm, geom=drop_faces, context="FACES")

    # Remove any loose verts/edges
    loose_edges = [e for e in bm.edges if not e.link_faces]
    if loose_edges:
        bmesh.ops.delete(bm, geom=loose_edges, context="EDGES")
    loose_verts = [v for v in bm.verts if not v.link_faces]
    if loose_verts:
        bmesh.ops.delete(bm, geom=loose_verts, context="VERTS")

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def _make_strictly_watertight_rock(rock_hi: bpy.types.Object, target_tris: int = 32000) -> tuple[bpy.types.Object, dict]:
    """Create a strictly closed 2-manifold low-poly rock mesh guaranteed to pass buildMeshCollider."""
    # Strategy: voxel remesh rock_hi at clean medium density (~0.023m -> ~36k quads) then collapse-decimate to target_tris,
    # keeping only largest component and cleaning until validate_mesh_collider_topology reports ready=True with 1 component!
    for attempt, voxel_sz in enumerate((0.022, 0.025, 0.028, 0.032)):
        rock_lo = rock_hi.copy()
        rock_lo.data = rock_hi.data.copy()
        rock_lo.name = "reef_fresh_live_rock"
        rock_lo.data.name = "reef_fresh_live_rock"
        bpy.context.scene.collection.objects.link(rock_lo)

        common.voxel_remesh(rock_lo, voxel_size=voxel_sz, adaptivity=0.0)

        bpy.context.view_layer.objects.active = rock_lo
        rock_lo.select_set(True)
        sm = rock_lo.modifiers.new("SmoothLow", type="SMOOTH")
        sm.factor = 0.12
        sm.iterations = 1
        bpy.ops.object.modifier_apply(modifier=sm.name)

        rock_lo.data.calc_loop_triangles()
        cur_tris = len(rock_lo.data.loop_triangles)
        if cur_tris > target_tris:
            ratio = max(0.15, min(0.98, target_tris / cur_tris))
            dec = rock_lo.modifiers.new("DecimateRock", type="DECIMATE")
            dec.decimate_type = "COLLAPSE"
            dec.ratio = ratio
            dec.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=dec.name)
        rock_lo.select_set(False)

        _keep_largest_component_and_clean(rock_lo, merge_dist=2e-4)
        common.smooth_shade(rock_lo)

        diag = validate_mesh_collider_topology(rock_lo.data, scale=REEF_FRESH_WIDE_SCALE)
        print(f"[watertight attempt {attempt+1} voxel={voxel_sz}] {diag}")
        if diag["ready"] and diag["components"] == 1:
            return rock_lo, diag

        # If decimate introduced a pinch vertex, try without decimate at slightly coarser voxel size
        bpy.data.objects.remove(rock_lo, do_unlink=True)

    # Final fallback: pure voxel remesh at 0.029m (approx ~42k tris) with zero collapse decimation
    rock_lo = rock_hi.copy()
    rock_lo.data = rock_hi.data.copy()
    rock_lo.name = "reef_fresh_live_rock"
    rock_lo.data.name = "reef_fresh_live_rock"
    bpy.context.scene.collection.objects.link(rock_lo)
    common.voxel_remesh(rock_lo, voxel_size=0.029, adaptivity=0.0)
    _keep_largest_component_and_clean(rock_lo, merge_dist=2e-4)
    common.smooth_shade(rock_lo)
    diag = validate_mesh_collider_topology(rock_lo.data, scale=REEF_FRESH_WIDE_SCALE)
    print(f"[watertight fallback] {diag}")
    if not diag["ready"]:
        raise RuntimeError(f"Failed to produce watertight live rock mesh: {diag}")
    return rock_lo, diag


def _verify_eel_cave_clearance(rock_obj: bpy.types.Object) -> dict:
    """Verify eel head capsule clearance against the actual rock mesh AND closed dark back wall behind cut rear."""
    from mathutils.bvhtree import BVHTree

    bm = bmesh.new()
    bm.from_mesh(rock_obj.data)
    bvh = BVHTree.FromBMesh(bm)
    bm.free()

    fwd = eel_forward_blender()
    unit_per_bind = EEL_MODEL_SCALE / REEF_FRESH_WIDE_SCALE
    head_start = EEL_ROOT_BLENDER + fwd * (EEL_HEAD_BONE_Z * unit_per_bind)
    head_end = EEL_ROOT_BLENDER + fwd * (EEL_SNOUT_Z * unit_per_bind)
    body_mid = EEL_ROOT_BLENDER + fwd * (1.0 * unit_per_bind)

    # Sample 24 points along headAxisStart -> headAxisEnd and find minimum distance to rock surface
    min_head_dist_blender = float("inf")
    for i in range(25):
        p = head_start.lerp(head_end, i / 24.0)
        loc, _norm, _idx, dist = bvh.find_nearest(p)
        if dist is not None and dist < min_head_dist_blender:
            min_head_dist_blender = dist

    # Verify back wall closure behind cut rear: ray cast backward (-fwd) from EEL_ROOT_BLENDER MUST hit solid rock!
    back_hit_loc, _back_norm, _idx, back_hit_dist = bvh.ray_cast(EEL_ROOT_BLENDER + fwd * 0.08, -fwd, 1.0)
    # Also verify front opening: ray cast forward (+fwd) from body_mid MUST NOT hit rock!
    front_hit_loc, _front_norm, _idx, front_hit_dist = bvh.ray_cast(body_mid, fwd, 1.2)

    min_head_dist_world = min_head_dist_blender * REEF_FRESH_WIDE_SCALE
    info = {
        "eel_root_blender": [round(c, 5) for c in EEL_ROOT_BLENDER],
        "eel_root_three_local": blender_to_three_local(EEL_ROOT_BLENDER),
        "eel_head_start_blender": [round(c, 5) for c in head_start],
        "eel_head_end_blender": [round(c, 5) for c in head_end],
        "eel_yaw_three": EEL_YAW_THREE,
        "min_head_clearance_blender_m": round(min_head_dist_blender, 5),
        "min_head_clearance_world": round(min_head_dist_world, 5),
        "required_head_radius_world": EEL_HEAD_COLLISION_RADIUS_WORLD,
        "head_corridor_clear": min_head_dist_world > EEL_HEAD_COLLISION_RADIUS_WORLD + 0.03 and front_hit_loc is None,
        "back_wall_closed": back_hit_loc is not None and back_hit_dist < 0.35,
        "back_wall_dist_blender_m": round(back_hit_dist, 5) if back_hit_dist is not None else None,
        "front_ray_clear": front_hit_loc is None,
    }
    print(f"[eel cave clearance] {json.dumps(info, indent=2)}")
    if not info["head_corridor_clear"]:
        raise RuntimeError(f"Eel head corridor NOT clear! {info}")
    if not info["back_wall_closed"]:
        raise RuntimeError(f"Eel cave back wall NOT closed! {info}")
    return info


def _smart_uv_unwrap(obj: bpy.types.Object, margin: float = 0.004) -> None:
    """Clean Smart UV Project on a mesh object."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=margin, area_weight=0.0, correct_aspect=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.select_set(False)


def _bake_pbr_maps(
    hi_obj: bpy.types.Object,
    lo_obj: bpy.types.Object,
    src_mat: bpy.types.Material,
    prefix: str,
    albedo_res: int = 2048,
    normal_res: int = 2048,
    rough_res: int = 1024,
    cage_extrusion: float = 0.14,
) -> bpy.types.Material:
    """Bake Albedo+AO and Roughness directly on lo_obj (zero ray-miss holes!), plus selected-to-active Normal from hi_obj."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False

    img_alb = bpy.data.images.new(f"{prefix}_albedo", width=albedo_res, height=albedo_res, alpha=False, float_buffer=False)
    img_alb.colorspace_settings.name = "sRGB"
    img_nrm = bpy.data.images.new(f"{prefix}_normal", width=normal_res, height=normal_res, alpha=False, float_buffer=False)
    img_nrm.colorspace_settings.name = "Non-Color"
    img_rgh = bpy.data.images.new(f"{prefix}_roughness", width=rough_res, height=rough_res, alpha=False, float_buffer=False)
    img_rgh.colorspace_settings.name = "Non-Color"

    # Copy the procedural 3D object-space coralline shader onto lo_obj for artifact-free self-baking of Albedo+AO & Roughness!
    self_mat = src_mat.copy()
    self_mat.name = f"Mat_{prefix}_SelfBakeTmp"
    for n in self_mat.node_tree.nodes:
        if n.type == "AMBIENT_OCCLUSION":
            n.samples = 24
            n.inputs["Distance"].default_value = 0.28
    self_bake_node = self_mat.node_tree.nodes.new("ShaderNodeTexImage")
    self_bake_node.name = "SelfBakeTarget"
    lo_obj.data.materials.clear()
    lo_obj.data.materials.append(self_mat)

    def run_self_bake(bake_type: str, target_img: bpy.types.Image, samples: int, pass_color_only: bool = False) -> None:
        t0 = time.time()
        scene.cycles.samples = samples
        self_bake_node.image = target_img
        self_mat.node_tree.nodes.active = self_bake_node

        bpy.ops.object.select_all(action="DESELECT")
        hi_obj.hide_render = True
        lo_obj.hide_render = False
        lo_obj.hide_viewport = False
        lo_obj.select_set(True)
        bpy.context.view_layer.objects.active = lo_obj

        scene.render.bake.use_selected_to_active = False
        scene.render.bake.margin = 16
        scene.render.bake.margin_type = "EXTEND"
        if pass_color_only:
            scene.render.bake.use_pass_direct = False
            scene.render.bake.use_pass_indirect = False
            scene.render.bake.use_pass_color = True
        bpy.ops.object.bake(type=bake_type)
        if bake_type in ("DIFFUSE", "ROUGHNESS"):
            bw, bh = target_img.size
            pbuf = np.empty(bw * bh * 4, dtype=np.float32)
            target_img.pixels.foreach_get(pbuf)
            parr = pbuf.reshape((bh, bw, 4))
            luma_sum = parr[:, :, 0] + parr[:, :, 1] + parr[:, :, 2]
            threshold = 0.015 if bake_type == "DIFFUSE" else 0.010
            valid = luma_sum >= threshold
            if np.any(valid) and not np.all(valid):
                # Vectorized 4-pass orthogonal nearest-neighbor sweep fills unmapped atlas gaps cleanly
                for y in range(1, bh):
                    m = (~valid[y]) & valid[y - 1]
                    if np.any(m):
                        parr[y, m] = parr[y - 1, m]
                        valid[y, m] = True
                for y in range(bh - 2, -1, -1):
                    m = (~valid[y]) & valid[y + 1]
                    if np.any(m):
                        parr[y, m] = parr[y + 1, m]
                        valid[y, m] = True
                for x in range(1, bw):
                    m = (~valid[:, x]) & valid[:, x - 1]
                    if np.any(m):
                        parr[m, x] = parr[m, x - 1]
                        valid[m, x] = True
                for x in range(bw - 2, -1, -1):
                    m = (~valid[:, x]) & valid[:, x + 1]
                    if np.any(m):
                        parr[m, x] = parr[m, x + 1]
                        valid[m, x] = True
                if bake_type == "ROUGHNESS":
                    rem = ~valid
                    if np.any(rem):
                        parr[rem, 0] = 0.82
                        parr[rem, 1] = 0.82
                        parr[rem, 2] = 0.82
                target_img.pixels.foreach_set(parr.ravel())
        target_img.pack()
        print(f"[self-bake {prefix} {bake_type} {target_img.size[0]}px] {time.time() - t0:.1f}s")

    # 1. Self-bake Albedo+AO, Roughness, and Tangent-Space Normal directly on lo_obj!
    # Because Mat_LiveRock_Coralline is a 3D object-space tri-planar shader with box-projected rock bump
    # + 3D Voronoi karst micro-pits + raytraced AO, self-baking has ZERO ray-miss holes and ZERO back-face
    # inverted normal artifacts on thin karst overhangs or inside the deep eel cave!
    run_self_bake("DIFFUSE", img_alb, samples=16, pass_color_only=True)
    run_self_bake("ROUGHNESS", img_rgh, samples=4)
    run_self_bake("NORMAL", img_nrm, samples=2)

    # Guarantee every tangent-space normal texel is strictly forward-facing (B >= 0.55)
    w, h = img_nrm.size
    nbuf = np.empty(w * h * 4, dtype=np.float32)
    img_nrm.pixels.foreach_get(nbuf)
    narr = nbuf.reshape((-1, 4))
    bad = narr[:, 2] < 0.52
    if np.any(bad):
        narr[bad, 0] = 0.5
        narr[bad, 1] = 0.5
        narr[bad, 2] = 1.0
        narr[bad, 3] = 1.0
        img_nrm.pixels.foreach_set(narr.ravel())
    img_nrm.pack()
    print(f"[normal check {prefix}] min_B={float(narr[:, 2].min()):.3f}, sanitized={int(np.sum(bad))}")

    # Build final clean glTF PBR shader on lo_obj
    bake_mat = bpy.data.materials.new(f"Mat_{prefix}_Web")
    bsdf = common.get_principled(bake_mat)
    nodes = bake_mat.node_tree.nodes
    links = bake_mat.node_tree.links
    lo_obj.data.materials.clear()
    lo_obj.data.materials.append(bake_mat)
    bpy.data.materials.remove(self_mat)

    n_alb = nodes.new("ShaderNodeTexImage")
    n_alb.image = img_alb
    links.new(n_alb.outputs["Color"], bsdf.inputs["Base Color"])

    n_rgh = nodes.new("ShaderNodeTexImage")
    n_rgh.image = img_rgh
    links.new(n_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    n_nrm = nodes.new("ShaderNodeTexImage")
    n_nrm.image = img_nrm
    nrm_map = nodes.new("ShaderNodeNormalMap")
    nrm_map.inputs["Strength"].default_value = 0.92
    links.new(n_nrm.outputs["Color"], nrm_map.inputs["Color"])
    links.new(nrm_map.outputs["Normal"], bsdf.inputs["Normal"])

    common.set_input(bsdf, "Metallic", 0.0)
    common.set_input(bsdf, "IOR", 1.5)
    common.set_input(bsdf, "Specular IOR Level", 0.18)

    return bake_mat


def _build_web_liverock_and_rubble() -> dict:
    """Build carved live rock + rubble, validate watertightness, bake WebP PBR maps, export GLBs, and render cave check."""
    common.reset_scene()
    col = common.ensure_collection("Web_LiveRock")

    # 1. Exact hero boulders from build_liverock.py + 4 right-side cave backing/brow/floor boulders
    bm = bmesh.new()
    boulders = [
        # --- LEFT PEAK & TERRACES ---
        ((-1.72, -0.26, 0.16), (0.27, 0.25, 0.20), (4, -6, 15), 101),
        ((-2.02, -0.05, 0.14), (0.22, 0.21, 0.16), (-5, 8, -20), 102),
        ((-1.36, 0.04, 0.23), (0.34, 0.25, 0.23), (4, -6, 10), 111),
        ((-1.06, -0.30, 0.13), (0.24, 0.21, 0.15), (3, 5, 10), 103),
        ((-0.66, -0.22, 0.14), (0.25, 0.21, 0.16), (-4, -5, -12), 104),
        ((-1.46, 0.16, 0.36), (0.36, 0.24, 0.21), (6, 8, 12), 105),
        ((-1.02, 0.08, 0.44), (0.34, 0.24, 0.21), (-5, 4, -18), 106),
        ((-0.68, 0.05, 0.40), (0.28, 0.24, 0.22), (4, -7, 22), 107),
        ((-1.80, 0.24, 0.50), (0.28, 0.22, 0.22), (8, 12, -10), 108),
        ((-1.34, 0.30, 0.58), (0.34, 0.20, 0.22), (-6, 10, 18), 109),
        ((-1.00, 0.26, 0.54), (0.26, 0.21, 0.20), (5, -8, -14), 110),
        ((-1.20, 0.36, 0.28), (0.42, 0.26, 0.26), (-4, 6, 8), 112),
        # --- CENTER ARCH ---
        ((-0.46, 0.04, 0.26), (0.28, 0.25, 0.26), (5, 10, -8), 201),
        ((-0.34, 0.04, 0.49), (0.26, 0.23, 0.17), (-6, 8, 15), 202),
        ((-0.09, 0.03, 0.55), (0.30, 0.23, 0.155), (2, 4, -5), 203),
        ((0.15, 0.03, 0.55), (0.30, 0.23, 0.155), (-3, -4, 10), 204),
        ((0.39, 0.04, 0.52), (0.28, 0.23, 0.155), (5, -6, -12), 205),
        ((0.58, 0.04, 0.28), (0.30, 0.26, 0.28), (-5, -10, 14), 206),
        # --- RIGHT ISLAND ---
        ((0.76, -0.24, 0.09), (0.31, 0.24, 0.14), (4, -4, 12), 301),
        ((0.86, 0.06, 0.34), (0.35, 0.26, 0.21), (-6, 7, -15), 302),
        ((1.24, 0.12, 0.43), (0.36, 0.28, 0.22), (5, -8, 18), 303),
        ((1.12, 0.32, 0.26), (0.38, 0.24, 0.22), (4, -5, -12), 308),
        ((1.20, -0.14, 0.24), (0.32, 0.26, 0.21), (-4, 5, -10), 304),
        ((1.44, -0.10, 0.12), (0.28, 0.22, 0.14), (2, 4, 8), 305),
        ((1.72, 0.06, 0.28), (0.32, 0.24, 0.22), (8, -6, 20), 306),
        ((1.96, 0.04, 0.18), (0.22, 0.20, 0.16), (-6, 10, -16), 307),
        # --- RIGHT-SIDE EEL CAVE BACKING WALL, BROW & FLOOR SILL ---
        ((2.00, 0.38, 0.24), (0.38, 0.30, 0.27), (5, -8, 12), 311),   # Thick rear wall behind eel cut rear
        ((1.68, 0.32, 0.25), (0.32, 0.26, 0.25), (-4, 6, -15), 312),  # Side-rear bridge to 308
        ((2.16, 0.00, 0.23), (0.22, 0.24, 0.23), (-6, 8, -10), 313),  # Organic right cave jamb & brow
        ((1.92, -0.06, 0.045), (0.32, 0.24, 0.085), (2, -3, 8), 314), # Solid rock cave floor sill
        ((1.88, 0.06, 0.35), (0.32, 0.25, 0.13), (3, -4, 14), 315),   # Sturdy vaulted cave ceiling under Coral_18
    ]
    for center, radii, rot_deg, seed in boulders:
        build_liverock._add_deformed_boulder(bm, center, radii, rot_deg, seed=seed, subdiv=3, roughness=0.26)

    rock_hi = common.create_mesh_object("Reef_LiveRock_Hi", bm, col)
    common.voxel_remesh(rock_hi, voxel_size=0.011, adaptivity=0.0)
    build_liverock._carve_arch_tunnel(rock_hi)
    _carve_eel_cave(rock_hi)
    build_liverock._apply_karst_displacement(rock_hi, is_rubble=False)
    common.smooth_shade(rock_hi)

    mat_hi = build_liverock.create_liverock_material()
    rock_hi.data.materials.clear()
    rock_hi.data.materials.append(mat_hi)
    print(f"[web liverock hi] verts={len(rock_hi.data.vertices)}, polys={len(rock_hi.data.polygons)}")

    # 2. Strictly watertight low-poly mesh for WebGL + exact BVH collision
    rock_lo, lo_diag = _make_strictly_watertight_rock(rock_hi, target_tris=32000)
    eel_clearance = _verify_eel_cave_clearance(rock_lo)

    # 3. Smart UV unwrap & Cycles bake (Albedo+AO, Normal, Roughness)
    _smart_uv_unwrap(rock_lo, margin=0.004)
    _bake_pbr_maps(rock_hi, rock_lo, mat_hi, "web_liverock", albedo_res=2048, normal_res=2048, rough_res=1024, cage_extrusion=0.14)

    # 4. Build & bake rubble (nudging stones 410 & 414 clear of the right-side cave threshold)
    rubble_bm = bmesh.new()
    rubble_specs = [
        ((-1.95, -0.34, 0.025), (0.095, 0.085, 0.075), 401),
        ((-1.54, -0.40, 0.020), (0.085, 0.075, 0.068), 402),
        ((-1.32, -0.45, 0.020), (0.075, 0.068, 0.062), 403),
        ((-0.88, -0.44, 0.020), (0.072, 0.065, 0.058), 404),
        ((-0.44, -0.34, 0.025), (0.088, 0.078, 0.070), 405),
        ((0.46, -0.28, 0.025), (0.080, 0.072, 0.064), 406),
        ((0.66, -0.36, 0.020), (0.078, 0.068, 0.060), 407),
        ((1.06, -0.40, 0.020), (0.085, 0.075, 0.065), 408),
        ((1.00, -0.48, 0.022), (0.088, 0.078, 0.062), 413),
        ((1.35, -0.26, 0.025), (0.105, 0.085, 0.068), 409),
        ((1.62, -0.52, 0.024), (0.090, 0.080, 0.065), 414),  # slightly left of eel cave front approach
        ((2.16, -0.32, 0.025), (0.095, 0.085, 0.074), 410),  # framed right of cave mouth
        ((2.20, -0.16, 0.032), (0.100, 0.088, 0.082), 411),
        ((2.24, -0.02, 0.024), (0.085, 0.075, 0.066), 412),
    ]
    for c, rad, seed in rubble_specs:
        build_liverock._add_deformed_boulder(
            rubble_bm, c, rad, ((seed * 7) % 35, (seed * 11) % 30, seed % 65), seed=seed, subdiv=4, roughness=0.46
        )
    rubble_hi = common.create_mesh_object("Reef_LiveRock_Rubble_Hi", rubble_bm, col)
    build_liverock._apply_karst_displacement(rubble_hi, is_rubble=True)
    common.smooth_shade(rubble_hi)
    rubble_hi.data.materials.clear()
    rubble_hi.data.materials.append(mat_hi)

    rubble_lo = rubble_hi.copy()
    rubble_lo.data = rubble_hi.data.copy()
    rubble_lo.name = "reef_fresh_rubble"
    rubble_lo.data.name = "reef_fresh_rubble"
    col.objects.link(rubble_lo)
    bpy.context.view_layer.objects.active = rubble_lo
    rubble_lo.select_set(True)
    rubble_lo.data.calc_loop_triangles()
    r_ratio = min(0.95, 5200 / max(1, len(rubble_lo.data.loop_triangles)))
    rdec = rubble_lo.modifiers.new("DecimateRubble", type="DECIMATE")
    rdec.decimate_type = "COLLAPSE"
    rdec.ratio = r_ratio
    rdec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=rdec.name)
    rubble_lo.select_set(False)
    common.smooth_shade(rubble_lo)
    _smart_uv_unwrap(rubble_lo, margin=0.005)
    _bake_pbr_maps(rubble_hi, rubble_lo, mat_hi, "web_rubble", albedo_res=1024, normal_res=1024, rough_res=512, cage_extrusion=0.08)
    rubble_lo.data.calc_loop_triangles()
    rubble_tris = len(rubble_lo.data.loop_triangles)

    # Save packed Blender file for persistence
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=WEB_ROCK_BLEND)
    print(f"[saved] {WEB_ROCK_BLEND}")

    os.makedirs(WEB_ASSETS_DIR, exist_ok=True)
    rock_glb = os.path.join(WEB_ASSETS_DIR, "reef-fresh-liverock.glb")
    rubble_glb = os.path.join(WEB_ASSETS_DIR, "reef-fresh-rubble.glb")

    # Export reef-fresh-liverock.glb with LOSSLESS uncompressed float32 geometry + WebP textures!
    bpy.ops.object.select_all(action="DESELECT")
    rock_lo.select_set(True)
    bpy.context.view_layer.objects.active = rock_lo
    bpy.ops.export_scene.gltf(
        filepath=rock_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=88,
        export_draco_mesh_compression_enable=False,
    )

    # Export reef-fresh-rubble.glb with WebP textures (uncompressed ~150KB geom, super fast)
    bpy.ops.object.select_all(action="DESELECT")
    rubble_lo.select_set(True)
    bpy.context.view_layer.objects.active = rubble_lo
    bpy.ops.export_scene.gltf(
        filepath=rubble_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=86,
        export_draco_mesh_compression_enable=False,
    )

    # Round-trip re-import verification of reef-fresh-liverock.glb!
    common.reset_scene()
    bpy.ops.import_scene.gltf(filepath=rock_glb)
    imported_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if len(imported_meshes) != 1:
        raise RuntimeError(f"Expected 1 rock mesh in exported GLB, found {len(imported_meshes)}")
    rt_diag = validate_mesh_collider_topology(imported_meshes[0].data, scale=REEF_FRESH_WIDE_SCALE)
    print(f"[round-trip GLB watertight check] {rt_diag}")
    if not rt_diag["ready"] or rt_diag["components"] != 1:
        raise RuntimeError(f"Exported reef-fresh-liverock.glb FAILED round-trip collider gate! {rt_diag}")

    # Measure Three.js local bounds (Blender (x, y, z) -> Three (x, z, -y))
    me = imported_meshes[0].data
    coords = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get("co", coords)
    coords = coords.reshape((-1, 3))
    bmin = coords.min(axis=0)
    bmax = coords.max(axis=0)
    three_bounds = {
        "min": [round(float(bmin[0]), 5), round(float(bmin[2]), 5), round(float(-bmax[1]), 5)],
        "max": [round(float(bmax[0]), 5), round(float(bmax[2]), 5), round(float(-bmin[1]), 5)],
    }

    # Render diagnostic cave preview with real snowflake moray eel + Corals 14/16/17/18 + rubble
    _render_eel_cave_diagnostic(rock_glb, rubble_glb)

    rock_bytes = os.path.getsize(rock_glb)
    rubble_bytes = os.path.getsize(rubble_glb)
    return {
        "liverock": {
            "path": "reef-fresh-liverock.glb",
            "bytes": rock_bytes,
            "sha256": hashlib.sha256(open(rock_glb, "rb").read()).hexdigest(),
            "mesh_name": "reef_fresh_live_rock",
            "bounds_three_local": three_bounds,
            "watertight": rt_diag,
        },
        "rubble": {
            "path": "reef-fresh-rubble.glb",
            "bytes": rubble_bytes,
            "triangles": rubble_tris,
            "mesh_name": "reef_fresh_rubble",
        },
        "eel_cave": eel_clearance,
    }


def _render_eel_cave_diagnostic(rock_glb: str, rubble_glb: str) -> None:
    """Render a close-up verification image of the carved eel cave with the real snowflake moray eel & neighbor corals."""
    common.reset_scene()
    scene = bpy.context.scene
    common.configure_cycles_metal(samples=32, width=1080, height=640)

    # Underwater world
    world = bpy.data.worlds.new("World_CaveCheck")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.015, 0.08, 0.18, 1.0)
    bg.inputs["Strength"].default_value = 0.75

    # Lighting
    def add_area(name: str, loc, rot_deg, energy, color, sx, sy):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.shape = "RECTANGLE"
        ld.size = sx
        ld.size_y = sy
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)

    add_area("KeyTop", (1.4, -1.0, 2.6), (25, 0, 0), 320, (0.85, 0.94, 1.0), 3.0, 2.0)
    add_area("FrontFill", (1.6, -2.5, 0.8), (72, 0, 0), 110, (0.65, 0.85, 1.0), 2.5, 1.5)

    # Sand plane at z=0
    bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0.0, 0.0, 0.0))
    sand = bpy.context.active_object
    smat = bpy.data.materials.new("Mat_Sand_Diag")
    common.get_principled(smat).inputs["Base Color"].default_value = (0.72, 0.68, 0.58, 1.0)
    sand.data.materials.append(smat)

    # Import web rock & rubble
    bpy.ops.import_scene.gltf(filepath=rock_glb)
    bpy.ops.import_scene.gltf(filepath=rubble_glb)

    # Import neighboring corals from reef-fresh/exports/corals at exact reef_world_pivot
    with open(SRC_CORALS_MANIFEST, "r") as f:
        src_manifest = json.load(f)
    for item in src_manifest["corals"]:
        if not any(item["name"].startswith(p) for p in ("Coral_13", "Coral_14", "Coral_15", "Coral_16", "Coral_17", "Coral_18")):
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(common.REEF_FRESH_DIR, item["glb_path"]))
        pivot = Vector(item["reef_world_pivot"])
        for o in bpy.data.objects:
            if o not in before and o.parent is None:
                o.location = pivot

    # Import real snowflake moray eel GLB and place at exact EEL_ROOT_BLENDER + EEL_YAW_THREE!
    if os.path.exists(EEL_GLB_PATH):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=EEL_GLB_PATH)
        eel_roots = [o for o in bpy.data.objects if o not in before and o.parent is None]
        eel_sc = EEL_MODEL_SCALE / REEF_FRESH_WIDE_SCALE
        # Three.js rotation.y = EEL_YAW_THREE corresponds to Blender rotation_euler.z = EEL_YAW_THREE!
        # Verify: glTF +Z (eel forward) imports into Blender as -Y. Rotating around +Z by yaw maps (0, -1, 0) -> (sin(yaw), -cos(yaw), 0) = eel_forward_blender()!
        for root in eel_roots:
            root.location = EEL_ROOT_BLENDER
            root.rotation_mode = "XYZ"
            root.rotation_euler = (0.0, 0.0, EEL_YAW_THREE)
            root.scale = (eel_sc, eel_sc, eel_sc)

    # Aim camera right at the right-side eel cave + Tridacna clam + Anemone + Coral_18
    cam_data = bpy.data.cameras.new("Cam_CaveCheck")
    cam_data.lens = 45.0
    cam_obj = bpy.data.objects.new("Cam_CaveCheck", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = Vector((1.55, -2.05, 0.42))
    direction = Vector((1.65, -0.10, 0.24)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    os.makedirs(SCRATCH_DIR, exist_ok=True)
    out_img = os.path.join(SCRATCH_DIR, "web_eel_cave_check.png")
    scene.render.filepath = out_img
    bpy.ops.render.render(write_still=True)
    print(f"[rendered cave diagnostic] {out_img}")


def _inspect_glb_json(glb_path: str) -> dict:
    """Parse binary GLB JSON header to verify Draco, WebP, TEXCOORD_1, and COLOR_0."""
    with open(glb_path, "rb") as f:
        magic, _version, _length = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF":
            raise ValueError(f"Invalid GLB magic in {glb_path}")
        chunk_len, chunk_type = struct.unpack("<I4s", f.read(8))
        if chunk_type != b"JSON":
            raise ValueError(f"Expected JSON chunk first in {glb_path}")
        raw_json = f.read(chunk_len).decode("utf-8")
    return json.loads(raw_json)


def _export_web_corals() -> list[dict]:
    """Export all 19 standalone web-runtime corals with Draco + WebP while preserving TEXCOORD_1 & close-up fidelity."""
    with open(SRC_CORALS_MANIFEST, "r") as f:
        src_manifest = json.load(f)

    os.makedirs(WEB_CORALS_DIR, exist_ok=True)
    web_corals: list[dict] = []
    total_bytes = 0
    total_tris = 0

    for item in src_manifest["corals"]:
        name = item["name"]
        prefix = "_".join(name.split("_")[:2])  # e.g. "Coral_04"
        ratio = WEB_DECIMATE_RATIOS.get(prefix, 1.0)
        src_glb = os.path.join(common.REEF_FRESH_DIR, item["glb_path"])
        out_glb = os.path.join(WEB_CORALS_DIR, f"{name}.glb")

        common.reset_scene()
        bpy.ops.import_scene.gltf(filepath=src_glb)
        meshes = [o for o in bpy.data.objects if o.type == "MESH"]
        if not meshes:
            raise RuntimeError(f"No mesh imported from {src_glb}")

        # Join if multiple mesh primitives were imported, or handle Coral_17 shell-only decimation
        obj = meshes[0]
        if len(meshes) > 1:
            bpy.ops.object.select_all(action="DESELECT")
            for m in meshes:
                m.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.join()

        if prefix == "Coral_17" and ratio < 0.999 and len(obj.data.materials) >= 2:
            # Decimate ONLY shell polygons (material slot 0 = Mat_Tridacna_Shell_glTF); keep velvet mantle at 100%!
            shell_idx = 0
            for mi, mat in enumerate(obj.data.materials):
                if mat and "Shell" in mat.name:
                    shell_idx = mi
                    break
            vg = obj.vertex_groups.new(name="ShellOnly")
            shell_verts = set()
            mantle_verts = set()
            for poly in obj.data.polygons:
                if poly.material_index == shell_idx:
                    shell_verts.update(poly.vertices)
                else:
                    mantle_verts.update(poly.vertices)
            # Exclude any seam verts shared with mantle so mantle boundary never tears
            safe_shell_verts = list(shell_verts - mantle_verts)
            if safe_shell_verts:
                vg.add(safe_shell_verts, 1.0, "REPLACE")
                bpy.context.view_layer.objects.active = obj
                obj.select_set(True)
                dec = obj.modifiers.new("DecimateShellOnly", type="DECIMATE")
                dec.decimate_type = "COLLAPSE"
                dec.ratio = ratio
                dec.vertex_group = vg.name
                dec.use_collapse_triangulate = True
                bpy.ops.object.modifier_apply(modifier=dec.name)
                obj.select_set(False)
                vg_ref = obj.vertex_groups.get("ShellOnly")
                if vg_ref is not None:
                    obj.vertex_groups.remove(vg_ref)
        elif ratio < 0.999:
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            dec = obj.modifiers.new("DecimateWeb", type="DECIMATE")
            dec.decimate_type = "COLLAPSE"
            dec.ratio = ratio
            dec.delimit = {"MATERIAL"}
            dec.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=dec.name)
            obj.select_set(False)

        obj.data.validate(verbose=False)
        obj.data.calc_loop_triangles()
        tris = len(obj.data.loop_triangles)
        verts = len(obj.data.vertices)
        total_tris += tris

        # Export with Draco + WebP, preserving TEXCOORD_0, TEXCOORD_1 (MotionUV), and COLOR_0!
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
            export_image_quality=88,
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
            export_draco_position_quantization=14,
            export_draco_normal_quantization=10,
            export_draco_texcoord_quantization=12,
            export_draco_color_quantization=10,
        )

        # Verify GLB header JSON for Draco & TEXCOORD_1
        glb_json = _inspect_glb_json(out_glb)
        attrs_present = set()
        for m in glb_json.get("meshes", []):
            for prim in m.get("primitives", []):
                attrs_present.update(prim.get("attributes", {}).keys())
        exts_used = set(glb_json.get("extensionsUsed", []))

        if item["motion"]["enabled"] and "TEXCOORD_1" not in attrs_present:
            raise RuntimeError(f"Movable coral {name} LOST TEXCOORD_1 during web export! attrs={attrs_present}")
        if "KHR_draco_mesh_compression" not in exts_used:
            raise RuntimeError(f"Coral {name} missing Draco extension! exts={exts_used}")

        size_bytes = os.path.getsize(out_glb)
        total_bytes += size_bytes

        # Convert reef_world_pivot & dimensions from Blender (x, y, z) to Three.js local (x, z, -y)
        px, py, pz = item["reef_world_pivot"]
        dx, dy, dz = item["dimensions_m"]
        web_corals.append({
            "id": item["id"],
            "name": name,
            "category": item["category"],
            "glb_path": f"corals/{name}.glb",
            "bytes": size_bytes,
            "triangles": tris,
            "vertices": verts,
            "decimate_ratio": ratio,
            "shading_mode": item["shading_mode"],
            "motion": item["motion"],
            "reef_world_pivot_blender": item["reef_world_pivot"],
            "reef_local_pivot_three": [round(px, 5), round(pz, 5), round(-py, 5)],
            "dimensions_three": [round(dx, 5), round(dz, 5), round(dy, 5)],
            "attributes": sorted(attrs_present),
        })
        print(
            f"[web coral] {name:40s} ratio={ratio:.2f} tris={tris:7d} "
            f"size={size_bytes/1024/1024:5.2f} MB attrs={sorted(attrs_present)}"
        )

    print(f"[web corals total] count={len(web_corals)} tris={total_tris:,} size={total_bytes/1024/1024:.2f} MB")
    return web_corals


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=("all", "rock", "corals"), default="all")
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    args = parser.parse_args(argv)

    manifest_path = os.path.join(WEB_ASSETS_DIR, "manifest.json")
    manifest: dict = {}
    if os.path.exists(manifest_path):
        with open(manifest_path, "r") as f:
            manifest = json.load(f)

    manifest["version"] = 1
    manifest["wide_layout"] = {
        "scale": REEF_FRESH_WIDE_SCALE,
        "origin": list(REEF_FRESH_WIDE_ORIGIN),
    }

    if args.only in ("all", "rock"):
        rock_info = _build_web_liverock_and_rubble()
        manifest.update(rock_info)

    if args.only in ("all", "corals"):
        manifest["corals"] = _export_web_corals()

    rock_bytes = manifest.get("liverock", {}).get("bytes", 0)
    rubble_bytes = manifest.get("rubble", {}).get("bytes", 0)
    corals_bytes = sum(c["bytes"] for c in manifest.get("corals", []))
    manifest["total_bytes"] = rock_bytes + rubble_bytes + corals_bytes
    manifest["total_mb"] = round(manifest["total_bytes"] / (1024 * 1024), 2)

    os.makedirs(WEB_ASSETS_DIR, exist_ok=True)
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)
    print(f"[manifest written] {manifest_path} (total={manifest['total_mb']:.2f} MB)")


if __name__ == "__main__":
    main()
