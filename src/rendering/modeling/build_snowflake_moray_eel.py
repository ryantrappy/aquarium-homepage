"""Photorealistic Blender 5.2.3 LTS Builder: Snowflake Moray Eel (`snowflake-moray-eel.glb`).

AQ-114 anatomical overhaul replacing the lofted tube + bolted jaw tray with a
single continuous closed organic volume -> Boolean carved oral cavity & orbital
sockets -> Voxel Remesh (`0.0038`) -> Smooth -> Decimate + 3D Object-Space
Cycles PBR baking (zero snout UV pinching, zero sock-puppet jaw seams):

- Single continuous manifold body/head/jaw mesh:
  * Smooth laterally compressed muscular eel trunk with subtle S-curve & organic dorsal crest
  * Swollen adductor cheeks, blunt sloping moray cranium, smooth supraorbital brow ridges
  * Boolean-carved continuous recessed oral cavity & curved sinuous jaw corners (no separate tray!)
  * Recessed orbital eye sockets with surface-snapped glossy golden-amber eyes & black pupils
  * Surface-snapped delicate golden-ochre anterior nasal tubules + embedded inner pebble teeth
- Seam-free Cycles 3D object-space PBR bake (`768x768` BaseColor + `512x512` Normal + `512x512` ORM
  with true baked Cycles AO in eye sockets, jaw corners, mouth interior, and gill pores)
- Exact runtime contract compliance:
  * 5-bone armature (`probe -> body_mid -> neck -> head @ (0, 0, 1.56) -> jaw`)
  * `z` bounds strictly `0.0 .. 2.0056`, fits comfortably inside cave collision radius
  * Seamless 120-frame `crevice_idle` serpentine breathing/peeking/buccal-pump loop
  * Total exported GLB <= 1.5 MiB (`1,572,864` B).
"""
from __future__ import annotations

import json
import math
import struct
import zlib
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
OUT_GLB = REPO_ROOT / "src" / "rendering" / "assets" / "fish" / "snowflake-moray-eel.glb"
BLEND_PATH = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "blend" / "snowflake-moray-eel.blend"
TEX_DIR = REPO_ROOT / "src" / "rendering" / "assets" / "splat-fish" / "blend" / "snowflake-moray-eel-textures"
SCRATCH_DIR = Path("/Users/ryantrapp/.gemini/antigravity/brain/d9fe2395-f615-4fc5-b896-fc4ccfc834ba/scratch/fish_audit")

Z_MAX = 2.0056


def _clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if x < lo else (hi if x > hi else x)


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = _clamp((x - edge0) / (edge1 - edge0)) if edge1 != edge0 else (1.0 if x >= edge1 else 0.0)
    return t * t * (3.0 - 2.0 * t)


def _clear_scene() -> None:
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for store in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.lights,
        bpy.data.cameras,
        bpy.data.actions,
        bpy.data.worlds,
    ):
        for item in list(store):
            store.remove(item, do_unlink=True)


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag)
    crc = zlib.crc32(data, crc) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def _write_png_rgb(filepath: Path, topdown_rgb: np.ndarray) -> None:
    h, w, _ = topdown_rgb.shape
    rgb = np.clip(np.round(topdown_rgb[:, :, :3] * 255.0), 0, 255).astype(np.uint8)
    sub = np.empty_like(rgb)
    sub[:, 0, :] = rgb[:, 0, :]
    sub[:, 1:, :] = (rgb[:, 1:, :].astype(np.int16) - rgb[:, :-1, :].astype(np.int16)) & 0xFF
    rows = np.concatenate([np.ones((h, 1), dtype=np.uint8), sub.reshape(h, w * 3)], axis=1)
    idat = zlib.compress(rows.tobytes(), level=9)
    ihdr = struct.pack(">2I5B", w, h, 8, 2, 0, 0, 0)
    filepath.write_bytes(b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b""))


def _fill_baked_gaps(rgb: np.ndarray, valid_mask: np.ndarray) -> np.ndarray:
    out = rgb.copy()
    filled = valid_mask.copy()
    h, w = filled.shape
    for _ in range(3):
        for y in range(1, h):
            m = (~filled[y]) & filled[y - 1]
            if np.any(m):
                out[y, m] = out[y - 1, m]
                filled[y, m] = True
        for y in range(h - 2, -1, -1):
            m = (~filled[y]) & filled[y + 1]
            if np.any(m):
                out[y, m] = out[y + 1, m]
                filled[y, m] = True
        for x in range(1, w):
            m = (~filled[:, x]) & filled[:, x - 1]
            if np.any(m):
                out[m, x] = out[m, x - 1]
                filled[m, x] = True
        for x in range(w - 2, -1, -1):
            m = (~filled[:, x]) & filled[:, x + 1]
            if np.any(m):
                out[m, x] = out[m, x + 1]
                filled[m, x] = True
    return out


def _spine_center(zg: float) -> tuple[float, float]:
    """Subtle organic serpentine centerline (x, z_bl) along glTF z in [0, Z_MAX]."""
    t = _clamp(zg / Z_MAX)
    sx = 0.008 * math.sin(t * math.pi * 1.45) * (1.0 - 0.7 * _smoothstep(0.75, 1.0, t))
    sz = (
        -0.010 * math.sin(t * math.pi * 0.85)
        + 0.014 * _smoothstep(0.58, 0.80, t) * (1.0 - 0.72 * _smoothstep(0.84, 1.0, t))
    )
    return sx, sz


def _mouth_split_z(zg: float) -> float:
    """Curved sinuous moray gape line in Blender Z for zg in [1.68, Z_MAX]."""
    t = _clamp((zg - 1.68) / (Z_MAX - 1.68))
    # Positioned generously above chin so BOTH upper snout and lower mandible remain thick, fleshy, and solid!
    return -0.008 - 0.007 * math.sin(t * math.pi * 0.85) + 0.009 * _smoothstep(0.66, 1.0, t)


