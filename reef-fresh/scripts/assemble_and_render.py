"""Assemble the full reef-fresh scene, light for photorealism, save .blend, render, and export GLB."""

from __future__ import annotations

import os
import sys
import math
import argparse
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Euler

sys.path.insert(0, os.path.dirname(__file__))
import common
import build_liverock
import build_corals_sps
import build_corals_lps
import build_corals_soft_clam


def _point_at(obj: bpy.types.Object, target: tuple[float, float, float]) -> None:
    direction = Vector(target) - obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    obj.rotation_euler = rot_quat.to_euler()


def _create_camera(
    name: str,
    loc: tuple[float, float, float],
    target: tuple[float, float, float],
    lens: float,
    col: bpy.types.Collection,
) -> bpy.types.Object:
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 50.0
    cam = bpy.data.objects.new(name, cam_data)
    common.assign_to_collection(cam, col)
    cam.location = Vector(loc)
    _point_at(cam, target)
    return cam


def _build_render_studio() -> dict[str, bpy.types.Object]:
    """Create studio sand floor, underwater backdrop, reef LED+caustic lighting, and cameras."""
    studio_col = common.ensure_collection("Render_Studio")

    # 1. Rippled white-aragonite sand floor strip (for realistic bounce & arch tunnel grounding)
    bm_sand = bmesh.new()
    bmesh.ops.create_grid(bm_sand, x_segments=140, y_segments=60, size=3.2)
    for v in bm_sand.verts:
        v.co.x *= 1.1
        v.co.y = v.co.y * 0.65 + 0.35
        # Gentle organic sand ripples
        v.co.z = (
            0.006 * math.sin(v.co.x * 8.0 + v.co.y * 5.0)
            + 0.003 * math.cos(v.co.y * 14.0 - v.co.x * 4.0)
        )
    sand_obj = common.create_mesh_object("Studio_SandFloor", bm_sand, studio_col)

    mat_sand = bpy.data.materials.new("Mat_Studio_Sand")
    bsdf_s = common.get_principled(mat_sand)
    nodes_s = mat_sand.node_tree.nodes
    links_s = mat_sand.node_tree.links
    tc = nodes_s.new("ShaderNodeTexCoord")
    noise_s = nodes_s.new("ShaderNodeTexNoise")
    noise_s.inputs["Scale"].default_value = 180.0
    noise_s.inputs["Detail"].default_value = 10.0
    links_s.new(tc.outputs["Object"], noise_s.inputs["Vector"])

    # Aragonite sand color + projected caustic texture hint on floor
    caustic_img = common.load_image_cached(os.path.join(common.TEXTURES_DIR, "caustics_gobo.png"), "sRGB")
    tex_caust = nodes_s.new("ShaderNodeTexImage")
    tex_caust.image = caustic_img
    map_c = nodes_s.new("ShaderNodeMapping")
    map_c.inputs["Scale"].default_value = (1.6, 1.6, 1.0)
    links_s.new(tc.outputs["Object"], map_c.inputs["Vector"])
    links_s.new(map_c.outputs["Vector"], tex_caust.inputs["Vector"])

    sand_base = (0.72, 0.76, 0.80, 1.0)
    mix_c = common.mix_color(nodes_s, links_s, 0.55, (0.14, 0.24, 0.42, 1.0), sand_base)
    links_s.new(tex_caust.outputs["Color"], mix_c.inputs["Factor"])
    links_s.new(mix_c.outputs[2], bsdf_s.inputs["Base Color"])
    common.set_input(bsdf_s, "Roughness", 0.82)

    bump_s = nodes_s.new("ShaderNodeBump")
    bump_s.inputs["Strength"].default_value = 0.25
    bump_s.inputs["Distance"].default_value = 0.003
    links_s.new(noise_s.outputs["Fac"], bump_s.inputs["Height"])
    links_s.new(bump_s.outputs["Normal"], bsdf_s.inputs["Normal"])
    sand_obj.data.materials.append(mat_sand)

    # 2. Deep-blue underwater reef backdrop plane
    bm_bg = bmesh.new()
    bmesh.ops.create_grid(bm_bg, x_segments=4, y_segments=4, size=6.0)
    bg_obj = common.create_mesh_object("Studio_WaterBackdrop", bm_bg, studio_col)
    bg_obj.location = Vector((0.0, 2.2, 1.0))
    bg_obj.rotation_euler = Euler((math.radians(90.0), 0.0, 0.0), "XYZ")

    mat_bg = bpy.data.materials.new("Mat_Studio_WaterBG")
    mat_bg.use_nodes = True
    nodes_b = mat_bg.node_tree.nodes
    links_b = mat_bg.node_tree.links
    nodes_b.clear()
    out_b = nodes_b.new("ShaderNodeOutputMaterial")
    emit_b = nodes_b.new("ShaderNodeEmission")
    emit_b.inputs["Strength"].default_value = 0.65

    tc_b = nodes_b.new("ShaderNodeTexCoord")
    sep_b = nodes_b.new("ShaderNodeSeparateXYZ")
    links_b.new(tc_b.outputs["Generated"], sep_b.inputs["Vector"])

    # Vertical gradient: deep navy at bottom -> rich ocean blue -> bright cyan-blue near top
    ramp_b = common.add_color_ramp(
        nodes_b,
        [
            (0.00, (0.004, 0.018, 0.065, 1.0)),
            (0.28, (0.008, 0.050, 0.155, 1.0)),
            (0.62, (0.018, 0.140, 0.310, 1.0)),
            (0.95, (0.045, 0.255, 0.485, 1.0)),
        ],
    )
    links_b.new(sep_b.outputs["Y"], ramp_b.inputs["Fac"])

    # Subtle vertical water light-ray streaks in background
    wave_b = nodes_b.new("ShaderNodeTexWave")
    wave_b.wave_type = "BANDS"
    wave_b.bands_direction = "X"
    wave_b.inputs["Scale"].default_value = 3.2
    wave_b.inputs["Distortion"].default_value = 2.4
    wave_b.inputs["Detail"].default_value = 2.0
    links_b.new(tc_b.outputs["Generated"], wave_b.inputs["Vector"])

    mix_rays = common.mix_color(nodes_b, links_b, 0.14, ramp_b.outputs["Color"], (0.14, 0.44, 0.68, 1.0))
    links_b.new(wave_b.outputs["Fac"], mix_rays.inputs["Factor"])
    mix_ray_strength = common.mix_color(nodes_b, links_b, 0.22, ramp_b.outputs["Color"], mix_rays.outputs[2])

    # Subtle dark midnight-navy horizontal edge vignette
    edge_ramp = common.add_color_ramp(
        nodes_b,
        [
            (0.00, (0.30, 0.42, 0.58, 1.0)),
            (0.22, (1.0, 1.0, 1.0, 1.0)),
            (0.78, (1.0, 1.0, 1.0, 1.0)),
            (1.00, (0.30, 0.42, 0.58, 1.0)),
        ],
    )
    links_b.new(sep_b.outputs["X"], edge_ramp.inputs["Fac"])
    mix_vig = common.mix_color(nodes_b, links_b, 0.75, mix_ray_strength.outputs[2], edge_ramp.outputs["Color"], blend_type="MULTIPLY")
    links_b.new(mix_vig.outputs[2], emit_b.inputs["Color"])
    links_b.new(emit_b.outputs["Emission"], out_b.inputs["Surface"])
    bg_obj.data.materials.append(mat_bg)

    # 3. World Ambient Underwater Fill (deep royal actinic navy so overhangs & arch vault sink cleanly into dark blue-indigo!)
    world = bpy.data.worlds.new("World_Reef")
    bpy.context.scene.world = world
    world.use_nodes = True
    wnodes = world.node_tree.nodes
    bg_w = next(n for n in wnodes if n.type == "BACKGROUND")
    bg_w.inputs["Color"].default_value = (0.008, 0.032, 0.11, 1.0)
    bg_w.inputs["Strength"].default_value = 0.14

    # 4. Reef LED + Caustic Overhead Lighting
    def add_area_light(name: str, loc, target, energy: float, color, size_x: float, size_y: float, spread_deg: float = 95.0, use_caustics: bool = False, diffuse_only: bool = False):
        ldata = bpy.data.lights.new(name, type="AREA")
        ldata.shape = "RECTANGLE"
        ldata.size = size_x
        ldata.size_y = size_y
        ldata.energy = energy
        ldata.color = color
        ldata.spread = math.radians(spread_deg)
        if use_caustics:
            ldata.use_nodes = True
            lnodes = ldata.node_tree.nodes
            llinks = ldata.node_tree.links
            emit = next(n for n in lnodes if n.type == "EMISSION")
            tc_l = lnodes.new("ShaderNodeTexCoord")
            map_l = lnodes.new("ShaderNodeMapping")
            map_l.inputs["Scale"].default_value = (2.6, 2.6, 1.0)
            llinks.new(tc_l.outputs["Normal"], map_l.inputs["Vector"])
            tex_l = lnodes.new("ShaderNodeTexImage")
            tex_l.image = caustic_img
            llinks.new(map_l.outputs["Vector"], tex_l.inputs["Vector"])
            # Subtle ~22% dappled underwater caustic shimmer sculpting upper rock ledges & coral plates
            c_ramp = common.add_color_ramp(lnodes, [(0.0, (0.74, 0.80, 0.88, 1.0)), (1.0, (1.08, 1.06, 1.02, 1.0))])
            llinks.new(tex_l.outputs["Color"], c_ramp.inputs["Fac"])
            mix_l = common.mix_color(lnodes, llinks, 0.92, color + (1.0,), c_ramp.outputs["Color"], blend_type="MULTIPLY")
            llinks.new(mix_l.outputs[2], emit.inputs["Color"])

        lobj = bpy.data.objects.new(name, ldata)
        common.assign_to_collection(lobj, studio_col)
        lobj.location = Vector(loc)
        _point_at(lobj, target)
        if diffuse_only:
            lobj.visible_glossy = False
        return lobj

    # Main overhead 16000K full-tank reef LED fixture (widened X & 56 deg spread so flanks light evenly without hot center!)
    add_area_light(
        "Light_Key_Daylight",
        loc=(-0.04, -0.35, 2.35), target=(-0.03, 0.0, 0.35),
        energy=96.0, color=(0.79, 0.91, 1.00), size_x=3.20, size_y=0.80, spread_deg=56.0, use_caustics=True,
    )
    # Actinic royal-blue reef LED bar (pops coral fluorescence & deep cobalt shadows)
    add_area_light(
        "Light_Actinic_Blue",
        loc=(0.0, -0.85, 2.15), target=(0.0, 0.05, 0.30),
        energy=72.0, color=(0.14, 0.28, 1.00), size_x=3.6, size_y=0.75, spread_deg=82.0,
    )
    # Gentle royal-blue front fill (retains porous flank rock texture under Coral_03/04 while keeping arch tunnel deep!)
    add_area_light(
        "Light_Front_WaterFill",
        loc=(0.0, -2.60, 1.30), target=(0.0, -0.15, 0.32),
        energy=6.0, color=(0.24, 0.48, 0.96), size_x=4.4, size_y=1.1, spread_deg=104.0,
    )
    # Balanced diffuse-only cool cyan sand-bounce fill (gently illuminates arch ceiling without lifting shadows to pastel!)
    add_area_light(
        "Light_Sand_Bounce",
        loc=(0.0, -0.70, 0.05), target=(0.0, 0.05, 0.45),
        energy=12.0, color=(0.24, 0.64, 1.00), size_x=4.2, size_y=1.1, spread_deg=120.0, diffuse_only=True,
    )
    # Subtle warm-white arch rim/back-fill so the center arch & Acropora silhouettes pop
    add_area_light(
        "Light_Arch_Rim",
        loc=(0.10, 1.05, 1.25), target=(0.05, 0.05, 0.38),
        energy=15.0, color=(0.40, 0.74, 1.00), size_x=2.6, size_y=0.8, spread_deg=105.0,
    )

    # 5. Cameras
    cams = {
        "hero": _create_camera("Camera_Hero", (0.0, -4.15, 0.62), (0.0, 0.0, 0.62), lens=34.0, col=studio_col),
        "left34": _create_camera("Camera_Left34", (-2.65, -2.55, 0.85), (-0.25, 0.05, 0.46), lens=32.0, col=studio_col),
        "right34": _create_camera("Camera_Right34", (2.65, -2.55, 0.85), (0.25, 0.05, 0.46), lens=32.0, col=studio_col),
        "closeup_left": _create_camera("Camera_Closeup_Left", (-1.15, -1.70, 0.48), (-1.10, -0.12, 0.42), lens=42.0, col=studio_col),
        "closeup_right": _create_camera("Camera_Closeup_Right", (1.05, -1.70, 0.48), (1.02, -0.10, 0.40), lens=42.0, col=studio_col),
    }
    bpy.context.scene.camera = cams["hero"]
    return cams


