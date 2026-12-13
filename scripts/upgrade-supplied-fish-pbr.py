"""Non-destructive GLB PBR texture upgrade for supplied fish models.

Run with Blender's bundled Python (which includes numpy):
  /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/upgrade-supplied-fish-pbr.py

Preserves exact mesh geometry, vertex order, rigs, skins, bounds, and animations while:
1. Adding 512x512 velvety Zebrasoma Normal + ORM maps to `src/rendering/proof/candidate-real-tang.glb`
2. Upgrading `clownfish-copy.glb` Normal + ORM maps for velvety wet anemone-mucus skin
3. Gently upgrading `zebrasoma_desjardinii-copy.glb` and `overrides/blue-tang.glb` ORM roughness
   from uniform ~0.36-0.37 to organic mucus-mottled 0.42-0.54 (keeping glossy eyes and existing normals intact).
"""
from __future__ import annotations

import json
import math
import struct
import tempfile
import zlib
from pathlib import Path

import bpy
import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[1]


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag)
    crc = zlib.crc32(data, crc) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def _encode_png_rgb(topdown_rgb: np.ndarray) -> bytes:
    h, w, _ = topdown_rgb.shape
    rgb = np.clip(np.round(topdown_rgb[:, :, :3] * 255.0), 0, 255).astype(np.uint8)
    sub = np.empty_like(rgb)
    sub[:, 0, :] = rgb[:, 0, :]
    sub[:, 1:, :] = (rgb[:, 1:, :].astype(np.int16) - rgb[:, :-1, :].astype(np.int16)) & 0xFF
    rows = np.concatenate([np.ones((h, 1), dtype=np.uint8), sub.reshape(h, w * 3)], axis=1)
    idat = zlib.compress(rows.tobytes(), level=9)
    ihdr = struct.pack(">2I5B", w, h, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", idat) + _png_chunk(b"IEND", b"")


def _decode_png_via_blender(png_bytes: bytes) -> np.ndarray:
    """Decode PNG bytes into top-down `(H, W, 4)` float32 in `[0, 1]` using Blender's image loader."""
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
        tf.write(png_bytes)
        tmp_path = Path(tf.name)
    try:
        img = bpy.data.images.load(str(tmp_path), check_existing=False)
        try:
            w, h = int(img.size[0]), int(img.size[1])
            arr = np.flipud(np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)).copy()
            return arr
        finally:
            bpy.data.images.remove(img, do_unlink=True)
    finally:
        tmp_path.unlink(missing_ok=True)


def _hash2(ix: np.ndarray, iy: np.ndarray, seed: int = 0) -> np.ndarray:
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + int(seed) * 1442695041) & 0x7FFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0x7FFFFFFF
    n = n ^ (n >> 16)
    return (n & 0xFFFF).astype(np.float32) / 65535.0


def _value_noise(x: np.ndarray, y: np.ndarray, seed: int = 0) -> np.ndarray:
    ix = np.floor(x).astype(np.int32)
    iy = np.floor(y).astype(np.int32)
    fx = x - ix
    fy = y - iy
    ux = fx * fx * (3.0 - 2.0 * fx)
    uy = fy * fy * (3.0 - 2.0 * fy)
    a = _hash2(ix, iy, seed)
    b = _hash2(ix + 1, iy, seed)
    c = _hash2(ix, iy + 1, seed)
    d = _hash2(ix + 1, iy + 1, seed)
    return a * (1.0 - ux) * (1.0 - uy) + b * ux * (1.0 - uy) + c * (1.0 - ux) * uy + d * ux * uy


def _fbm(x: np.ndarray, y: np.ndarray, octaves: int = 3, seed: int = 0) -> np.ndarray:
    val = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    freq = 1.0
    norm = 0.0
    for oct_i in range(octaves):
        val += amp * _value_noise(x * freq, y * freq, seed + oct_i * 37)
        norm += amp
        amp *= 0.5
        freq *= 2.04
    return val / max(1e-6, norm)


def _read_glb(path: Path) -> tuple[dict, bytes]:
    raw = path.read_bytes()
    magic, version, _total_len = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF" or version != 2:
        raise RuntimeError(f"Not a GLB v2 file: {path}")
    jlen, jtype = struct.unpack_from("<II", raw, 12)
    assert jtype == 0x4E4F534A
    doc = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
    bin_header = 20 + jlen
    blen, btype = struct.unpack_from("<II", raw, bin_header)
    assert btype == 0x004E4942
    bin_bytes = raw[bin_header + 8 : bin_header + 8 + blen]
    return doc, bin_bytes


