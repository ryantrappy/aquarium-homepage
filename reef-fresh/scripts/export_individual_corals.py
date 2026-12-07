"""Export every coral colony from reef_master.blend as a standalone reusable asset:
- reef-fresh/blend/corals/<Coral_XX_Name>.blend  (recentered packed Blender asset preserving full Cycles shaders)
- reef-fresh/exports/corals/<Coral_XX_Name>.glb  (recentered glTF 2.0 PBR asset with baked/packed textures & vertex colors)
- reef-fresh/exports/corals/manifest.json        (catalog with dimensions, original reef world pivots, and file sizes)
- reef-fresh/renders/corals_catalog_sheet.png    (verification contact sheet rendered by re-importing every standalone .glb)

Leaves reef_master.blend and reef_structure.glb completely untouched.
"""

from __future__ import annotations

import json
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(__file__))
import common

MASTER_BLEND = os.path.join(common.BLEND_DIR, "reef_master.blend")
OUT_BLEND_DIR = os.path.join(common.BLEND_DIR, "corals")
OUT_GLB_DIR = os.path.join(common.EXPORTS_DIR, "corals")
OUT_CATALOG_IMG = os.path.join(common.RENDERS_DIR, "corals_catalog_sheet.png")

CATEGORY_MAP = {
    "Coral_01": "sps",
    "Coral_02": "sps",
    "Coral_03": "sps",
    "Coral_04": "lps",
    "Coral_05": "lps",
    "Coral_06": "lps",
    "Coral_07": "sps",
    "Coral_08": "soft",
    "Coral_09": "soft",
    "Coral_10": "sps",
    "Coral_11": "soft",
    "Coral_12": "sps",
    "Coral_13": "sps",
    "Coral_14": "lps",
    "Coral_15": "sps",
    "Coral_16": "soft",
    "Coral_17": "clam",
    "Coral_18": "sps",
    "Coral_19": "soft",
}

VCOL_ROUGHNESS_MAP = {
    "Coral_01": 0.86,
    "Coral_02": 0.86,
    "Coral_04": 0.24,
    "Coral_07": 0.85,
    "Coral_08": 0.48,
    "Coral_09": 0.48,
    "Coral_10": 0.85,
    "Coral_11": 0.48,
    "Coral_12": 0.86,
    "Coral_13": 0.78,
    "Coral_14": 0.26,
    "Coral_15": 0.86,
    "Coral_16": 0.48,
    "Coral_18": 0.86,
    "Coral_19": 0.48,
}


def _srgb_to_linear(x: np.ndarray) -> np.ndarray:
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def _linear_to_srgb(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * (x ** (1.0 / 2.4)) - 0.055)


def _load_image_array(path: str) -> np.ndarray:
    """Load image into float32 (H, W, 4) array in Blender's native bottom-up orientation."""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape((h, w, 4)).copy()
    bpy.data.images.remove(img)
    return arr


def _make_packed_image(name: str, arr: np.ndarray, colorspace: str = "sRGB") -> bpy.types.Image:
    """Create an in-memory packed Blender image from bottom-up float32 (H, W, 4) array."""
    h, w, _ = arr.shape
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.clip(arr, 0.0, 1.0).astype(np.float32).ravel())
    img.pack()
    return img


def _adjust_hsv_linear(rgb: np.ndarray, sat: float = 1.0, val: float = 1.0, gamma: float = 1.0) -> np.ndarray:
    """Apply Gamma, Saturation, and Value adjustment matching Blender's Gamma + HueSaturation nodes in linear RGB."""
    out = np.clip(rgb, 0.0, 1.0)
    if abs(gamma - 1.0) > 1e-4:
        out = np.power(np.clip(out, 1e-6, 1.0), gamma)
    if abs(sat - 1.0) > 1e-4:
        lum = 0.2126 * out[..., 0:1] + 0.7152 * out[..., 1:2] + 0.0722 * out[..., 2:3]
        out = lum + (out - lum) * sat
    out = out * val
    return np.clip(out, 0.0, 1.0)


