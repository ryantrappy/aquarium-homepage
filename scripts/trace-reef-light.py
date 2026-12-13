# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy==2.5.5", "embreex==4.4.0.post1"]
# ///
"""Offline, view-independent light probes for the assembled aquarium reef."""
import gzip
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
out = Path('src/rendering/assets/reef-fresh/visibility.bin')
out.write_bytes(gzip.compress(values.tobytes(), mtime=0))
print(out, out.stat().st_size)
