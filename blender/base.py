"""Herramientas de modelado: cada función devuelve (vértices, caras) en coordenadas de mundo."""
import bpy, bmesh, math, json, random
import numpy as np
from math import pi, sin, cos, radians
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

# nombre: (color lineal, metal, rugosidad, código) · código 1 = barniz, 2 = luz
MAT = {
    'blanco':   ((.79, .79, .775), 0, .34, 1),
    'negro':    ((.010, .010, .012), 0, .14, 1),
    'grafito':  ((.034, .035, .039), 0, .52, 0),
    'goma':     ((.018, .018, .020), 0, .82, 0),
    'acero':    ((.60, .60, .61), 1, .27, 0),
    'anodizado':((.085, .09, .10), 1, .40, 0),
    'titanio':  ((.30, .29, .28), 1, .36, 0),
    'cobre':    ((.78, .36, .17), 1, .30, 0),
    'laton':    ((.83, .58, .24), 1, .27, 0),
    'rojo':     ((.56, .018, .014), 0, .42, 0),
    'celda':    ((.07, .22, .30), 0, .38, 1),
    'placa':    ((.008, .060, .045), 0, .46, 0),
    'gris':     ((.30, .31, .32), 0, .48, 0),
    'luz':      ((.95, .97, 1.0), 0, .4, 2),
    'lente':    ((.012, .016, .035), 0, .04, 1),
}

V = lambda *a: np.array(a, float)


def marco(eje):
    """Matriz cuyo eje Z local apunta hacia `eje`."""
    z = np.array(eje, float); z /= np.linalg.norm(z)
    a = V(0, 1, 0) if abs(z[1]) < .9 else V(1, 0, 0)
    x = np.cross(a, z); x /= np.linalg.norm(x)
    return np.column_stack([x, np.cross(z, x), z])


def poner(vs, c=(0, 0, 0), eje=(0, 0, 1), giro=0):
    vs = np.asarray(vs, float)
    if giro:
        k, s = cos(giro), sin(giro)
        vs = vs @ np.array([[k, s, 0], [-s, k, 0], [0, 0, 1]])
    return vs @ marco(eje).T + np.array(c, float)


def redondear(pts, r, k=2):
    """Suaviza las esquinas de un perfil abierto."""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p, a, b = (np.array(q, float) for q in (pts[i], pts[i - 1], pts[i + 1]))
        la, lb = np.linalg.norm(a - p), np.linalg.norm(b - p)
        d = min(r, la * .45, lb * .45)
        if d < 1e-5: out.append(tuple(p)); continue
        pa, pb = p + (a - p) / la * d, p + (b - p) / lb * d
        for j in range(k + 1):
            t = j / k
            out.append(tuple((1 - t) ** 2 * pa + 2 * t * (1 - t) * p + t * t * pb))
    out.append(pts[-1])
    return out


def torno(perfil, c, eje=(0, 0, 1), seg=32, r=.0012, k=2):
    """Sólido de revolución. perfil = [(radio, altura)...] de abajo arriba; se cierra en el eje."""
    p = redondear([(0, perfil[0][1])] + list(perfil) + [(0, perfil[-1][1])], r, k)
    vs, fs = [(0, 0, p[0][1])], []
    for rr, h in p[1:-1]:
        vs += [(rr * cos(2 * pi * i / seg), rr * sin(2 * pi * i / seg), h) for i in range(seg)]
    vs.append((0, 0, p[-1][1])); n = len(p) - 2
    for i in range(seg):
        j = (i + 1) % seg
        fs.append((0, 1 + j, 1 + i))
        for q in range(n - 1):
            a, b = 1 + q * seg, 1 + (q + 1) * seg
            fs.append((a + i, a + j, b + j, b + i))
        fs.append((1 + (n - 1) * seg + i, 1 + (n - 1) * seg + j, len(vs) - 1))
    return poner(vs, c, eje), fs


def aro(r0, r1, h, c, eje=(0, 0, 1), seg=40, b=.001):
    """Anillo de radio interior r0 y exterior r1, centrado en c."""
    z = h / 2
    p = [(r0 + b, -z), (r1 - b, -z), (r1, -z + b), (r1, z - b), (r1 - b, z), (r0 + b, z), (r0, z - b), (r0, -z + b)]
    vs = [(r * cos(2 * pi * i / seg), r * sin(2 * pi * i / seg), q) for r, q in p for i in range(seg)]
    m = len(p); fs = []
    for q in range(m):
        for i in range(seg):
            j = (i + 1) % seg; a, d = q * seg, ((q + 1) % m) * seg
            fs.append((a + i, a + j, d + j, d + i))
    return poner(vs, c, eje), fs