def _bump_to_normal_image(name: str, bump_path: str, strength: float = 3.2, wrap_x: bool = True, wrap_y: bool = False) -> bpy.types.Image:
    """Convert grayscale height/bump map into tangent-space OpenGL (+Y) Normal Map image packed in memory."""
    arr = _load_image_array(bump_path)
    h_map = arr[..., 0].astype(np.float32)  # bottom-up: row+1 is +V (+Y tangent!)

    pad_mode_x = "wrap" if wrap_x else "edge"
    pad_mode_y = "wrap" if wrap_y else "edge"
    hp = np.pad(h_map, ((1, 1), (0, 0)), mode=pad_mode_y)
    hp = np.pad(hp, ((0, 0), (1, 1)), mode=pad_mode_x)

    # Sobel central differences along +U (x) and +V (y, bottom-up!)
    gx = (
        (hp[0:-2, 2:] + 2.0 * hp[1:-1, 2:] + hp[2:, 2:])
        - (hp[0:-2, 0:-2] + 2.0 * hp[1:-1, 0:-2] + hp[2:, 0:-2])
    ) * 0.25
    gy = (
        (hp[2:, 0:-2] + 2.0 * hp[2:, 1:-1] + hp[2:, 2:])
        - (hp[0:-2, 0:-2] + 2.0 * hp[0:-2, 1:-1] + hp[0:-2, 2:])
    ) * 0.25

    nx = -gx * strength
    ny = -gy * strength
    nz = np.ones_like(nx, dtype=np.float32)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    n_rgba = np.stack([0.5 + 0.5 * nx, 0.5 + 0.5 * ny, 0.5 + 0.5 * nz, np.ones_like(nx)], axis=-1)
    return _make_packed_image(name, n_rgba, colorspace="Non-Color")


def _roughness_from_bump_image(name: str, bump_path: str, from_min: float, from_max: float, to_min: float, to_max: float) -> bpy.types.Image:
    """Create a glTF-ready grayscale roughness map directly matching Blender's MapRange on a bump texture."""
    arr = _load_image_array(bump_path)
    v = arr[..., 0].astype(np.float32)
    t = np.clip((v - from_min) / max(from_max - from_min, 1e-6), 0.0, 1.0)
    r = to_min + t * (to_max - to_min)
    r_rgba = np.stack([r, r, r, np.ones_like(r)], axis=-1)
    return _make_packed_image(name, r_rgba, colorspace="Non-Color")


def _world_bbox(obj: bpy.types.Object) -> tuple[Vector, Vector]:
    """Exact world-space axis-aligned bounding box from evaluated mesh vertices."""
    me = obj.data
    n = len(me.vertices)
    coords = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get("co", coords)
    coords = coords.reshape((-1, 3))
    mat = np.array(obj.matrix_world, dtype=np.float32)
    world = coords @ mat[:3, :3].T + mat[:3, 3]
    mn = Vector(world.min(axis=0).tolist())
    mx = Vector(world.max(axis=0).tolist())
    return mn, mx


def _purge_except(keep_obj: bpy.types.Object) -> None:
    """Delete all objects/collections except keep_obj and purge all unused datablocks."""
    # Move keep_obj into a clean Coral_Asset collection
    asset_col = bpy.data.collections.new("Coral_Asset")
    bpy.context.scene.collection.children.link(asset_col)
    for c in list(keep_obj.users_collection):
        c.objects.unlink(keep_obj)
    asset_col.objects.link(keep_obj)

    for obj in list(bpy.data.objects):
        if obj != keep_obj:
            bpy.data.objects.remove(obj, do_unlink=True)

    for col in list(bpy.data.collections):
        if col != asset_col:
            bpy.data.collections.remove(col)

    bpy.context.scene.world = None
    bpy.context.scene.camera = None

    for _ in range(4):
        bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)


