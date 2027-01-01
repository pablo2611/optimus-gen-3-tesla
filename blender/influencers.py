"""Influencers: avatares de Microsoft Rocketbox (MIT) con su malla completa, que sostienen un teléfono.
El cuerpo sigue un clip de la biblioteca; los brazos se resuelven con cinemática inversa hasta el teléfono y los ojos lo miran.
Cada persona sale como un GLB con esqueleto, así el navegador puede hacerla parpadear.
Uso: blender -b -P blender/influencers.py -- <activos> <salida de GLB> <índice> <avatar> <clip> <gesto> <datos de textura>"""
import bpy, bmesh, sys, os, math, json, glob
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
ENT, SAL, IDX, AV, CLIP, GESTO, DAT = sys.argv[sys.argv.index('--') + 1:]; IDX = int(IDX); CUADROS, PASO = 16, 10
fem = AV.startswith('Female'); g = 'f' if fem else 'm'
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
def imp(f): a = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f); return [o for o in bpy.data.objects if o not in a]
c = imp(glob.glob(f'{ENT}/{AV}/*.fbx')[0]); arm = next(o for o in c if o.type == 'ARMATURE'); o = next(o for o in c if o.type == 'MESH'); arm.animation_data_clear()
k = next(x for x in imp(f'{ENT}/anim/{g}_{CLIP}.fbx') if x.type == 'ARMATURE'); ini, fin = k.animation_data.action.frame_range
me = o.data; bpy.context.view_layer.objects.active = o; o.select_set(True)
# La cabeza y las manos llevan el doble de malla: de cerca no se ven aristas.
mano_ = {g.index for g in o.vertex_groups if 'Finger' in g.name or g.name.endswith('Hand')}; enm = {v.index for v in me.vertices if sum(w.weight for w in v.groups if w.group in mano_) > .5}
bm = bmesh.new(); bm.from_mesh(me); tipo = [m.name.lower() for m in me.materials]; car = [f for f in bm.faces if 'head' in tipo[f.material_index] or ('body' in tipo[f.material_index] and all(v.index in enm for v in f.verts))]
bmesh.ops.subdivide_edges(bm, edges=list({e for f in car for e in f.edges}), cuts=1, use_grid_fill=True, smooth=1.0, use_smooth_even=True); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
for f in bm.faces: f.smooth = True
bm.to_mesh(me); bm.free()
if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
# Cada persona tiene su hoja de 1536×2560: cuerpo arriba; cabeza y mechones abajo.
uvl = me.uv_layers[0].data; W, H = 1536, 2560; ojo = {o.vertex_groups[f'Bip01 {x}Eye'].index for x in 'RL'}; UO = []
for p in me.polygons:
    n = tipo[p.material_index]; q = (0, 0, 1536, 1536) if 'body' in n else (0, 1536, 1024, 1024) if 'head' in n else (1024, 1536, 512, 1024)
    for l in p.loop_indices:
        u = uvl[l].uv; x, y = u.x % 1 if abs(u.x - .5) > .501 else u.x, u.y % 1 if abs(u.y - .5) > .501 else u.y; X, Y = q[0] + 2 + x * (q[2] - 4), q[1] + 2 + (1 - y) * (q[3] - 4); uvl[l].uv = (X / W, 1 - Y / H)
        if 'head' in n and sum(w.weight for w in me.vertices[me.loops[l].vertex_index].groups if w.group in ojo) > .9: UO.append((X / W, Y / H))
