"""Tráfico: toma modelos públicos (ver docs/FUENTES.md), los orienta, aligera y hornea su pintura en una casilla del atlas.
Uso: blender -b -P blender/trafico.py -- <carpeta con los .glb> <salida> <auto>   ·   sin <auto>, une todo y exporta."""
import bpy, sys, os, math, json
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; ENT, SAL = A[0], A[1]
# giro para que el frente mire a -Y, largo real en metros, triángulos, materiales de pintura
AUTOS = dict(taxi=(0, 5.39, 9000, ['main_frame']), sedan=(90, 4.62, 7000, ['solar_body']), suv=(90, 4.35, 8000, ['dust_body']), camion=(-90, 6.6, 7000, ['body']), ambulancia=(90, 5.7, 8000, ['Body']),
             furgon=(0, 5.9, 8000, ['Carrosserie', 'Carrosserie_5']), bus=(-90, 11.6, 9000, []), patrulla=(None, 5.08, 11000, ['material_']))
L = 768

def clase(n, k, pint):
    m = n.lower()
    if any(x in m for x in ('glass', 'vitre')) and 'rim' not in m: return 'vidrio'
    if 'taxi_sign' in m: return 'rotulo'
    if n in pint or (k == 'patrulla'): return 'pintura'
    if any(x in m for x in ('headlight', 'phare', '_lights', 'lights', 'light')): return 'luz'
    if any(x in m for x in ('tier', 'rezina', 'void', 'black', 'mat', 'wheels')): return 'goma'
    if any(x in m for x in ('chrome', 'metall')): return 'cromo'
    return 'pintura' if k == 'bus' else 'otro'
AMR = dict(vidrio=(0, .05, 1), rotulo=(0, .5, 2), pintura=(0, .36, 3), luz=(0, .18, 1), goma=(0, .85, 0), cromo=(1, .25, 0), otro=(0, .6, 0))

