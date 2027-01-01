"""La sala de exhibición: un pabellón de vidrio en la plaza, con su tarima, postes, aro de luz con trípode y el teléfono de los visitantes.
Medidas en metros. El suelo de la sala está en z = 0 y la tarima sube a 0,16; el robot mira hacia -y."""
MAT.update({
    'marco':   ((.030, .031, .034), 1, .36, 0),
    'techo':   ((.150, .147, .140), 0, .55, 2),   # plafón retroiluminado
    'canto':   ((.055, .056, .060), 0, .42, 0),
    'tarima':  ((.70, .70, .69), 0, .26, 1),
    'zocalo':  ((.020, .020, .023), 0, .22, 1),
    'panel':   ((1, .985, .96), 0, .4, 2),
    'aro':     ((1, .93, .84), 0, .4, 2),
    'poste':   ((.56, .56, .57), 1, .22, 0),
    'cinta':   ((.42, .016, .014), 0, .62, 0),
    'titanio': ((.38, .36, .33), 1, .34, 0),
    'espalda': ((.17, .165, .155), 0, .30, 1),
    'lente':   ((.006, .007, .012), 0, .05, 1),
    'pantalla':((.004, .004, .005), 0, .08, 1),
})
AX, AY, ALTO = 6.2, 5.2, 4.3   # media anchura, medio fondo y altura libre

p = Pieza('tarima', 'suelo', 1)
p(torno([(1.36, 0), (1.36, .05)], (0, 0, 0), (0, 0, 1), 96, .004), 'zocalo'); p(aro(1.325, 1.35, .022, (0, 0, .062), (0, 0, 1), 96, .002), 'panel')
p(torno([(1.30, .05), (1.32, .075), (1.32, .16)], (0, 0, 0), (0, 0, 1), 96, .006), 'tarima'); p(aro(1.16, 1.18, .006, (0, 0, .1585), (0, 0, 1), 96, .0008), 'panel')

p = Pieza('pabellon', 'suelo', 1)
for x in (-AX, 0, AX):
    for y in (-AY, AY):
        if x == 0 and y < 0: continue   # la entrada queda libre
        p(caja((.13, .13, ALTO), (x, y, ALTO / 2), .008), 'marco'); p(caja((.24, .24, .02), (x, y, .01), .004), 'marco')
for y in (-AY, AY): p(caja((AX * 2 + .13, .11, .16), (0, y, ALTO - .08), .006), 'marco')
for x in (-AX, AX): p(caja((.11, AY * 2, .16), (x, 0, ALTO - .08), .006), 'marco'); p(caja((.07, AY * 2, .05), (x, 0, .025), .004), 'marco')
p(caja((AX * 2, .07, .05), (0, AY, .025), .004), 'marco')
for i in range(1, 5): # juntas verticales del vidrio
    for x in (-AX, AX): p(caja((.045, .030, ALTO - .2), (x, -AY + i * AY * 2 / 5, ALTO / 2), .003), 'marco')
for i in (1, 2, 4, 5): p(caja((.030, .045, ALTO - .2), (-AX + i * AX * 2 / 6, AY, ALTO / 2), .003), 'marco')
# Cubierta: losa fina en voladizo, con plafón claro y líneas de luz
p(caja((AX * 2 + 1.5, AY * 2 + 1.5, .34), (0, 0, ALTO + .17), .03), 'canto'); p(caja((AX * 2 - .1, AY * 2 - .1, .03), (0, 0, ALTO - .012), .004), 'techo')
for x in (-4.7, -3.1, 3.1, 4.7): p(caja((.16, AY * 2 - 1.6, .02), (x, 0, ALTO - .032), .003), 'panel')
for y in (-4.1, 4.1): p(caja((4.2, .16, .02), (0, y, ALTO - .032), .003), 'panel')
p(aro(1.42, 1.60, .07, (0, 0, 3.55), (0, 0, 1), 96, .008), 'marco'); p(aro(1.44, 1.58, .012, (0, 0, 3.512), (0, 0, 1), 96, .002), 'panel')
for i in range(3): a = 2 * pi * i / 3 + .5; p(cable([(1.51 * cos(a), 1.51 * sin(a), 3.58), (1.51 * cos(a), 1.51 * sin(a), 3.95), (1.51 * cos(a), 1.51 * sin(a), ALTO)], .005, 6, 2), 'acero')
for x in (-3.9, 3.9): # carril con proyectores
    p(caja((.05, 6.4, .05), (x, 0, ALTO - .06), .004), 'marco')
    for y in (-2.6, -.9, .9, 2.6): d = V(-x, -y * .6, -2.9); d = d / np.linalg.norm(d); p(torno([(.045, -.10), (.055, -.08), (.055, .10)], V(x, y, ALTO - .20), tuple(d), 20, .004), 'marco'); p(torno([(.044, .096), (.044, .103)], V(x, y, ALTO - .20), tuple(d), 18, .001), 'panel')

