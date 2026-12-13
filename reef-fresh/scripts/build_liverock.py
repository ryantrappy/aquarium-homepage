"""Build photorealistic porous karst live-rock reef architecture & textured rubble for reef-fresh."""

from __future__ import annotations

import os
import sys
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Euler

sys.path.insert(0, os.path.dirname(__file__))
import common


def _add_deformed_boulder(
    bm: bmesh.types.BMesh,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    rot_deg: tuple[float, float, float],
    seed: int,
    subdiv: int = 3,
    roughness: float = 0.28,
) -> None:
    """Create an irregular limestone boulder directly inside bm."""
    r = common.rng(seed)
    ret = bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    verts = ret["verts"]

    rot_mat = Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
    c_vec = Vector(center)
    rx, ry, rz = radii

    modes = []
    for _ in range(5):
        dir_v = Vector((r.normal(), r.normal(), r.normal())).normalized()
        freq = r.uniform(1.8, 4.8)
        phase = r.uniform(0.0, 2.0 * math.pi)
        amp = r.uniform(0.08, roughness)
        modes.append((dir_v, freq, phase, amp))

    for v in verts:
        p = v.co.copy()
        disp = 1.0
        for dir_v, freq, phase, amp in modes:
            disp += amp * math.sin(p.dot(dir_v) * freq + phase)
        p *= disp
        p.x *= rx
        p.y *= ry
        p.z *= rz
        p = rot_mat @ p + c_vec
        if p.z < 0.0:
            p.z *= 0.25
        v.co = p


def _carve_arch_tunnel(obj: bpy.types.Object) -> None:
    """Carve out a clean craggy cave tunnel under the center arch using boolean difference."""
    bm = bmesh.new()
    ret = bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0)
    r = common.rng(8801)
    for v in ret["verts"]:
        p = v.co.copy()
        if p.z < 0.0:
            p.z *= 0.35
        crag = 0.04 * math.sin(p.x * 7.5 + 1.2) + 0.03 * math.cos(p.z * 8.0 - 0.5) + r.uniform(-0.015, 0.015)
        # Natural eroded reef arch tunnel (broad sturdy opening matching reference arch proportion)
        p.x = p.x * (0.41 + crag) + 0.10
        p.y = p.y * 0.80 + 0.06
        p.z = p.z * (0.40 + crag * 0.4) + 0.01
        v.co = p

    cutter_mesh = bpy.data.meshes.new("_ArchCutter")
    bm.to_mesh(cutter_mesh)
    bm.free()
    cutter = bpy.data.objects.new("_ArchCutter", cutter_mesh)
    bpy.context.scene.collection.objects.link(cutter)

    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mod = obj.modifiers.new(name="CarveArch", type="BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.solver = "EXACT"
    mod.object = cutter
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)

    bpy.data.objects.remove(cutter, do_unlink=True)
    bpy.data.meshes.remove(cutter_mesh, do_unlink=True)