def uno(k):
    giro, largo, tope, pint = AUTOS[k]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{ENT}/{k}.glb'); s = bpy.context.scene
    fuera = ('interior', 'interrieu', 'seat', 'dashboard', 'steering', 'gear', 'doorcard', 'rearview', 'wood', 'suspension', 'transfer', 'engine')
    M = []
    for o in [o for o in s.objects if o.type == 'MESH']:
        n = (o.name + ' ' + ' '.join(m.name for m in o.data.materials if m)).lower()
        if any(f in n for f in fuera): bpy.data.objects.remove(o); continue
        o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix(); M.append(o)
    for o in list(s.objects):
        if o not in M: bpy.data.objects.remove(o)
    for o in M: o.data = o.data.copy() if o.data.users > 1 else o.data
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in M]; bpy.context.view_layer.objects.active = M[0]
    for o in M:
        while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
        o.data.uv_layers[0].name = 'orig'
        for c in list(o.data.color_attributes): o.data.color_attributes.remove(c)
    if len(M) > 1: bpy.ops.object.join()
    o = bpy.context.object; me = o.data; o.name = k; V = [v.co for v in me.vertices]
    if giro is None:  # el escaneo viene en diagonal: se endereza con su eje más largo
        cx = sum(v.x for v in V) / len(V); cy = sum(v.y for v in V) / len(V); xx = sum((v.x - cx) ** 2 for v in V); yy = sum((v.y - cy) ** 2 for v in V); xy = sum((v.x - cx) * (v.y - cy) for v in V); a = .5 * math.atan2(2 * xy, xx - yy)
        if math.cos(a) < 0: a += math.pi
        giro = -90 - math.degrees(a)
    me.transform(Matrix.Rotation(math.radians(giro), 4, 'Z')); q = lambda i: [v.co[i] for v in me.vertices]
    e = largo / (max(q(1)) - min(q(1))); me.transform(Matrix.Scale(e, 4)); me.transform(Matrix.Translation((-(max(q(0)) + min(q(0))) / 2, -(max(q(1)) + min(q(1))) / 2, -min(q(2)))))
    if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0015); bpy.ops.object.mode_set(mode='OBJECT')
    t = sum(len(p.vertices) - 2 for p in me.polygons)
    if t > tope: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tope / t; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    me.uv_layers.new(name='tex'); me.uv_layers.active = me.uv_layers['tex']; me.uv_layers['orig'].active_render = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0022, margin_method='FRACTION', area_weight=.0, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')
    # Color de cada material como emisión, para hornearlo sin luces
    cl = {}; im = bpy.data.images.new('a', L * 2, L * 2); ao = bpy.data.images.new('o', L, L); ao.colorspace_settings.name = 'Non-Color'
    for i, m in enumerate(me.materials):
        cl[i] = clase(m.name, k, pint); m.use_nodes = True; N = m.node_tree; p = next((n for n in N.nodes if n.type == 'BSDF_PRINCIPLED'), None); sal = next(n for n in N.nodes if n.type == 'OUTPUT_MATERIAL'); em = N.nodes.new('ShaderNodeEmission')
        for n in N.nodes:
            if n.type == 'TEX_IMAGE' and not n.inputs[0].is_linked: u = N.nodes.new('ShaderNodeUVMap'); u.uv_map = 'orig'; N.links.new(u.outputs[0], n.inputs[0])
            if n.type == 'UVMAP': n.uv_map = 'orig'
        b = p.inputs['Base Color'] if p else None
        if k == 'bus' and 'metall' in m.name: em.inputs[0].default_value = (.35, .36, .38, 1)
        elif cl[i] == 'vidrio': em.inputs[0].default_value = (.012, .015, .018, 1)
        elif b and b.is_linked: N.links.new(b.links[0].from_socket, em.inputs[0])
        elif not p:  # material sin luz (escaneo): el color sale directo de su imagen
            im0 = next((n for n in N.nodes if n.type == 'TEX_IMAGE'), None)
            if im0: N.links.new(im0.outputs[0], em.inputs[0])
        else: em.inputs[0].default_value = (.82, .82, .82, 1) if cl[i] == 'pintura' and k == 'camion' else b.default_value
        N.links.new(em.outputs[0], sal.inputs[0]); n = N.nodes.new('ShaderNodeTexImage'); n.image = im; n.name = 'DEST'; N.nodes.active = n
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 2; s.render.threads_mode = 'FIXED'; s.render.threads = 4; s.render.bake.margin = 6; s.view_settings.view_transform = 'Standard'
    bpy.ops.object.bake(type='EMIT')
    for m in me.materials: m.node_tree.nodes['DEST'].image = ao
    bpy.ops.mesh.primitive_plane_add(size=30); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    s.world = s.world or bpy.data.worlds.new('w'); s.world.light_settings.distance = 1.2; s.cycles.samples = 24; bpy.ops.object.bake(type='AO')
    for i, f in ((im, 'c'), (ao, 'ao')): i.filepath_raw = f'{SAL}/{k}_{f}.png'; i.file_format = 'PNG'; i.save()
    # Metal, rugosidad y tipo por cara; las luces se encienden según a dónde miran
    mr = me.uv_layers.new(name='mr'); at = me.uv_layers.new(name='at'); co = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); i0 = list(AUTOS).index(k); uv = me.uv_layers['tex']
    for p in me.polygons:
        c = cl[p.material_index]; m, r, t = AMR[c]; z = p.center; col = (1, 1, 1, 1)
        if c == 'luz' and abs(p.normal.y) > .45 and z.z < 1.4: t = 2; col = (1, .93, .80, 1) if p.normal.y < 0 else (1, .05, .03, 1)
        if c == 'rotulo': col = (1, .78, .42, 1)
        for l in p.loop_indices:
            mr.data[l].uv = (m, r); at.data[l].uv = (1, t / 4); co.data[l].color = col; u = uv.data[l].uv; uv.data[l].uv = ((u.x * .996 + .002 + i0 % 4) / 4, (u.y * .996 + .002 + 1 - i0 // 4) / 2)
    me.uv_layers.remove(me.uv_layers['orig']); me.materials.clear(); bpy.data.objects.remove(bpy.data.objects['Plane'])
    # El exportador numera las capas por orden: primero datos, al final la textura
    for n in ('tex',): w = [tuple(x.uv) for x in me.uv_layers[n].data]; me.uv_layers.remove(me.uv_layers[n]); x = me.uv_layers.new(name='tex'); [setattr(x.data[j], 'uv', y) for j, y in enumerate(w)]
    bpy.ops.wm.save_as_mainfile(filepath=f'{SAL}/{k}.blend'); print('AUTO', k, sum(len(p.vertices) - 2 for p in me.polygons), [round(x, 2) for x in o.dimensions], cl)

if len(A) > 2: uno(A[2])
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for k in AUTOS:
        with bpy.data.libraries.load(f'{SAL}/{k}.blend') as (a, b): b.objects = [k]
        bpy.context.scene.collection.objects.link(b.objects[0]); b.objects[0].name = k
    bpy.ops.export_scene.gltf(filepath=f'{SAL}/trafico.glb', export_format='GLB', export_yup=True, export_animations=False, export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=13, export_draco_normal_quantization=9, export_draco_texcoord_quantization=13, export_draco_color_quantization=8)
    print('LISTO', os.path.getsize(f'{SAL}/trafico.glb') // 1024, 'KB')
