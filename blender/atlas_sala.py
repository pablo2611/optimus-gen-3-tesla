"""Empaqueta a los influencers (gestos y ropa) y las fachadas horneadas.
Uso: python blender/atlas_sala.py <activos> <datos de influencers> <horneado de fachadas> <destino>"""
import sys, glob, json, gzip, struct, array
from PIL import Image
EN, DA, HO, DE = sys.argv[1:5]; N = 8; J = [json.load(open(f'{DA}/i{i:02d}.json')) for i in range(N)]
W = Image.new('RGBA', (4096, 3072), (20, 20, 22, 255))
for i, j in enumerate(J):
    x, y = i % 4 * 1024, i // 4 * 1536; g = lambda s: (glob.glob(f'{EN}/{j["av"]}/*_{s}_color.tga') + [None])[0]
    b = Image.open(g('body')).convert('RGB').resize((1024, 1024), Image.LANCZOS); W.paste(b, (x, y)); W.paste(Image.open(g('head')).convert('RGB').resize((512, 512), Image.LANCZOS), (x, y + 1024)); o = g('opacity')
    if o: W.paste(Image.open(o).convert('RGBA').resize((512, 512), Image.LANCZOS), (x + 512, y + 1024))
W.save(DE + '/influencers.webp', quality=82, method=6, exact=True); W.convert('RGB').resize((1024, 768)).save(DA + '/hoja.jpg')
cab = json.dumps([dict(n=j['n'], t=len(j['i']), tel=j['tel'], g=j['gesto']) for j in J]).encode(); cab += b' ' * (-len(cab) % 4)
cu = b''.join(array.array('H', j['i']).tobytes() + array.array('H', [round(u * 65535) for u in j['uv']]).tobytes() for j in J) + b''.join(open(f'{DA}/i{i:02d}.bin', 'rb').read() for i in range(N))
z = gzip.compress(struct.pack('<I', len(cab)) + cab + cu, 9, mtime=0); open(DE + '/influencers.bin', 'wb').write(z); print('influencers.bin', len(z) // 1024, 'KB')
# Fachadas: color con la máscara de cristales en el canal alfa (0 = vidrio)
F = Image.new('RGBA', (1024, 8192))
for i in range(8):
    c = Image.open(f'{HO}/{i}_color.png').convert('RGB').resize((1024, 1024), Image.LANCZOS); c.putalpha(Image.open(f'{HO}/{i}_mascara.png').convert('L').resize((1024, 1024), Image.LANCZOS)); F.paste(c, (0, i * 1024))
F.save(DE + '/fachadas.webp', quality=80, method=6, exact=True)