def _export_standalone_blend(coral_name: str, pivot: Vector) -> int:
    """Save a recentered, cleanly purged, self-contained .blend preserving exact Cycles shaders."""
    bpy.ops.wm.open_mainfile(filepath=MASTER_BLEND)
    obj = bpy.data.objects[coral_name]

    # Recenter so bottom-center sits at world (0, 0, 0):
    # - Objects with non-zero location keep their exact local vertex coordinates (preserving TexCoord->Object!).
    # - World-baked objects (location == (0,0,0)) shift mesh vertices directly to local (0,0,0).
    if obj.location.length > 1e-4:
        obj.location = obj.location - pivot
    else:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.translate(bm, verts=bm.verts, vec=-pivot)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()

    _purge_except(obj)
    bpy.ops.file.pack_all()

    out_path = os.path.join(OUT_BLEND_DIR, f"{coral_name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out_path, compress=True)
    return os.path.getsize(out_path)


def _setup_bake_scene(target: bpy.types.Object, samples: int = 16) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1

    # Isolate target so Ambient Occlusion bakes ONLY self-occlusion of this standalone coral!
    for o in bpy.data.objects:
        is_t = (o == target)
        o.hide_render = not is_t
        o.hide_viewport = not is_t

    bpy.ops.object.select_all(action="DESELECT")
    target.select_set(True)
    bpy.context.view_layer.objects.active = target


def _create_top_bottom_planar_uv(obj: bpy.types.Object, uv_name: str = "UVMap") -> None:
    """Seam-free top/bottom split planar UV projection for flat/cupped Montipora plate."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    uv_layer = bm.loops.layers.uv.new(uv_name)

    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    x0, x1 = min(xs), max(xs)
    y0, y1 = min(ys), max(ys)
    dx = max(x1 - x0, 1e-5)
    dy = max(y1 - y0, 1e-5)

    for f in bm.faces:
        is_top = f.normal.z >= -0.05
        for lp in f.loops:
            nx = (lp.vert.co.x - x0) / dx
            ny = (lp.vert.co.y - y0) / dy
            if is_top:
                u = 0.03 + 0.44 * nx
            else:
                u = 0.53 + 0.44 * nx
            v = 0.05 + 0.90 * ny
            lp[uv_layer].uv = (u, v)

    bm.to_mesh(me)
    bm.free()
    me.uv_layers.active = me.uv_layers[uv_name]
    me.uv_layers[uv_name].active_render = True


def _build_gltf_pbr_material(
    name: str,
    albedo_img: bpy.types.Image | None = None,
    use_vcol: bool = False,
    normal_img: bpy.types.Image | None = None,
    normal_strength: float = 1.0,
    rough_img: bpy.types.Image | None = None,
    rough_val: float = 0.5,
    emit_img: bpy.types.Image | None = None,
    emit_strength: float = 0.0,
) -> bpy.types.Material:
    """Build a 100% standard glTF 2.0 compatible Principled BSDF material."""
    mat = bpy.data.materials.new(name)
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    common.set_input(bsdf, "Metallic", 0.0)
    common.set_input(bsdf, "Roughness", rough_val)

    uv_node = None
    if albedo_img or normal_img or rough_img or emit_img:
        uv_node = nodes.new("ShaderNodeUVMap")
        uv_node.uv_map = "UVMap"

    vcol_node = None
    if use_vcol:
        vcol_node = nodes.new("ShaderNodeVertexColor")
        vcol_node.layer_name = "Color"

    if albedo_img and vcol_node:
        t_alb = nodes.new("ShaderNodeTexImage")
        t_alb.image = albedo_img
        links.new(uv_node.outputs["UV"], t_alb.inputs["Vector"])
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        links.new(t_alb.outputs["Color"], mix.inputs[6])
        links.new(vcol_node.outputs["Color"], mix.inputs[7])
        links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    elif albedo_img:
        t_alb = nodes.new("ShaderNodeTexImage")
        t_alb.image = albedo_img
        links.new(uv_node.outputs["UV"], t_alb.inputs["Vector"])
        links.new(t_alb.outputs["Color"], bsdf.inputs["Base Color"])
    elif vcol_node:
        links.new(vcol_node.outputs["Color"], bsdf.inputs["Base Color"])

    if rough_img:
        t_r = nodes.new("ShaderNodeTexImage")
        t_r.image = rough_img
        links.new(uv_node.outputs["UV"], t_r.inputs["Vector"])
        links.new(t_r.outputs["Color"], bsdf.inputs["Roughness"])

    if normal_img:
        t_n = nodes.new("ShaderNodeTexImage")
        t_n.image = normal_img
        links.new(uv_node.outputs["UV"], t_n.inputs["Vector"])
        nmap = nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        links.new(t_n.outputs["Color"], nmap.inputs["Color"])
        links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    if emit_img and emit_strength > 0.0 and "Emission Color" in bsdf.inputs:
        t_e = nodes.new("ShaderNodeTexImage")
        t_e.image = emit_img
        links.new(uv_node.outputs["UV"], t_e.inputs["Vector"])
        links.new(t_e.outputs["Color"], bsdf.inputs["Emission Color"])
        common.set_input(bsdf, "Emission Strength", emit_strength)

    return mat


def _bake_vertex_diffuse_color(obj: bpy.types.Object, attr_name: str = "Color") -> None:
    """Bake Cycles unlit DIFFUSE Color (including procedural nodes & self-only AO) to a CORNER BYTE_COLOR attribute."""
    if attr_name in obj.data.color_attributes:
        obj.data.color_attributes.remove(obj.data.color_attributes[attr_name])
    ca = obj.data.color_attributes.new(name=attr_name, type="BYTE_COLOR", domain="CORNER")
    obj.data.color_attributes.active_color = ca
    obj.data.color_attributes.render_color_index = obj.data.color_attributes.find(attr_name)

    bpy.context.scene.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})


def _replace_image_node_with_white(mat: bpy.types.Material, image_substr: str) -> None:
    """Disconnect a specific albedo TEX_IMAGE node and replace its output connections with pure white (1,1,1,1)."""
    nt = mat.node_tree
    white_node = nt.nodes.new("ShaderNodeRGB")
    white_node.outputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
    for n in list(nt.nodes):
        if n.type == "TEX_IMAGE" and n.image and image_substr in n.image.name:
            for lk in list(nt.links):
                if lk.from_node == n and lk.from_socket.name == "Color":
                    to_sock = lk.to_socket
                    nt.links.remove(lk)
                    nt.links.new(white_node.outputs[0], to_sock)


def _prepare_gltf_material_for_coral(obj: bpy.types.Object, coral_name: str) -> str:
    """Convert coral's Cycles material(s) into glTF 2.0 standard PBR while preserving full visual fidelity."""
    prefix = coral_name[:8]
    _setup_bake_scene(obj, samples=16)

    # --- Case 1: Coral_03_Montipora_Plate_Left -> Full 1024x1024 Cycles UV Texture Bake ---
    if prefix == "Coral_03":
        _create_top_bottom_planar_uv(obj, "UVMap")
        mat = obj.data.materials[0]
        nt = mat.node_tree

        img_alb = bpy.data.images.new(f"{coral_name}_albedo", width=1024, height=1024, alpha=False)
        img_alb.colorspace_settings.name = "sRGB"
        img_nrm = bpy.data.images.new(f"{coral_name}_normal", width=1024, height=1024, alpha=False)
        img_nrm.colorspace_settings.name = "Non-Color"
        img_rgh = bpy.data.images.new(f"{coral_name}_rough", width=1024, height=1024, alpha=False)
        img_rgh.colorspace_settings.name = "Non-Color"

        bake_node = nt.nodes.new("ShaderNodeTexImage")
        nt.nodes.active = bake_node
        bpy.context.scene.render.bake.target = "IMAGE_TEXTURES"
        bpy.context.scene.render.bake.margin = 10
        bpy.context.scene.render.bake.use_clear = True

        for img, btype, pfilt in (
            (img_alb, "DIFFUSE", {"COLOR"}),
            (img_nrm, "NORMAL", set()),
            (img_rgh, "ROUGHNESS", set()),
        ):
            bake_node.image = img
            if pfilt:
                bpy.ops.object.bake(type=btype, pass_filter=pfilt)
            else:
                bpy.ops.object.bake(type=btype)
            img.pack()

        gltf_mat = _build_gltf_pbr_material(
            f"{mat.name}_glTF",
            albedo_img=img_alb,
            normal_img=img_nrm,
            normal_strength=1.0,
            rough_img=img_rgh,
        )
        obj.data.materials.clear()
        obj.data.materials.append(gltf_mat)
        return "baked_uv_pbr"

    # --- Case 2A: Coral_05 & Coral_06 -> Preserve 1024x1024 Macro Rosette UVs + Normal/Rough Maps + Baked AO/Crevice COLOR_0 ---
    if prefix in ("Coral_05", "Coral_06"):
        if obj.data.uv_layers:
            obj.data.uv_layers[0].name = "UVMap"
            obj.data.uv_layers[0].active = True
            obj.data.uv_layers[0].active_render = True

        mat = obj.data.materials[0]
        is_green = (prefix == "Coral_05")
        alb_file = "tex_acan_green_rosette.png" if is_green else "tex_acan_red_rosette.png"
        bmp_file = "tex_acan_green_rosette_bump.png" if is_green else "tex_acan_red_rosette_bump.png"
        sat = 1.12 if is_green else 1.08

        # Pre-apply saturation boost cleanly onto packed albedo image
        raw_alb = _load_image_array(os.path.join(common.TEXTURES_DIR, alb_file))
        lin_rgb = _srgb_to_linear(raw_alb[..., :3])
        adj_rgb = _adjust_hsv_linear(lin_rgb, sat=sat, val=1.0, gamma=1.0)
        adj_rgba = np.concatenate([_linear_to_srgb(adj_rgb), np.ones_like(raw_alb[..., :1])], axis=-1)
        img_alb = _make_packed_image(f"{coral_name}_albedo", adj_rgba, colorspace="sRGB")

        bmp_path = os.path.join(common.TEXTURES_DIR, bmp_file)
        img_nrm = _bump_to_normal_image(f"{coral_name}_normal", bmp_path, strength=3.6, wrap_x=False, wrap_y=False)
        img_rgh = _roughness_from_bump_image(f"{coral_name}_rough", bmp_path, 0.15, 0.90, 0.48, 0.20)

        # Replace rosette albedo image with pure white and disable HSV saturation so vertex bake captures pure AO x crevice x skel x per-head value!
        _replace_image_node_with_white(mat, alb_file)
        for n in mat.node_tree.nodes:
            if n.type == "HUE_SAT":
                n.inputs["Saturation"].default_value = 1.0
        _bake_vertex_diffuse_color(obj, "Color")

        gltf_mat = _build_gltf_pbr_material(
            f"{mat.name}_glTF",
            albedo_img=img_alb,
            use_vcol=True,
            normal_img=img_nrm,
            normal_strength=0.90,
            rough_img=img_rgh,
            emit_img=img_alb,
            emit_strength=0.04,
        )
        obj.data.materials.clear()
        obj.data.materials.append(gltf_mat)
        return "uv_pbr_plus_vcol"

    # --- Case 2B: Coral_17 Tridacna Clam (2 Materials: Fluted Shell + Draped Velvet Mantle!) ---
    if prefix == "Coral_17":
        if obj.data.uv_layers:
            obj.data.uv_layers[0].name = "UVMap"
            obj.data.uv_layers[0].active = True
            obj.data.uv_layers[0].active_render = True

        # 1. Pre-baked warmed calcified shell albedo + normal + roughness
        sh_raw = _load_image_array(os.path.join(common.TEXTURES_DIR, "tex_tridacna_shell.png"))
        sh_lin = _srgb_to_linear(sh_raw[..., :3])
        # Match warm golden-parchment compensation without blowing out [0,1]
        sh_warm_lin = np.clip(sh_lin * np.array([1.48, 1.14, 0.72], dtype=np.float32), 0.0, 1.0)
        sh_rgba = np.concatenate([_linear_to_srgb(sh_warm_lin), np.ones_like(sh_raw[..., :1])], axis=-1)
        img_sh_alb = _make_packed_image("Coral_17_shell_albedo", sh_rgba, colorspace="sRGB")
        sh_bmp_path = os.path.join(common.TEXTURES_DIR, "tex_tridacna_shell_bump.png")
        img_sh_nrm = _bump_to_normal_image("Coral_17_shell_normal", sh_bmp_path, strength=4.0, wrap_x=True, wrap_y=False)
        img_sh_rgh = _roughness_from_bump_image("Coral_17_shell_rough", sh_bmp_path, 0.15, 0.90, 0.94, 0.72)

        # 2. Pre-baked deep velvet mantle albedo + normal + roughness + photo-gated cyan emission map
        mn_raw = _load_image_array(os.path.join(common.TEXTURES_DIR, "tex_tridacna_mantle_v3.png"))
        mn_lin = _srgb_to_linear(mn_raw[..., :3])
        mn_adj_lin = _adjust_hsv_linear(mn_lin, sat=1.14, val=0.68, gamma=1.20)
        mn_rgba = np.concatenate([_linear_to_srgb(mn_adj_lin), np.ones_like(mn_raw[..., :1])], axis=-1)
        img_mn_alb = _make_packed_image("Coral_17_mantle_albedo", mn_rgba, colorspace="sRGB")

        # Photo-gated cyan/ocelli/rim biofluorescence map (only high-green cyan iridophores glow!)
        irid_gate = np.clip((mn_lin[..., 1:2] - 0.18) / 0.42, 0.0, 1.0)
        # Also include top 6% hairline rim
        h_mn = mn_raw.shape[0]
        v_grid = np.linspace(0.0, 1.0, h_mn, dtype=np.float32)[:, None, None]
        rim_gate = np.clip((v_grid - 0.92) / 0.08, 0.0, 1.0)
        em_mask = np.maximum(irid_gate, rim_gate)
        em_rgba = np.concatenate([_linear_to_srgb(mn_adj_lin * em_mask), np.ones_like(mn_raw[..., :1])], axis=-1)
        img_mn_em = _make_packed_image("Coral_17_mantle_emit", em_rgba, colorspace="sRGB")

        mn_bmp_path = os.path.join(common.TEXTURES_DIR, "tex_tridacna_mantle_v3_bump.png")
        img_mn_nrm = _bump_to_normal_image("Coral_17_mantle_normal", mn_bmp_path, strength=2.6, wrap_x=True, wrap_y=False)
        img_mn_rgh = _roughness_from_bump_image("Coral_17_mantle_rough", mn_bmp_path, 0.18, 0.85, 0.25, 0.44)

        # Modify original shell & mantle shaders temporarily so vertex bake captures pure AO x flute_shade & AO x siphon_dark!
        for m in obj.data.materials:
            if m.name == "Mat_Tridacna_Shell":
                _replace_image_node_with_white(m, "tex_tridacna_shell.png")
                # Neutralize the sh_warm multiply node since warmth is already baked into img_sh_alb
                for n in m.node_tree.nodes:
                    if n.type == "MIX" and n.blend_type == "MULTIPLY":
                        # First multiply node has constant (1.58, 1.20, 0.74) in input[7]
                        if not n.inputs[7].is_linked and n.inputs[7].default_value[0] > 1.3:
                            n.inputs[7].default_value = (1.0, 1.0, 1.0, 1.0)
            elif m.name == "Mat_Tridacna_Mantle":
                _replace_image_node_with_white(m, "tex_tridacna_mantle_v3.png")
                for n in m.node_tree.nodes:
                    if n.type == "GAMMA":
                        n.inputs["Gamma"].default_value = 1.0
                    elif n.type == "HUE_SAT":
                        n.inputs["Saturation"].default_value = 1.0
                        n.inputs["Value"].default_value = 1.0

        _bake_vertex_diffuse_color(obj, "Color")

        gltf_shell = _build_gltf_pbr_material(
            "Mat_Tridacna_Shell_glTF",
            albedo_img=img_sh_alb,
            use_vcol=True,
            normal_img=img_sh_nrm,
            normal_strength=0.95,
            rough_img=img_sh_rgh,
        )
        gltf_mantle = _build_gltf_pbr_material(
            "Mat_Tridacna_Mantle_glTF",
            albedo_img=img_mn_alb,
            use_vcol=True,
            normal_img=img_mn_nrm,
            normal_strength=0.80,
            rough_img=img_mn_rgh,
            emit_img=img_mn_em,
            emit_strength=0.085,
        )
        # Preserve exact material slot order (slot 0 = shell, slot 1 = mantle)
        for idx, orig_m in enumerate(list(obj.data.materials)):
            if orig_m.name == "Mat_Tridacna_Shell":
                obj.data.materials[idx] = gltf_shell
            else:
                obj.data.materials[idx] = gltf_mantle
        return "uv_pbr_plus_vcol"

    # --- Case 3: Dense Sculpted Procedural Corals -> Full Cycles Albedo + Self-AO Vertex Color Bake ---
    _bake_vertex_diffuse_color(obj, "Color")
    orig_mat = obj.data.materials[0]
    rough_val = VCOL_ROUGHNESS_MAP.get(prefix, 0.72)
    gltf_mat = _build_gltf_pbr_material(
        f"{orig_mat.name}_glTF",
        use_vcol=True,
        rough_val=rough_val,
    )
    obj.data.materials.clear()
    obj.data.materials.append(gltf_mat)
    return "baked_vcol_pbr"


def _export_standalone_glb(coral_name: str, pivot: Vector) -> tuple[int, str, list[str]]:
    """Bake Cycles PBR shading to glTF 2.0 standard materials, recenter upright on (0,0,0), and export .glb."""
    bpy.ops.wm.open_mainfile(filepath=MASTER_BLEND)
    obj = bpy.data.objects[coral_name]

    shading_mode = _prepare_gltf_material_for_coral(obj, coral_name)

    # Bake full world transform into mesh and shift bottom-center pivot cleanly to (0, 0, 0)
    me = obj.data
    xf = Matrix.Translation(-pivot) @ obj.matrix_world
    me.transform(xf)
    obj.matrix_world = Matrix.Identity(4)
    me.update()

    # Strip non-glTF custom float attributes on the GLB copy (keeping UVMap & Color)
    keep_attrs = {"position", "material_index", "sharp_face", "UVMap", "Color"}
    for attr in list(me.attributes):
        if attr.name not in keep_attrs and not attr.name.startswith("."):
            try:
                me.attributes.remove(attr)
            except Exception:
                pass

    mat_names = [m.name for m in me.materials if m]

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    out_path = os.path.join(OUT_GLB_DIR, f"{coral_name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_vertex_color="MATERIAL",
        export_attributes=False,
        export_image_format="AUTO",
    )
    return os.path.getsize(out_path), shading_mode, mat_names


def render_catalog_sheet(entries: list[dict]) -> None:
    """Re-import every standalone .glb into a brand-new empty Blender scene and render a 5x4 verification grid."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    common.configure_cycles_metal(samples=48, width=1800, height=1200)

    # Clean underwater studio world
    world = bpy.data.worlds.new("World_Catalog")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.014, 0.055, 0.14, 1.0)
    bg.inputs["Strength"].default_value = 0.65

    # Overhead reef daylight + subtle fill so every piece reads clearly
    def add_light(name: str, loc, rot_deg, energy: float, color, sx: float, sy: float):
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

    add_light("Key", (0.0, -2.5, 6.0), (22.0, 0.0, 0.0), 1200.0, (0.85, 0.94, 1.0), 8.0, 4.0)
    add_light("Fill", (0.0, -5.5, 2.0), (68.0, 0.0, 0.0), 260.0, (0.55, 0.78, 1.0), 8.0, 3.0)

    cols = 5
    rows = 4
    cell_x = 1.05
    cell_z = 0.85

    for idx, item in enumerate(entries):
        r_idx = idx // cols
        c_idx = idx % cols
        gx = (c_idx - (cols - 1) * 0.5) * cell_x
        gz = ((rows - 1) * 0.5 - r_idx) * cell_z

        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(common.REEF_FRESH_DIR, item["glb_path"]))
        imported = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
        if not imported:
            continue
        obj = imported[0]
        # Scale each coral smoothly to fit inside its 0.72m showcase cell while preserving aspect ratio
        dims = item["dimensions_m"]
        max_dim = max(dims[0], dims[1], dims[2], 1e-4)
        sc = 0.68 / max_dim
        obj.scale = Vector((sc, sc, sc))
        # Tilt slightly toward camera (22 deg) so top surfaces (Montipora, Zoas, Acans, Clam) display richly!
        obj.rotation_euler = (math.radians(22.0), 0.0, 0.0)
        obj.location = Vector((gx, 0.0, gz - 0.5 * dims[2] * sc))

    cam_data = bpy.data.cameras.new("Cam_Catalog")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 5.65
    cam_obj = bpy.data.objects.new("Cam_Catalog", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = Vector((0.0, -6.0, 0.0))
    cam_obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    scene.camera = cam_obj

    scene.render.filepath = OUT_CATALOG_IMG
    bpy.ops.render.render(write_still=True)
    print(f"[export_individual_corals] Rendered GLB verification sheet: {OUT_CATALOG_IMG}")


def main() -> None:
    os.makedirs(OUT_BLEND_DIR, exist_ok=True)
    os.makedirs(OUT_GLB_DIR, exist_ok=True)

    # First read master blend once to list all 19 coral names & compute exact world metadata
    bpy.ops.wm.open_mainfile(filepath=MASTER_BLEND)
    col = bpy.data.collections["Reef_Corals"]
    coral_meta: list[dict] = []
    for obj in sorted(col.all_objects, key=lambda o: o.name):
        mn, mx = _world_bbox(obj)
        cx = 0.5 * (mn.x + mx.x)
        cy = 0.5 * (mn.y + mx.y)
        z_min = mn.z
        coral_meta.append({
            "name": obj.name,
            "vertices": len(obj.data.vertices),
            "faces": len(obj.data.polygons),
            "pivot": Vector((cx, cy, z_min)),
            "dimensions_m": [round(float(mx.x - mn.x), 4), round(float(mx.y - mn.y), 4), round(float(mx.z - mn.z), 4)],
            "reef_world_pivot": [round(float(cx), 4), round(float(cy), 4), round(float(z_min), 4)],
        })

    print(f"[export_individual_corals] Exporting {len(coral_meta)} standalone coral pieces...")
    manifest_entries: list[dict] = []

    for meta in coral_meta:
        cname = meta["name"]
        pivot = meta["pivot"]
        blend_bytes = _export_standalone_blend(cname, pivot)
        glb_bytes, shading_mode, gltf_mats = _export_standalone_glb(cname, pivot)
        entry = {
            "id": cname.lower(),
            "name": cname,
            "category": CATEGORY_MAP.get(cname[:8], "coral"),
            "glb_path": f"exports/corals/{cname}.glb",
            "blend_path": f"blend/corals/{cname}.blend",
            "vertices": meta["vertices"],
            "faces": meta["faces"],
            "shading_mode": shading_mode,
            "gltf_materials": gltf_mats,
            "dimensions_m": meta["dimensions_m"],
            "reef_world_pivot": meta["reef_world_pivot"],
            "glb_bytes": glb_bytes,
            "blend_bytes": blend_bytes,
        }
        manifest_entries.append(entry)
        print(
            f"  [OK] {cname:42s} | mode={shading_mode:15s} | "
            f"GLB={glb_bytes/1024/1024:5.2f} MB | BLEND={blend_bytes/1024/1024:5.2f} MB"
        )

    manifest_path = os.path.join(OUT_GLB_DIR, "manifest.json")
    manifest = {
        "source_master_blend": "blend/reef_master.blend",
        "source_whole_reef_glb": "exports/reef_structure.glb",
        "pivot_convention": "Bottom-centered at (0, 0, 0) upright (+Z up in Blender / +Y up in glTF 2.0); add reef_world_pivot to reconstruct exact whole-reef placement.",
        "count": len(manifest_entries),
        "corals": manifest_entries,
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"[export_individual_corals] Wrote manifest: {manifest_path}")

    render_catalog_sheet(manifest_entries)


if __name__ == "__main__":
    main()
