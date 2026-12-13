"""Shared Blender 5.2 utilities for reef-fresh."""

from __future__ import annotations

import os
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler


REPO_ROOT = "/Users/ryantrapp/Desktop/Code/aquarium-homepage"
REEF_FRESH_DIR = os.path.join(REPO_ROOT, "reef-fresh")
SCRIPTS_DIR = os.path.join(REEF_FRESH_DIR, "scripts")
TEXTURES_DIR = os.path.join(REEF_FRESH_DIR, "textures")
RENDERS_DIR = os.path.join(REEF_FRESH_DIR, "renders")
BLEND_DIR = os.path.join(REEF_FRESH_DIR, "blend")
EXPORTS_DIR = os.path.join(REEF_FRESH_DIR, "exports")
REF_IMAGE_PATH = os.path.join(REPO_ROOT, "docs", "more-realistic-reef-guide.png")


def ensure_dirs() -> None:
    for d in (TEXTURES_DIR, RENDERS_DIR, BLEND_DIR, EXPORTS_DIR):
        os.makedirs(d, exist_ok=True)


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def configure_cycles_metal(
    samples: int = 64,
    width: int = 1100,
    height: int = 396,
    use_denoising: bool = True,
) -> None:
    scene = bpy.context.scene
    try:
        scene.render.engine = "CYCLES"
    except TypeError as exc:
        raise RuntimeError(f"Failed to set CYCLES engine: {exc}") from exc

    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    has_gpu = False
    for dev in prefs.devices:
        if dev.type == "METAL":
            dev.use = True
            has_gpu = True
        else:
            dev.use = False

    scene.cycles.device = "GPU" if has_gpu else "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = use_denoising
    if use_denoising:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
        scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"

    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.volume_bounces = 1
    scene.cycles.sample_clamp_indirect = 8.0

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    try:
        scene.view_settings.view_transform = "AgX"
        for look in ("AgX - Medium High Contrast", "AgX - High Contrast", "None"):
            try:
                scene.view_settings.look = look
                break
            except TypeError:
                continue
    except TypeError:
        scene.view_settings.view_transform = "Filmic"

    scene.view_settings.exposure = 0.0


def ensure_collection(name: str, parent: bpy.types.Collection | None = None) -> bpy.types.Collection:
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def assign_to_collection(obj: bpy.types.Object, col: bpy.types.Collection) -> None:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def smooth_shade(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


def voxel_remesh(obj: bpy.types.Object, voxel_size: float, adaptivity: float = 0.0) -> None:
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new(name="VoxelRemesh", type="REMESH")
    mod.mode = "VOXEL"
    mod.voxel_size = voxel_size
    mod.adaptivity = adaptivity
    mod.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)


def join_objects(objs: list[bpy.types.Object], name: str, col: bpy.types.Collection) -> bpy.types.Object:
    if not objs:
        raise ValueError("join_objects requires at least one object")
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    assign_to_collection(joined, col)
    joined.select_set(False)
    return joined


def create_mesh_object(name: str, bm: bmesh.types.BMesh, col: bpy.types.Collection) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    assign_to_collection(obj, col)
    smooth_shade(obj)
    return obj


def get_principled(mat: bpy.types.Material) -> bpy.types.ShaderNodeBsdfPrincipled:
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    for n in nodes:
        if n.type == "BSDF_PRINCIPLED":
            return n
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    out = next((n for n in nodes if n.type == "OUTPUT_MATERIAL"), None)
    if out is None:
        out = nodes.new("ShaderNodeOutputMaterial")
    mat.node_tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return bsdf


def set_input(node: bpy.types.Node, name: str, value) -> bool:
    if name in node.inputs:
        node.inputs[name].default_value = value
        return True
    return False


def add_color_ramp(nodes: bpy.types.Nodes, stops: list[tuple[float, tuple[float, float, float, float]]]) -> bpy.types.ShaderNodeValToRGB:
    ramp = nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    while len(cr.elements) > 2:
        cr.elements.remove(cr.elements[-1])
    cr.elements[0].position = stops[0][0]
    cr.elements[0].color = stops[0][1]
    cr.elements[1].position = stops[-1][0]
    cr.elements[1].color = stops[-1][1]
    for pos, col in stops[1:-1]:
        el = cr.elements.new(pos)
        el.color = col
    return ramp


def mix_color(
    nodes: bpy.types.Nodes,
    links: bpy.types.NodeLinks,
    fac_socket,
    a,
    b,
    blend_type: str = "MIX",
):
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = blend_type
    if hasattr(fac_socket, "node"):
        links.new(fac_socket, mix.inputs["Factor"])
    else:
        mix.inputs["Factor"].default_value = fac_socket
    if hasattr(a, "node"):
        links.new(a, mix.inputs[6])
    else:
        mix.inputs[6].default_value = a
    if hasattr(b, "node"):
        links.new(b, mix.inputs[7])
    else:
        mix.inputs[7].default_value = b
    return mix


def load_image_cached(path: str, colorspace: str = "sRGB") -> bpy.types.Image:
    name = os.path.basename(path)
    for img in bpy.data.images:
        if os.path.abspath(bpy.path.abspath(img.filepath)) == os.path.abspath(path):
            img.colorspace_settings.name = colorspace
            return img
    img = bpy.data.images.load(path)
    img.name = name
    img.colorspace_settings.name = colorspace
    return img


def surface_snap_point(
    rock_obj: bpy.types.Object,
    x: float,
    y: float,
    z_guess: float,
    ray_from_above: bool = False,
) -> tuple[Vector, Vector]:
    """Return (location, normal) snapped to rock_obj surface in world space."""
    inv = rock_obj.matrix_world.inverted()
    if ray_from_above:
        origin_w = Vector((x, y, 2.2))
        dir_w = Vector((0.0, 0.0, -1.0))
        origin_l = inv @ origin_w
        dir_l = (inv.to_3x3() @ dir_w).normalized()
        hit, loc_l, norm_l, _ = rock_obj.ray_cast(origin_l, dir_l)
        if hit:
            loc_w = rock_obj.matrix_world @ loc_l
            norm_w = (rock_obj.matrix_world.to_3x3() @ norm_l).normalized()
            return loc_w, norm_w

    pt_l = inv @ Vector((x, y, z_guess))
    ok, loc_l, norm_l, _ = rock_obj.closest_point_on_mesh(pt_l)
    if ok:
        loc_w = rock_obj.matrix_world @ loc_l
        norm_w = (rock_obj.matrix_world.to_3x3() @ norm_l).normalized()
        return loc_w, norm_w
    return Vector((x, y, z_guess)), Vector((0.0, 0.0, 1.0))


def rng(seed: int) -> np.random.Generator:
    return np.random.default_rng(seed)