mecha = [('opacity' in tipo[p.material_index]) for p in me.polygons]; json.dump(dict(av=AV, ojo=[sorted(u[k] for u in UO)[len(UO) // 2] for k in (0, 1)]), open(f'{DAT}/i{IDX}.json', 'w'))
P = arm.pose.bones; AW = arm.matrix_world; cab = lambda n: AW @ P[n].head; act = bpy.context.view_layer.update
def copia():
    for b in arm.data.bones:
        q = k.pose.bones.get(b.name)
        if not q: continue
        ql = k.data.bones[b.name]; L = ql.matrix_local if not ql.parent else ql.parent.matrix_local.inverted() @ ql.matrix_local
        Q = q.matrix if not q.parent else q.parent.matrix.inverted() @ q.matrix; R = b.matrix_local if not b.parent else b.parent.matrix_local.inverted() @ b.matrix_local
        pb = P[b.name]; pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (R.to_3x3().inverted() @ Q.to_3x3()).to_quaternion(); pb.location = R.to_3x3().inverted() @ (Q.translation - L.translation) if not b.parent else (0, 0, 0)
    act()
def gira(n, R):
    """Gira un hueso en el mundo sin moverlo de su articulación."""
    M = AW @ P[n].matrix; h = M.translation.copy(); N = Matrix.Translation(h) @ R.to_4x4() @ Matrix.Translation(-h) @ M; P[n].matrix = AW.inverted() @ N; act()
def base(f, p): f = f.normalized(); p = (p - f * p.dot(f)).normalized(); return Matrix((f, p, f.cross(p))).transposed()
def mano(l, destino, f, palma, polo):
    b = f'Bip01 {l} '; S, E, H_ = cab(b + 'UpperArm'), cab(b + 'Forearm'), cab(b + 'Hand'); a, e = (E - S).length, (H_ - E).length
    D = destino - S; L = min(D.length, (a + e) * .985); D = D.normalized(); x = (a * a - e * e + L * L) / (2 * L); alto = math.sqrt(max(0, a * a - x * x)); p = (polo - D * polo.dot(D)).normalized(); E2 = S + D * x + p * alto; H2 = S + D * L
    gira(b + 'UpperArm', (E - S).rotation_difference(E2 - S).to_matrix()); E, H_ = cab(b + 'Forearm'), cab(b + 'Hand'); gira(b + 'Forearm', (H_ - E).rotation_difference(H2 - E).to_matrix())
    h = cab(b + 'Hand'); f0 = cab(b + 'Finger2') - h; t0 = cab(b + 'Finger1') - cab(b + 'Finger4'); p0 = t0.cross(f0) if l == 'R' else f0.cross(t0)
    gira(b + 'Hand', base(f, palma) @ base(f0, p0).transposed())
def cierra(l, angulos):
    """Dobla los dedos hacia la palma, alrededor del eje que va del índice al meñique."""
    b = f'Bip01 {l} '; eje = (cab(b + 'Finger4') - cab(b + 'Finger1')).normalized(); h = cab(b + 'Hand'); f0 = cab(b + 'Finger2') - h; t0 = -eje; palma = (t0.cross(f0) if l == 'R' else f0.cross(t0)).normalized()
    s1 = 1 if (Matrix.Rotation(.3, 3, eje) @ f0).dot(palma) > 0 else -1
    for d in '1234':
        for j, a in zip(('', '1', '2'), angulos):
            n = f'{b}Finger{d}{j}'
            if n in P: gira(n, Matrix.Rotation(s1 * a, 3, eje))
def sonrie(k=.008):
    """Sube y separa las comisuras; relaja el entrecejo."""
    for n, d in (('RMouthCorner', (-.5, 0, 1)), ('LMouthCorner', (.5, 0, 1)), ('RCheek', (0, 0, .5)), ('LCheek', (0, 0, .5)), ('RInnerEyebrow', (0, 0, .45)), ('LInnerEyebrow', (0, 0, .45)), ('MMiddleEyebrow', (0, 0, .4))):
        if 'Bip01 ' + n in P: M = AW @ P['Bip01 ' + n].matrix; P['Bip01 ' + n].matrix = AW.inverted() @ (Matrix.Translation(Vector(d) * k) @ M)
    act()
TEL = None
def telefono(cen, normal, arriba):
    """Base del teléfono: x a lo ancho, y hacia arriba, z hacia quien mira la pantalla."""
    z = normal.normalized(); y = (arriba - z * arriba.dot(z)).normalized(); return Matrix.Translation(cen) @ Matrix((y.cross(z), y, z)).transposed().to_4x4()
def agarra(l, T, ancho, bajo=-.03, dedos=(.45, .55, .35), f=(.42, .80, -.35), palma=(.72, .05, .62)):
    """Mano `l` por un lado del teléfono: dedos por detrás, pulgar por delante."""
    R = T.to_3x3(); lado = R @ Vector((1, 0, 0)); m = -1 if (cab(f'Bip01 {l} UpperArm') - T.translation).dot(lado) < 0 else 1
    v = lambda q: R @ Vector((-m * q[0], q[1], q[2])); F, N = v(f).normalized(), v(palma).normalized(); borde = T @ Vector((m * ancho / 2, bajo, -.010))
    fuera = Vector((-1 if l == 'R' else 1, 0, 0)); mano(l, borde - F * .088 - N * .024, F, N, Vector((0, .25, -1)) + fuera * .42); cierra(l, dedos)
def posa(i):
    global TEL
    s.frame_set(int(ini + (fin - ini) * .25) + i * PASO); copia(); sonrie(); h = cab('Bip01 Head'); ojos = h + Vector((0, -.09, .075)); q = math.sin(i / (CUADROS - 1) * math.pi); X = Vector
    if GESTO == 'vertical': TEL = telefono(ojos + X((0, -.34, -.06 + .012 * q)), X((0, 1, .05)), X((0, 0, 1))); agarra('R', TEL, .078); agarra('L', TEL, .078)
    elif GESTO == 'una': TEL = telefono(ojos + X((-.06 + .01 * q, -.35, -.03)), X((.06, 1, .03)), X((.05, 0, 1))); agarra('R', TEL, .078)
    elif GESTO == 'apaisado': TEL = telefono(ojos + X((0, -.34, -.03 + .012 * q)), X((0, 1, .04)), X((1, 0, 0))); hor()
    elif GESTO == 'alto': TEL = telefono(ojos + X((0, -.30, .27 + .02 * q)), X((0, 1, -.42)), X((0, 0, 1))); agarra('R', TEL, .078); agarra('L', TEL, .078)
    elif GESTO == 'selfi': e = ojos + X((-.20, -.37, .07 + .01 * q)); TEL = telefono(e, ojos - e, X((0, 0, 1))); agarra('R', TEL, .078)
    elif GESTO == 'texto':
        m = cab('Bip01 R Hand'); f = cab('Bip01 R Finger2') - m; t0 = cab('Bip01 R Finger1') - cab('Bip01 R Finger4'); n = t0.cross(f).normalized(); TEL = telefono(m + f.normalized() * .105 + n * .036, n, f)
    elif GESTO == 'tripode': TEL = None
    mira(TEL.translation if TEL else ojos + X((0, -1, -.05)))
def mira(p):
    for l in 'RL':
        n = f'Bip01 {l}Eye'; M = AW @ P[n].matrix; f = M.to_3x3().col[0].normalized(); gi = f.rotation_difference((p - M.translation).normalized()); e, a = gi.to_axis_angle(); gira(n, Matrix.Rotation(min(a, math.radians(24)), 3, e))
def hor():
    # Apaisado: las manos toman los extremos del lado largo.
    G = TEL @ Matrix.Rotation(-math.pi / 2, 4, 'Z'); agarra('R', G, .150, -.005, f=(.30, .82, -.42)); agarra('L', G, .150, -.005, f=(.30, .82, -.42))
raiz = bpy.data.objects.new('persona', None); s.collection.objects.link(raiz); tel = bpy.data.objects.new('telefono', None); s.collection.objects.link(tel); tel.rotation_mode = 'QUATERNION'
CL = []
for i in range(CUADROS): posa(i); CL.append(({b.name: b.matrix_basis.copy() for b in P}, TEL.copy() if TEL else None))
def pon(i):
    for b in P: b.matrix_basis = CL[i][0][b.name]
    act()
# Oclusión por vértice en la primera postura: cuello, axilas, pliegues y cuencas de los ojos
pon(0); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = ev.to_mesh(); M = ev.matrix_world; R = M.to_3x3().inverted().transposed(); w = [M @ v.co for v in m.vertices]; nn = [(R @ v.normal).normalized() for v in m.vertices]
pel = cab('Bip01 Pelvis'); off = Vector((pel.x, pel.y, min(v.z for v in w))); arbol = BVHTree.FromPolygons(w, [tuple(p.vertices) for p in m.polygons if not mecha[p.index]]); ev.to_mesh_clear()
DIR = []
for i in range(40): r2 = (i + .5) / 40; a = i * 2.39996; DIR.append(Vector((math.sqrt(r2) * math.cos(a), math.sqrt(r2) * math.sin(a), math.sqrt(1 - r2))))
c = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; me.color_attributes.render_color_index = me.color_attributes.active_color_index
for i, (v, n) in enumerate(zip(w, nn)):
    q = Vector((0, 0, 1)).rotation_difference(n); t = 0
    for d in DIR: h = arbol.ray_cast(v + n * .003, q @ d, .45)[3]; t += 1 if h is None else min(1, h / .45) ** .6
    x = max(.12, t / len(DIR)); c.data[i].color = (x, x, x, 1)
for i in range(CUADROS):
    pon(i); s.frame_set(i)
    pon(i)
    for b in P: b.rotation_mode = 'QUATERNION'; b.matrix_basis = CL[i][0][b.name]; b.keyframe_insert('rotation_quaternion', frame=i); b.keyframe_insert('location', frame=i)
    if CL[i][1]: tel.matrix_world = CL[i][1]; tel.keyframe_insert('location', frame=i); tel.keyframe_insert('rotation_quaternion', frame=i)
for x in list(bpy.data.objects):
    if x not in (raiz, arm, o, tel) or (x is tel and not TEL): bpy.data.objects.remove(x)
for x in (arm, *([tel] if TEL else [])): x.parent = raiz
raiz.location = -off; raiz.name = 'persona'; s.frame_start, s.frame_end = 0, CUADROS - 1; s.render.fps = 30; o.name = o.data.name = 'cuerpo'
mt = bpy.data.materials.new('persona'); me.materials.clear(); me.materials.append(mt)
for p in me.polygons: p.material_index = 0
# Versión ligera para el reflejo, los teléfonos y todo lo que esté a más de dos metros y medio
lj = o.copy(); lj.data = o.data.copy(); s.collection.objects.link(lj); lj.name = lj.data.name = 'lejos'; bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = lj; lj.select_set(True)
d = lj.modifiers.new('d', 'DECIMATE'); d.ratio = 5500 / len(lj.data.polygons); bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
f = f'{SAL}/persona{IDX}.glb'; bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='SCENE', export_force_sampling=True, export_optimize_animation_size=True, export_skins=True, export_all_influences=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_normals=True, export_cameras=False, export_lights=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12, export_draco_color_quantization=8, export_draco_generic_quantization=10)
print('INFLUENCER', IDX, AV, GESTO, 'v', len(me.vertices), 'tris', len(me.polygons), os.path.getsize(f) // 1024, 'KB', [round(x, 2) for x in off])
