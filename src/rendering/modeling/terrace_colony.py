"""Original AQ-122 colony masters. Run a build_reef_* entry point in Blender."""
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory
import os

import bpy
import numpy as np
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / 'assets/splat-fish'


def pigment(kind, u, v):
    """Periodic tissue field, with warped, jittered corallites and individual septa."""
    def bell(x):
        return np.exp(-x*x)

    def mix(a, b, t):
        return a + (b-a)*np.clip(t, 0, 1)[..., None]

    def cells(n):
        # Periodic across the longitudinal seam, including the jitter.
        x, y = u*n + .19*vein, v*n*(2.5 if kind == 'brush' else .50) + .16*cloud
        d = np.full_like(x, 4)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                a, b = np.floor(x)+i, np.floor(y)+j
                h = (a % n)*23.75+b*81.49
                dx = x-a-.5-.31*np.sin(h)
                dy = y-b-.5-.33*np.cos(h*6.17)
                r = dx*dx+dy*dy
                angle = np.where(r < d, np.arctan2(dy, dx), 0 if i == j == -1 else angle)
                d = np.minimum(r, d)
        return np.sqrt(d), angle

    a = tau*u
    cloud = np.sin(7*a+15*v+np.sin(3*a-11*v))*.64 + np.cos(13*a-37*v)*.36
    vein = np.sin(19*a+43*v+cloud*3)*.64+np.cos(43*a-89*v)*.36
    granule = np.sin(127*a+421*v+vein*3)*np.cos(215*a-313*v+cloud*5)
    grain = np.sin(573*a+1082*v+granule*4)*np.sin(392*a-1267*v+5*vein)
    fleck = .45*cloud+.29*vein+.19*granule+.16*grain
    if kind == 'candy':
        lines = np.cos(37*a+2*np.sin(9*a)+1.3*vein+4*v)
        stria = (.5+.5*lines)**4
        lip = bell((v-.68-.021*vein)/.14)
        pupil = bell((v-1)/.069)
        rgb = mix(np.array([52, 35, 65]), np.array([55, 192, 157]), lip+.18*cloud)
        rgb = mix(rgb, np.array([205, 255, 161]), lip*stria*.88 + bell((v-.83)/.055)*.8)
        rgb = mix(rgb, np.array([255, 134, 58]), (v-.86)*23)
        rgb = mix(rgb, np.array([65, 19, 55]), pupil)
        height = .13*lines*lip+.09*vein+.14*stria+.04*grain
    else:
        d, angle = cells(dict(scroll=64, chalice=24, brush=14)[kind])
        rays = np.cos(angle*12+vein)
        ring, pit = bell((d-.21)/.068), bell(d/.112)
        height = ring*(.26+.055*rays)-.22*pit+.07*vein+.057*granule+.03*grain
        if kind == 'chalice':
            folds = np.cos(45*d+vein+granule)
            rgb = mix(np.array([32, 31, 96]), np.array([52, 190, 203]), .46+fleck+.17*folds)
            rgb = mix(rgb, np.array([222, 74, 100]), bell(d/.241)*1.6)
            rgb = mix(rgb, np.array([255, 180, 69]), ring*(.77+.23*rays))
            rgb = mix(rgb, np.array([74, 11, 51]), pit)
            rgb = mix(rgb, np.array([125, 254, 182]), bell((v-.28+.018*vein)/.033))
            height += .072*folds
        elif kind == 'scroll':
            rgb = mix(np.array([144, 49, 23]), np.array([255, 166, 53]),
                      .56+.29*cloud+.25*vein+.28*ring-.64*pit)
            rgb = mix(rgb, np.array([255, 232, 143]), bell((v-.28+.011*vein)/.053))
        else:
            rgb = mix(np.array([45, 75, 41]), np.array([168, 213, 68]), v+.19*fleck+.56*ring-.94*pit)
            rgb = mix(rgb, np.array([238, 253, 170]), (v-.78+.04*vein)*3.5)
        rgb *= (.67+.33*np.clip(v/.27, 0, 1))[..., None]
    return rgb*(1+.24*fleck+.064*grain)[..., None], height


def tissue(kind, temp):
    width, height = 4096, 2048
    u = np.arange(width, dtype='f')[None, :]/width
    maps = np.empty((2, height, width, 4), dtype='f')
    maps[:, :, :, 3] = 1
    relief = np.empty((height, width), dtype='f')
    for row in range(0, height, 128):
        v = np.arange(row, row+128, dtype='f')[:, None]/height
        rgb, relief[row:row+128] = pigment(kind, u, v)
        maps[0, row:row+128, :, :3] = np.clip(rgb/255, 0, 1)
    dy, dx = np.gradient(relief)
    normal = np.stack((-3.4*dx, -3.4*dy, np.ones_like(dx)), axis=2)
    maps[1, :, :, :3] = .5+.5*normal/np.linalg.norm(normal, axis=2, keepdims=True)
    mat = bpy.data.materials.new('Living tissue · '+kind)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .40 if kind == 'candy' else .58
    for index, name in enumerate(('Pigment', 'Microrelief')):
        # Write encoded pigment directly, then load it with the sRGB transfer function.
        path = str(Path(temp)/(kind+'-'+name+'.png'))
        buf = bpy.data.images.new(name, width, height, alpha=False, is_data=True)
        buf.pixels.foreach_set(maps[index].ravel())
        buf.filepath_raw, buf.file_format = path, 'PNG'
        buf.save()
        bpy.data.images.remove(buf)
        img = bpy.data.images.load(path)
        img.colorspace_settings.name = 'Non-Color' if index else 'sRGB'
        img.pack()
        img.filepath = '//'+Path(path).name
        tex = nodes.new('ShaderNodeTexImage')
        tex.location, tex.image = (-720, 320-index*390), img
        if index:
            bump = nodes.new('ShaderNodeNormalMap')
            bump.location = (-390, -100)
            link(tex.outputs[0], bump.inputs['Color'])
            link(bump.outputs[0], bsdf.inputs['Normal'])
        else:
            link(tex.outputs[0], bsdf.inputs['Base Color'])
    return mat


