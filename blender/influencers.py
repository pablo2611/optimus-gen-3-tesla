"""Influencers: avatares de Microsoft Rocketbox (MIT) con más detalle que los peatones, que sostienen un teléfono.
El cuerpo sigue un clip de la biblioteca; los brazos se resuelven con cinemática inversa hasta el teléfono.
Uso: blender -b -P blender/influencers.py -- <activos> <salida> <índice> <avatar> <clip> <gesto> [foto]"""
import bpy, sys, math, json, glob
from mathutils import Vector, Matrix
ENT, SAL, IDX, AV, CLIP, GESTO, *VER = sys.argv[sys.argv.index('--') + 1:]; IDX = int(IDX); COL, TOPE, CUADROS, PASO = 4, 5200, 8, 15
fem = AV.startswith('Female'); g = 'f' if fem else 'm'
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
def imp(f): a = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f); return [o for o in bpy.data.objects if o not in a]
c = imp(glob.glob(f'{ENT}/{AV}/*.fbx')[0]); arm = next(o for o in c if o.type == 'ARMATURE'); o = next(o for o in c if o.type == 'MESH'); arm.animation_data_clear()
k = next(x for x in imp(f'{ENT}/anim/{g}_{CLIP}.fbx') if x.type == 'ARMATURE'); ini, fin = k.animation_data.action.frame_range
me = o.data; t = sum(len(p.vertices) - 2 for p in me.polygons); bpy.context.view_layer.objects.active = o; o.select_set(True)
d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, TOPE / t); d.use_collapse_triangulate = True; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d'); me = o.data; bpy.ops.object.shade_smooth()
# Casilla de 1024×1536: cuerpo abajo, cabeza y pelo encima
uvl = me.uv_layers[0].data; tx, ty = IDX % COL, IDX // COL; W, H = COL * 1024, 2 * 1536
def lugar(mat, u):
    n = me.materials[mat].name.lower(); x, y = u.x % 1 if abs(u.x - .5) > .501 else u.x, u.y % 1 if abs(u.y - .5) > .501 else u.y
    q = (0, 0, 1024, 1024) if 'body' in n else (0, 1024, 512, 512) if 'head' in n else (512, 1024, 512, 512)
    return ((tx * 1024 + q[0] + 1 + x * (q[2] - 2)) / W, 1 - ((ty * 1536 + q[1] + 1 + (1 - y) * (q[3] - 2)) / H))
me.calc_loop_triangles(); V = {}; orden = []; I = []; esq = []
for tr in me.loop_triangles:
    for l in tr.loops:
        v = me.loops[l].vertex_index; u = lugar(tr.material_index, uvl[l].uv); q = (v, round(u[0], 5), round(u[1], 5))
        if q not in V: V[q] = len(orden); orden.append((v, u)); esq.append([])
        esq[V[q]].append(l)
        I.append(V[q])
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
    s.frame_set(int(ini + (fin - ini) * .30) + i * PASO); copia(); sonrie(); h = cab('Bip01 Head'); ojos = h + Vector((0, -.09, .075)); q = math.sin(i / (CUADROS - 1) * math.pi); X = Vector
    if GESTO == 'vertical': TEL = telefono(ojos + X((0, -.34, -.06 + .012 * q)), X((0, 1, .05)), X((0, 0, 1))); agarra('R', TEL, .078); agarra('L', TEL, .078)
    elif GESTO == 'una': TEL = telefono(ojos + X((-.06 + .01 * q, -.35, -.03)), X((.06, 1, .03)), X((.05, 0, 1))); agarra('R', TEL, .078)
    elif GESTO == 'apaisado': TEL = telefono(ojos + X((0, -.34, -.03 + .012 * q)), X((0, 1, .04)), X((1, 0, 0))); hor()
    elif GESTO == 'alto': TEL = telefono(ojos + X((0, -.30, .27 + .02 * q)), X((0, 1, -.42)), X((0, 0, 1))); agarra('R', TEL, .078); agarra('L', TEL, .078)
    elif GESTO == 'selfi': e = ojos + X((-.20, -.37, .07 + .01 * q)); TEL = telefono(e, ojos - e, X((0, 0, 1))); agarra('R', TEL, .078)
    elif GESTO == 'texto':
        m = cab('Bip01 R Hand'); f = cab('Bip01 R Finger2') - m; t0 = cab('Bip01 R Finger1') - cab('Bip01 R Finger4'); n = t0.cross(f).normalized(); TEL = telefono(m + f.normalized() * .105 + n * .036, n, f)
    elif GESTO == 'tripode': TEL = None