def _write_glb(path: Path, doc: dict, bin_chunks: list[bytes]) -> None:
    buf = bytearray()
    for bv_idx, chunk in enumerate(bin_chunks):
        while len(buf) % 4 != 0:
            buf.append(0)
        doc["bufferViews"][bv_idx]["byteOffset"] = len(buf)
        doc["bufferViews"][bv_idx]["byteLength"] = len(chunk)
        buf.extend(chunk)
    while len(buf) % 4 != 0:
        buf.append(0)
    doc["buffers"][0]["byteLength"] = len(buf)

    jbytes = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    while len(jbytes) % 4 != 0:
        jbytes += b" "
    total_len = 12 + 8 + len(jbytes) + 8 + len(buf)
    header = struct.pack("<4sII", b"glTF", 2, total_len)
    out = header + struct.pack("<II", len(jbytes), 0x4E4F534A) + jbytes + struct.pack("<II", len(buf), 0x004E4942) + bytes(buf)
    path.write_bytes(out)


def _extract_buffer_views(doc: dict, bin_bytes: bytes) -> list[bytes]:
    chunks = []
    for bv in doc["bufferViews"]:
        off = bv.get("byteOffset", 0)
        length = bv["byteLength"]
        chunks.append(bin_bytes[off : off + length])
    return chunks


