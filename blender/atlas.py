"""Une las casillas de coches y personas en dos atlas y empaqueta a los peatones en un solo archivo.
Uso: python blender/atlas.py <horneado de coches> <activos de gente> <datos de gente> <destino> <zips de fachadas> <panorámicas>"""
import sys, glob, io, zipfile, json, gzip, struct, array
from PIL import Image, ImageChops, ImageDraw
CO, GE, DA, DE = sys.argv[1:5]; FA = sys.argv[5]
W = Image.new('RGB', (3072, 1536))
for i, k in enumerate('taxi sedan suv camion ambulancia furgon bus patrulla'.split()):
    c = Image.open(f'{CO}/{k}_c.png').convert('RGB').resize((768, 768), Image.LANCZOS); a = Image.open(f'{CO}/{k}_ao.png').convert('L').point(lambda v: int(255 * (.30 + .70 * (v / 255) ** .8)))
    if k == 'bus':  # los colores de los autobuses de Nueva York: blanco con franja azul
        h, sa, v = c.convert('HSV').split(); calido = ImageChops.multiply(sa.point(lambda x: 255 if x > 110 else 0), h.point(lambda x: 255 if x < 50 or x > 235 else 0)); c = Image.composite(Image.composite(Image.new('RGB', c.size, (10, 52, 140)), Image.new('RGB', c.size, (230, 232, 235)), h.point(lambda x: 255 if x < 14 or x > 235 else 0)), c, calido)
    W.paste(ImageChops.multiply(c, Image.merge('RGB', (a, a, a))), (i % 4 * 768, i // 4 * 768))
W.save(DE + '/trafico.webp', quality=84, method=6)
AV = 'Business_Female_01 Business_Male_02 Business_Male_03 Female_Adult_04 Female_Adult_07 Female_Adult_09 Female_Adult_15 Male_Adult_05 Male_Adult_07 Male_Adult_10 Male_Adult_12 Male_Adult_17 Police_Male_01'.split()
W = Image.new('RGBA', (3584, 1536), (20, 20, 22, 255)); T = [(13, 14, 17), (13, 14, 17), (143, 20, 20), (21, 24, 32), (200, 160, 26), (26, 44, 85)]
for i, a in enumerate(AV):
    x, y = i % 7 * 512, i // 7 * 768; g = lambda s: (glob.glob(f'{GE}/{a}/*_{s}_color.tga') + [None])[0]
    b = Image.open(g('body')).convert('RGB').resize((512, 512), Image.LANCZOS)
    if a.startswith('Police'):  # uniforme azul marino y sin las insignias del original
        d = ImageDraw.Draw(b); d.rectangle((50, 250, 96, 284), fill=b.getpixel((40, 268))); d.rectangle((412, 250, 456, 286), fill=b.getpixel((404, 268)))
        m = b.copy(); m = m.point(lambda v: v); r, gg, bb = b.split(); azul = ImageChops.subtract(bb, r).point(lambda v: 255 if v > 22 else v * 11); b = Image.composite(ImageChops.multiply(b, Image.new('RGB', b.size, (62, 74, 120))), b, azul)
    W.paste(b, (x, y)); W.paste(Image.open(g('head')).convert('RGB').resize((256, 256), Image.LANCZOS), (x, y + 512)); o = g('opacity')
    if o: W.paste(Image.open(o).convert('RGBA').resize((256, 224), Image.LANCZOS), (x + 256, y + 512))
    W.paste(T[i % 6] + (255,), (x + 256, y + 736, x + 512, y + 768))
W.save(DE + '/gente.webp', quality=82, method=6, exact=True)
J = [json.load(open(f'{DA}/p{i:02d}.json')) for i in range(len(AV))]; cab = json.dumps([dict(n=j['n'], t=len(j['i']), c=j['ciclo'], p=j['par']) for j in J]).encode(); cab += b' ' * (-len(cab) % 4)
cu = b''.join(array.array('H', j['i']).tobytes() + array.array('H', [round(u * 65535) for u in j['uv']]).tobytes() for j in J) + b''.join(open(f'{DA}/p{i:02d}.bin', 'rb').read() for i in range(len(AV)))
z = gzip.compress(struct.pack('<I', len(cab)) + cab + cu, 9, mtime=0); open(DE + '/gente.bin', 'wb').write(z); print('gente.bin', len(z) // 1024, 'KB')

# Fachadas de ambientCG: muro a 512 y ventanas encendidas a 1024, una debajo de otra
MU, VE = Image.new('RGB', (512, 4096)), Image.new('RGB', (1024, 8192))
for i, f in enumerate('018B 019B 020B 021B 022B 023B 024B 025B'.split()):
    z = zipfile.ZipFile(f'{FA}/2k{f}.zip'); g = lambda t: Image.open(io.BytesIO(z.read(next(x for x in z.namelist() if x.endswith(t + '.jpg'))))).convert('RGB'); MU.paste(g('_Color').resize((512, 512), Image.LANCZOS), (0, i * 512)); VE.paste(g('_Emission').resize((1024, 1024), Image.LANCZOS), (0, i * 1024))
MU.save(DE + '/muros.webp', quality=80, method=6); VE.save(DE + '/ventanas.webp', quality=74, method=6)
# Escaparates: vistas rectas sacadas de panorámicas de Poly Haven (CC0), dos por local
import numpy as np
TI = sys.argv[6]; VI = [('phone_shop', 20, -70), ('decor_shop', -150, 60), ('decor_shop', 130, -40), ('bush_restaurant', -95, 60), ('comfy_cafe', -130, 75), ('royal_esplanade', -60, 40), ('leadenhall_market', -75, 70), ('aft_lounge', -60, 110)]
ES = Image.new('RGB', (512, 512 * 16))
for i, (n, *g) in enumerate(VI):
    P = np.asarray(Image.open(f'{TI}/{n}.png').convert('RGB')); h, w, _ = P.shape
    for j, a in enumerate(g):
        u, v = np.meshgrid(np.linspace(-1, 1, 1024) * 1.05, np.linspace(.70, -.52, 1024)); lon = np.arctan(u) + np.radians(a); lat = np.arctan(v / np.sqrt(1 + u * u)); q = P[np.clip(((.5 - lat / np.pi) * h).astype(int), 0, h - 1), ((lon / (2 * np.pi) + .5) * w).astype(int) % w]
        ES.paste(Image.fromarray(q).resize((512, 512), Image.LANCZOS), (0, (i * 2 + j) * 512))
ES.save(DE + '/tiendas.webp', quality=78, method=6)
