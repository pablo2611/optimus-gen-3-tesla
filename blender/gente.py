"""Peatones: toma avatares de Microsoft Rocketbox (licencia MIT), los aligera, los hace caminar y guarda el movimiento.
Uso: blender -b -P blender/gente.py -- <carpeta de activos> <salida> <índice> <avatar>"""
import bpy, sys, math, json, glob
from mathutils import Vector, Matrix
ENT, SAL, IDX, AV = sys.argv[sys.argv.index('--') + 1:][:4]; IDX = int(IDX); COL = 7; TOPE = 2300; PASO, QUIETO = 12, 4
fem = AV.startswith(('Female', 'Business_Female')); g = 'f' if fem else 'm'
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
def imp(f): a = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f); return [o for o in bpy.data.objects if o not in a]
c = imp(glob.glob(f'{ENT}/{AV}/*.fbx')[0]); arm = next(o for o in c if o.type == 'ARMATURE'); mallas = [o for o in c if o.type == 'MESH']; o = mallas[0]
clip = {n: next(x for x in imp(f'{ENT}/anim/{f}.fbx') if x.type == 'ARMATURE') for n, f in (('anda', f'{g}_walk_neutral'), ('quieto', f'{g}_idle_neutral_01'))}
arm.animation_data_clear(); rango = {n: a.animation_data.action.frame_range[:] for n, a in clip.items()}
me = o.data; t = sum(len(p.vertices) - 2 for p in me.polygons); bpy.context.view_layer.objects.active = o; o.select_set(True)
d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, TOPE / t); d.use_collapse_triangulate = True; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d'); me = o.data
bpy.ops.object.shade_smooth()
# Casilla de 512×768: cuerpo abajo, cabeza y pelo encima
uvl = me.uv_layers[0].data; tx, ty = IDX % COL, IDX // COL; W, H = COL * 512, 2 * 768
def lugar(mat, u):
    n = me.materials[mat].name.lower(); x, y = u.x % 1 if abs(u.x - .5) > .501 else u.x, u.y % 1 if abs(u.y - .5) > .501 else u.y
    q = (0, 0, 512, 512) if 'body' in n else (0, 512, 256, 256) if 'head' in n else (256, 512, 256, 224)
    return ((tx * 512 + q[0] + 1 + x * (q[2] - 2)) / W, 1 - ((ty * 768 + q[1] + 1 + (1 - y) * (q[3] - 2)) / H))
me.calc_loop_triangles(); V = {}; orden = []; I = []; esq = []
for tr in me.loop_triangles:
    for l in tr.loops:
        v = me.loops[l].vertex_index; u = lugar(tr.material_index, uvl[l].uv); k = (v, round(u[0], 5), round(u[1], 5))
        if k not in V: V[k] = len(orden); orden.append((v, u)); esq.append([])
        esq[V[k]].append(l)
        I.append(V[k])
huesos = [b.name for b in arm.data.bones]
def copia(de):
    """Cada hueso toma el giro del clip; el largo lo pone el avatar."""
    for n in huesos:
        q = clip[de].pose.bones.get(n)
        if not q: continue
        pb = arm.pose.bones[n]; bl, ql = arm.data.bones[n], clip[de].data.bones[n]
        L = ql.matrix_local if not ql.parent else ql.parent.matrix_local.inverted() @ ql.matrix_local
        Q = q.matrix if not q.parent else q.parent.matrix.inverted() @ q.matrix
        R = bl.matrix_local if not bl.parent else bl.parent.matrix_local.inverted() @ bl.matrix_local
        pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (R.to_3x3().inverted() @ Q.to_3x3()).to_quaternion()
        pb.location = R.to_3x3().inverted() @ (Q.translation - L.translation) if not bl.parent else (0, 0, 0)
P = []; N = []
def foto(de, f):
    # Se quita el avance: lo pone la página. El clip lo lleva en la raíz.
    s.frame_set(int(f), subframe=f % 1); copia(de)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); m = ev.to_mesh(); M = ev.matrix_world; pel = (arm.matrix_world @ arm.pose.bones['Bip01 Pelvis'].matrix).translation; R = M.to_3x3().inverted().transposed()
    w = [M @ v.co for v in m.vertices]; fn = [(R @ sum((m.corner_normals[l].vector for l in q), Vector())).normalized() for q in esq]; off = Vector((pel.x, pel.y, 0)); fp = [w[v] - off for v, _ in orden]
    P.append(fp); N.append(fn); ev.to_mesh_clear()
a, b = rango['anda']; [foto('anda', a + (b - a) * i / PASO) for i in range(PASO)]
a, b = rango['quieto']; [foto('quieto', a + (b - a) * i / QUIETO) for i in range(QUIETO)]
U = [u for _, u in orden]; n = len(U)
suelo = min(v.z for v in P[0])
def oct(v): d = abs(v.x) + abs(v.y) + abs(v.z) or 1; x, y = v.x / d, v.y / d; (x, y) = (x, y) if v.z >= 0 else ((1 - abs(y)) * (1 if x >= 0 else -1), (1 - abs(x)) * (1 if y >= 0 else -1)); return round((x * .5 + .5) * 255) | round((y * .5 + .5) * 255) << 8
q = lambda v, lo, hi: max(0, min(65535, round((v - lo) / (hi - lo) * 65535)))
# 12 bits por eje (0,6 mm), diferencia con el cuadro anterior y bytes por planos: así comprime a la cuarta parte
sec = []; previo = [0] * (n * 4)
for fp, fn in zip(P, N):
    act = []
    for v, m in zip(fp, fn): act += [q(v.x, -1.25, 1.25) >> 4, q(v.z - suelo, 0, 2.5) >> 4, q(-v.y, -1.25, 1.25) >> 4, oct(Vector((m.x, m.z, -m.y)))]
    d = [(x - y) & 65535 for x, y in zip(act, previo)]; d = [x for c in range(4) for x in d[c::4]]; sec.append(bytes(x & 255 for x in d) + bytes(x >> 8 for x in d)); previo = act
open(f'{SAL}/p{IDX:02d}.bin', 'wb').write(b''.join(sec))
ava = lambda n: (clip['anda'].matrix_world @ clip['anda'].pose.bones['Bip01 Pelvis'].matrix).translation.copy()
s.frame_set(int(rango['anda'][0])); p0 = ava(0); s.frame_set(int(rango['anda'][1])); av = (ava(0) - p0).length
json.dump(dict(n=n, i=I, uv=[round(x, 5) for u in U for x in u], ciclo=round(av, 3), av=AV), open(f'{SAL}/p{IDX:02d}.json', 'w'))
print('GENTE', IDX, AV, 'v', n, 'tris', len(I) // 3, 'alto', round(max(v.z for v in P[0]) - suelo, 2), 'x', round(max(abs(v.x) for v in P[0]), 2), 'ciclo', round(av, 2))