def _apply_karst_displacement(obj: bpy.types.Object, is_rubble: bool = False) -> None:
    """Apply organic porous coral-limestone karst sculpting (rounded cavities + porous micro-crags)."""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    if not is_rubble:
        # Smooth out voxel step artifacts first so we get organic porous limestone, not jagged basalt
        sm = obj.modifiers.new("SmoothPre", type="SMOOTH")
        sm.factor = 0.35
        sm.iterations = 2
        bpy.ops.object.modifier_apply(modifier=sm.name)

        # 1. Sharper angular limestone karst shelves & overhangs (eliminates smooth clay-beam look!)
        tex1 = bpy.data.textures.new("Karst_Distorted", type="DISTORTED_NOISE")
        tex1.noise_scale = 0.22
        tex1.distortion = 1.25
        m1 = obj.modifiers.new("Disp_KarstCrags", type="DISPLACE")
        m1.texture = tex1
        m1.texture_coords = "OBJECT"
        m1.strength = 0.056
        m1.mid_level = 0.5
        bpy.ops.object.modifier_apply(modifier=m1.name)

        # 2. Deeper porous 3D Voronoi limestone cavities/vesicles
        tex2 = bpy.data.textures.new("Karst_VoronoiPits", type="VORONOI")
        tex2.noise_scale = 0.050
        m2 = obj.modifiers.new("Disp_KarstPits", type="DISPLACE")
        m2.texture = tex2
        m2.texture_coords = "OBJECT"
        m2.strength = -0.046
        m2.mid_level = 0.28
        bpy.ops.object.modifier_apply(modifier=m2.name)
    else:
        # Angular karst crags + porous cavities on rubble chunks (replaces flat smooth river pancakes!)
        tex_rc = bpy.data.textures.new("Rubble_Crag", type="DISTORTED_NOISE")
        tex_rc.noise_scale = 0.08
        tex_rc.distortion = 1.3
        mrc = obj.modifiers.new("Disp_RubbleCrag", type="DISPLACE")
        mrc.texture = tex_rc
        mrc.texture_coords = "OBJECT"
        mrc.strength = 0.024
        mrc.mid_level = 0.5
        bpy.ops.object.modifier_apply(modifier=mrc.name)

        tex_r = bpy.data.textures.new("Rubble_VoronoiPits", type="VORONOI")
        tex_r.noise_scale = 0.032
        mr = obj.modifiers.new("Disp_RubblePits", type="DISPLACE")
        mr.texture = tex_r
        mr.texture_coords = "OBJECT"
        mr.strength = -0.024
        mr.mid_level = 0.26
        bpy.ops.object.modifier_apply(modifier=mr.name)

    # 3. Fine porous coral-rock roughness
    tex3 = bpy.data.textures.new("Karst_MicroHard", type="CLOUDS")
    tex3.noise_type = "HARD_NOISE"
    tex3.noise_scale = 0.018 if not is_rubble else 0.012
    tex3.noise_depth = 3
    m3 = obj.modifiers.new("Disp_MicroCrag", type="DISPLACE")
    m3.texture = tex3
    m3.texture_coords = "OBJECT"
    m3.strength = 0.012 if not is_rubble else 0.009
    m3.mid_level = 0.5
    bpy.ops.object.modifier_apply(modifier=m3.name)
    obj.select_set(False)

    mesh = obj.data
    n_verts = len(mesh.vertices)
    if n_verts > 0:
        coords = np.empty(n_verts * 3, dtype=np.float32)
        mesh.vertices.foreach_get("co", coords)
        coords = coords.reshape((-1, 3))
        coords[:, 2] = np.maximum(coords[:, 2], -0.015)
        mesh.vertices.foreach_set("co", coords.ravel())
        mesh.update()