def export_reef_glb(out_path: str) -> None:
    """Export only Reef_LiveRock and Reef_Corals (excluding Render_Studio) to GLB."""
    bpy.ops.object.select_all(action="DESELECT")
    for col_name in ("Reef_LiveRock", "Reef_Corals"):
        col = bpy.data.collections.get(col_name)
        if col:
            for obj in col.all_objects:
                if obj.type == "MESH":
                    obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_materials="EXPORT",
        export_attributes=True,
    )
    print(f"[assemble_and_render] Exported reef-only GLB: {out_path} ({os.path.getsize(out_path):,} bytes)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=("preview", "final"), default="preview")
    args, _ = parser.parse_known_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])

    common.ensure_dirs()
    common.reset_scene()

    if args.mode == "preview":
        common.configure_cycles_metal(samples=48, width=1100, height=396, use_denoising=True)
        rock_voxel = 0.013
    else:
        common.configure_cycles_metal(samples=256, width=1738, height=626, use_denoising=True)
        rock_voxel = 0.010

    rock_obj = build_liverock.build_liverock(voxel_size=rock_voxel)
    build_corals_sps.build_all_sps(rock_obj)
    build_corals_lps.build_all_lps(rock_obj)
    build_corals_soft_clam.build_all_soft_and_clam(rock_obj)
    cams = _build_render_studio()

    # Pack all generated textures and save master .blend
    bpy.ops.file.pack_all()
    blend_path = os.path.join(common.BLEND_DIR, "reef_master.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[assemble_and_render] Saved packed master blend: {blend_path}")

    scene = bpy.context.scene
    scene.camera = cams["hero"]
    hero_path = os.path.join(common.RENDERS_DIR, "reef_hero_match.png")
    scene.render.filepath = hero_path
    bpy.ops.render.render(write_still=True)
    print(f"[assemble_and_render] Rendered {hero_path}")

    if args.mode == "preview":
        scene.cycles.samples = 40
        scene.render.resolution_x = 900
        scene.render.resolution_y = 506
        for cam_key, fname in (
            ("right34", "reef_angle_right34.png"),
            ("closeup_left", "reef_closeup_left.png"),
            ("closeup_right", "reef_closeup_right.png"),
        ):
            scene.camera = cams[cam_key]
            out_p = os.path.join(common.RENDERS_DIR, fname)
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            print(f"[assemble_and_render] Rendered {out_p}")
    elif args.mode == "final":
        # Multi-angle & closeup renders at 1280x720, 128 samples
        scene.cycles.samples = 128
        scene.render.resolution_x = 1280
        scene.render.resolution_y = 720
        for cam_key, fname in (
            ("left34", "reef_angle_left34.png"),
            ("right34", "reef_angle_right34.png"),
            ("closeup_left", "reef_closeup_left.png"),
            ("closeup_right", "reef_closeup_right.png"),
        ):
            scene.camera = cams[cam_key]
            out_p = os.path.join(common.RENDERS_DIR, fname)
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            print(f"[assemble_and_render] Rendered {out_p}")

        # Export clean reef-only GLB
        export_reef_glb(os.path.join(common.EXPORTS_DIR, "reef_structure.glb"))


if __name__ == "__main__":
    main()
