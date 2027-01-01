"""Lo que hace de una maqueta una calle de Nueva York: taxi, farola, semáforo, vapor, boca de incendios y depósito de agua."""
MAT.update({
    'pintura':  ((1, 1, 1), 0, .30, 3),      # el color lo pone cada coche
    'cristal':  ((.010, .013, .018), 0, .06, 1),
    'caucho':   ((.014, .014, .015), 0, .85, 0),
    'cromo':    ((.72, .72, .74), 1, .18, 0),
    'faro':     ((1, .93, .80), 0, .3, 2),
    'piloto':   ((1, .03, .015), 0, .3, 2),
    'verde':    ((.03, 1, .42), 0, .3, 2),
    'sodio':    ((1, .74, .42), 0, .3, 2),
    'hierro':   ((.045, .060, .055), 0, .50, 0),
    'amarillo': ((.80, .42, .02), 0, .45, 0),
    'naranja':  ((.85, .16, .015), 0, .50, 0),
    'claro':    ((.72, .72, .70), 0, .50, 0),
    'madera':   ((.16, .085, .045), 0, .80, 0),
    'carton':   ((.44, .27, .14), 0, .80, 0),
    'cinta':    ((.62, .45, .26), 0, .35, 0),
    'tinta':    ((.03, .03, .035), 0, .60, 0),
})

def seccion(rx, ry, n, m):
    """Contorno superelíptico: n alto = más cuadrado."""
    q = []
    for i in range(m):
        a = 2 * pi * (i + .5) / m; c, s = cos(a), sin(a)
        q.append((rx * math.copysign(abs(c) ** (2 / n), c), ry * math.copysign(abs(s) ** (2 / n), s)))
    return q

def piel(anillos, tapas=True):
    """Une anillos de igual número de puntos."""
    m = len(anillos[0]); vs = [p for a in anillos for p in a]; fs = []
    for i in range(len(anillos) - 1):
        for k in range(m):
            j = (k + 1) % m; fs.append((i * m + k, i * m + j, (i + 1) * m + j, (i + 1) * m + k))
    if tapas: fs += [tuple(range(m))[::-1], tuple((len(anillos) - 1) * m + k for k in range(m))]
    return np.array(vs, float), fs

def suaviza(est, n=4):
    """Más estaciones entre las dadas, con Catmull-Rom."""
    return [tuple(p) for p in curva(est, n)]