def create_liverock_material() -> bpy.types.Material:
    """Tri-planar box-projected photorealistic coralline live-rock PBR shader."""
    mat = bpy.data.materials.new("Mat_LiveRock_Coralline")
    bsdf = common.get_principled(mat)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.65, 1.65, 1.65)
    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])

    tex_alb = nodes.new("ShaderNodeTexImage")
    tex_alb.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_liverock_coralline.png"), "sRGB")
    tex_alb.projection = "BOX"
    tex_alb.projection_blend = 0.25
    links.new(mapping.outputs["Vector"], tex_alb.inputs["Vector"])

    tex_bmp = nodes.new("ShaderNodeTexImage")
    tex_bmp.image = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "tex_liverock_coralline_bump.png"), "Non-Color")
    tex_bmp.projection = "BOX"
    tex_bmp.projection_blend = 0.25
    links.new(mapping.outputs["Vector"], tex_bmp.inputs["Vector"])

    # Rich Multi-Layered Biological Reef Limestone Shader (golden middle: deep saturated burgundy/plum coralline
    # plates + weathered dark warm brown-ochre aragonite + pale calcified ridge flecks + deep indigo-plum AO crevices!)
    geom = nodes.new("ShaderNodeNewGeometry")
    sep_n = nodes.new("ShaderNodeSeparateXYZ")
    links.new(geom.outputs["Normal"], sep_n.inputs["Vector"])

    # High-contrast blotchy biological crust masks (crisp organic encrusting plate borders, never uniform lavender clay!)
    noise_blotch = nodes.new("ShaderNodeTexNoise")
    noise_blotch.inputs["Scale"].default_value = 4.6
    noise_blotch.inputs["Detail"].default_value = 6.0
    noise_blotch.inputs["Distortion"].default_value = 1.1
    links.new(tex_coord.outputs["Object"], noise_blotch.inputs["Vector"])

    noise_var = nodes.new("ShaderNodeTexNoise")
    noise_var.inputs["Scale"].default_value = 9.2
    noise_var.inputs["Detail"].default_value = 7.0
    noise_var.inputs["Roughness"].default_value = 0.65
    links.new(tex_coord.outputs["Object"], noise_var.inputs["Vector"])

    # Keep photo coralline grain light warm porous limestone (kill heavy purple/black crush!)
    hsv_tex = nodes.new("ShaderNodeHueSaturation")
    hsv_tex.inputs["Hue"].default_value = 0.485
    hsv_tex.inputs["Saturation"].default_value = 0.78
    hsv_tex.inputs["Value"].default_value = 0.72
    links.new(tex_alb.outputs["Color"], hsv_tex.inputs["Color"])

    # Layer 1: Weathered warm light taupe-tan / sandy aragonite limestone (readable undersides!)
    aragonite_base = common.mix_color(nodes, links, 0.58, (0.340, 0.295, 0.245, 1.0), hsv_tex.outputs["Color"])

    # Layer 2: Patchy upper-lit orchid-lavender & dusty pink-violet coralline crust (~40-50% coverage)
    up_map = nodes.new("ShaderNodeMapRange")
    up_map.clamp = True
    up_map.inputs["From Min"].default_value = -0.05
    up_map.inputs["From Max"].default_value = 0.65
    up_map.inputs["To Min"].default_value = 0.08
    up_map.inputs["To Max"].default_value = 0.94
    links.new(sep_n.outputs["Z"], up_map.inputs["Value"])

    coralline_palette = common.add_color_ramp(
        nodes,
        [
            (0.18, (0.280, 0.120, 0.340, 1.0)),  # soft plum-lavender shadow crust
            (0.55, (0.520, 0.220, 0.540, 1.0)),  # rich orchid-pink coralline crust
            (0.88, (0.740, 0.460, 0.760, 1.0)),  # pale sunlit lilac-pink coralline plate
        ],
    )
    links.new(noise_var.outputs["Fac"], coralline_palette.inputs["Fac"])

    # Crisp blotchy encrustation borders over lighter porous limestone
    crust_mask = common.add_color_ramp(nodes, [(0.43, (0.0, 0.0, 0.0, 1.0)), (0.58, (0.94, 0.94, 0.94, 1.0))])
    links.new(noise_blotch.outputs["Fac"], crust_mask.inputs["Fac"])
    math_crust = nodes.new("ShaderNodeMath")
    math_crust.operation = "MULTIPLY"
    links.new(crust_mask.outputs["Color"], math_crust.inputs[0])
    links.new(up_map.outputs["Result"], math_crust.inputs[1])

    mix_coralline = common.mix_color(nodes, links, math_crust.outputs["Value"], aragonite_base.outputs[2], coralline_palette.outputs["Color"])
    mix_grain = common.mix_color(nodes, links, 0.28, mix_coralline.outputs[2], hsv_tex.outputs["Color"], blend_type="OVERLAY")

    # Layer 2b: Pale ivory-cream calcified limestone ridge highlights on upper rims
    pt_ramp = common.add_color_ramp(nodes, [(0.520, (0.0, 0.0, 0.0, 1.0)), (0.600, (0.42, 0.42, 0.42, 1.0))])
    links.new(geom.outputs["Pointiness"], pt_ramp.inputs["Fac"])
    math_edge = nodes.new("ShaderNodeMath")
    math_edge.operation = "MULTIPLY"
    links.new(pt_ramp.outputs["Color"], math_edge.inputs[0])
    links.new(up_map.outputs["Result"], math_edge.inputs[1])
    mix_edges = common.mix_color(nodes, links, math_edge.outputs["Value"], mix_grain.outputs[2], (0.76, 0.70, 0.66, 1.0))

    # Layer 3: Crisp dark Voronoi pore darkening + tight warm crevice AO (pores pop against light limestone!)
    vor_pit = nodes.new("ShaderNodeTexVoronoi")
    vor_pit.inputs["Scale"].default_value = 64.0
    links.new(tex_coord.outputs["Object"], vor_pit.inputs["Vector"])
    pit_color_ramp = common.add_color_ramp(
        nodes,
        [
            (0.0, (0.14, 0.11, 0.14, 1.0)),
            (0.26, (1.0, 1.0, 1.0, 1.0)),
        ],
    )
    links.new(vor_pit.outputs["Distance"], pit_color_ramp.inputs["Fac"])
    mix_pores = common.mix_color(nodes, links, 0.58, mix_edges.outputs[2], pit_color_ramp.outputs["Color"], blend_type="MULTIPLY")

    ao = nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.16
    ao_ramp = common.add_color_ramp(
        nodes,
        [
            (0.14, (0.240, 0.200, 0.240, 1.0)),
            (0.72, (1.0, 1.0, 1.0, 1.0)),
        ],
    )
    links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])
    mix_ao = common.mix_color(nodes, links, 0.68, mix_pores.outputs[2], ao_ramp.outputs["Color"], blend_type="MULTIPLY")
    links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])

    # Biological roughness breakup: bare aragonite & pits matte (0.88), living coralline crust slightly smoother (0.60)
    rough_mix = common.mix_color(nodes, links, math_crust.outputs["Value"], (0.88, 0.88, 0.88, 1.0), (0.60, 0.60, 0.60, 1.0))
    links.new(rough_mix.outputs[2], bsdf.inputs["Roughness"])

    common.set_input(bsdf, "IOR", 1.08)
    common.set_input(bsdf, "Specular IOR Level", 0.14)
    common.set_input(bsdf, "Coat Weight", 0.0)
    common.set_input(bsdf, "Coat Roughness", 0.5)
    common.set_input(bsdf, "Subsurface Weight", 0.02)
    common.set_input(bsdf, "Subsurface Scale", 0.004)

    pit_ramp = common.add_color_ramp(nodes, [(0.0, (0.0, 0.0, 0.0, 1.0)), (0.35, (1.0, 1.0, 1.0, 1.0))])
    links.new(vor_pit.outputs["Distance"], pit_ramp.inputs["Fac"])
    mix_rbmp = common.mix_color(nodes, links, 0.42, tex_bmp.outputs["Color"], pit_ramp.outputs["Color"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.78
    bump.inputs["Distance"].default_value = 0.014
    links.new(mix_rbmp.outputs[2], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def build_liverock(voxel_size: float = 0.010) -> bpy.types.Object:
    """Build the full karst live-rock reef and porous rubble into collection Reef_LiveRock."""
    col = common.ensure_collection("Reef_LiveRock")
    bm = bmesh.new()

    boulders = [
        # --- LEFT PEAK & TERRACES (3 distinct craggy foreground bommies separated by deep vertical crevices!) ---
        ((-1.72, -0.26, 0.16), (0.27, 0.25, 0.20), (4, -6, 15), 101),
        ((-2.02, -0.05, 0.14), (0.22, 0.21, 0.16), (-5, 8, -20), 102),
        # Solid backing crag behind crevice gap + smoothly recessed plinths under Coral_05 & Coral_06 (zero piercing crags!)
        ((-1.36, 0.04, 0.23), (0.34, 0.25, 0.23), (4, -6, 10), 111),
        ((-1.06, -0.30, 0.13), (0.24, 0.21, 0.15), (3, 5, 10), 103),
        ((-0.66, -0.22, 0.14), (0.25, 0.21, 0.16), (-4, -5, -12), 104),
        # Recessed mid-left ledge under Montipora plate (leaves shadowed undercut & zero plate-deck clipping!)
        ((-1.46, 0.16, 0.36), (0.36, 0.24, 0.21), (6, 8, 12), 105),
        ((-1.02, 0.08, 0.44), (0.34, 0.24, 0.21), (-5, 4, -18), 106),
        ((-0.68, 0.05, 0.40), (0.28, 0.24, 0.22), (4, -7, 22), 107),
        # Tall Left Peak crag behind Acroporas (pulled cleanly back behind Montipora back-left rim!)
        ((-1.80, 0.24, 0.50), (0.28, 0.22, 0.22), (8, 12, -10), 108),
        ((-1.34, 0.30, 0.58), (0.34, 0.20, 0.22), (-6, 10, 18), 109),
        ((-1.00, 0.26, 0.54), (0.26, 0.21, 0.20), (5, -8, -14), 110),
        ((-1.20, 0.36, 0.28), (0.42, 0.26, 0.26), (-4, 6, 8), 112),
        # --- CENTER ARCH (sturdier, gently broadened flat-topped natural reef bridge!) ---
        ((-0.46, 0.04, 0.26), (0.28, 0.25, 0.26), (5, 10, -8), 201),
        ((-0.34, 0.04, 0.49), (0.26, 0.23, 0.17), (-6, 8, 15), 202),
        ((-0.09, 0.03, 0.55), (0.30, 0.23, 0.155), (2, 4, -5), 203),
        ((0.15, 0.03, 0.55), (0.30, 0.23, 0.155), (-3, -4, 10), 204),
        ((0.39, 0.04, 0.52), (0.28, 0.23, 0.155), (5, -6, -12), 205),
        ((0.58, 0.04, 0.28), (0.30, 0.26, 0.28), (-5, -10, 14), 206),
        # --- RIGHT ISLAND (compact rounded cushion under Coral_14 without jutting fin + shelf for Coral_13 & Coral_16!) ---
        ((0.76, -0.24, 0.09), (0.31, 0.24, 0.14), (4, -4, 12), 301),
        ((0.86, 0.06, 0.34), (0.35, 0.26, 0.21), (-6, 7, -15), 302),
        ((1.24, 0.12, 0.43), (0.36, 0.28, 0.22), (5, -8, 18), 303),
        ((1.12, 0.32, 0.26), (0.38, 0.24, 0.22), (4, -5, -12), 308),
        ((1.20, -0.14, 0.24), (0.32, 0.26, 0.21), (-4, 5, -10), 304),
        # Continuous right-front bridge into far-right rock step (elevates Coral_18 cleanly!)
        ((1.44, -0.10, 0.12), (0.28, 0.22, 0.14), (2, 4, 8), 305),
        ((1.72, 0.06, 0.28), (0.32, 0.24, 0.22), (8, -6, 20), 306),
        ((1.96, 0.04, 0.18), (0.22, 0.20, 0.16), (-6, 10, -16), 307),
    ]

    for center, radii, rot_deg, seed in boulders:
        _add_deformed_boulder(bm, center, radii, rot_deg, seed=seed, subdiv=3, roughness=0.26)

    rock_obj = common.create_mesh_object("Reef_LiveRock_Main", bm, col)
    common.voxel_remesh(rock_obj, voxel_size=voxel_size, adaptivity=0.0)
    _carve_arch_tunnel(rock_obj)
    _apply_karst_displacement(rock_obj, is_rubble=False)
    common.smooth_shade(rock_obj)

    mat = create_liverock_material()
    rock_obj.data.materials.clear()
    rock_obj.data.materials.append(mat)

    # Angular, pitted, partially sand-embedded karst limestone rubble chunks (ZERO flat river pancakes!)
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
        # Rubble placed cleanly BESIDE/BEHIND Tridacna clam (ZERO stones under (1.35, -0.54) so nothing pierces clam throat!)
        ((1.00, -0.48, 0.022), (0.088, 0.078, 0.062), 413),
        ((1.35, -0.26, 0.025), (0.105, 0.085, 0.068), 409),
        ((1.68, -0.48, 0.026), (0.095, 0.085, 0.070), 414),
        ((1.82, -0.34, 0.025), (0.095, 0.085, 0.074), 410),
        ((1.94, -0.22, 0.035), (0.115, 0.100, 0.092), 411),  # far-right craggy bommie beside clam
        ((2.10, -0.14, 0.025), (0.090, 0.080, 0.072), 412),
    ]
    for c, rad, seed in rubble_specs:
        _add_deformed_boulder(rubble_bm, c, rad, ((seed * 7) % 35, (seed * 11) % 30, seed % 65), seed=seed, subdiv=4, roughness=0.46)

    rubble_obj = common.create_mesh_object("Reef_LiveRock_Rubble", rubble_bm, col)
    _apply_karst_displacement(rubble_obj, is_rubble=True)
    common.smooth_shade(rubble_obj)
    rubble_obj.data.materials.clear()
    rubble_obj.data.materials.append(mat)

    print(f"[build_liverock] Main verts={len(rock_obj.data.vertices)}, Rubble verts={len(rubble_obj.data.vertices)}")
    return rock_obj


if __name__ == "__main__":
    common.reset_scene()
    build_liverock()