def hor():
    # Apaisado: las manos toman los extremos del lado largo.
    G = TEL @ Matrix.Rotation(-math.pi / 2, 4, 'Z'); agarra('R', G, .150, -.005, f=(.30, .82, -.42)); agarra('L', G, .150, -.005, f=(.30, .82, -.42))
FP, FN, TT = [], [], []
for i in range(CUADROS):
    posa(i); dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); m = ev.to_mesh(); M = ev.matrix_world; R = M.to_3x3().inverted().transposed(); w = [M @ v.co for v in m.vertices]; nn = [(R @ sum((m.corner_normals[l].vector for l in q), Vector())).normalized() for q in esq]   # normales suaves del avatar original
    if i == 0: pel = cab('Bip01 Pelvis'); off = Vector((pel.x, pel.y, min(v.z for v in w)))
    FP.append([w[v] - off for v, _ in orden]); FN.append(nn); ev.to_mesh_clear()
    if TEL: G = Matrix.Translation(-off) @ TEL; TT.append([round(x, 4) for c in range(4) for x in (G[0][c], G[2][c], -G[1][c])])  # columnas x, y, z y posición, con y hacia arriba
n = len(orden)
def oct(v): d = abs(v.x) + abs(v.y) + abs(v.z) or 1; x, y = v.x / d, v.y / d; (x, y) = (x, y) if v.z >= 0 else ((1 - abs(y)) * (1 if x >= 0 else -1), (1 - abs(x)) * (1 if y >= 0 else -1)); return round((x * .5 + .5) * 255) | round((y * .5 + .5) * 255) << 8
q = lambda v, lo, hi: max(0, min(4095, round((v - lo) / (hi - lo) * 4095))); sec = []; previo = [0] * (n * 4)
for fp, fn in zip(FP, FN):
    ac = []
    for v, m in zip(fp, fn): ac += [q(v.x, -1.25, 1.25), q(v.z, 0, 2.5), q(-v.y, -1.25, 1.25), oct(Vector((m.x, m.z, -m.y)))]
    d = [(x - y) & 65535 for x, y in zip(ac, previo)]; d = [x for c in range(4) for x in d[c::4]]; sec.append(bytes(x & 255 for x in d) + bytes(x >> 8 for x in d)); previo = ac
open(f'{SAL}/i{IDX:02d}.bin', 'wb').write(b''.join(sec)); json.dump(dict(n=n, i=I, uv=[round(x, 5) for _, u in orden for x in u], tel=TT, av=AV, gesto=GESTO), open(f'{SAL}/i{IDX:02d}.json', 'w'))
print('INFLUENCER', IDX, AV, GESTO, 'v', n, 'tris', len(I) // 3)
if VER:
    if TEL: bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object; b.matrix_world = TEL @ Matrix.Diagonal((.0715, .1496, .008, 1)); b.color = (.05, .05, .9, 1)
    r = s.render; r.engine = 'BLENDER_WORKBENCH'; r.resolution_x = 420; r.resolution_y = 560; s.display.shading.light = 'STUDIO'; s.display.shading.color_type = 'TEXTURE'; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 55; h = cab('Bip01 Head')
    for t, d in (('a', Vector((1.0, -1.7, .2))), ('b', Vector((-1.5, .8, .3)))): cen = h + Vector((0, -.15, -.15)); cam.location = cen + d; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); r.filepath = f'{VER[0]}/i{IDX}_{t}.png'; bpy.ops.render.render(write_still=True)