# Postes con cinta: rodean la tarima y dejan libre el frente
p = Pieza('postes', 'suelo', 1); ang = [radians(-90 + q) for q in (48, 84, 120, 156, 192, 228, 264, 312)]; Q = [V(1.92 * cos(a), 1.92 * sin(a), 0) for a in ang]
for q in Q: p(torno([(.15, 0), (.15, .012), (.03, .030), (.022, .05), (.022, .93), (.032, .935), (.032, .99), (.026, 1.0)], q, (0, 0, 1), 28, .002), 'poste')
for a, b in zip(Q[:-1], Q[1:]):
    n = 12; vs = []; fs = []
    for i in range(n + 1): t = i / n; c = a + (b - a) * t; z = .955 - .07 * 4 * t * (1 - t); vs += [(c[0], c[1], z - .024), (c[0], c[1], z + .024)]
    fs = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]; o = len(vs); nn = np.cross(b - a, V(0, 0, 1)); nn = nn / np.linalg.norm(nn) * .005; vs += [(x + nn[0], y + nn[1], z) for x, y, z in vs]; fs += [tuple(o + i for i in f[::-1]) for f in fs]
    for i in range(n):   # cantos: la cinta es un volumen cerrado
        for e in (0, 1): j = 2 * i + e; fs.append((j, j + 2, o + j + 2, o + j) if e else (j, o + j, o + j + 2, j + 2))
    fs += [(0, 1, o + 1, o), (2 * n, o + 2 * n, o + 2 * n + 1, 2 * n + 1)]; p((np.array(vs), fs), 'cinta')

# Aro de luz con trípode; el teléfono va en el centro
p = Pieza('tripode', 'suelo', 1)
for i in range(3): a = 2 * pi * i / 3 + .3; p(cable([(.02 * cos(a), .02 * sin(a), .62), (.18 * cos(a), .18 * sin(a), .34), (.36 * cos(a), .36 * sin(a), .015)], .011, 8, 3), 'marco'); p(torno([(.016, 0), (.016, .03)], (.36 * cos(a), .36 * sin(a), 0), (0, 0, 1), 12, .003), 'caucho' if 'caucho' in MAT else 'goma')
p(torno([(.018, .40), (.018, .95), (.013, .96), (.013, 1.46)], (0, 0, 0), (0, 0, 1), 16, .002), 'marco'); p(aro(.170, .228, .028, (0, 0, 1.56), (0, 1, 0), 56, .006), 'marco'); p(aro(.174, .224, .006, (0, -.016, 1.56), (0, 1, 0), 56, .001), 'aro'); p(caja((.05, .03, .13), (0, .01, 1.47), .006), 'marco')

# Teléfono: 71,5 × 149,6 × 8,3 mm; la pantalla mira a -y
def contorno(w, h, r, n=8): return [(sx * (w / 2 - r) + r * cos(a0 + pi / 2 * i / n), sy * (h / 2 - r) + r * sin(a0 + pi / 2 * i / n)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 3 * pi / 2)) for i in range(n + 1)]
def frente(w, h, r, e, y, b=.0006): v, f = perfilado(contorno(w, h, r), e, (0, 0, 0), b=b); return np.array([(x, y - z, q) for x, q, z in v]), f
p = Pieza('telefono', 'suelo', 1)
p(frente(.0715, .1496, .0115, .0078, 0, .0012), 'titanio'); p(frente(.0695, .1476, .0108, .0006, -.0040, .0002), 'pantalla'); p(frente(.0695, .1476, .0108, .0006, .0040, .0002), 'espalda')
v, f = frente(.0375, .0390, .0098, .0022, .0052, .0007); p((v + V(.0135, 0, .0515), f), 'espalda')
for x, z in ((.0225, .0610), (.0225, .0420), (.0045, .0515)): c = V(x, .0066, z); p(torno([(.0078, -.001), (.0078, .0016), (.0070, .0020)], c, (0, 1, 0), 28, .0003), 'titanio'); p(torno([(.0064, .0014), (.0064, .0022)], c, (0, 1, 0), 24, .0002), 'lente')
p(torno([(.0026, 0), (.0026, .0008)], V(.0045, .0063, .0640), (0, 1, 0), 14, .0001), 'tarima')