class Colony:
    def __init__(self):
        self.verts, self.faces, self.uvs, self.masks = [], [], [], []
        self.rng = Random(122)

    def sweep(self, profile, segments, surface):
        # Shared seam vertices retain smooth normals. UV wraps per face corner.
        offset = self.rng.randrange(10)/10
        for i, (r, z, v) in enumerate(profile):
            start = len(self.verts)
            for j in range(segments):
                a = tau*j/segments
                p = surface(r, z, a)
                self.verts.append(p)
                self.masks.append((0, round(v**3, 3), offset, round(.49+.51*min(v*2.5, 1), 3)))
                if i:
                    k, m = start+j, start+(j+1) % segments
                    self.faces.append((k-segments, m-segments, m, k))
                    s, t, b = offset+j/segments, offset+(j+1)/segments, profile[i-1][2]
                    self.uvs.extend(((s, b), (t, b), (t, v), (s, v)))
            if i == 0:
                self.faces.append(tuple(reversed(range(start, start+segments))))
                self.uvs.extend([(.5, v)]*segments)
        self.faces.append(tuple(range(start, start+segments)))
        self.uvs.extend([(.5, v)]*segments)

    def stem(self, base, tip, radius, profile, segments=18):
        direction = Vector(tip)-Vector(base)
        frame = direction.to_track_quat('Z', 'Y')
        phase = self.rng.random()*tau

        def surface(r, z, a):
            width = radius*r*(1+.062*sin(5*a+phase+4*z)+.045*cos(3*a-6*z))
            return Vector(base)+direction*z + frame @ Vector((
                width*cos(a)+radius*.34*sin(z*pi+phase)*sin(z*pi),
                width*sin(a)+radius*.23*sin(z*tau), 0))
        self.sweep(profile, segments, surface)

    def plates(self, chalice):
        # Each fluted leaf curls around a shared encrusting foot.
        self.stem((0, 0, -.063), (0, 0, .058 if chalice else .158), .033,
                  [(1.22, 0, .01), (1.18, .31, .06), (.75, .79, .1), (.35, 1, .18)])
        whorls = [(-.039, .02, .215, .012, .4), (.121, .025, .137, .037, 2.5),
                  (-.105, .041, .113, .063, 4.6)] if chalice else [
            (-.026, -.016, .231, .007, 1.1), (.035, -.080, .154, .052, 3.86), (.108, .054, .145, .053, 2.9),
            (-.103, .024, .152, .080, 4.2), (.017, -.012, .166, .113, 5.5),
            (-.015, .022, .106, .155, 2.7)]
        for x, y, radius, h, phase in whorls:
            if h > .025:
                self.stem((0, 0, .002), (x, y, h-.002), .022,
                          [(.92, 0, .03), (.76, .63, .09), (1.27, 1, .17)])
            def surface(r, z, a):
                ripple = sin(5*a+phase)+.51*cos(9*a-2*phase)+.21*sin(17*a+phase)
                w = r*radius*(1+.087*r*ripple+.105*sin(3*a-phase))
                cup = (.19 if chalice else .36)*r*r+.102*r*sin(a+phase)
                billow = r**2*(.118*ripple+.029*cos(14*a+phase)+.017*sin(26*a))
                return (x+w*cos(a), y+.83*w*sin(a), h+radius*(cup+billow)+z)
            profile = [(.045, -.009, .01), (.30, -.009, .06), (.65, -.008, .14),
                       (.90, -.006, .22), (.989, -.004, .26), (1, -.002, .28)]
            profile.extend((r, 0, .30+.69*(1-r)) for r in [.995]+[i/22 for i in range(21, 0, -1)])
            self.sweep(profile, 144, surface)

    def candy(self):
        # Fleshy, septate cups along a branching skeleton. Variable eccentricity
        # and a shallow medial cleft suggest heads at different stages of division.
        for i in range(22):
            a, d = i*2.39996, .043*i**.5
            x, y = d*cos(a), .82*d*sin(a)
            z = .17-.068*(d/.20)**2+self.rng.uniform(-.012, .012)
            radius = self.rng.uniform(.039, .053)
            phase = self.rng.random()*tau
            split = .17 if i % 4 == 1 else .045
            direction = Vector((x*2.9, y*2.9, 1)).normalized()
            frame = direction.to_track_quat('Z', 'Y')
            pivot = Vector((x, y, z))
            self.stem((x*.1, y*.1, -.045), pivot, radius*.53,
                      [(.74, 0, .02), (.6, .43, .11), (.81, .88, .27), (1, 1, .36)])
            def surface(r, h, theta):
                fold = cos(2*theta+phase)
                rib = sin(23*theta+.75*sin(6*theta+phase))
                w = r*radius*(1+split*fold+.065*sin(5*theta+phase)+.027*rib)
                return pivot+frame @ Vector((w*cos(theta), w*sin(theta),
                                            radius*(h+.066*r*fold+.05*r*rib)))
            self.sweep([(.39,-.48,.18),(.58,-.33,.31),(.93,-.04,.45),(1,.26,.54),
                        (.96,.51,.61),(.82,.65,.68),(.68,.66,.73),(.55,.54,.78),
                        (.41,.39,.82),(.31,.35,.86),(.25,.43,.89),(.16,.45,.92),
                        (.095,.34,.96),(.046,.22,.993)], 92, surface)

    def brush(self):
        profile = [(1.28,0,.01),(1.05,.17,.16),(.92,.45,.4),(.86,.69,.59),
                   (.77,.84,.76),(.65,.94,.84),(.47,.98,.89),(.32,1,.94),
                   (.22,1,.96),(.14,.978,.69),(.08,.964,.38)]
        for i in range(26):
            a, d = i*2.39996, .039*i**.5
            x, y = d*cos(a), .78*d*sin(a)
            base = Vector((.19*x, .19*y, -.046))
            top = Vector((x, y, self.rng.uniform(.211,.346)-d*.53))
            width = self.rng.uniform(.011,.018)
            self.stem(base, top, width, profile, 21)
            for j in range(self.rng.randrange(10, 17)):
                t = .26+j*.046
                p = base.lerp(top, t)
                b = j*2.39996+a
                span = self.rng.uniform(.018,.054)*(1.18-t*.65)
                tip = p+Vector((span*cos(b),span*sin(b),span*self.rng.uniform(.84,1.76)))
                self.stem(p, tip, width*self.rng.uniform(.39,.73), profile, 11)