def _upgrade_yellow_tang_candidate(path: Path) -> None:
    """Add matched 512x512 velvety Zebrasoma Normal + ORM maps to candidate-real-tang.glb."""
    doc, bin_bytes = _read_glb(path)
    chunks = _extract_buffer_views(doc, bin_bytes)
    mat = doc["materials"][0]

    base_img_idx = doc["textures"][mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]
    base_bv_idx = doc["images"][base_img_idx]["bufferView"]
    base_rgba = _decode_png_via_blender(chunks[base_bv_idx])

    # Downsample baseColor cleanly 1024 -> 256 by 4x4 box average to derive compact PBR maps (~150 KB total)
    h0, w0, _ = base_rgba.shape
    res = 256
    step_y = max(1, h0 // res)
    step_x = max(1, w0 // res)
    small = base_rgba[: res * step_y, : res * step_x, :3].reshape(res, step_y, res, step_x, 3).mean(axis=(1, 3))

    xs = (np.arange(res, dtype=np.float32) + 0.5) / res
    ys = (np.arange(res, dtype=np.float32) + 0.5) / res
    u, v = np.meshgrid(xs, ys)

    luma = 0.299 * small[:, :, 0] + 0.587 * small[:, :, 1] + 0.114 * small[:, :, 2]
    mx = np.max(small, axis=2)
    mn = np.min(small, axis=2)
    sat = (mx - mn) / np.maximum(mx, 1e-4)

    # Dark low-saturation pupil/iris pixels in the yellow tang atlas -> ultra-glossy eye cornea!
    eye_mask = np.clip((0.26 - luma) / 0.14, 0.0, 1.0) * np.clip((0.45 - sat) / 0.25, 0.0, 1.0)
    # Pale/translucent yellow fin edges vs deep saturated yellow body flank
    fin_hint = np.clip((luma - 0.58) / 0.25, 0.0, 1.0) * (1.0 - eye_mask)

    # Fine velvety Zebrasoma micro-scales + organic dermal mucus grain + subtle radial fin rays
    mucus_low = _fbm(u * 16.0, v * 16.0, octaves=3, seed=409)
    mucus_fine = _fbm(u * 76.0, v * 76.0, octaves=2, seed=433)
    row_f = v * 110.0
    row_i = np.floor(row_f)
    col_f = u * 130.0 + 0.5 * (row_i.astype(np.int32) & 1)
    fu = col_f - np.floor(col_f)
    fv = row_f - row_i
    arc_d = np.hypot((fu - 0.55) * 1.15, (fv - 0.50) * 1.35)
    micro_scale = np.clip(1.0 - np.square(np.clip(arc_d / 0.62, 0.0, 1.0)), 0.0, 1.0) ** 0.8
    fin_rays = 0.5 + 0.5 * np.sin((u * 90.0 + v * 125.0) * math.pi)

    height = (
        (1.0 - eye_mask) * (0.28 * micro_scale * (1.0 - 0.5 * fin_hint) + 0.22 * fin_rays * fin_hint + 0.14 * (mucus_fine - 0.5))
        + 0.35 * eye_mask
    )
    dh_du = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5
    dh_dv = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5
    n_strength = 2.6
    nx = -dh_du * n_strength
    ny = dh_dv * n_strength
    nz = np.ones_like(nx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz)
    norm_rgb = np.stack([nx / nlen * 0.5 + 0.5, ny / nlen * 0.5 + 0.5, nz / nlen * 0.5 + 0.5], axis=-1)

    ao = np.clip(0.95 - 0.06 * (1.0 - micro_scale) * (1.0 - eye_mask) + 0.05 * eye_mask, 0.82, 1.0)
    rough = (
        0.46
        + 0.12 * fin_hint
        + (mucus_low - 0.5) * 0.13
        + (mucus_fine - 0.5) * 0.05
        - 0.04 * micro_scale
    )
    rough = np.clip(rough * (1.0 - eye_mask) + 0.035 * eye_mask, 0.03, 0.80)
    orm_rgb = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)

    norm_png = _encode_png_rgb(norm_rgb)
    orm_png = _encode_png_rgb(orm_rgb)

    # Reuse existing normal/orm textures if script is re-run, otherwise append cleanly
    sampler_idx = doc["textures"][0].get("sampler", 0) if doc.get("textures") else None
    if "normalTexture" in mat and "metallicRoughnessTexture" in mat["pbrMetallicRoughness"]:
        norm_img_i = doc["textures"][mat["normalTexture"]["index"]]["source"]
        orm_img_i = doc["textures"][mat["pbrMetallicRoughness"]["metallicRoughnessTexture"]["index"]]["source"]
        chunks[doc["images"][norm_img_i]["bufferView"]] = norm_png
        chunks[doc["images"][orm_img_i]["bufferView"]] = orm_png
    else:
        bv_norm = len(chunks)
        chunks.append(norm_png)
        doc["bufferViews"].append({"buffer": 0, "byteOffset": 0, "byteLength": len(norm_png)})
        bv_orm = len(chunks)
        chunks.append(orm_png)
        doc["bufferViews"].append({"buffer": 0, "byteOffset": 0, "byteLength": len(orm_png)})

        img_norm = len(doc["images"])
        doc["images"].append({"bufferView": bv_norm, "mimeType": "image/png", "name": "YellowTang_Normal"})
        img_orm = len(doc["images"])
        doc["images"].append({"bufferView": bv_orm, "mimeType": "image/png", "name": "YellowTang_ORM"})

        tex_norm = len(doc["textures"])
        t_norm = {"source": img_norm}
        if sampler_idx is not None:
            t_norm["sampler"] = sampler_idx
        doc["textures"].append(t_norm)

        tex_orm = len(doc["textures"])
        t_orm = {"source": img_orm}
        if sampler_idx is not None:
            t_orm["sampler"] = sampler_idx
        doc["textures"].append(t_orm)

        mat["normalTexture"] = {"index": tex_norm, "scale": 0.72}
        mat["pbrMetallicRoughness"]["metallicRoughnessTexture"] = {"index": tex_orm}
        mat["pbrMetallicRoughness"]["roughnessFactor"] = 1.0
        mat["pbrMetallicRoughness"]["metallicFactor"] = 0.0
        mat["occlusionTexture"] = {"index": tex_orm, "strength": 1.0}

    _write_glb(path, doc, chunks)
    print(f"UPGRADED_YELLOW_TANG {path.name}: {path.stat().st_size} bytes (norm={len(norm_png)}B, orm={len(orm_png)}B)")


def _upgrade_existing_orm_and_normal(
    path: Path,
    seed: int,
    target_rough_base: float,
    mottle_amp: float,
    boost_normal: bool = False,
    normal_scale: float = 0.75,
) -> None:
    """Upgrade ORM roughness to organic wet mucus (preserving glossy eyes < 0.12) & optionally boost normal."""
    doc, bin_bytes = _read_glb(path)
    chunks = _extract_buffer_views(doc, bin_bytes)
    mat = doc["materials"][0]

    orm_tex_idx = mat["pbrMetallicRoughness"]["metallicRoughnessTexture"]["index"]
    orm_img_idx = doc["textures"][orm_tex_idx]["source"]
    orm_bv_idx = doc["images"][orm_img_idx]["bufferView"]
    orm_rgba = _decode_png_via_blender(chunks[orm_bv_idx])
    h, w, _ = orm_rgba.shape

    xs = (np.arange(w, dtype=np.float32) + 0.5) / w
    ys = (np.arange(h, dtype=np.float32) + 0.5) / h
    u, v = np.meshgrid(xs, ys)

    ao = orm_rgba[:, :, 0]
    old_r = orm_rgba[:, :, 1]
    eye_mask = np.clip((0.14 - old_r) / 0.08, 0.0, 1.0)

    mucus_low = _fbm(u * 15.0, v * 15.0, octaves=3, seed=seed)
    mucus_fine = _fbm(u * 72.0, v * 72.0, octaves=2, seed=seed + 53)
    # Compute relative offset against body median so repeated runs stay idempotent at target_rough_base
    body_vals = old_r[eye_mask < 0.1]
    body_med = float(np.median(body_vals)) if body_vals.size > 0 else 0.36
    rel_delta = np.clip(old_r - body_med, -0.05, 0.22)
    new_r = (
        target_rough_base
        + rel_delta * 0.65
        + (mucus_low - 0.5) * mottle_amp
        + (mucus_fine - 0.5) * (mottle_amp * 0.35)
    )
    new_r = np.clip(new_r * (1.0 - eye_mask) + np.minimum(old_r, 0.04) * eye_mask, 0.03, 0.82)
    # Quantize ORM softly to 64 levels so PNG zlib compresses cleanly without visible banding
    new_r = np.round(new_r * 64.0) / 64.0
    new_orm = np.stack([ao, new_r, np.zeros_like(ao)], axis=-1)
    chunks[orm_bv_idx] = _encode_png_rgb(new_orm)

    if boost_normal and "normalTexture" in mat:
        norm_tex_idx = mat["normalTexture"]["index"]
        norm_img_idx = doc["textures"][norm_tex_idx]["source"]
        norm_bv_idx = doc["images"][norm_img_idx]["bufferView"]
        norm_rgba = _decode_png_via_blender(chunks[norm_bv_idx])
        nh, nw, _ = norm_rgba.shape
        nxs = (np.arange(nw, dtype=np.float32) + 0.5) / nw
        nys = (np.arange(nh, dtype=np.float32) + 0.5) / nh
        nu, nv = np.meshgrid(nxs, nys)
        # Blend subtle velvety micro-scale / mucus dermal relief into existing tangent-space normal
        row_f = nv * 92.0
        row_i = np.floor(row_f)
        col_f = nu * 116.0 + 0.5 * (row_i.astype(np.int32) & 1)
        fu = col_f - np.floor(col_f)
        fv = row_f - row_i
        arc_d = np.hypot((fu - 0.55) * 1.15, (fv - 0.50) * 1.35)
        micro_h = (
            np.clip(1.0 - np.square(np.clip(arc_d / 0.62, 0.0, 1.0)), 0.0, 1.0) ** 0.78 * 0.22
            + (_fbm(nu * 68.0, nv * 68.0, octaves=2, seed=seed + 97) - 0.5) * 0.16
        ) * (1.0 - eye_mask)
        dh_du = (np.roll(micro_h, -1, axis=1) - np.roll(micro_h, 1, axis=1)) * 0.5
        dh_dv = (np.roll(micro_h, -1, axis=0) - np.roll(micro_h, 1, axis=0)) * 0.5
        ox = (norm_rgba[:, :, 0] - 0.5) * 2.0 - dh_du * 2.2
        oy = (norm_rgba[:, :, 1] - 0.5) * 2.0 + dh_dv * 2.2
        oz = np.maximum(0.25, (norm_rgba[:, :, 2] - 0.5) * 2.0)
        nlen = np.sqrt(ox * ox + oy * oy + oz * oz)
        blended_norm = np.stack([ox / nlen * 0.5 + 0.5, oy / nlen * 0.5 + 0.5, oz / nlen * 0.5 + 0.5], axis=-1)
        chunks[norm_bv_idx] = _encode_png_rgb(blended_norm)
        mat["normalTexture"]["scale"] = normal_scale

    _write_glb(path, doc, chunks)
    print(f"UPGRADED_FISH_PBR {path.name}: {path.stat().st_size} bytes (mean_rough={new_r.mean():.2f})")


def main() -> None:
    _upgrade_yellow_tang_candidate(REPO_ROOT / "src/rendering/proof/candidate-real-tang.glb")
    _upgrade_existing_orm_and_normal(
        REPO_ROOT / "src/rendering/assets/fish/download_testing_copies/clownfish-copy.glb",
        seed=503,
        target_rough_base=0.45,
        mottle_amp=0.14,
        boost_normal=True,
        normal_scale=0.80,
    )
    _upgrade_existing_orm_and_normal(
        REPO_ROOT / "src/rendering/assets/fish/download_testing_copies/zebrasoma_desjardinii-copy.glb",
        seed=607,
        target_rough_base=0.47,
        mottle_amp=0.12,
        boost_normal=False,
    )
    _upgrade_existing_orm_and_normal(
        REPO_ROOT / "src/rendering/assets/splat-fish/overrides/blue-tang.glb",
        seed=709,
        target_rough_base=0.47,
        mottle_amp=0.12,
        boost_normal=False,
    )


if __name__ == "__main__":
    main()