def caja(t, c, r=.002, eje=None, giro=0, seg=2):
    """Caja biselada de tamaño t."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * t[0], v.co.y * t[1], v.co.z * t[2]))
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(t) * .45), segments=seg, affect='EDGES', profile=.5)
    vs = [tuple(v.co) for v in bm.verts]; bm.verts.index_update()
    fs = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
    return poner(vs, c, eje or (0, 0, 1), giro), fs


def perfilado(pts, h, c, eje=(0, 0, 1), giro=0, b=.0015):
    """Extruye un contorno 2D convexo o no (sentido antihorario) con chaflán."""
    bm = bmesh.new()
    vb = [bm.verts.new((x, y, -h / 2)) for x, y in pts]
    f = bm.faces.new(vb)
    g = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in g['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.z = h / 2
    bm.normal_update()
    ed = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-7]
    bmesh.ops.bevel(bm, geom=ed, offset=b, segments=2, affect='EDGES', profile=.5)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.verts.index_update()
    vs = [tuple(v.co) for v in bm.verts]; fs = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
    return poner(vs, c, eje, giro), fs


def curva(pts, n=8):
    """Catmull-Rom por los puntos dados."""
    P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for j in range(n):
            t = j / n
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]


def cable(pts, r, seg=8, n=7):
    c = curva(pts, n); vs, fs = [], []; x = None
    for i, p in enumerate(c):
        t = c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]; t /= np.linalg.norm(t)
        x = marco(t)[:, 0] if x is None else x - t * (x @ t); x /= np.linalg.norm(x); y = np.cross(t, x)
        vs += [p + r * (x * cos(2 * pi * k / seg) + y * sin(2 * pi * k / seg)) for k in range(seg)]
    for i in range(len(c) - 1):
        for k in range(seg):
            q = (k + 1) % seg; fs.append((i * seg + k, i * seg + q, (i + 1) * seg + q, (i + 1) * seg + k))
    fs += [tuple(range(seg))[::-1], tuple((len(c) - 1) * seg + k for k in range(seg))]
    return np.array(vs), fs


class Forma:
    """Superficie guía: secciones superelípticas (z, cx, cy, rx, r_delante, r_detrás, n)."""
    def __init__(s, secs, eje=None, c=(0, 0, 0)):
        s.s = np.array(sorted(secs), float); s.M = None if eje is None else eje; s.c = np.array(c, float)

    def en(s, z):
        S = s.s; z = min(max(z, S[0, 0]), S[-1, 0]); i = int(np.searchsorted(S[:, 0], z, 'right') - 1); i = min(i, len(S) - 2)
        h = S[i + 1, 0] - S[i, 0]; t = (z - S[i, 0]) / h
        d = lambda k: ((S[min(k + 1, len(S) - 1), 1:] - S[max(k - 1, 0), 1:]) / (S[min(k + 1, len(S) - 1), 0] - S[max(k - 1, 0), 0]))
        a, b = S[i, 1:], S[i + 1, 1:]
        return (2*t**3-3*t*t+1)*a + (t**3-2*t*t+t)*h*d(i) + (-2*t**3+3*t*t)*b + (t**3-t*t)*h*d(i+1)

    def p(s, th, z, off=0):
        """th en grados: 90 = delante, 0 = izquierda del robot, 270 = detrás."""
        cx, cy, rx, rf, rb, n = s.en(z); q = radians(th); C, S = cos(q), sin(q)
        ry = rf if S > 0 else rb; e = 2 / n
        x = (rx + off) * math.copysign(abs(C) ** e, C); y = -(ry + off) * math.copysign(abs(S) ** e, S)
        v = V(cx + x, cy + y, z)
        return v if s.M is None else s.M @ v + s.c


def panel(F, a0, a1, z0, z1, g=.0035, nu=36, nv=26, off=0, onda=None):
    """Panel de carcasa con grosor g y cantos biselados. Bordes constantes o funciones de 0 a 1."""
    f = lambda q: q if callable(q) else (lambda _: q)
    a0, a1, z0, z1 = map(f, (a0, a1, z0, z1)); e = .0011
    def pt(s, t):
        z = z0(s) + (z1(s) - z0(s)) * t; th = a0(t) + (a1(t) - a0(t)) * s
        return F.p(th, z, off + (onda(s, t) if onda else 0))
    def red(k, e):
        u = np.linspace(0, 1, k + 1); return np.concatenate([[0, e], u[1:-1], [1 - e, 1]])
    lu = np.linalg.norm(pt(1, .5) - pt(.5, .5)) + np.linalg.norm(pt(.5, .5) - pt(0, .5)); lv = np.linalg.norm(pt(.5, 1) - pt(.5, 0))
    U, W = red(nu, e / max(lu, .01)), red(nv, e / max(lv, .01)); nU, nW = len(U), len(W)
    P = np.array([[pt(s, t) for s in U] for t in W])
    dU, dW = np.gradient(P, axis=1), np.gradient(P, axis=0); N = np.cross(dU, dW); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12
    cen = P.mean((0, 1)); eje = np.array([F.en(z0(.5) + (z1(.5) - z0(.5)) * .5)[0:2]]).ravel()
    mid = P[nW // 2, nU // 2]; ref = V(eje[0], eje[1], mid[2]) if F.M is None else F.M @ V(eje[0], eje[1], z0(.5) + (z1(.5) - z0(.5)) * .5) + F.c
    if N[nW // 2, nU // 2] @ (mid - ref) < 0: N = -N
    ext = P.copy(); borde = np.zeros((nW, nU), bool); borde[[0, -1]] = True; borde[:, [0, -1]] = True
    ext[borde] -= N[borde] * e; inn = P - N * g
    vs = np.concatenate([ext.reshape(-1, 3), inn.reshape(-1, 3)]); o = nW * nU; fs = []
    for i in range(nW - 1):
        for j in range(nU - 1):
            a = i * nU + j; fs.append((a, a + 1, a + nU + 1, a + nU)); fs.append((o + a, o + a + nU, o + a + nU + 1, o + a + 1))
    lazo = [j for j in range(nU)] + [i * nU + nU - 1 for i in range(1, nW)] + [(nW - 1) * nU + j for j in range(nU - 2, -1, -1)] + [i * nU for i in range(nW - 2, 0, -1)]
    for k in range(len(lazo)):
        a, b = lazo[k], lazo[(k + 1) % len(lazo)]; fs.append((b, a, o + a, o + b))
    return vs, fs


def macizo(F, z0, z1, nu=40, nv=16, off=0, onda=None, tapa=.35):
    """Volumen cerrado siguiendo una forma, con las tapas redondeadas."""
    vs, fs = [], []; filas = []
    for k in range(3): filas.append((z0, -(1 - sin(pi / 2 * (k + 1) / 4)) * tapa * .02 - .0015 * (3 - k) / 3))
    filas += [(z0 + (z1 - z0) * i / nv, 0) for i in range(nv + 1)]
    for k in range(2, -1, -1): filas.append((z1, -(1 - sin(pi / 2 * (k + 1) / 4)) * tapa * .02 - .0015 * (3 - k) / 3))
    for i, (z, o) in enumerate(filas):
        t = (z - z0) / (z1 - z0)
        for j in range(nu): vs.append(F.p(360 * j / nu, z, off + o + (onda(j / nu, t) if onda else 0)))
    m = len(filas)
    for i in range(m - 1):
        for j in range(nu):
            k = (j + 1) % nu; fs.append((i * nu + j, i * nu + k, (i + 1) * nu + k, (i + 1) * nu + j))
    for fila, inv in ((0, 1), (m - 1, 0)):
        c = np.mean(vs[fila * nu:(fila + 1) * nu], axis=0); vs.append(c); q = len(vs) - 1
        for j in range(nu):
            k = (j + 1) % nu; t = (fila * nu + j, fila * nu + k, q); fs.append(t[::-1] if inv else t)
    return np.array(vs), fs


class Pieza:
    todas = []
    def __init__(s, nombre, junta, cap, dir=(0, 0, 0), orden=0, apunta=None, espejo=True):
        s.n, s.j, s.cap, s.dir, s.o, s.ap, s.esp = nombre, junta, cap, dir, orden, apunta, espejo
        s.v, s.f, s.m = [], [], []; Pieza.todas.append(s)
    def __call__(s, malla, mat):
        vs, fs = malla; o = len(s.v); s.v += [tuple(v) for v in vs]; s.f += [tuple(i + o for i in f) for f in fs]; s.m += [mat] * len(vs)
        return s
    def tornillos(s, c, eje, R, n, r=.0026, h=.0022, mat='acero', fase=0):
        """Círculo de tornillos hexagonales."""
        M = marco(eje)
        for i in range(n):
            a = 2 * pi * i / n + fase; p = np.array(c, float) + M @ V(R * cos(a), R * sin(a), 0)
            s(torno([(r * 1.35, -.0006), (r * 1.35, .0006)], p, eje, 10, .0003, 1), 'acero')
            s(torno([(r, 0), (r, h)], p, eje, 6, r * .18, 1), mat)
        return s


def actuador(p, c, eje, R, L, aletas=22, tapa='acero', banda='cobre', cuerpo='anodizado', pernos=8):
    """Actuador rotatorio: carcasa con aletas, estátor de cobre a la vista y brida de salida atornillada."""
    c = np.array(c, float); M = marco(eje); u = M[:, 2]; h = L / 2
    p(torno([(R * .80, -h), (R * .96, -h + .003), (R * .96, -h * .52), (R * .87, -h * .48), (R * .87, h * .22), (R, h * .26), (R, h * .62), (R * .9, h * .66), (R * .9, h * .8)], c, eje, 44), cuerpo)
    p(aro(R * .86, R * .925, h * .22, c + u * h * .08, eje, 44, .0006), banda)
    for i in range(aletas):
        a = 2 * pi * i / aletas
        p(caja((R * .09, R * .032, h * .40), c + M @ V(R * .905 * cos(a), R * .905 * sin(a), -h * .24), .0005, eje, a, 1), cuerpo)
    p(torno([(R * .84, h * .78), (R * .84, h * .93), (R * .60, h * .95), (R * .58, h), (R * .30, h), (R * .28, h * .86), (R * .01, h * .86)], c, eje, 44), tapa)
    p.tornillos(c + u * h * .94, eje, R * .72, pernos, R * .052, R * .05, 'anodizado')
    p(torno([(R * .5, -h - .002), (R * .74, -h - .001), (R * .74, -h + .001)], c, eje, 36), 'titanio')
    p.tornillos(c - u * (h + .0005), tuple(-u), R * .62, 6, R * .045, R * .045)
    return p


def lineal(cuerpo, vastago, A, B, R, motor=.42, cruce=.60, rot=None):
    """Actuador lineal con husillo de rodillos entre A y B. `cuerpo` va en A y `vastago` en B."""
    A, B = np.array(A, float), np.array(B, float); d = B - A; L = np.linalg.norm(d); d /= L
    lat = np.array(rot if rot is not None else (1, 0, 0), float)
    for p, q in ((cuerpo, A), (vastago, B)):
        p(torno([(R * .5, -R * .42), (R * .5, R * .42)], q, lat, 24), 'acero'); p(torno([(R * .24, -R * .62), (R * .24, R * .62)], q, lat, 16), 'laton')
    m = L * motor
    cuerpo(torno([(R * .34, R * .2), (R * .5, R * .75), (R * .96, R * .95), (R, R * 1.1), (R, m), (R * .93, m + R * .12), (R * .74, m + R * .2), (R * .74, L * cruce - R * .3), (R * .84, L * cruce - R * .2), (R * .84, L * cruce), (R * .42, L * cruce + R * .06)], A, d, 32), 'anodizado')
    cuerpo(aro(R * .98, R * 1.035, R * .5, A + d * (R * 1.1 + (m - R * 1.1) * .30), d, 32, .0005), 'cobre')
    cuerpo(aro(R * .98, R * 1.03, R * .16, A + d * (m - R * .35), d, 32, .0004), 'acero')
    M = marco(d)
    for i in range(6):
        a = pi / 3 * i; q = A + d * (m + (L * cruce - m) * .5) + M @ V(R * .78 * cos(a), R * .78 * sin(a), 0)
        cuerpo(torno([(R * .11, -(L * cruce - m) * .36), (R * .11, (L * cruce - m) * .36)], q, d, 10), 'laton')
    l = L * .56; perf = []; n = 20
    for i in range(n):
        z = R * .5 + (l - R * .5) * i / n; w = (l - R * .5) / n
        perf += [(R * .36, z), (R * .36, z + w * .45), (R * .31, z + w * .6), (R * .31, z + w * .9)]
    vastago(torno(perf, B, -d, 20, .0001, 1), 'acero')
    vastago(torno([(R * .3, R * .2), (R * .52, R * .5), (R * .52, R * 1.15), (R * .38, R * 1.3)], B, -d, 24), 'titanio')


JUNTAS = {}
def junta(n, padre, p): JUNTAS[n] = (padre, tuple(map(float, p)))


def construir(oclusion=True):
    """Convierte las piezas en objetos de Blender, con color, metal/rugosidad y oclusión por vértice."""
    bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
    L = []
    for p in Pieza.todas:
        v = np.array(p.v); L.append((p, p.n, p.j, v, p.f, p.dir, p.ap))
        if p.n.endswith('_L') and p.esp:
            w = v.copy(); w[:, 0] *= -1
            q = lambda s: s[:-2] + '_R' if s and s.endswith('_L') else s
            ap = p.ap and dict(junta=q(p.ap['junta']), a=[-p.ap['a'][0], *p.ap['a'][1:]], b=[-p.ap['b'][0], *p.ap['b'][1:]])
            L.append((p, q(p.n), q(p.j), w, [f[::-1] for f in p.f], (-p.dir[0], p.dir[1], p.dir[2]), ap))
    mats = {k: np.array([*c, m, r, cod]) for k, (c, m, r, cod) in MAT.items()}
    def arbol(sel):
        vs, fs, o = [], [], 0
        for x in sel: vs += [Vector(q) for q in x[3]]; fs += [tuple(i + o for i in f) for f in x[4]]; o += len(x[3])
        return BVHTree.FromPolygons(vs, fs)
    interior = arbol([x for x in L if x[0].cap != 8]); todo = arbol([x for x in L if x[0].cap in (7, 8)] or L)
    rng = random.Random(3); rayos = []
    for i in range(16):
        z = math.sqrt((i + .5) / 16); a = i * 2.39996; rr = math.sqrt(1 - z * z); rayos.append((rr * cos(a), rr * sin(a), z))
    m0 = bpy.data.materials.new('optimus'); m0.use_nodes = True
    nt = m0.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Color'; nt.links.new(at.outputs[0], bs.inputs['Base Color'])
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'mr'; se = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0], se.inputs[0])
    nt.links.new(se.outputs[0], bs.inputs['Metallic']); nt.links.new(se.outputs[1], bs.inputs['Roughness'])
    tabla = []; tris = 0; cache = {}
    for p, n, j, v, f, dir, ap in L:
        c = (v.min(0) + v.max(0)) / 2
        me = bpy.data.meshes.new(n); me.from_pydata((v - c).tolist(), [], f); me.validate()
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.triangulate(bm, faces=[q for q in bm.faces if len(q.verts) > 4]); bm.to_mesh(me); bm.free()
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=radians(38))
        M = np.array([mats[x] for x in p.m])
        if not oclusion: ao = np.ones(len(v))
        elif n.endswith('_R') and n[:-2] in cache: ao = cache[n[:-2]]
        else:
            nor = np.zeros(len(v) * 3); me.vertices.foreach_get('normal', nor); nor = nor.reshape(-1, 3)
            arb, D = (todo, .09) if p.cap == 8 else (interior, .05); ao = np.ones(len(v))
            for i in range(len(v)):
                nn = nor[i]; B = marco(nn) if nn @ nn > .1 else np.eye(3); o = Vector(v[i] + nn * .0009); s = 0
                for r in rayos:
                    h = arb.ray_cast(o, Vector(B @ np.array(r)), D)
                    if h[0] is not None: s += 1 - h[3] / D
                ao[i] = max(.16, 1 - s / len(rayos)) ** 1.15
            if n.endswith('_L'): cache[n[:-2]] = ao
        col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        col.data.foreach_set('color', np.column_stack([M[:, :3], np.ones(len(v))]).ravel())
        li = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
        me.uv_layers.new(name='mr').data.foreach_set('uv', M[li][:, 3:5].ravel())
        me.uv_layers.new(name='ao').data.foreach_set('uv', np.column_stack([ao[li], M[li][:, 5] / 4]).ravel())
        me.materials.append(m0); ob = bpy.data.objects.new(n, me); ob.location = c; bpy.context.collection.objects.link(ob)
        t = sum(len(q.vertices) - 2 for q in me.polygons); tris += t
        yup = lambda q: [round(float(q[0]), 5), round(float(q[2]), 5), round(-float(q[1]), 5)]
        d = dict(n=n, j=j, cap=p.cap, o=p.o, c=yup(c), d=yup(dir))
        if ap: d['ap'] = dict(j=ap['junta'], a=yup(ap['a']), b=yup(ap['b']))
        tabla.append(d)
    jt = {}
    for n, (pa, q) in JUNTAS.items():
        jt[n] = dict(p=pa, c=[round(q[0], 5), round(q[2], 5), round(-q[1], 5)])
        if n.endswith('_L'):
            pr = pa[:-2] + '_R' if pa and pa.endswith('_L') else pa; jt[n[:-2] + '_R'] = dict(p=pr, c=[round(-q[0], 5), round(q[2], 5), round(-q[1], 5)])
    return tabla, jt, tris
