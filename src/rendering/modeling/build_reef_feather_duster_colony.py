"""Original $0 Blender 5.2.3 LTS Builder: Rock-Crevice Feather Duster Worm Colony (`reef-feather-duster-colony`).

Species inspiration: Hawaiian Feather Duster Worm (Sabellastarte spectabilis).
Packed native `.blend` + dual-primitive static GLB:
  - Primitive 0 (`coral-soft`): 3 ultra-fine tapered multi-whorl radiolar feather crowns (COLOR_0 R=flex 0..1, G=tip highlight, B=crown slot [0.16, 0.50, 0.84], A=contact AO)
  - Primitive 1 (`coral-rigid`): porous coralline limestone crevice pad + 3 sand-encrusted ringed parchment tubes (COLOR_0 R=0)
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
ID = "reef-feather-duster-colony"
OUT = ROOT / "src/rendering/assets/splat-fish"
EVIDENCE_RENDER = ROOT / "docs/asset-evidence/aq196/cycles-feather-duster.jpg"


def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for datablock in (
        bpy.data.meshes,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.textures,
        bpy.data.lights,
        bpy.data.cameras,
        bpy.data.worlds,
    ):
        for item in list(datablock):
            datablock.remove(item)


clear_scene()
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.device = "CPU"
scene.cycles.seed = 196
scene.render.threads_mode = "FIXED"
scene.render.threads = 4

verts: list[tuple[float, float, float]] = []
faces: list[tuple[int, ...]] = []
face_uvs: list[list[tuple[float, float]]] = []
masks: list[tuple[float, float, float, float]] = []
materials: list[int] = []


def add_vert(p: Vector, mask: tuple[float, float, float, float]) -> int:
    verts.append((float(p.x), float(p.y), float(p.z)))
    masks.append(tuple(max(0.0, min(1.0, float(c))) for c in mask))
    return len(verts) - 1


def add_face(indices: tuple[int, ...], uv: list[tuple[float, float]], mat_id: int) -> None:
    faces.append(indices)
    face_uvs.append(uv)
    materials.append(mat_id)


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / max(1e-6, b - a)))
    return t * t * (3.0 - 2.0 * t)


def fbm2(u: float, v: float) -> float:
    val = 0.0
    amp = 0.5
    freq = 6.0
    for k in range(4):
        val += amp * (0.5 + 0.5 * math.sin(u * freq + 1.7 * math.cos(v * freq * 1.13 + k * 2.1)) * math.cos(v * freq * 0.91 - u * freq * 0.47 + k))
        freq *= 2.08
        amp *= 0.52
    return val / 0.96


def ortho_basis(axis: Vector) -> tuple[Vector, Vector, Vector]:
    t = axis.normalized()
    ref = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.85 else Vector((1.0, 0.0, 0.0))
    n = (ref - t * ref.dot(t)).normalized()
    b = t.cross(n).normalized()
    return n, b, t


def add_coralline_base() -> None:
    """Closed, craggy porous coralline rock collar anchoring the 3 parchment tubes cleanly."""
    rings = 8
    sides = 28
    ring_verts: list[list[int]] = []
    for r in range(rings):
        v = r / rings
        # Outer rim at r=0 (z=0), rising smoothly toward center crown
        rad = 0.078 * (1.0 - v ** 1.15)
        z_base = 0.028 * math.sin(v * math.pi * 0.5)
        row: list[int] = []
        for s in range(sides):
            phi = 2.0 * math.pi * s / sides
            lobe = 1.0 + 0.14 * math.cos(3.0 * phi + 0.5) + 0.09 * math.sin(5.0 * phi - 0.8) + 0.05 * math.cos(7.0 * phi)
            crag = 0.0055 * (fbm2(math.cos(phi) * (1.0 - v), math.sin(phi) * (1.0 - v)) - 0.5) * math.sin(v * math.pi)
            x = rad * lobe * math.cos(phi)
            y = rad * lobe * 0.88 * math.sin(phi)
            z = max(0.0, z_base + crag) if r > 0 else 0.0
            ao = 0.18 + 0.82 * smoothstep(0.0, 0.72, v)
            row.append(add_vert(Vector((x, y, z)), (0.0, 0.06, 0.20, ao)))
        ring_verts.append(row)

    apex = add_vert(Vector((0.0, 0.0, 0.029)), (0.0, 0.06, 0.20, 0.92))
    for r in range(rings - 1):
        for s in range(sides):
            sn = (s + 1) % sides
            u0, u1 = s / sides, (s + 1) / sides
            v0, v1 = (r / rings) * 0.34, ((r + 1) / rings) * 0.34
            add_face(
                (ring_verts[r][s], ring_verts[r][sn], ring_verts[r + 1][sn], ring_verts[r + 1][s]),
                [(u0, v0), (u1, v0), (u1, v1), (u0, v1)],
                1,
            )
    for s in range(sides):
        sn = (s + 1) % sides
        u0, u1 = s / sides, (s + 1) / sides
        add_face(
            (ring_verts[-1][s], ring_verts[-1][sn], apex),
            [(u0, 0.34), (u1, 0.34), (0.5 * (u0 + u1), 0.35)],
            1,
        )


def add_parchment_tube(
    base_pt: Vector,
    tip_pt: Vector,
    bend_vec: Vector,
    base_r: float,
    tip_r: float,
    phase: float,
) -> tuple[Vector, Vector]:
    """Curved ringed leathery calcareous parchment tube with recessed dark inner cavity."""
    segs = 16
    sides = 18
    pts: list[Vector] = []
    for k in range(segs + 1):
        t = k / segs
        p = base_pt.lerp(tip_pt, t) + bend_vec * math.sin(t * math.pi)
        pts.append(p)

    rings: list[list[int]] = []
    for k in range(segs + 1):
        t = k / segs
        tang = (pts[min(segs, k + 1)] - pts[max(0, k - 1)]).normalized()
        n, b, _ = ortho_basis(tang)
        ring_mod = 1.0 + 0.055 * math.sin(t * math.pi * 15.0) + 0.025 * math.cos(t * math.pi * 27.0)
        rad = (base_r + (tip_r - base_r) * (t ** 0.72)) * ring_mod
        ao = 0.24 + 0.76 * smoothstep(0.04, 0.85, t)
        row: list[int] = []
        for s in range(sides):
            phi = 2.0 * math.pi * s / sides
            p = pts[k] + (math.cos(phi) * n + math.sin(phi) * b) * rad
            row.append(add_vert(p, (0.0, 0.12 * t, phase, ao)))
        rings.append(row)

    for k in range(segs):
        v0 = 0.38 + 0.56 * (k / segs)
        v1 = 0.38 + 0.56 * ((k + 1) / segs)
        for s in range(sides):
            sn = (s + 1) % sides
            u0, u1 = s / sides, (s + 1) / sides
            add_face(
                (rings[k][s], rings[k][sn], rings[k + 1][sn], rings[k + 1][s]),
                [(u0, v0), (u1, v0), (u1, v1), (u0, v1)],
                1,
            )

    tip_axis = (pts[-1] - pts[-2]).normalized()
    n, b, _ = ortho_basis(tip_axis)
    inner_lip: list[int] = []
    throat_pt = pts[-1] - tip_axis * 0.022
    throat_center = add_vert(throat_pt, (0.0, 0.0, phase, 0.04))
    for s in range(sides):
        phi = 2.0 * math.pi * s / sides
        p = pts[-1] - tip_axis * 0.003 + (math.cos(phi) * n + math.sin(phi) * b) * (tip_r * 0.74)
        inner_lip.append(add_vert(p, (0.0, 0.02, phase, 0.14)))
    for s in range(sides):
        sn = (s + 1) % sides
        u0, u1 = s / sides, (s + 1) / sides
        add_face(
            (rings[-1][s], rings[-1][sn], inner_lip[sn], inner_lip[s]),
            [(u0, 0.94), (u1, 0.94), (u1, 0.97), (u0, 0.97)],
            1,
        )
        add_face(
            (inner_lip[s], inner_lip[sn], throat_center),
            [(u0, 0.98), (u1, 0.98), (0.5, 0.995)],
            1,
        )
    return pts[-1], tip_axis


def add_feather_crown(
    rim_pt: Vector,
    axis: Vector,
    crown_radius: float,
    crown_height: float,
    crown_slot_b: float,
    hue_shift_u: float,
) -> None:
    """Delicate multi-whorl tapered silky radiolar feather plume (72 slender pointed radioles)."""
    n, b, t = ortho_basis(axis)
    whorls = [
        # (count, radius_scale, height_scale, arch_curl, width_max, phase_offset)
        (42, 1.02, 0.94, 0.48, 0.0038, 0.0),
        (28, 0.62, 1.16, 0.28, 0.0030, 0.14),
    ]
    segs = 8

    for count, r_scale, h_scale, curl_amt, w_max, phi_off in whorls:
        for i in range(count):
            frac = i / count
            phi = 2.0 * math.pi * frac + phi_off + 0.08 * math.sin(i * 3.1 + crown_slot_b * 17.0)
            rad_dir = math.cos(phi) * n + math.sin(phi) * b
            tan_dir = -math.sin(phi) * n + math.cos(phi) * b

            var = 0.88 + 0.22 * (0.5 + 0.5 * math.sin(i * 5.7 + crown_slot_b * 19.0))
            r_max = crown_radius * r_scale * var
            h_max = crown_height * h_scale * var

            left_v: list[int] = []
            top_v: list[int] = []
            right_v: list[int] = []
            bot_v: list[int] = []

            for k in range(segs):
                s = k / segs
                # Graceful Sabellastarte trumpet flare with delicate curling plume ends
                r_dist = 0.0045 + r_max * (s ** 0.82) * (1.0 + 0.10 * math.sin(s * math.pi))
                z_dist = h_max * (s * (1.20 - 0.36 * (s ** 1.55))) - curl_amt * h_max * (s ** 3.0)
                swirl = 0.016 * r_max * math.sin(s * math.pi * 1.1)
                center = rim_pt + t * z_dist + rad_dir * r_dist + tan_dir * swirl

                # Tapered feather profile: narrow stem -> full plumed mid-vane -> fine pointed tip
                env = math.sin(s * math.pi * 0.88 + 0.10) * ((1.0 - s) ** 0.42)
                pinnule_scallop = 0.86 + 0.14 * math.sin(s * 24.0)
                half_w = w_max * max(0.18, env) * pinnule_scallop
                thick = max(0.00035, half_w * 0.24)
                flex = 0.0 if k == 0 else (s ** 1.35)
                tip = smoothstep(0.10, 0.96, s)
                ao = 0.28 + 0.72 * smoothstep(0.0, 0.62, s)
                mask = (flex, tip, crown_slot_b, ao)
                left_v.append(add_vert(center - tan_dir * half_w, mask))
                top_v.append(add_vert(center + t * thick, mask))
                right_v.append(add_vert(center + tan_dir * half_w, mask))
                bot_v.append(add_vert(center - t * thick, mask))

            # Pointed delicate tip vertex (100% manifold diamond-section feather plume)
            r_tip = 0.0045 + r_max * 1.02
            z_tip = h_max * 0.84 - curl_amt * h_max
            tip_pt = rim_pt + t * z_tip + rad_dir * r_tip
            tip_v = add_vert(tip_pt, (1.0, 1.0, crown_slot_b, 1.0))

            u0 = hue_shift_u + 0.02
            um = hue_shift_u + 0.15
            u1 = hue_shift_u + 0.28
            for k in range(segs - 1):
                v0 = k / segs
                v1 = (k + 1) / segs
                # 4-sided diamond micro-feather shell (zero duplicate faces, closed 3D silhouette)
                add_face((left_v[k], top_v[k], top_v[k + 1], left_v[k + 1]), [(u0, v0), (um, v0), (um, v1), (u0, v1)], 0)
                add_face((top_v[k], right_v[k], right_v[k + 1], top_v[k + 1]), [(um, v0), (u1, v0), (u1, v1), (um, v1)], 0)
                add_face((right_v[k], bot_v[k], bot_v[k + 1], right_v[k + 1]), [(u1, v0), (um, v0), (um, v1), (u1, v1)], 0)
                add_face((bot_v[k], left_v[k], left_v[k + 1], bot_v[k + 1]), [(um, v0), (u0, v0), (u0, v1), (um, v1)], 0)
            v_last = (segs - 1) / segs
            add_face((left_v[-1], top_v[-1], tip_v), [(u0, v_last), (um, v_last), (um, 1.0)], 0)
            add_face((top_v[-1], right_v[-1], tip_v), [(um, v_last), (u1, v_last), (um, 1.0)], 0)
            add_face((right_v[-1], bot_v[-1], tip_v), [(u1, v_last), (um, v_last), (um, 1.0)], 0)
            add_face((bot_v[-1], left_v[-1], tip_v), [(um, v_last), (u0, v_last), (um, 1.0)], 0)


add_coralline_base()

WORM_SPECS = [
    (Vector((-0.020, -0.008, 0.015)), Vector((-0.044, -0.024, 0.112)), Vector((-0.010, -0.006, 0.007)), 0.0125, 0.0104, 0.078, 0.056, 0.16, 0.02),
    (Vector((0.024, -0.004, 0.014)), Vector((0.050, -0.018, 0.094)), Vector((0.012, -0.005, 0.006)), 0.0115, 0.0096, 0.068, 0.048, 0.50, 0.35),
    (Vector((0.002, 0.022, 0.014)), Vector((0.008, 0.040, 0.078)), Vector((0.004, 0.009, 0.005)), 0.0104, 0.0088, 0.058, 0.042, 0.84, 0.68),
]

for base_pt, tip_pt, bend_vec, base_r, tip_r, cr, ch, slot_b, hue_u in WORM_SPECS:
    rim_pt, rim_axis = add_parchment_tube(base_pt, tip_pt, bend_vec, base_r, tip_r, slot_b)
    add_feather_crown(rim_pt, rim_axis, cr, ch, slot_b, hue_u)

mesh = bpy.data.meshes.new("FeatherDusterColonyMesh")
mesh.from_pydata(verts, [], faces)
uv_layer = mesh.uv_layers.new(name="UVMap")
color_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")

for poly, uvs, mat_id in zip(mesh.polygons, face_uvs, materials):
    poly.material_index = mat_id
    poly.use_smooth = True
    for loop_idx, uv in zip(poly.loop_indices, uvs):
        uv_layer.data[loop_idx].uv = uv
        v_idx = mesh.loops[loop_idx].vertex_index
        color_attr.data[loop_idx].color = masks[v_idx]

mesh.color_attributes.active_color = color_attr
mesh.color_attributes.render_color_index = 0

obj = bpy.data.objects.new("FeatherDusterColony", mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)

image_dir = OUT / "blend" / f"{ID}-textures"
image_dir.mkdir(parents=True, exist_ok=True)


def make_image(name: str, size: int, fn, non_color: bool):
    im = bpy.data.images.new(name, width=size, height=size, alpha=False)
    im.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    pixels = [0.0] * (size * size * 4)
    for y in range(size):
        v = y / (size - 1)
        for x in range(size):
            u = x / (size - 1)
            r, g, b = fn(u, v)
            idx = (y * size + x) * 4
            pixels[idx] = max(0.0, min(1.0, r))
            pixels[idx + 1] = max(0.0, min(1.0, g))
            pixels[idx + 2] = max(0.0, min(1.0, b))
            pixels[idx + 3] = 1.0
    im.pixels.foreach_set(pixels)
    im.filepath_raw = str(image_dir / f"{name}.png")
    im.file_format = "PNG"
    im.save()
    im.pack()
    return im


def crown_albedo(u: float, v: float):
    """Natural Sabellastarte banded radiolar plumes: alternating warm cream-ivory, deep mahogany,
    and burnt-terracotta concentric rings with delicate feather pinnule barbs."""
    local_u = (u % 0.33) / 0.33
    rachis = math.exp(-((local_u - 0.5) / 0.11) ** 2)
    # Fine angled feather barbs radiating from central rachis
    barb_phase = v * 145.0 - abs(local_u - 0.5) * 18.0
    pinnule = 0.5 + 0.5 * math.sin(barb_phase)
    # Concentric alternating pigment rings across crown radius
    band = 0.5 + 0.5 * math.cos(v * math.pi * 7.5 - 0.4)
    sub_band = 0.5 + 0.5 * math.sin(v * math.pi * 19.0)

    if u < 0.33:
        # Classic Hawaiian Feather Duster: cream-ivory & rich espresso-mahogany rings
        c_dark = (0.28, 0.11, 0.08)
        c_light = (0.94, 0.86, 0.72)
        c_tip = (0.96, 0.78, 0.50)
    elif u < 0.66:
        # Coral-rust & warm cream banded Hawaiian variant
        c_dark = (0.48, 0.14, 0.09)
        c_light = (0.95, 0.87, 0.75)
        c_tip = (0.96, 0.62, 0.34)
    else:
        # Golden-amber & deep plum-umber ringed plume
        c_dark = (0.24, 0.12, 0.16)
        c_light = (0.92, 0.78, 0.48)
        c_tip = (0.97, 0.88, 0.62)

    mix_b = smoothstep(0.24, 0.76, 0.78 * band + 0.22 * sub_band)
    col = [c_dark[i] * (1.0 - mix_b) + c_light[i] * mix_b for i in range(3)]
    tip_t = smoothstep(0.74, 0.98, v)
    col = [col[i] * (1.0 - 0.38 * tip_t) + c_tip[i] * (0.38 * tip_t) for i in range(3)]
    mod = 0.84 + 0.22 * pinnule
    col = [col[i] * mod * (0.94 + 0.12 * rachis) for i in range(3)]
    return tuple(col)


def tube_albedo(u: float, v: float):
    """Porous mottled coralline limestone collar (v < 0.36) + fine sand-encrusted ringed parchment tubes."""
    n1 = fbm2(u * 2.4, v * 2.8)
    n2 = fbm2(u * 7.5 + 3.1, v * 7.5 - 1.4)
    if v < 0.36:
        # Weathered reef limestone with plum-violet coralline patches & dark pores
        pore = smoothstep(0.32, 0.52, n2)
        rock = (0.22 + 0.14 * n1, 0.20 + 0.11 * n1, 0.25 + 0.14 * n1)
        cor = smoothstep(0.48, 0.72, n1)
        c_plum = (0.34, 0.17, 0.36)
        col = [rock[i] * (1.0 - 0.55 * cor) + c_plum[i] * (0.55 * cor) for i in range(3)]
        return tuple(col[i] * (0.58 + 0.42 * pore) for i in range(3))
    if v > 0.95:
        return (0.03, 0.025, 0.035)
    ring = 0.5 + 0.5 * math.sin((v - 0.36) * 92.0 + 1.4 * n1)
    sand = 0.85 + 0.30 * n2
    base_col = (
        (0.42 + 0.15 * ring) * sand,
        (0.36 + 0.12 * ring) * sand,
        (0.28 + 0.09 * ring) * sand,
    )
    cor = 1.0 - smoothstep(0.36, 0.58, v)
    return (
        base_col[0] * (1.0 - 0.42 * cor) + 0.29 * 0.42 * cor,
        base_col[1] * (1.0 - 0.42 * cor) + 0.17 * 0.42 * cor,
        base_col[2] * (1.0 - 0.42 * cor) + 0.32 * 0.42 * cor,
    )


def normal_fn(u: float, v: float, is_crown: bool):
    if is_crown:
        local_u = (u % 0.33) / 0.33
        nx = 0.20 * math.sin(v * 145.0 - abs(local_u - 0.5) * 18.0)
        ny = 0.12 * math.cos(local_u * math.pi * 2.0)
    else:
        nx = 0.16 * (fbm2(u * 8.0 + 0.02, v * 8.0) - fbm2(u * 8.0 - 0.02, v * 8.0)) * 5.0
        ny = 0.22 * math.cos(v * 92.0) + 0.14 * (fbm2(u * 8.0, v * 8.0 + 0.02) - fbm2(u * 8.0, v * 8.0 - 0.02)) * 5.0
    n = Vector((nx, ny, 1.0)).normalized()
    return tuple(0.5 + 0.5 * c for c in n)


for label, mat_id, size in [("crown", 0, 512), ("tube", 1, 256)]:
    base = make_image(f"{label}-albedo", size, crown_albedo if mat_id == 0 else tube_albedo, False)
    nrm = make_image(f"{label}-normal", size, lambda u, v, c=(mat_id == 0): normal_fn(u, v, c), True)
    rough = make_image(
        f"{label}-roughness",
        size,
        lambda u, v, mid=mat_id: (((0.54 if mid == 0 else 0.88) + 0.07 * (fbm2(u * 6.0, v * 6.0) - 0.5)),) * 3,
        True,
    )
    mat = bpy.data.materials.new("FeatherDuster_" + label.title())
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Metallic"].default_value = 0.0

    tex = nodes.new("ShaderNodeTexImage")
    tex.image = base
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    rtex = nodes.new("ShaderNodeTexImage")
    rtex.image = rough
    links.new(rtex.outputs["Color"], bsdf.inputs["Roughness"])

    ntex = nodes.new("ShaderNodeTexImage")
    ntex.image = nrm
    nm = nodes.new("ShaderNodeNormalMap")
    links.new(ntex.outputs["Color"], nm.inputs["Color"])
    links.new(nm.outputs[0], bsdf.inputs["Normal"])

    mat["reefPrimitive"] = {
        "id": "feather_duster_crowns" if mat_id == 0 else "feather_duster_tubes",
        "role": "coral-soft" if mat_id == 0 else "coral-rigid",
        "maskSchema": "coral-raw-masks-v1",
    }
    mesh.materials.append(mat)

obj["authoring_notes"] = (
    "Original $0 three-crown Sabellastarte rock-crevice feather duster worm colony (AQ-196): "
    "porous coralline limestone pad, 3 sand-encrusted ringed parchment tubes (coral-rigid, R=0), "
    "and 3 silky 70-radiole pointed-plume branchial crowns (coral-soft, R=flex 0..1, G=tip, B=crown slot [0.16, 0.50, 0.84], A=AO)."
)

triangulate = obj.modifiers.new("Stable_Export_Triangles", "TRIANGULATE")
bpy.ops.object.modifier_apply(modifier=triangulate.name)
mesh = obj.data
if mesh.validate(verbose=True):
    raise RuntimeError("Feather duster colony mesh validation failed")
mesh.calc_loop_triangles()
triangles = len(mesh.loop_triangles)
if triangles > 29500:
    raise RuntimeError(f"Triangle count {triangles} exceeds budget 29500")

blend = OUT / "blend" / f"{ID}.blend"
blend.parent.mkdir(parents=True, exist_ok=True)
override = OUT / "overrides" / f"{ID}.glb"
override.parent.mkdir(parents=True, exist_ok=True)

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=False)
bpy.ops.export_scene.gltf(
    filepath=str(override),
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_extras=True,
    export_animations=False,
    export_tangents=True,
    export_vertex_color="ACTIVE",
    export_active_vertex_color_when_no_material=True,
)

world = bpy.data.worlds.new("ReviewWorld")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.04, 0.09, 0.16, 1.0)
bg.inputs[1].default_value = 0.85

for lname, pos, energy, size in [
    ("Key", (0.18, -0.36, 0.44), 5.0, 0.28),
    ("Fill", (-0.30, -0.18, 0.28), 2.2, 0.36),
    ("Rim", (0.04, 0.34, 0.32), 3.4, 0.24),
]:
    light = bpy.data.lights.new(lname, "AREA")
    light.energy = energy
    light.shape = "DISK"
    light.size = size
    lo = bpy.data.objects.new(lname, light)
    bpy.context.collection.objects.link(lo)
    lo.location = pos
    lo.rotation_euler = (Vector((0.0, 0.0, 0.09)) - lo.location).to_track_quat("-Z", "Y").to_euler()

cam_data = bpy.data.cameras.new("ReviewCam")
cam_data.lens = 58.0
cam = bpy.data.objects.new("ReviewCam", cam_data)
bpy.context.collection.objects.link(cam)
cam.location = (0.06, -0.34, 0.22)
cam.rotation_euler = (Vector((0.0, 0.0, 0.09)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
scene.render.resolution_x = 768
scene.render.resolution_y = 512
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 92
EVIDENCE_RENDER.parent.mkdir(parents=True, exist_ok=True)
scene.render.filepath = str(EVIDENCE_RENDER)
bpy.ops.render.render(write_still=True)

print("FEATHER_DUSTER_SAVED_EXPORTED", json.dumps({
    "triangles": triangles,
    "vertices": len(mesh.vertices),
    "dimensions": [round(float(v), 4) for v in obj.dimensions],
}), flush=True)