# ── Auto: sedán de 4,85 m; mira hacia -y ──
p = Pieza('auto', 'suelo', 1)
est = suaviza([(-2.43, .66, .34, .60, 4), (-2.36, .80, .25, .70, 4.5), (-2.10, .88, .21, .78, 5), (-1.55, .905, .19, .87, 5), (-.90, .915, .18, .95, 5), (0, .92, .18, .98, 5), (1.2, .92, .18, 1.0, 5), (1.95, .89, .20, 1.03, 5), (2.30, .83, .27, 1.00, 4.5), (2.42, .70, .36, .88, 4)], 4)
p(piel([[(x, y, (a + b) / 2 + z) for x, z in seccion(w, (b - a) / 2, n, 32)] for y, w, a, b, n in est]), 'pintura')
def techo(z, y0, y1, w, n=5): return [(x, (y0 + y1) / 2 + y, z) for x, y in seccion(w, (y1 - y0) / 2, n, 36)]
p(piel([techo(.93, -1.02, 1.86, .815), techo(1.06, -.80, 1.66, .775), techo(1.22, -.50, 1.40, .715), techo(1.37, -.20, 1.12, .645)]), 'cristal')
p(piel([techo(1.365, -.23, 1.15, .655), techo(1.41, -.17, 1.07, .635), techo(1.445, -.02, .92, .54), techo(1.455, .15, .75, .36)]), 'pintura')
for s in (-1, 1):
    for c in ([(.76, -.95, .95), (.685, -.55, 1.19), (.585, -.14, 1.375)], [(.79, .36, .97), (.725, .37, 1.20), (.635, .38, 1.39)], [(.76, 1.78, .97), (.70, 1.42, 1.20), (.60, 1.06, 1.39)]):
        p(cable([(s * x, y, z) for x, y, z in c], .032, 8, 4), 'pintura')
    for y in (-.86, .36, 1.30): p(caja((.004, .008, .62), (s * .921, y, .62), 0), 'tinta')
    p(caja((.01, 2.9, .035), (s * .918, .2, .36), .004), 'tinta')
    for y in (.12, 1.05): p(caja((.02, .15, .022), (s * .925, y, .80), .006), 'cromo')
    p(caja((.20, .10, .13), (s * .99, -.72, 1.02), .035, seg=3), 'pintura')
    for y in (-1.45, 1.42):
        p(torno([(.395, -.01), (.395, .012)], (s * .905, y, .36), (s, 0, 0), 36), 'tinta')
        p(torno([(.24, -.22), (.315, -.215), (.335, -.17), (.335, -.03), (.315, .008), (.235, .010)], (s * .915, y, .335), (s, 0, 0), 36), 'caucho')
        p(aro(.205, .24, .03, (s * .922, y, .335), (s, 0, 0), 32, .004), 'cromo'); p(torno([(.20, -.02), (.20, -.01)], (s * .915, y, .335), (s, 0, 0), 28), 'tinta')
        for i in range(10):
            a = 2 * pi * i / 10; p(caja((.012, .030, .19), (s * .924, y + .12 * sin(a), .335 + .12 * cos(a)), .004, None) if False else (poner(np.array(caja((.030, .19, .012), (0, 0, 0), .004)[0]) + V(0, .12, 0), (s * .922, y, .335), (s, 0, 0), a), caja((.030, .19, .012), (0, 0, 0), .004)[1]), 'cromo')
        p(torno([(.05, 0), (.05, .02)], (s * .918, y, .335), (s, 0, 0), 20), 'cromo')
    p(caja((.36, .10, .12), (s * .60, -2.345, .672), .03, giro=s * .22, seg=3), 'faro'); p(caja((.30, .09, .12), (s * .62, 2.33, .84), .03, giro=-s * .2, seg=3), 'piloto')
p(caja((.84, .06, .17), (0, -2.415, .50), .03, seg=3), 'tinta'); p(caja((1.25, .05, .09), (0, -2.40, .33), .02), 'tinta')
for i in range(4): p(caja((.80, .065, .010), (0, -2.42, .445 + i * .037), .003), 'cromo')
p(caja((.34, .02, .16), (0, 2.435, .60), .008), 'claro'); p(caja((.34, .02, .16), (0, -2.452, .36), .008), 'claro')
p(caja((1.3, .06, .14), (0, 2.38, .36), .03), 'tinta')
p = Pieza('letrero', 'suelo', 1); p(caja((.62, .24, .17), (0, .30, 1.535), .05, seg=3), 'sodio'); p(caja((.70, .28, .03), (0, .30, 1.455), .01), 'tinta')

# ── Farola de brazo curvo ──
p = Pieza('farola', 'suelo', 2)
p(torno([(.24, 0), (.24, .10), (.17, .55), (.13, .70)], (0, 0, 0), seg=8, r=.01), 'hierro'); p(torno([(.10, .6), (.065, 8.2)], (0, 0, 0), seg=8), 'hierro')
p(cable([(0, 0, 7.9), (0, -.5, 8.7), (0, -1.5, 9.05), (0, -2.5, 9.05)], .045, 8, 6), 'hierro')
p(torno([(.06, -.35), (.15, -.25), (.17, .1), (.10, .35)], (0, -2.75, 9.04), (0, 1, 0), 16, .02), 'claro'); p(torno([(.10, -.03), (.12, .03)], (0, -2.78, 8.90), seg=16), 'sodio')