def studio(obj, kind):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 2400, 1800
    world = bpy.data.worlds.new('Reef shade')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (.006, .019, .048, 1)
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world = world
    center = Vector((0, 0, .139 if kind == 'brush' else .091))

    def place(data, position):
        item = bpy.data.objects.new(data.name, data)
        scene.collection.objects.link(item)
        item.location = position
        item.rotation_euler = (center-item.location).to_track_quat('-Z', 'Y').to_euler()
        return item

    for name, p, power, color in [
        ('Surface', (-.42,-.34,.83), 16, (1,.93,.81)),
        ('Blue rim', (.1,.44,.58), 18, (.48,.76,1)),
        ('Bounce', (.58,-.36,.27), 7, (.68,.84,1))]:
        light = bpy.data.lights.new(name, 'AREA')
        light.energy, light.size, light.color = power*.55, .38, color
        place(light, p)
    cam = bpy.data.cameras.new('Colony portrait')
    cam.type, cam.ortho_scale = 'ORTHO', .662
    scene.camera = place(cam, (.18, -1, .53 if kind == 'brush' else 1.23))
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def build(slug, kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    colony = Colony()
    if kind in ('scroll', 'chalice'):
        colony.plates(kind == 'chalice')
    else:
        getattr(colony, kind)()
    mesh = bpy.data.meshes.new(slug)
    mesh.from_pydata(colony.verts, [], colony.faces)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth', [True]*len(mesh.polygons))
    mesh.uv_layers.new(name='Tissue').data.foreach_set('uv', np.asarray(colony.uvs, 'f').ravel())
    masks = mesh.color_attributes.new(name='Growth', type='FLOAT_COLOR', domain='POINT')
    masks.data.foreach_set('color', np.asarray(colony.masks, 'f').ravel())
    obj = bpy.data.objects.new(slug, mesh)
    bpy.context.collection.objects.link(obj)
    with TemporaryDirectory() as temp:
        mesh.materials.append(tissue(kind, temp))
    smooth = obj.modifiers.new('Macro refinement', 'SUBSURF')
    smooth.levels, smooth.render_levels = 1, 2
    studio(obj, kind)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'blend'/(slug+'.blend')), compress=False)
    bpy.ops.export_scene.gltf(filepath=str(OUT/'overrides'/(slug+'.glb')), use_selection=True,
                              export_apply=False, export_format='GLB', export_vertex_color='ACTIVE',
                              export_active_vertex_color_when_no_material=True)
    if os.environ.get('CORAL_PREVIEW'):
        scene = bpy.context.scene
        scene.cycles.samples = 16
        scene.render.resolution_percentage = 75
        scene.render.filepath = str(Path(os.environ['CORAL_PREVIEW'])/(kind+'.png'))
        bpy.ops.render.render(write_still=True)