def _create_closed_sculpt_blank() -> bpy.types.Object:
    """Create ONE smooth, closed, lump-free anatomical moray solid volume BEFORE boolean mouth/socket carving."""
    col = bpy.context.scene.collection
    n_rings = 96
    n_seg = 48
    bm = bmesh.new()

    ring_verts: list[list[bmesh.types.BMVert]] = []
    for ir in range(n_rings + 1):
        u_lin = ir / n_rings
        # Extra rings concentrated on head & rounded snout dome (zero faceted tip!)
        if u_lin <= 0.76:
            t_long = u_lin
        else:
            s_tip = _clamp((u_lin - 0.76) / 0.24)
            t_long = 0.76 + 0.24 * (1.0 - math.pow(max(0.0, 1.0 - s_tip), 1.45))
        zg = t_long * Z_MAX
        y_bl = -zg
        sx, sz = _spine_center(zg)

        # Smooth anatomical cross-section: laterally compressed eel trunk -> muscular cheeks -> sleek tapered snout
        if zg < 1.38:
            u_tr = zg / 1.38
            rx = 0.068 - 0.005 * u_tr + 0.004 * math.sin(u_tr * math.pi)
            rz_top = 0.084 - 0.004 * u_tr
            rz_bot = 0.074 - 0.004 * u_tr
        elif zg < 1.70:
            # Muscular adductor cheek swell & stout nape arch
            u_nk = (zg - 1.38) / 0.32
            cheek = math.sin(u_nk * math.pi * 0.85)
            rx = 0.063 + 0.011 * cheek - 0.010 * _smoothstep(0.55, 1.0, u_nk)
            rz_top = 0.080 + 0.008 * cheek - 0.008 * _smoothstep(0.60, 1.0, u_nk)
            rz_bot = 0.070 + 0.003 * cheek - 0.014 * _smoothstep(0.55, 1.0, u_nk)
        else:
            # Sleek, laterally compressed blunt-conical moray cranium with a solid fleshy lower mandible!
            u_sn = _clamp((zg - 1.70) / (Z_MAX - 1.70))
            dome_x = math.pow(max(0.0, 1.0 - math.pow(u_sn, 1.95)), 0.58)
            dome_z_top = math.pow(max(0.0, 1.0 - math.pow(u_sn, 2.35)), 0.56)
            dome_z_bot = math.pow(max(0.0, 1.0 - math.pow(u_sn, 2.25)), 0.54)
            rx = max(0.003, 0.056 * dome_x)
            rz_top = max(0.003, 0.074 * dome_z_top)
            rz_bot = max(0.003, 0.068 * dome_z_bot)

        # Continuous fleshy dorsal fin crest flowing smoothly out of the spine (zg < 1.75)
        fin_h = 0.0
        if zg < 1.75:
            fin_h = (
                0.044
                * _smoothstep(0.0, 0.14, t_long)
                * (1.0 - _smoothstep(1.42, 1.75, zg))
                * (1.0 + 0.06 * math.sin(zg * 5.5))
            )

        row: list[bmesh.types.BMVert] = []
        for iseg in range(n_seg):
            theta = (iseg / n_seg - 0.5) * 2.0 * math.pi  # 0 dorsal crest, +/-pi ventral belly
            sin_t = math.sin(theta)
            cos_t = math.cos(theta)
            rz = rz_top if cos_t >= 0.0 else rz_bot
            # Slightly flattened cheeks / compressed eel flank profile
            px = sx + rx * sin_t * (0.94 + 0.06 * abs(cos_t))
            pz = sz + rz * cos_t

            # Smooth organic fleshy dorsal crest blended seamlessly into the back (zero gap!)
            dorsal_env = math.exp(-((theta / 0.34) ** 2))
            pz += fin_h * dorsal_env
            if fin_h > 0.003 and abs(theta) < 0.48:
                px = sx + (px - sx) * (1.0 - 0.52 * dorsal_env)

            # Prominent fleshy supraorbital brow overhang right above recessed eye socket (`zg = 1.84`)
            if 1.74 < zg < 1.93:
                brow_z = math.exp(-(((zg - 1.84) / 0.044) ** 2))
                for sgn in (-1.0, 1.0):
                    dt_b = abs(theta - sgn * 0.56)
                    if dt_b < 0.40:
                        b_fac = math.exp(-((dt_b / 0.17) ** 2)) * brow_z
                        px += sgn * 0.0085 * b_fac
                        pz += 0.0075 * b_fac

            row.append(bm.verts.new((px, y_bl, pz)))
        ring_verts.append(row)

    for ir in range(n_rings):
        for iseg in range(n_seg):
            inext = (iseg + 1) % n_seg
            bm.faces.new((
                ring_verts[ir][iseg],
                ring_verts[ir + 1][iseg],
                ring_verts[ir + 1][inext],
                ring_verts[ir][inext],
            ))

    # Clean rear & snout caps
    rear_c = bm.verts.new((0.0, 0.0, 0.0))
    for iseg in range(n_seg):
        inext = (iseg + 1) % n_seg
        bm.faces.new((rear_c, ring_verts[0][iseg], ring_verts[0][inext]))

    tip_c = bm.verts.new((0.0, -Z_MAX, _spine_center(Z_MAX)[1]))
    for iseg in range(n_seg):
        inext = (iseg + 1) % n_seg
        bm.faces.new((tip_c, ring_verts[n_rings][inext], ring_verts[n_rings][iseg]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("SnowflakeMorayEel")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("SnowflakeMorayEel", mesh)
    col.objects.link(obj)
    return obj


def _create_boolean_cutter_collection() -> tuple[bpy.types.Object, bpy.types.Object]:
    """Create (1) curved recessed oral cavity cutter and (2) orbital eye sockets + gill pore dimple cutter."""
    col = bpy.context.scene.collection

    # 1. Curved recessed oral cavity cutter:
    # Opens the mouth along the deep sinuous moray jawline starting well behind the eye (zg=1.67..2.04),
    # tapering into rounded muscular jaw corners with continuous cheek skin!
    cav_bm = bmesh.new()
    n_c_rings = 24
    n_c_seg = 24
    c_rings: list[list[bmesh.types.BMVert]] = []
    for ir in range(n_c_rings + 1):
        tc = ir / n_c_rings
        zg = 1.69 + tc * 0.35  # rear throat pocket at 1.69 -> front mouth opening past 2.0056
        # At rear throat (tc=0..0.16): narrow interior chamber inside cheeks (never pierces cheek walls!)
        # Along lips (tc=0.22..1.0): widens past the sleeker snout width to carve a clean sinuous moray grin!
        half_w = 0.016 + 0.064 * _smoothstep(0.16, 0.48, tc)
        # Clean solid resting breathing gape (~9-11mm tall, leaving >= 18mm fleshy lower mandible underneath!)
        half_h = 0.0045 + 0.0068 * _smoothstep(0.08, 0.76, tc)
        zc = _mouth_split_z(min(zg, Z_MAX))
        ring_vs = []
        for iseg in range(n_c_seg):
            th = 2.0 * math.pi * (iseg / n_c_seg)
            vx = half_w * math.cos(th)
            vz = zc + half_h * math.sin(th) * (1.15 if math.sin(th) > 0 else 0.85)
            ring_vs.append(cav_bm.verts.new((vx, -zg, vz)))
        c_rings.append(ring_vs)

    for ir in range(n_c_rings):
        for iseg in range(n_c_seg):
            inext = (iseg + 1) % n_c_seg
            cav_bm.faces.new((c_rings[ir][iseg], c_rings[ir][inext], c_rings[ir + 1][inext], c_rings[ir + 1][iseg]))
    cav_bm.faces.new(list(reversed(c_rings[0])))
    cav_bm.faces.new(c_rings[-1])
    bmesh.ops.recalc_face_normals(cav_bm, faces=cav_bm.faces)
    cav_mesh = bpy.data.meshes.new("OralCavityCutter")
    cav_bm.to_mesh(cav_mesh)
    cav_bm.free()
    cav_obj = bpy.data.objects.new("OralCavityCutter", cav_mesh)
    col.objects.link(cav_obj)

    # 2. Deeper recessed orbital eye sockets (`zg = 1.84`) + subtle branchial gill pore dimples (`zg = 1.38`)
    sock_bm = bmesh.new()
    for sgn in (-1.0, 1.0):
        # Recessed eye socket hollow right beneath brow ridge
        m_eye = Matrix.Translation((sgn * 0.044, -1.840, 0.026)) @ Matrix.Diagonal((0.016, 0.018, 0.017, 1.0))
        bmesh.ops.create_uvsphere(sock_bm, u_segments=16, v_segments=12, radius=1.0, matrix=m_eye)
        # Small recessed oval branchial gill pore behind cheeks
        m_gill = Matrix.Translation((sgn * 0.064, -1.38, -0.004)) @ Matrix.Diagonal((0.011, 0.014, 0.011, 1.0))
        bmesh.ops.create_uvsphere(sock_bm, u_segments=12, v_segments=10, radius=1.0, matrix=m_gill)
    bmesh.ops.recalc_face_normals(sock_bm, faces=sock_bm.faces)
    sock_mesh = bpy.data.meshes.new("SocketsCutter")
    sock_bm.to_mesh(sock_mesh)
    sock_bm.free()
    sock_obj = bpy.data.objects.new("SocketsCutter", sock_mesh)
    col.objects.link(sock_obj)

    return cav_obj, sock_obj


def _create_sculpted_moray_body_mesh() -> bpy.types.Object:
    """Boolean-carve mouth & sockets into closed blank -> Voxel Remesh (`0.0038`) -> Smooth -> Decimate."""
    body_obj = _create_closed_sculpt_blank()
    cav_obj, sock_obj = _create_boolean_cutter_collection()

    b1 = body_obj.modifiers.new("CarveMouth", "BOOLEAN")
    b1.operation = "DIFFERENCE"
    b1.solver = "EXACT"
    b1.object = cav_obj

    b2 = body_obj.modifiers.new("CarveSockets", "BOOLEAN")
    b2.operation = "DIFFERENCE"
    b2.solver = "EXACT"
    b2.object = sock_obj

    # Fine Voxel Remesh fuses mouth cavity, rounded lips, eye sockets, and brows into ONE seamless organic mesh!
    remesh = body_obj.modifiers.new("OrganicRemesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.0038
    remesh.use_smooth_shade = True

    smooth = body_obj.modifiers.new("OrganicSmooth", "SMOOTH")
    smooth.factor = 0.50
    smooth.iterations = 12

    bpy.context.view_layer.objects.active = body_obj
    body_obj.select_set(True)
    for m_name in ("CarveMouth", "CarveSockets", "OrganicRemesh", "OrganicSmooth"):
        bpy.ops.object.modifier_apply(modifier=m_name)

    for tmp in (cav_obj, sock_obj):
        tmp_mesh = tmp.data
        bpy.data.objects.remove(tmp, do_unlink=True)
        bpy.data.meshes.remove(tmp_mesh, do_unlink=True)

    # Flat rear cut strictly at y_bl = 0.0 (`z_gltf = 0.0`)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.bisect(
        plane_co=(0.0, 0.0, 0.0),
        plane_no=(0.0, -1.0, 0.0),
        clear_outer=False,
        clear_inner=True,
        use_fill=True,
    )
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Normalize snout strictly to y_bl = -Z_MAX (`z_gltf = 2.0056`)
    cur_z_max = max(-v.co.y for v in body_obj.data.vertices)
    z_scale = Z_MAX / max(1e-5, cur_z_max)
    for v in body_obj.data.vertices:
        v.co.y = min(0.0, v.co.y * z_scale)
    body_obj.data.update()

    # Decimate smoothly to ~11,500 triangles (butter-smooth lips/snout even in macro close-ups, well under 1.5 MiB!)
    dec = body_obj.modifiers.new("CleanDecimate", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    cur_tris = len(body_obj.data.polygons)
    dec.ratio = _clamp(11500.0 / max(1, cur_tris), 0.03, 1.0)
    bpy.ops.object.modifier_apply(modifier="CleanDecimate")

    bm = bmesh.new()
    bm.from_mesh(body_obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00035)
    tiny = [f for f in bm.faces if f.calc_area() <= 1e-9]
    if tiny:
        bmesh.ops.delete(bm, geom=tiny, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(body_obj.data)
    bm.free()

    # Pin exact z bounds [0.0, Z_MAX] after decimation
    z_max_now = max(-v.co.y for v in body_obj.data.vertices)
    if abs(z_max_now - Z_MAX) > 1e-6:
        s_fix = Z_MAX / z_max_now
        for v in body_obj.data.vertices:
            v.co.y = min(0.0, v.co.y * s_fix)
    for poly in body_obj.data.polygons:
        poly.use_smooth = True
    body_obj.data.update()

    # Clean seam-free UV unwrap (zero cylindrical snout pinching!)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60.0), island_margin=0.016, area_weight=0.0, correct_aspect=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    body_obj.select_set(False)
    return body_obj


def _bake_3d_procedural_body_maps(body_obj: bpy.types.Object) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Bake 3D Object-Space Cycles *Echidna nebulosa* skin (dendritic black-and-gold rosettes + snout freckles + inner mucosa)."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False

    mat = bpy.data.materials.new("MorayBakeSource")
    mat.use_nodes = True
    body_obj.data.materials.clear()
    body_obj.data.materials.append(mat)
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep_xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tex_coord.outputs["Object"], sep_xyz.inputs["Vector"])

    # Mirror |X| slightly offset so both left & right flanks carry rich organic asymmetric snowflake patterns!
    warp_noise = nt.nodes.new("ShaderNodeTexNoise")
    warp_noise.inputs["Scale"].default_value = 11.5
    warp_noise.inputs["Detail"].default_value = 6.0
    warp_noise.inputs["Roughness"].default_value = 0.64
    nt.links.new(tex_coord.outputs["Object"], warp_noise.inputs["Vector"])

    warp_fine = nt.nodes.new("ShaderNodeTexNoise")
    warp_fine.inputs["Scale"].default_value = 32.0
    warp_fine.inputs["Detail"].default_value = 5.0
    warp_fine.inputs["Roughness"].default_value = 0.68
    nt.links.new(tex_coord.outputs["Object"], warp_fine.inputs["Vector"])

    vec_mix1 = nt.nodes.new("ShaderNodeMix")
    vec_mix1.data_type = "VECTOR"
    vec_mix1.inputs["Factor"].default_value = 0.115
    nt.links.new(tex_coord.outputs["Object"], vec_mix1.inputs["A"])
    nt.links.new(warp_noise.outputs["Color"], vec_mix1.inputs["B"])

    vec_mix2 = nt.nodes.new("ShaderNodeMix")
    vec_mix2.data_type = "VECTOR"
    vec_mix2.inputs["Factor"].default_value = 0.048
    nt.links.new(vec_mix1.outputs["Result"], vec_mix2.inputs["A"])
    nt.links.new(warp_fine.outputs["Color"], vec_mix2.inputs["B"])

    # Primary dendritic black-and-gold snowflake rosettes (dense *Echidna nebulosa* twin-row rosettes!)
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = 12.6
    vor.inputs["Randomness"].default_value = 0.86
    nt.links.new(vec_mix2.outputs["Result"], vor.inputs["Vector"])

    # Secondary staggered dark snowflake stars & cheek/head blotches
    vor2 = nt.nodes.new("ShaderNodeTexVoronoi")
    vor2.feature = "F1"
    vor2.inputs["Scale"].default_value = 22.0
    vor2.inputs["Randomness"].default_value = 0.90
    nt.links.new(vec_mix2.outputs["Result"], vor2.inputs["Vector"])

    # Bold jagged dark charcoal-black snowflake blotch mask (rich black rosettes covering ~40% of flanks!)
    blotch_ramp = nt.nodes.new("ShaderNodeValToRGB")
    blotch_ramp.color_ramp.elements[0].position = 0.30
    blotch_ramp.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    blotch_ramp.color_ramp.elements[1].position = 0.48
    blotch_ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(vor.outputs["Distance"], blotch_ramp.inputs["Fac"])

    # Crisp golden-amber starry center inside each black snowflake blotch
    gold_ramp = nt.nodes.new("ShaderNodeValToRGB")
    gold_ramp.color_ramp.elements[0].position = 0.08
    gold_ramp.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
    gold_ramp.color_ramp.elements[1].position = 0.21
    gold_ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(vor.outputs["Distance"], gold_ramp.inputs["Fac"])

    # Secondary jagged dark spots (fills cheeks, snout, dorsal crest, and interspaces!)
    blotch2_ramp = nt.nodes.new("ShaderNodeValToRGB")
    blotch2_ramp.color_ramp.elements[0].position = 0.21
    blotch2_ramp.color_ramp.elements[0].color = (0.95, 0.95, 0.95, 1.0)
    blotch2_ramp.color_ramp.elements[1].position = 0.36
    blotch2_ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(vor2.outputs["Distance"], blotch2_ramp.inputs["Fac"])

    # Fine charcoal freckling/speckling across white interspaces, lips, forehead, & snout
    freckle_noise = nt.nodes.new("ShaderNodeTexNoise")
    freckle_noise.inputs["Scale"].default_value = 54.0
    freckle_noise.inputs["Detail"].default_value = 5.0
    freckle_noise.inputs["Roughness"].default_value = 0.66
    nt.links.new(vec_mix1.outputs["Result"], freckle_noise.inputs["Vector"])

    freckle_ramp = nt.nodes.new("ShaderNodeValToRGB")
    freckle_ramp.color_ramp.elements[0].position = 0.54
    freckle_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    freckle_ramp.color_ramp.elements[1].position = 0.65
    freckle_ramp.color_ramp.elements[1].color = (0.92, 0.92, 0.92, 1.0)
    nt.links.new(freckle_noise.outputs["Fac"], freckle_ramp.inputs["Fac"])

    dark_m1 = nt.nodes.new("ShaderNodeMath")
    dark_m1.operation = "MAXIMUM"
    nt.links.new(blotch_ramp.outputs["Color"], dark_m1.inputs[0])
    nt.links.new(blotch2_ramp.outputs["Color"], dark_m1.inputs[1])

    dark_m2 = nt.nodes.new("ShaderNodeMath")
    dark_m2.operation = "MAXIMUM"
    nt.links.new(dark_m1.outputs["Value"], dark_m2.inputs[0])
    nt.links.new(freckle_ramp.outputs["Color"], dark_m2.inputs[1])

    # Keep ventral belly slightly cleaner creamy ivory while dorsal/flanks/head stay richly spotted
    z_norm = nt.nodes.new("ShaderNodeMapRange")
    z_norm.inputs["From Min"].default_value = -0.075
    z_norm.inputs["From Max"].default_value = 0.095
    nt.links.new(sep_xyz.outputs["Z"], z_norm.inputs["Value"])

    belly_mod = nt.nodes.new("ShaderNodeMapRange")
    belly_mod.inputs["From Min"].default_value = -0.075
    belly_mod.inputs["From Max"].default_value = -0.025
    belly_mod.inputs["To Min"].default_value = 0.35
    belly_mod.inputs["To Max"].default_value = 1.0
    nt.links.new(sep_xyz.outputs["Z"], belly_mod.inputs["Value"])

    dark_final = nt.nodes.new("ShaderNodeMath")
    dark_final.operation = "MULTIPLY"
    nt.links.new(dark_m2.outputs["Value"], dark_final.inputs[0])
    nt.links.new(belly_mod.outputs["Result"], dark_final.inputs[1])

    base_skin = nt.nodes.new("ShaderNodeMix")
    base_skin.data_type = "RGBA"
    base_skin.inputs["A"].default_value = (0.88, 0.83, 0.72, 1.0)  # warm pale cream throat/belly
    base_skin.inputs["B"].default_value = (0.79, 0.76, 0.70, 1.0)  # pearl-ivory flanks & head
    nt.links.new(z_norm.outputs["Result"], base_skin.inputs["Factor"])

    mix_dark = nt.nodes.new("ShaderNodeMix")
    mix_dark.data_type = "RGBA"
    mix_dark.inputs["B"].default_value = (0.022, 0.020, 0.020, 1.0)
    nt.links.new(dark_final.outputs["Value"], mix_dark.inputs["Factor"])
    nt.links.new(base_skin.outputs["Result"], mix_dark.inputs["A"])

    mix_gold = nt.nodes.new("ShaderNodeMix")
    mix_gold.data_type = "RGBA"
    mix_gold.inputs["B"].default_value = (0.78, 0.48, 0.035, 1.0)
    nt.links.new(gold_ramp.outputs["Color"], mix_gold.inputs["Factor"])
    nt.links.new(mix_dark.outputs["Result"], mix_gold.inputs["A"])

    # Cycles AO for recessed oral cavity, orbital eye socket rims, and branchial gill pores
    ao_node = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao_node.samples = 16
    ao_node.inputs["Distance"].default_value = 0.055

    mouth_y = nt.nodes.new("ShaderNodeMapRange")
    mouth_y.inputs["From Min"].default_value = -1.66
    mouth_y.inputs["From Max"].default_value = -1.76
    nt.links.new(sep_xyz.outputs["Y"], mouth_y.inputs["Value"])

    mouth_z_sub = nt.nodes.new("ShaderNodeMath")
    mouth_z_sub.operation = "SUBTRACT"
    nt.links.new(sep_xyz.outputs["Z"], mouth_z_sub.inputs[0])
    mouth_z_sub.inputs[1].default_value = -0.010

    mouth_z_abs = nt.nodes.new("ShaderNodeMath")
    mouth_z_abs.operation = "ABSOLUTE"
    nt.links.new(mouth_z_sub.outputs["Value"], mouth_z_abs.inputs[0])

    mouth_z_mask = nt.nodes.new("ShaderNodeMapRange")
    mouth_z_mask.inputs["From Min"].default_value = 0.020
    mouth_z_mask.inputs["From Max"].default_value = 0.007
    nt.links.new(mouth_z_abs.outputs["Value"], mouth_z_mask.inputs["Value"])

    # Strict inner-cavity AO cutoff so outer lip skin NEVER picks up mucosa pink!
    mouth_ao_mask = nt.nodes.new("ShaderNodeMapRange")
    mouth_ao_mask.inputs["From Min"].default_value = 0.56
    mouth_ao_mask.inputs["From Max"].default_value = 0.28
    nt.links.new(ao_node.outputs["AO"], mouth_ao_mask.inputs["Value"])

    mm1 = nt.nodes.new("ShaderNodeMath")
    mm1.operation = "MULTIPLY"
    nt.links.new(mouth_y.outputs["Result"], mm1.inputs[0])
    nt.links.new(mouth_z_mask.outputs["Result"], mm1.inputs[1])

    mouth_mask = nt.nodes.new("ShaderNodeMath")
    mouth_mask.operation = "MULTIPLY"
    nt.links.new(mm1.outputs["Value"], mouth_mask.inputs[0])
    nt.links.new(mouth_ao_mask.outputs["Result"], mouth_mask.inputs[1])

    mix_mouth = nt.nodes.new("ShaderNodeMix")
    mix_mouth.data_type = "RGBA"
    mix_mouth.inputs["B"].default_value = (0.28, 0.08, 0.10, 1.0)
    nt.links.new(mouth_mask.outputs["Value"], mix_mouth.inputs["Factor"])
    nt.links.new(mix_gold.outputs["Result"], mix_mouth.inputs["A"])

    # Darken recessed branchial gill pore (`y ~ -1.38`) & dark orbital socket rim (`y ~ -1.845`)
    gill_sub = nt.nodes.new("ShaderNodeMath")
    gill_sub.operation = "SUBTRACT"
    nt.links.new(sep_xyz.outputs["Y"], gill_sub.inputs[0])
    gill_sub.inputs[1].default_value = -1.38
    gill_abs = nt.nodes.new("ShaderNodeMath")
    gill_abs.operation = "ABSOLUTE"
    nt.links.new(gill_sub.outputs["Value"], gill_abs.inputs[0])
    gill_band = nt.nodes.new("ShaderNodeMapRange")
    gill_band.inputs["From Min"].default_value = 0.025
    gill_band.inputs["From Max"].default_value = 0.008
    nt.links.new(gill_abs.outputs["Value"], gill_band.inputs["Value"])
    gill_ao = nt.nodes.new("ShaderNodeMapRange")
    gill_ao.inputs["From Min"].default_value = 0.85
    gill_ao.inputs["From Max"].default_value = 0.55
    nt.links.new(ao_node.outputs["AO"], gill_ao.inputs["Value"])
    gill_mask = nt.nodes.new("ShaderNodeMath")
    gill_mask.operation = "MULTIPLY"
    nt.links.new(gill_band.outputs["Result"], gill_mask.inputs[0])
    nt.links.new(gill_ao.outputs["Result"], gill_mask.inputs[1])

    final_col = nt.nodes.new("ShaderNodeMix")
    final_col.data_type = "RGBA"
    final_col.inputs["B"].default_value = (0.015, 0.013, 0.015, 1.0)
    nt.links.new(gill_mask.outputs["Value"], final_col.inputs["Factor"])
    nt.links.new(mix_mouth.outputs["Result"], final_col.inputs["A"])

    # Subtle organic dermal micro-pores (NO ribbed horizontal wave stripes!)
    dermal_noise = nt.nodes.new("ShaderNodeTexNoise")
    dermal_noise.inputs["Scale"].default_value = 88.0
    dermal_noise.inputs["Detail"].default_value = 5.0
    dermal_noise.inputs["Roughness"].default_value = 0.62
    nt.links.new(tex_coord.outputs["Object"], dermal_noise.inputs["Vector"])

    dermal_broad = nt.nodes.new("ShaderNodeTexNoise")
    dermal_broad.inputs["Scale"].default_value = 22.0
    dermal_broad.inputs["Detail"].default_value = 3.0
    nt.links.new(tex_coord.outputs["Object"], dermal_broad.inputs["Vector"])

    bump_mix = nt.nodes.new("ShaderNodeMix")
    bump_mix.data_type = "FLOAT"
    bump_mix.inputs["Factor"].default_value = 0.38
    nt.links.new(dermal_noise.outputs["Fac"], bump_mix.inputs["A"])
    nt.links.new(dermal_broad.outputs["Fac"], bump_mix.inputs["B"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.24
    bump.inputs["Distance"].default_value = 0.003
    nt.links.new(bump_mix.outputs["Result"], bump.inputs["Height"])

    # Wet-mucus mottled roughness (`0.36 .. 0.49`)
    mucus_mottle = nt.nodes.new("ShaderNodeTexNoise")
    mucus_mottle.inputs["Scale"].default_value = 18.0
    mucus_mottle.inputs["Detail"].default_value = 4.0
    nt.links.new(tex_coord.outputs["Object"], mucus_mottle.inputs["Vector"])

    rough_map = nt.nodes.new("ShaderNodeMapRange")
    rough_map.inputs["From Min"].default_value = 0.25
    rough_map.inputs["From Max"].default_value = 0.75
    rough_map.inputs["To Min"].default_value = 0.36
    rough_map.inputs["To Max"].default_value = 0.49
    nt.links.new(mucus_mottle.outputs["Fac"], rough_map.inputs["Value"])

    rough_final = nt.nodes.new("ShaderNodeMix")
    rough_final.data_type = "FLOAT"
    rough_final.inputs["B"].default_value = 0.22
    nt.links.new(mouth_mask.outputs["Value"], rough_final.inputs["Factor"])
    nt.links.new(rough_map.outputs["Result"], rough_final.inputs["A"])

    nt.links.new(final_col.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(rough_final.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bpy.ops.object.select_all(action="DESELECT")
    body_obj.select_set(True)
    bpy.context.view_layer.objects.active = body_obj

    def _run_bake(name: str, res: int, bake_type: str, is_color: bool = False) -> np.ndarray:
        img = bpy.data.images.new(name, width=res, height=res, alpha=True, float_buffer=False)
        img.colorspace_settings.name = "sRGB" if is_color else "Non-Color"
        img.pixels[:] = [0.0, 0.0, 0.0, 0.0] * (res * res)
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = img
        for n in nt.nodes:
            n.select = False
        tex_node.select = True
        nt.nodes.active = tex_node
        scene.render.bake.margin = 14
        scene.render.bake.margin_type = "EXTEND"
        if bake_type == "DIFFUSE":
            scene.render.bake.use_pass_direct = False
            scene.render.bake.use_pass_indirect = False
            scene.render.bake.use_pass_color = True
        bpy.ops.object.bake(type=bake_type)
        arr = np.flipud(np.array(img.pixels[:], dtype=np.float32).reshape(res, res, 4)).copy()
        valid = arr[:, :, 3] > 0.1
        rgb = _fill_baked_gaps(arr[:, :, :3], valid)
        nt.nodes.remove(tex_node)
        bpy.data.images.remove(img, do_unlink=True)
        return rgb

    base_768 = _run_bake("BakeBase", 768, "DIFFUSE", is_color=True)
    norm_512 = _run_bake("BakeNorm", 512, "NORMAL", is_color=False)
    rough_512 = _run_bake("BakeRough", 512, "ROUGHNESS", is_color=False)
    ao_512 = _run_bake("BakeAO", 512, "AO", is_color=False)

    uv_layer = body_obj.data.uv_layers.active
    for loop_uv in uv_layer.data:
        loop_uv.uv[0] = loop_uv.uv[0] * 0.835

    body_obj.data.materials.clear()
    bpy.data.materials.remove(mat, do_unlink=True)
    return base_768, norm_512, rough_512[:, :, 0], ao_512[:, :, 0]


def _compose_final_atlases(
    base_body_768: np.ndarray,
    norm_body_512: np.ndarray,
    rough_body_512: np.ndarray,
    ao_body_512: np.ndarray,
) -> tuple[Path, Path, Path]:
    TEX_DIR.mkdir(parents=True, exist_ok=True)

    def _pack_into_atlas(body_img: np.ndarray, dst_res: int, default_bg: tuple[float, float, float]) -> np.ndarray:
        out = np.zeros((dst_res, dst_res, 3), dtype=np.float32)
        out[:, :, 0], out[:, :, 1], out[:, :, 2] = default_bg
        w_body = int(round(dst_res * 0.84))
        src_h, src_w, _ = body_img.shape
        gy = np.clip((np.arange(dst_res, dtype=np.float32) + 0.5) * (src_h / dst_res) - 0.5, 0.0, src_h - 1.0001)
        gx = np.clip((np.arange(w_body, dtype=np.float32) + 0.5) * (src_w / w_body) - 0.5, 0.0, src_w - 1.0001)
        y0, x0 = np.floor(gy).astype(np.int32), np.floor(gx).astype(np.int32)
        y1, x1 = np.minimum(src_h - 1, y0 + 1), np.minimum(src_w - 1, x0 + 1)
        ty, tx = (gy - y0)[:, None, None], (gx - x0)[None, :, None]
        tmp = body_img[y0, :, :] * (1.0 - ty) + body_img[y1, :, :] * ty
        out[:, :w_body, :] = tmp[:, x0, :] * (1.0 - tx) + tmp[:, x1, :] * tx
        return out

    base_rgb = _pack_into_atlas(base_body_768, 768, (0.78, 0.74, 0.66))
    norm_rgb = _pack_into_atlas(norm_body_512, 512, (0.5, 0.5, 1.0))
    ao_512 = np.clip(0.32 + 0.68 * ao_body_512, 0.32, 1.0)
    rough_512 = np.clip(rough_body_512, 0.20, 0.72)
    orm_rgb = _pack_into_atlas(np.stack([ao_512, rough_512, np.zeros_like(ao_512)], axis=-1), 512, (1.0, 0.42, 0.0))

    for res, is_base in ((768, True), (512, False)):
        xs = (np.arange(res, dtype=np.float32) + 0.5) / res
        ys = (np.arange(res, dtype=np.float32) + 0.5) / res
        u, v = np.meshgrid(xs, ys)

        eye_m = (u >= 0.845) & (v <= 0.50)
        eu = (u - 0.922) / 0.064
        ev = (v - 0.250) / 0.205
        er = np.hypot(eu, ev)
        e_ang = np.arctan2(ev, eu)
        # Smooth natural golden-amber fish iris (NO harsh pie-slice stripes!) with subtle organic grain
        iris_fib = 0.94 + 0.05 * np.sin(e_ang * 14.0 + er * 6.0) * np.cos(e_ang * 7.0 - er * 9.0)
        iris_c = np.array([0.96, 0.74, 0.07], dtype=np.float32) * iris_fib[:, :, None]
        # Warm amber inner ring around pupil + dark slate-olive limbal ring around outer iris margin
        inner_glow = np.clip(1.0 - np.abs(er - 0.54) / 0.14, 0.0, 1.0)[:, :, None]
        iris_c = iris_c * (1.0 + 0.12 * inner_glow)
        limbus = np.clip((er - 0.74) / 0.24, 0.0, 1.0)[:, :, None]
        iris_c = iris_c * (1.0 - 0.82 * limbus) + np.array([0.05, 0.04, 0.02])[None, None, :] * (0.82 * limbus)
        pupil = np.clip(1.0 - (er - 0.47) / 0.06, 0.0, 1.0)[:, :, None]
        eye_c = iris_c * (1.0 - pupil) + np.array([0.008, 0.008, 0.012])[None, None, :] * pupil

        tub_m = (u >= 0.845) & (v > 0.50) & (v <= 0.76)
        tooth_m = (u >= 0.845) & (v > 0.76)

        if is_base:
            base_rgb = np.where(eye_m[:, :, None], np.clip(eye_c, 0.0, 1.0), base_rgb)
            tub_grad = np.clip((v - 0.50) / 0.26, 0.0, 1.0)[:, :, None]
            tub_c = np.array([0.80, 0.66, 0.28])[None, None, :] * (1.0 - tub_grad) + np.array([0.92, 0.72, 0.10])[None, None, :] * tub_grad
            base_rgb = np.where(tub_m[:, :, None], tub_c, base_rgb)
            base_rgb = np.where(tooth_m[:, :, None], np.array([0.93, 0.90, 0.83])[None, None, :], base_rgb)
        else:
            orm_rgb[:, :, 0] = np.where(eye_m, 1.0, orm_rgb[:, :, 0])
            orm_rgb[:, :, 1] = np.where(eye_m, 0.032, orm_rgb[:, :, 1])
            orm_rgb[:, :, 0] = np.where(tub_m, 0.92, orm_rgb[:, :, 0])
            orm_rgb[:, :, 1] = np.where(tub_m, 0.36, orm_rgb[:, :, 1])
            orm_rgb[:, :, 0] = np.where(tooth_m, 0.95, orm_rgb[:, :, 0])
            orm_rgb[:, :, 1] = np.where(tooth_m, 0.18, orm_rgb[:, :, 1])
            flat_n = np.array([0.5, 0.5, 1.0], dtype=np.float32)[None, None, :]
            norm_rgb = np.where((eye_m | tub_m | tooth_m)[:, :, None], flat_n, norm_rgb)

    base_path = TEX_DIR / "snowflake-moray-basecolor.png"
    norm_path = TEX_DIR / "snowflake-moray-normal.png"
    orm_path = TEX_DIR / "snowflake-moray-orm.png"
    _write_png_rgb(base_path, base_rgb)
    _write_png_rgb(norm_path, norm_rgb)
    _write_png_rgb(orm_path, orm_rgb)
    return base_path, norm_path, orm_path


def _append_anatomical_details(body_obj: bpy.types.Object) -> list[int]:
    """Append surface-snapped recessed eyeballs, delicate nasal tubules, and embedded inner pebble teeth.

    Returns a per-vertex tag list (`0 = body, 1 = head detail, 2 = jaw detail`) stored cleanly via
    a bmesh custom integer layer so vertex identity NEVER drifts or spikes during rigging!
    """
    # Query exact surface points on body_obj BEFORE editing bmesh so eyes, tubules, & teeth seat flush!
    eye_centers: list[tuple[float, float, float]] = []
    for sx in (-1.0, 1.0):
        hit, loc, _norm, _idx = body_obj.closest_point_on_mesh(Vector((sx * 0.046, -1.840, 0.026)))
        if hit:
            # Recess eyeball snugly inside orbital socket under the fleshy brow ridge (NOT bulging marbles!)
            eye_centers.append((loc.x - sx * 0.0018, loc.y, loc.z - 0.0005))
        else:
            eye_centers.append((sx * 0.036, -1.840, 0.026))

    tubule_anchors: list[tuple[Vector, Vector]] = []
    for sx in (-1.0, 1.0):
        # Signature golden-yellow Echidna nebulosa anterior nasal tubules perched cleanly above upper snout tip!
        hit, loc, norm, _idx = body_obj.closest_point_on_mesh(Vector((sx * 0.017, -1.956, 0.022)))
        if hit:
            base_p = loc - norm * 0.0020
            dir_v = Vector((sx * 0.36, -0.78, 0.51)).normalized()
            tubule_anchors.append((base_p, base_p + dir_v * 0.0115))
        else:
            bp = Vector((sx * 0.015, -1.954, 0.020))
            tubule_anchors.append((bp, bp + Vector((sx * 0.004, -0.009, 0.006))))

    upper_teeth: list[tuple[float, float, float, float]] = []
    lower_teeth: list[tuple[float, float, float, float]] = []
    for sx in (-1.0, 1.0):
        for ti in range(4):
            zg_t = 1.80 + ti * 0.034
            lx = sx * (0.022 - ti * 0.0038)
            z_sp = _mouth_split_z(zg_t)
            t_scale = 0.90 + 0.18 * math.sin(ti * 1.4 + 0.4)
            # Ray-cast directly UP to oral roof and DOWN to oral floor from mouth center so every tooth is embedded in gums!
            h_u, loc_u, _nu, _iu = body_obj.ray_cast(Vector((lx, -zg_t, z_sp)), Vector((0.0, 0.0, 1.0)), distance=0.024)
            if h_u and (z_sp + 0.001) < loc_u.z < (z_sp + 0.022):
                upper_teeth.append((loc_u.x, loc_u.y, loc_u.z - 0.0007, t_scale))
            h_l, loc_l, _nl, _il = body_obj.ray_cast(Vector((lx * 0.88, -zg_t, z_sp)), Vector((0.0, 0.0, -1.0)), distance=0.024)
            if h_l and (z_sp - 0.022) < loc_l.z < (z_sp - 0.001):
                lower_teeth.append((loc_l.x, loc_l.y, loc_l.z + 0.0007, t_scale))

    bm = bmesh.new()
    bm.from_mesh(body_obj.data)
    uv_layer = bm.loops.layers.uv.active
    tag_layer = bm.verts.layers.int.new("detail_tag")
    for v in bm.verts:
        v[tag_layer] = 0

    def add_sphere(
        center: tuple[float, float, float],
        radii: tuple[float, float, float],
        u0: float,
        u1: float,
        vt0: float,
        vt1: float,
        tag_val: int,
        rings: int = 10,
        segs: int = 14,
        forward_eye: bool = False,
    ) -> None:
        cx, cy, cz = center
        rx, ry, rz = radii
        sx = 1.0 if cx >= 0 else -1.0

        def eval_uv(px: float, py: float, pz: float, ir_f: float, is_f: float) -> tuple[float, float]:
            if forward_eye:
                fwd = Vector((sx * 0.80, -0.58, 0.12)).normalized()
                right = Vector((0.58 * sx, 0.80, 0.0)).normalized()
                up = Vector((0.0, 0.0, 1.0))
                n = Vector((px, py, pz))
                d = n.dot(fwd)
                ru = n.dot(right)
                rv = n.dot(up)
                if d >= 0.0:
                    cu = 0.5 * (u0 + u1) + ru * (u1 - u0) * 0.44
                    cv_top = 0.5 * (vt0 + vt1) - rv * (vt1 - vt0) * 0.44
                    return (cu, 1.0 - cv_top)
                mag = max(1e-5, math.hypot(ru, rv))
                return (
                    0.5 * (u0 + u1) + (ru / mag) * (u1 - u0) * 0.46,
                    1.0 - (0.5 * (vt0 + vt1) - (rv / mag) * (vt1 - vt0) * 0.46),
                )
            return (u0 + (u1 - u0) * is_f, 1.0 - (vt0 + (vt1 - vt0) * ir_f))

        north = bm.verts.new((cx, cy, cz + rz))
        north[tag_layer] = tag_val
        v_uvs: dict[bmesh.types.BMVert, tuple[float, float]] = {north: eval_uv(0.0, 0.0, 1.0, 0.0, 0.5)}

        rows: list[list[bmesh.types.BMVert]] = []
        for ir in range(1, rings):
            phi = math.pi * (ir / rings)
            sp, cp = math.sin(phi), math.cos(phi)
            row = []
            for iseg in range(segs):
                th = 2.0 * math.pi * (iseg / segs)
                px, py, pz = sp * math.cos(th), sp * math.sin(th), cp
                v = bm.verts.new((cx + px * rx, cy + py * ry, cz + pz * rz))
                v[tag_layer] = tag_val
                v_uvs[v] = eval_uv(px, py, pz, ir / rings, iseg / segs)
                row.append(v)
            rows.append(row)

        south = bm.verts.new((cx, cy, cz - rz))
        south[tag_layer] = tag_val
        v_uvs[south] = eval_uv(0.0, 0.0, -1.0, 1.0, 0.5)

        new_faces = []
        for iseg in range(segs):
            inext = (iseg + 1) % segs
            new_faces.append(bm.faces.new((north, rows[0][iseg], rows[0][inext])))
            new_faces.append(bm.faces.new((south, rows[-1][inext], rows[-1][iseg])))
        for r_i in range(len(rows) - 1):
            for iseg in range(segs):
                inext = (iseg + 1) % segs
                a, b, c, d = rows[r_i][iseg], rows[r_i][inext], rows[r_i + 1][inext], rows[r_i + 1][iseg]
                new_faces.append(bm.faces.new((a, b, c)))
                new_faces.append(bm.faces.new((a, c, d)))
        for f in new_faces:
            f.smooth = True
            for loop in f.loops:
                loop[uv_layer].uv = v_uvs[loop.vert]

    # 1. Recessed glossy golden-amber eyeballs
    for c_eye in eye_centers:
        add_sphere(
            center=c_eye,
            radii=(0.0112, 0.0122, 0.0122),
            u0=0.855, u1=0.990, vt0=0.020, vt1=0.480,
            tag_val=1,
            rings=10, segs=14,
            forward_eye=True,
        )

    # 2. Delicate anterior nasal tubules anchored near snout tip
    for base_p, tip_p in tubule_anchors:
        dir_v = (tip_p - base_p).normalized()
        tan_a = dir_v.cross(Vector((0.0, 0.0, 1.0))).normalized()
        tan_b = tan_a.cross(dir_v).normalized()
        tb_rings, tb_segs = 5, 10
        tb_rows: list[list[bmesh.types.BMVert]] = []
        v_uvs_tb: dict[bmesh.types.BMVert, tuple[float, float]] = {}
        for ir in range(tb_rings + 1):
            tt = ir / tb_rings
            c_pt = base_p.lerp(tip_p, tt)
            r_tb = 0.0020 - 0.00055 * tt
            row = []
            for iseg in range(tb_segs):
                th = 2.0 * math.pi * (iseg / tb_segs)
                p = c_pt + (tan_a * math.cos(th) + tan_b * math.sin(th)) * r_tb
                v = bm.verts.new((p.x, p.y, p.z))
                v[tag_layer] = 1
                v_uvs_tb[v] = (0.86 + 0.12 * (iseg / tb_segs), 1.0 - (0.52 + 0.22 * tt))
                row.append(v)
            tb_rows.append(row)
        for ir in range(tb_rings):
            for iseg in range(tb_segs):
                inext = (iseg + 1) % tb_segs
                for tri in (
                    (tb_rows[ir][iseg], tb_rows[ir][inext], tb_rows[ir + 1][inext]),
                    (tb_rows[ir][iseg], tb_rows[ir + 1][inext], tb_rows[ir + 1][iseg]),
                ):
                    f = bm.faces.new(tri)
                    f.smooth = True
                    for loop in f.loops:
                        loop[uv_layer].uv = v_uvs_tb[loop.vert]

    # 3. Embedded blunt molariform pebble teeth (half-buried inside actual gum mesh!)
    for tx, ty, tz, ts in upper_teeth:
        add_sphere((tx, ty, tz), (0.0020 * ts, 0.0024 * ts, 0.0028 * ts), 0.86, 0.98, 0.78, 0.98, tag_val=1, rings=4, segs=6)
    for tx, ty, tz, ts in lower_teeth:
        add_sphere((tx, ty, tz), (0.0019 * ts, 0.0022 * ts, 0.0026 * ts), 0.86, 0.98, 0.78, 0.98, tag_val=2, rings=4, segs=6)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    vert_tags = [int(v[tag_layer]) for v in bm.verts]
    bm.verts.layers.int.remove(tag_layer)
    bm.to_mesh(body_obj.data)
    bm.free()
    body_obj.data.update()
    return vert_tags


def _skin_weights_for_vertex(co: Vector, tag_val: int) -> list[tuple[str, float]]:
    if tag_val == 1:
        return [("head", 1.0)]
    if tag_val == 2:
        return [("jaw", 1.0)]

    zg = -co.y
    if zg > 1.66:
        z_split = _mouth_split_z(min(zg, Z_MAX))
        below = _smoothstep(z_split + 0.003, z_split - 0.015, co.z)
        ahead = _smoothstep(1.66, 1.76, zg)
        w_jaw = below * ahead
        if w_jaw > 0.001:
            return [("head", 1.0 - w_jaw), ("jaw", w_jaw)]

    knots = [("probe", 0.0), ("body_mid", 0.45), ("neck", 1.18), ("head", 1.56)]
    if zg <= knots[0][1]:
        return [("probe", 1.0)]
    if zg >= knots[-1][1]:
        return [("head", 1.0)]
    for i in range(len(knots) - 1):
        b0, z0 = knots[i]
        b1, z1 = knots[i + 1]
        if z0 <= zg <= z1:
            t = (zg - z0) / (z1 - z0)
            s = t * t * (3.0 - 2.0 * t)
            return [(b0, 1.0 - s), (b1, s)]
    return [("head", 1.0)]


def _wire_moray_material(mesh_obj: bpy.types.Object, base_path: Path, norm_path: Path, orm_path: Path) -> None:
    mat = bpy.data.materials.new("Mat_SnowflakeMorayEel")
    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(mat)
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (460, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    bsdf.inputs["IOR"].default_value = 1.35
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.36

    gltf_group = nt.nodes.new("ShaderNodeGroup")
    if "glTF Material Output" not in bpy.data.node_groups:
        ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    gltf_group.node_tree = bpy.data.node_groups["glTF Material Output"]
    gltf_group.location = (460, -240)

    tex_base = nt.nodes.new("ShaderNodeTexImage")
    tex_base.image = bpy.data.images.load(str(base_path), check_existing=False)
    tex_base.image.colorspace_settings.name = "sRGB"
    tex_base.location = (-440, 260)

    tex_norm = nt.nodes.new("ShaderNodeTexImage")
    tex_norm.image = bpy.data.images.load(str(norm_path), check_existing=False)
    tex_norm.image.colorspace_settings.name = "Non-Color"
    tex_norm.location = (-440, -30)
    norm_map = nt.nodes.new("ShaderNodeNormalMap")
    norm_map.inputs["Strength"].default_value = 0.85
    norm_map.location = (-140, -50)

    tex_orm = nt.nodes.new("ShaderNodeTexImage")
    tex_orm.image = bpy.data.images.load(str(orm_path), check_existing=False)
    tex_orm.image.colorspace_settings.name = "Non-Color"
    tex_orm.location = (-440, -320)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (-160, -300)

    nt.links.new(tex_base.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_norm.outputs["Color"], norm_map.inputs["Color"])
    nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    nt.links.new(sep.outputs["Red"], gltf_group.inputs["Occlusion"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    bpy.ops.file.pack_all()


def _render_verification_views() -> list[str]:
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 768
    scene.render.resolution_y = 512
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("Moray_Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.04, 0.14, 0.24, 1.0)
    bg.inputs[1].default_value = 0.95

    for name, pos, energy, size in [
        ("KeyTop", (0.6, -2.4, 1.4), 55.0, 1.2),
        ("SideRim", (-1.5, -1.5, 0.8), 22.0, 1.5),
        ("CatchEye", (1.2, -2.5, 0.5), 26.0, 0.4),
    ]:
        ldata = bpy.data.lights.new(name, "AREA")
        ldata.energy = energy
        ldata.shape = "DISK"
        ldata.size = size
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = pos
        lobj.rotation_euler = (Vector((0.0, -1.65, 0.02)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("MorayCam")
    cam = bpy.data.objects.new("MorayCam", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    views = [
        ("eel_new_3quarter.png", (0.50, -2.52, 0.14), (0.03, -1.66, 0.01), 44.0),
        ("eel_new_side.png", (2.55, -1.00, 0.04), (0.0, -1.00, 0.02), 48.0),
        ("eel_new_closeup.png", (0.36, -2.26, 0.06), (0.04, -1.84, 0.00), 58.0),
        ("eel_new_front.png", (0.14, -2.42, 0.05), (0.04, -1.86, 0.00), 58.0),
    ]
    out_paths: list[str] = []
    for fname, loc, tgt, lens in views:
        out_p = SCRATCH_DIR / fname
        cam_data.lens = lens
        cam.location = loc
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out_p)
        bpy.ops.render.render(write_still=True)
        out_paths.append(str(out_p))
    return out_paths


def build_and_export() -> None:
    _clear_scene()
    col = bpy.context.scene.collection

    mesh_obj = _create_sculpted_moray_body_mesh()
    base_768, norm_512, rough_512, ao_512 = _bake_3d_procedural_body_maps(mesh_obj)
    vert_tags = _append_anatomical_details(mesh_obj)
    base_p, norm_p, orm_p = _compose_final_atlases(base_768, norm_512, rough_512, ao_512)
    _wire_moray_material(mesh_obj, base_p, norm_p, orm_p)

    # Exact 5-bone armature matching fish-scale.test.ts (`head` bind-space @ (0, 0, 1.56) in glTF!)
    arm_data = bpy.data.armatures.new("SnowflakeMorayArmature")
    arm_obj = bpy.data.objects.new("SnowflakeMorayArmature", arm_data)
    col.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb_probe = arm_data.edit_bones.new("probe")
    eb_probe.head = (0.0, 0.0, 0.0)
    eb_probe.tail = (0.0, -0.45, 0.0)

    eb_mid = arm_data.edit_bones.new("body_mid")
    eb_mid.head = (0.0, -0.45, 0.0)
    eb_mid.tail = (0.0, -1.18, 0.0)
    eb_mid.parent = eb_probe

    eb_neck = arm_data.edit_bones.new("neck")
    eb_neck.head = (0.0, -1.18, 0.0)
    eb_neck.tail = (0.0, -1.56, 0.0)
    eb_neck.parent = eb_mid

    eb_head = arm_data.edit_bones.new("head")
    eb_head.head = (0.0, -1.56, 0.0)
    eb_head.tail = (0.0, -1.96, 0.0)
    eb_head.parent = eb_neck

    eb_jaw = arm_data.edit_bones.new("jaw")
    eb_jaw.head = (0.0, -1.70, -0.012)
    eb_jaw.tail = (0.0, -1.96, -0.012)
    eb_jaw.parent = eb_head

    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj

    bone_names = ["probe", "body_mid", "neck", "head", "jaw"]
    vg_map = {b: mesh_obj.vertex_groups.new(name=b) for b in bone_names}
    for vi, v in enumerate(mesh_obj.data.vertices):
        for b, w in _skin_weights_for_vertex(v.co, vert_tags[vi]):
            vg_map[b].add([vi], w, "REPLACE")

    scene = bpy.context.scene
    scene.frame_start = 0
    scene.frame_end = 120
    scene.render.fps = 24

    arm_obj.animation_data_create()
    action = bpy.data.actions.new(name="crevice_idle")
    arm_obj.animation_data.action = action

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"

    for frame in range(0, 121, 6):
        ph = 2.0 * math.pi * (frame / 120.0)
        pb_probe = arm_obj.pose.bones["probe"]
        pb_probe.location = (0.0, 0.020 * math.sin(ph), 0.0)
        pb_probe.rotation_quaternion = Quaternion((0.0, 0.0, 1.0), math.radians(1.5) * math.sin(ph))
        pb_probe.keyframe_insert(data_path="location", frame=frame)
        pb_probe.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        pb_mid = arm_obj.pose.bones["body_mid"]
        pb_mid.rotation_quaternion = Euler((math.radians(1.2) * math.sin(ph), 0.0, math.radians(2.8) * math.cos(ph))).to_quaternion()
        pb_mid.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        pb_neck = arm_obj.pose.bones["neck"]
        pb_neck.rotation_quaternion = Euler((math.radians(1.9) * math.cos(ph), math.radians(1.3) * math.sin(ph * 2.0), math.radians(3.6) * math.sin(ph))).to_quaternion()
        pb_neck.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        pb_head = arm_obj.pose.bones["head"]
        pb_head.rotation_quaternion = Euler((math.radians(2.2) * math.sin(ph * 2.0 + 0.4), math.radians(2.0) * math.sin(ph), math.radians(4.2) * math.cos(ph - 0.5))).to_quaternion()
        pb_head.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Gentle natural moray buccal respiratory jaw pumping (0.5 .. 4.8 deg organic skin-hinged bend)
        breath = 0.5 - 0.5 * math.cos(ph * 2.0)
        jaw_open_rad = math.radians(0.5 + 4.3 * math.pow(breath, 1.4))
        pb_jaw = arm_obj.pose.bones["jaw"]
        pb_jaw.rotation_quaternion = Euler((-jaw_open_rad, 0.0, 0.0)).to_quaternion()
        pb_jaw.keyframe_insert(data_path="rotation_quaternion", frame=frame)

    bpy.ops.object.mode_set(mode="OBJECT")
    scene.frame_set(18)  # subtle ~2.5 deg resting breath for verification renders
    renders = _render_verification_views()
    scene.frame_set(0)

    mesh = mesh_obj.data
    mesh.calc_loop_triangles()
    tri_count = len(mesh.loop_triangles)
    zero_area = sum(1 for t in mesh.loop_triangles if t.area <= 1e-10)
    if zero_area:
        raise RuntimeError(f"Moray has {zero_area} degenerate triangles")
    if tri_count > 16500:
        raise RuntimeError(f"Moray tri_count {tri_count} exceeds 16,500 cap")

    BLEND_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH), compress=False)

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_skins=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_vertex_color="NONE",
        export_attributes=False,
    )

    xs = [v.co.x for v in mesh.vertices]
    ys = [-v.co.y for v in mesh.vertices]  # glTF Z
    zs = [v.co.z for v in mesh.vertices]   # glTF Y
    print("MORAY_SUMMARY", json.dumps({
        "triangles": tri_count,
        "vertices": len(mesh.vertices),
        "bytes": OUT_GLB.stat().st_size,
        "bounds_gltf": {
            "x": [round(min(xs), 6), round(max(xs), 6)],
            "y": [round(min(zs), 6), round(max(zs), 6)],
            "z": [round(min(ys), 6), round(max(ys), 6)],
        },
        "renders": renders,
    }, indent=2), flush=True)


if __name__ == "__main__":
    build_and_export()