# ── Semáforo ──
p = Pieza('semaforo', 'suelo', 2)
p(torno([(.22, 0), (.22, .12), (.13, .5), (.10, 5.6)], (0, 0, 0), seg=8, r=.01), 'hierro'); p(cable([(0, 0, 5.3), (-1.5, 0, 5.75), (-5.6, 0, 5.95)], .055, 8, 6), 'hierro')
for x in (-5.2, -2.9):
    p(caja((.34, .22, 1.05), (x, -.06, 5.35), .04), 'amarillo')
    for i, mt in enumerate(('verde', 'tinta', 'tinta')):
        z = 5.03 + i * .32; p(torno([(.115, 0), (.115, .012)], (x, -.172, z), (0, -1, 0), 20), mt)
        p((lambda q: (np.array([v for v in q[0]]), q[1]))(aro(.118, .130, .14, (x, -.24, z), (0, -1, 0), 20, .003)), 'amarillo')
p(caja((.38, .16, .40), (.06, -.18, 2.75), .03), 'tinta'); p(caja((.26, .02, .28), (.06, -.265, 2.75), .01), 'claro')

# ── Chimenea de vapor ──
p = Pieza('vapor', 'suelo', 2)
p(torno([(.42, 0), (.42, .06), (.30, .10)], (0, 0, 0), seg=28), 'tinta')
for i in range(5): p(torno([(.29, .08 + i * .5), (.29, .58 + i * .5)], (0, 0, 0), seg=28, r=.004), ('naranja', 'claro')[i % 2])
p(aro(.25, .31, .05, (0, 0, 2.58), seg=28), 'tinta')

# ── Boca de incendios ──
p = Pieza('hidrante', 'suelo', 2)
p(torno([(.17, 0), (.17, .04), (.11, .06), (.105, .50), (.14, .52), (.14, .56), (.115, .60), (.08, .68), (.03, .72), (.03, .77)], (0, 0, 0), seg=20, r=.006), 'hierro')
for d, r, l in (((1, 0, 0), .05, .19), ((-1, 0, 0), .05, .19), ((0, -1, 0), .07, .20)): p(torno([(r, .05), (r, l - .04), (r * 1.25, l - .035), (r * 1.25, l)], (0, 0, .40), d, 16, .004), 'claro')

# ── Papelera y valla ──
p = Pieza('papelera', 'suelo', 2); p(torno([(.25, .03), (.30, .90)], (0, 0, 0), seg=20), 'hierro'); p(aro(.27, .33, .05, (0, 0, .92), seg=24, b=.008), 'hierro')
for i in range(20):
    a = 2 * pi * i / 20; p(cable([(.255 * cos(a), .255 * sin(a), .05), (.305 * cos(a), .305 * sin(a), .9)], .008, 5, 1), 'titanio')

# ── Depósito de agua de azotea ──
p = Pieza('deposito', 'suelo', 2)
p(torno([(1.75, 3.0), (1.70, 6.4)], (0, 0, 0), seg=24, r=.02), 'madera'); p(torno([(1.9, 6.4), (.05, 7.6)], (0, 0, 0), seg=24, r=.01), 'tinta')
for z in (3.3, 3.9, 4.5, 5.1, 5.7, 6.2): p(aro(1.72, 1.775, .05, (0, 0, z), seg=24), 'hierro')
for s in (-1, 1):
    for t in (-1, 1): p(caja((.16, .16, 3.0), (s * 1.1, t * 1.1, 1.5), 0), 'hierro')
    p(caja((2.4, .10, .12), (0, s * 1.1, 1.5), 0), 'hierro'); p(caja((.10, 2.4, .12), (s * 1.1, 0, 1.5), 0), 'hierro')
p(caja((3.2, 3.2, .18), (0, 0, 2.95), 0), 'hierro')

# ── Caja que carga el robot ──
p = Pieza('caja', 'suelo', 3)
p(caja((.38, .30, .28), (0, 0, 0), .004), 'carton'); p(caja((.385, .055, .285), (0, 0, 0), .003), 'cinta')
p(caja((.09, .004, .06), (.10, -.151, .05), 0), 'claro')
for i in range(5): p(caja((.006 + .004 * (i % 2), .005, .04), (.075 + i * .012, -.1525, .05), 0), 'tinta')
