"""Ocho fachadas de Manhattan modeladas con relieve (ladrillo con escaleras de incendios, piedra caliza, terracota, muro cortina…) y horneadas de frente.
Uso: blender -b -P blender/fachadas.py -- <texturas de Poly Haven> <salida> <índice> [<índice> …]
De cada una salen dos imágenes: color con la luz del cielo ya repartida y máscara de cristales."""
import bpy, sys, math, random
A = sys.argv[sys.argv.index('--') + 1:]; TEX, SAL = A[:2]
RES = 1024


class Muro:
    """Junta cajas por material. x a lo ancho, z hacia arriba; la fachada mira a -y y su plano es y = 0."""
    def __init__(s): s.m = {}
    def caja(s, mat, x0, x1, y0, y1, z0, z1):
        v, f = s.m.setdefault(mat, ([], [])); o = len(v)
        v += [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        f += [tuple(o + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    def poli(s, mat, pts, y0, y1):
        v, f = s.m.setdefault(mat, ([], [])); o = len(v); n = len(pts); v += [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
        f.append(tuple(o + i for i in range(n))); f += [(o + i, o + n + i, o + n + (i + 1) % n, o + (i + 1) % n) for i in range(n)]
    def barra(s, mat, a, b, r):
        """Barra fina entre dos puntos del plano xz a una profundidad dada."""
        (x0, y0, z0), (x1, y1, z1) = a, b; dx, dz = x1 - x0, z1 - z0; l = math.hypot(dx, dz) or 1; nx, nz = -dz / l * r, dx / l * r
        v, f = s.m.setdefault(mat, ([], [])); o = len(v); v += [(x0 + nx, y0 - r, z0 + nz), (x0 - nx, y0 - r, z0 - nz), (x1 - nx, y1 - r, z1 - nz), (x1 + nx, y1 - r, z1 + nz)]; v += [(x, y + 2 * r, z) for x, y, z in v[o:o + 4]]
        f += [tuple(o + i for i in q) for q in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (2, 6, 7, 3), (0, 3, 7, 4), (1, 5, 6, 2))]


def pared(m, mat, w, h, x, z, a0, a1, b0, b1, fondo=.55):
    """Un módulo de muro con su hueco."""
    m.caja(mat, x, x + a0, 0, fondo, z, z + h); m.caja(mat, x + a1, x + w, 0, fondo, z, z + h); m.caja(mat, x + a0, x + a1, 0, fondo, z, z + b0); m.caja(mat, x + a0, x + a1, 0, fondo, z + b1, z + h)

def guillotina(m, marco, x0, x1, z0, z1, y=.20, partes=1, k=.055):
    """Ventana de guillotina: dos hojas, la de arriba por delante."""
    m.caja('vidrio', x0, x1, y + .10, y + .12, z0, z1); zm = (z0 + z1) / 2
    for a, b in ((x0, x0 + k), (x1 - k, x1)): m.caja(marco, a, b, y, y + .11, z0, z1)
    for a, b in ((z0, z0 + k * 1.3), (z1 - k, z1)): m.caja(marco, x0, x1, y, y + .11, a, b)
    m.caja(marco, x0, x1, y - .02, y + .11, zm - k * .6, zm + k * .6)
    for i in range(1, partes): c = x0 + (x1 - x0) * i / partes; m.caja(marco, c - .02, c + .02, y + .03, y + .11, zm, z1)

def aire(m, x, z, r):
    """Aparato de aire acondicionado de ventana."""
    m.caja('chapa', x - .31, x + .31, -.26, .2, z, z + .40)
    for i in range(7): m.caja('hierro', x - .27, x + .27, -.265, -.25, z + .05 + i * .045, z + .065 + i * .045)


def tenemento(m, nb, nf, w, h, ladrillo, piedra, escalera, R):
    for f in range(-1, nf + 1):
        for b in range(-2, nb + 2):
            x, z = b * w, f * h; c = x + w / 2; a0, a1, b0, b1 = w / 2 - .50, w / 2 + .50, .78, 2.68; pared(m, ladrillo, w, h, x, z, a0, a1, b0, b1)
            guillotina(m, 'marfil' if not escalera else 'negro', x + a0, x + a1, z + b0, z + b1, partes=1)
            m.caja(piedra, x + a0 - .14, x + a1 + .14, -.13, .2, z + b0 - .14, z + b0); m.caja(piedra, x + a0 - .18, x + a1 + .18, -.07, .2, z + b1, z + b1 + .27); m.caja(piedra, x + a0 - .22, x + a1 + .22, -.15, .2, z + b1 + .27, z + b1 + .36)
            m.poli(piedra, [(c - .09, z + b1 - .02), (c + .09, z + b1 - .02), (c + .14, z + b1 + .33), (c - .14, z + b1 + .33)], -.12, 0)
            if R.random() < .28 and 0 <= b < nb and not (escalera and b in (1, 2)): aire(m, c, z + b0 + .05, R)
        m.caja(piedra, -3 * w, (nb + 3) * w, -.05, .1, f * h + .30, f * h + .40)
        if escalera:
            x0, x1, z = w * 1.06, w * 2.94, f * h + .55; m.caja('hierro', x0, x1, -1.02, -.96, z - .07, z); m.caja('hierro', x0, x1, -.05, 0, z - .07, z)
            for i in range(26): q = x0 + (x1 - x0) * i / 25; m.caja('hierro', q - .016, q + .016, -1.0, 0, z - .035, z - .005); m.caja('hierro', q - .010, q + .010, -1.0, -.98, z, z + .95)
            for q in (.5, .95): m.caja('hierro', x0, x1, -1.01, -.97, z + q - .02, z + q + .02)
            for q in (x0, x1): m.caja('hierro', q - .02, q + .02, -1.0, 0, z + .91, z + .95); m.barra('hierro', (q, -.9, z - .05), (q, -.03, z - .7), .02)
            s = 1 if f % 2 else -1; a, e = (x0 + .35, x1 - .6) if s > 0 else (x1 - .35, x0 + .6)
            for y in (-.84, -.38): m.barra('hierro', (a, y, z), (e, y, z + h), .035)
            for i in range(1, 15): t = i / 15; q = a + (e - a) * t; m.caja('hierro', q - .09, q + .09, -.84, -.38, z + h * t - .012, z + h * t + .012)

def caliza(m, nb, nf, w, h, R):
    """Rascacielos de entreguerras: pilares que suben enteros y antepechos metálicos en retirada."""
    for f in range(-1, nf + 1):
        for b in range(-2, nb + 2):
            x, z = b * w, f * h; c = x + w / 2; pil = .46 if b % 2 == 0 else .24
            m.caja('caliza', x - pil / 2, x + pil / 2, -.34 if b % 2 == 0 else -.16, .6, z, z + h)
            if b % 2 == 0: m.caja('caliza', x - .11, x + .11, -.42, 0, z, z + h)
            m.caja('bronce', x, x + w, .16, .6, z, z + 1.12); m.caja('bronce', x, x + w, .06, .6, z + 1.02, z + 1.12)
            for i in range(5): q = x + .32 + (w - .64) * i / 4; m.caja('bronce', q - .035, q + .035, .10, .2, z + .12, z + .94)
            m.poli('bronce', [(c, z + .20), (c + .26, z + .53), (c, z + .86), (c - .26, z + .53)], .07, .2)
            m.caja('caliza', x, x + w, .12, .6, z + h - .22, z + h); guillotina(m, 'negro', x + .12, x + w - .12, z + 1.12, z + h - .22, .27, 1)

def terracota(m, nb, nf, w, h, R):
    """Escuela de Chicago: ventana de tres partes con marco ornamentado de terracota vidriada."""
    for f in range(-1, nf + 1):
        for b in range(-1, nb + 1):
            x, z = b * w, f * h; a0, a1, b0, b1 = .42, w - .42, .92, h - .42; pared(m, 'terracota', w, h, x, z, a0, a1, b0, b1)
            m.caja('terracota', x - .30, x + .30, -.20, 0, z, z + h); m.caja('terracota', x - .12, x + .12, -.27, 0, z, z + h)
            for i in range(3): m.caja('terracota', x + a0 - .05 * i, x + a1 + .05 * i, -.06 - .04 * i, 0, z + b1 + .05 + .09 * i, z + b1 + .14 + .09 * i)
            m.caja('terracota', x + a0 - .05, x + a1 + .05, -.14, .2, z + b0 - .12, z + b0); n = 9
            for i in range(n): q = x + a0 + (a1 - a0) * (i + .5) / n; m.poli('terracota', [(q + .15 * math.cos(t * math.pi / 4), z + .44 + .15 * math.sin(t * math.pi / 4)) for t in range(8)], -.07, 0); m.poli('terracota', [(q + .07 * math.cos(t * math.pi / 3), z + .44 + .07 * math.sin(t * math.pi / 3)) for t in range(6)], -.11, 0)
            u = [x + a0, x + a0 + (a1 - a0) * .25, x + a0 + (a1 - a0) * .75, x + a1]
            for p, q in zip(u, u[1:]): m.caja('terracota', q - .05, q + .05, .06, .3, z + b0, z + b1)
            guillotina(m, 'verdin', u[0], u[1], z + b0, z + b1); guillotina(m, 'verdin', u[2], u[3], z + b0, z + b1); m.caja('vidrio', u[1], u[2], .30, .32, z + b0, z + b1)
            for a, e in ((u[1], u[1] + .1), (u[2] - .1, u[2])): m.caja('verdin', a, e, .2, .31, z + b0, z + b1)
            m.caja('verdin', u[1], u[2], .2, .31, z + b1 - .62, z + b1 - .54); m.caja('verdin', u[1], u[2], .2, .31, z + b0, z + b0 + .09)

def cortina(m, nb, nf, w, h, perfil, antepecho, peto, aleta):
    """Muro cortina: montantes, travesaños y banda opaca a la altura del forjado."""
    for f in range(-1, nf + 1):
        z = f * h; m.caja(antepecho, -2 * w, (nb + 2) * w, .10, .3, z, z + peto); m.caja('vidrio', -2 * w, (nb + 2) * w, .12, .14, z + peto, z + h)
        for q, k in ((z, .05), (z + peto, .04), (z + h * .76, .022)): m.caja(perfil, -2 * w, (nb + 2) * w, .0, .2, q - k, q + k)
        for b in range(-2, nb + 2): m.caja(perfil, b * w - .035, b * w + .035, -aleta, .2, z, z + h)

def reticula(m, nb, nf, w, h, R):
    """Torre de hormigón de los setenta: huecos hondos entre costillas."""
    for f in range(-1, nf + 1):
        for b in range(-2, nb + 2):
            x, z = b * w, f * h; m.caja('hormigon', x - .20, x + .20, -.55, .5, z, z + h); m.caja('hormigon', x, x + w, -.28, .5, z - .28, z + .52); m.caja('vidrio', x, x + w, .30, .32, z + .52, z + h); m.caja('negro', x + .2, x + w - .2, .24, .31, z + .52, z + .60); m.caja('negro', x + w / 2 - .025, x + w / 2 + .025, .24, .31, z + .5, z + h)

def franja(m, nb, nf, w, h, R):
    """Oficinas de ladrillo de los cincuenta con ventana corrida."""
    for f in range(-1, nf + 1):
        z = f * h; m.caja('pardo', -2 * w, (nb + 2) * w, 0, .6, z, z + 1.30); m.caja('caliza', -2 * w, (nb + 2) * w, -.10, .3, z + 1.30, z + 1.42); m.caja('pardo', -2 * w, (nb + 2) * w, 0, .6, z + h - .32, z + h); m.caja('caliza', -2 * w, (nb + 2) * w, -.05, .3, z + h - .40, z + h - .32)
        for b in range(-2, nb + 2):
            x = b * w; m.caja('aluminio', x - .05, x + .05, .05, .3, z + 1.42, z + h - .4); m.caja('vidrio', x, x + w, .22, .24, z + 1.42, z + h - .4); m.caja('aluminio', x, x + w, .14, .23, z + 1.42, z + 1.50); m.caja('aluminio', x + w / 2 - .025, x + w / 2 + .025, .12, .23, z + 1.42, z + h - .4)
            if b % 3 == 0: m.caja('pardo', x - .34, x + .34, -.02, .3, z + 1.42, z + h - .4)
            if R.random() < .22 and b % 3: aire(m, x + w * .25, z + 1.47, R)


# nombre, columnas, plantas, ancho y alto de módulo (deben coincidir con FACHADAS en src/ciudad.ts)
TIPOS = [
    ('ladrillo', 4, 4, 2.5, 3.3, lambda m, *a, R: tenemento(m, *a, 'rojo', 'caliza', False, R)),
    ('escalera', 4, 4, 2.5, 3.3, lambda m, *a, R: tenemento(m, *a, 'tostado', 'arenisca', True, R)),
    ('caliza', 6, 4, 2.1, 3.6, lambda m, *a, R: caliza(m, *a, R)),
    ('terracota', 3, 4, 4.6, 3.8, lambda m, *a, R: terracota(m, *a, R)),
    ('cortina', 8, 4, 1.5, 3.9, lambda m, *a, R: cortina(m, *a, 'acero', 'opaco', 1.0, .16)),
    ('aletas', 10, 4, 1.5, 3.9, lambda m, *a, R: cortina(m, *a, 'aluminio', 'aluminio', .62, .42)),
    ('reticula', 6, 4, 2.4, 3.6, lambda m, *a, R: reticula(m, *a, R)),
    ('franja', 9, 4, 1.7, 3.5, lambda m, *a, R: franja(m, *a, R)),
]
FOTO = dict(rojo=('red_bricks_04', (1.0, .86, .80), 2.0), tostado=('yellow_bricks', (.86, .76, .66), 2.0), pardo=('brown_brick_02', (1, 1, 1), 2.0), caliza=('grey_plaster', (1.15, 1.06, .92), 3.0), arenisca=('grey_plaster', (.86, .68, .54), 3.0), terracota=('grey_plaster', (1.35, 1.30, 1.18), 3.0), hormigon=('concrete_wall_008', (1.0, .97, .92), 3.0))
LISO = dict(vidrio=(.02, .022, .026), marfil=(.62, .60, .54), negro=(.025, .026, .028), verdin=(.05, .10, .085), hierro=(.018, .019, .021), chapa=(.50, .49, .45), bronce=(.085, .070, .052), acero=(.12, .13, .145), aluminio=(.50, .51, .52), opaco=(.045, .055, .068))

def material(n, W, H, modo):
    k = bpy.data.materials.new(f'{n}_{modo}'); k.use_nodes = True; t = k.node_tree; t.nodes.clear(); sal = t.nodes.new('ShaderNodeOutputMaterial'); N = t.nodes.new; L = t.links.new
    if modo == 'mascara': e = N('ShaderNodeEmission'); e.inputs[0].default_value = (0, 0, 0, 1) if n == 'vidrio' else (1, 1, 1, 1); L(e.outputs[0], sal.inputs[0]); return k
    b = N('ShaderNodeBsdfDiffuse'); L(b.outputs[0], sal.inputs[0])
    if n in LISO: b.inputs[0].default_value = (*LISO[n], 1); return k
    f, tinte, lado = FOTO[n]; im = N('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{TEX}/{f}.jpg', check_existing=True); im.projection = 'BOX'; im.projection_blend = 0
    c = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (round(W / lado) / W, 1 / lado, round(H / lado) / H); L(c.outputs['Object'], mp.inputs[0]); L(mp.outputs[0], im.inputs[0])
    x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L(im.outputs[0], x.inputs[6]); x.inputs[7].default_value = (*tinte, 1); L(x.outputs[2], b.inputs[0]); return k

def hornear(i):
    nombre, nb, nf, w, h, f = TIPOS[i]; W, H = nb * w, nf * h; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; m = Muro(); f(m, nb, nf, w, h, R=random.Random(i + 3)); obs = {}
    for mat, (v, c) in m.m.items(): me = bpy.data.meshes.new(mat); me.from_pydata(v, [], c); o = bpy.data.objects.new(mat, me); s.collection.objects.link(o); obs[mat] = o
    w0 = bpy.data.worlds.new('cielo'); s.world = w0; w0.use_nodes = True; t = w0.node_tree; bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, 1, 1, 1); tc = t.nodes.new('ShaderNodeTexCoord'); se = t.nodes.new('ShaderNodeSeparateXYZ'); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -.5; mr.inputs[2].default_value = 1; mr.inputs[3].default_value = .30; mr.inputs[4].default_value = 1.9
    t.links.new(tc.outputs['Generated'], se.inputs[0]); t.links.new(se.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], bg.inputs[1])
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, H); cam.clip_end = 60; co = bpy.data.objects.new('c', cam); co.location = (W / 2, -30, H / 2); co.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(co); s.camera = co
    r = s.render; r.engine = 'CYCLES'; r.resolution_x = round(RES * min(1, W / H)); r.resolution_y = round(RES * min(1, H / W)); r.image_settings.file_format = 'PNG'; s.cycles.use_denoising = True; s.cycles.max_bounces = 3
    for modo, n in (('color', 20), ('mascara', 6)):
        for mat, o in obs.items(): o.data.materials.clear(); o.data.materials.append(material(mat, W, H, modo))
        s.cycles.samples = n; s.cycles.use_denoising = modo == 'color'; s.view_settings.view_transform = 'Standard' if modo == 'color' else 'Raw'; r.filepath = f'{SAL}/{i}_{modo}.png'; bpy.ops.render.render(write_still=True)
    print('FACHADA', i, nombre, r.resolution_x, r.resolution_y)

for i in A[2:]: hornear(int(i))
