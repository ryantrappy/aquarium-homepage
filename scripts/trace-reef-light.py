# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy==2.5.5", "embreex==4.4.0.post1"]
# ///
"""Offline, view-independent light probes for the assembled aquarium reef."""
import gzip
import json
import sys
from pathlib import Path

import numpy as np
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene

root = Path(sys.argv[1])
vertices = np.fromfile(root / 'points', '<f4').reshape(-1, 3)
faces = np.fromfile(root / 'faces', '<i4').reshape(-1, 3)
scene = EmbreeScene()
mesh = TriangleMesh(scene, vertices, faces)
print(len(faces), 'triangles', vertices.min(0), vertices.max(0), flush=True)

# X runs fastest in the 3D texture. Units are unscaled reef-local meters.
dims = np.array([160, 80, 64])
low = np.array([-2.5, -.125, -1.])
extent = dims / 32
xyz = np.indices(tuple(dims[::-1]), dtype='f')[::-1].reshape(3, -1).T
origins = np.ascontiguousarray(low + (xyz + .5) / 32, 'f')
light = np.zeros((len(origins), 3), dtype='f')
weights = np.zeros(3)
key = np.array([.083, .981, .173])
# Separate short-range contact, diffuse sky and directional fixture visibility.
for i in range(36):
    up = (i + .5) / 36
    angle = i * np.pi * (3 - np.sqrt(5))
    r = np.sqrt(1 - up * up)
    direction = np.array([r * np.cos(angle), up, r * np.sin(angle)], 'f')
    distances = scene.run(origins, np.broadcast_to(direction, origins.shape).copy(), query='DISTANCE')
    w = np.array([1, up, max(0, direction @ key) ** 6])
    weights += w
    light += np.clip(distances[:, None] / [.10, 1.3, .65], 0, 1) * w
values = np.rint(255 * light / weights).astype('u1')
print('Visibility percentiles', np.percentile(values, [1, 20, 90], axis=0))
out = Path(sys.argv[2])


# WebGPU also samples a short-range field. RGB is occluded solid angle
# weighted by colony pigment. Alpha measures the proximity of limestone,
# including where an overlying polyp would obscure it from a sky probe.
def contact_field(surfaces):
    # Relative diffuse reflectances for the mounted display varieties.
    def pigment(surface):
        name = surface['id']
        if surface['role'] in ('rock', 'rubble') or 'tridacna' in name:
            return (0, 0, 0)
        if 'acanthastrea' in name or 'anemone' in name:
            return (1, .15, .09)
        if 'echinophyllia' in name:
            return (.09, .52, 1)
        if any(t in name for t in ('green', 'torch', 'citrine')):
            return (.23, 1, .19)
        if 'caulastraea' in name or 'hammer' in name:
            return (.13, 1, .75)
        if 'turbinaria' in name or 'montipora' in name:
            return (1, .57, .16)
        if 'zoanthids' in name:
            return (1, .54, .34)
        return (.74, .32, 1)

    counts = [s['triangles'] for s in surfaces]
    if sum(counts) != len(faces):
        raise ValueError('Expected a surface for each triangle in the assembled reef')
    colors = np.repeat(np.array([pigment(s) for s in surfaces], 'f'), counts, axis=0)
    stone = np.repeat([s['role'] == 'rock' for s in surfaces], counts)
    rock = EmbreeScene()
    rock_mesh = TriangleMesh(rock, vertices, faces[stone])
    field = np.zeros((len(origins), 4), 'f')
    nearest = np.full(len(origins), .09, 'f')
    samples = 32
    for i in range(samples):
        y = 2 * (i + .5) / samples - 1
        angle = i * np.pi * (3 - np.sqrt(5))
        r = np.sqrt(1 - y*y)
        rays = np.broadcast_to(np.array([r*np.cos(angle), y, r*np.sin(angle)], 'f'), origins.shape).copy()
        # Test the complete reef first. Stone between the probe and a
        # colony blocks its return light, even across the thin cave wall.
        hit = scene.run(origins, rays, output=1)
        close = (hit['primID'] >= 0) & (hit['tfar'] < .195)
        weight = (1 - hit['tfar'][close] / .195) ** 2
        field[close, :3] += colors[hit['primID'][close]] * weight[:, None]
        nearest = np.minimum(nearest, rock.run(origins, rays, query='DISTANCE'))
    field[:, :3] *= 2.0 / samples
    field[:, 3] = 1 - nearest / .09
    return np.rint(255 * np.clip(field, 0, 1)).astype('u1')


payload = values.tobytes()
surfaces = root / 'surfaces.json'
if surfaces.exists():
    payload += contact_field(json.loads(surfaces.read_text())).tobytes()
out.write_bytes(gzip.compress(payload, mtime=0))
print(out, out.stat().st_size)
