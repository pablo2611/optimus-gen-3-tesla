"""Ropa, piel y relieve de cada influencer, y fachadas horneadas.
Uso: python blender/atlas_sala.py <activos> <datos de influencers> <horneado de fachadas | -> <destino> [índices]
Hoja de 1536×2560 por persona. El canal alfa dice qué es cada punto: 128 pelo, 170 ropa, 212 piel, 255 ojo; en los mechones es su transparencia."""
import sys, glob, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
EN, DA, HO, DE = sys.argv[1:5]; QUE = [int(i) for i in sys.argv[5:]] or range(8); W, H = 1536, 2560

def suave(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), 'float32') / 255

def persona(i):
    j = json.load(open(f'{DA}/i{i}.json')); g = lambda s: (glob.glob(f'{EN}/{j["av"]}/*_{s}.tga') + [None])[0]
    abre = lambda s, t, m='RGB': Image.open(g(s)).convert(m).resize(t, Image.LANCZOS)
    cu, ca = abre('body_color', (1536, 1536)), abre('head_color', (1024, 1024)); mec = abre('opacity_color', (512, 1024), 'RGBA') if g('opacity_color') else None
    # Piel: lo que se parece a las mejillas en tono. El resto de la cabeza es pelo; el del cuerpo, ropa.
    C = np.asarray(ca, 'float32'); ref = np.median(C[380:430, 400:624].reshape(-1, 3), 0); lr = ref.sum()
    def piel(im, minimo):
        a = np.asarray(im, 'float32') + 3; l = a.sum(2); d = np.hypot(np.log(a[..., 0] / a[..., 1]) - np.log(ref[0] / ref[1]), .8 * (np.log(a[..., 1] / a[..., 2]) - np.log(ref[1] / ref[2])))
        return suave(np.clip((.34 - d) / .10, 0, 1) * np.clip((l / lr - minimo) / .12, 0, 1), 2.5)
    pc, ph = piel(cu, .55), piel(ca, .40); yy, xx = np.mgrid[0:1024, 0:1024] / 1024
    ph *= np.where(yy < .5, np.clip((1 - np.hypot((xx - .5) / .285, (yy - .36) / .245)) * 10, 0, 1), 1); ph[(yy > .86 - (xx - .5) * .92) & (xx > .45)] = 0   # el pelo rubio tiene tono de piel: manda el sitio
    cara = np.clip((1 - np.hypot((xx - .5) / .185, (yy - .335) / .165)) * 8, 0, 1); ph = np.maximum(ph, cara); ph[(yy > .5) & (yy < .6) & (abs(xx - .5) < .2)] = 1   # cejas, labios y barba siguen siendo cara
    K = np.asarray(cu, 'float32'); l = K.sum(2); z = (pc > .5); med = np.median(K[z], 0); tope = med.sum() * 1.06; f = np.where(l > tope, (tope + (l - tope) * .25) / np.maximum(l, 1), 1); claro = suave(pc + (suave(pc, 14) > .25) * (l > tope), 1.5)[..., None]
    K2 = K * f[..., None]; K2 = K2 * .6 + .4 * np.where((l > tope)[..., None], med * (K2.sum(2) / med.sum())[..., None], K2); cu = Image.fromarray((K * (1 - claro) + K2 * claro).clip(0, 255).astype('uint8'))
    A = np.full((H, W), 170, 'float32'); A[:1536] = 170 + 42 * pc; A[1536:, :1024] = 128 + 84 * ph
    cx, cy, r = j['ojo'][0] * W, j['ojo'][1] * H, 62; Y, X = np.mgrid[0:H, 0:W]; A[(np.hypot(X - cx, Y - cy) < r) & (Y > 1536)] = 255
    hoja = Image.new('RGB', (W, H), (20, 20, 22)); hoja.paste(cu, (0, 0)); hoja.paste(ca, (0, 1536))
    if mec: hoja.paste(mec.convert('RGB'), (1024, 1536)); A[1536:, 1024:] = np.asarray(mec)[..., 3]
    a = Image.fromarray(A.round().astype('uint8')); G = hoja.copy(); G.putalpha(a); G.save(f'{DE}/persona{i}-g.webp', quality=86, method=5, exact=True, alpha_quality=70)
    G = hoja.resize((W // 2, H // 2), Image.LANCZOS); G.putalpha(a.resize((W // 2, H // 2), Image.LANCZOS)); G.save(f'{DE}/persona{i}.webp', quality=80, method=5, exact=True, alpha_quality=60)
    # Relieve: x e y como dos imágenes grises, una al lado de la otra; así el WebP no mezcla los ejes
    def normal(s, t, color):
        if g(s):
            n = np.asarray(Image.open(g(s)).convert('RGB').resize(t, Image.LANCZOS), 'float32')[..., :2].copy(); d = lambda c, e: np.gradient(n[..., c], axis=e)[10:-10, 10:-10].ravel()
            # Un relieve real no tiene rotacional: así se sabe si el verde apunta hacia arriba. Dos caras de la biblioteca vienen al revés.
            if np.corrcoef(d(0, 0), d(1, 1))[0, 1] > 0: n[..., 1] = 255 - n[..., 1]
            return n
        l = np.asarray(color.convert('L').resize(t, Image.LANCZOS), 'float32'); l = suave(l / 255, 1.2) - suave(l / 255, 9); k = 260   # sin relieve original: los pliegues salen de la foto
        return np.stack([128 - np.gradient(l, axis=1) * k * 2, 128 + np.gradient(l, axis=0) * k * 2], 2)
    N = np.full((H // 2, W // 2, 2), 128, 'float32'); N[:768] = normal('body_normal', (768, 768), cu); N[768:, :512] = normal('head_normal', (512, 512), ca)
    Image.fromarray(np.clip(np.concatenate([N[..., 0], N[..., 1]], 1), 0, 255).round().astype('uint8')).convert('RGB').save(f'{DE}/persona{i}-n.webp', quality=84, method=5)
    a.resize((384, 640)).save(f'{DA}/mascara{i}.png'); return i

if __name__ == '__main__':
    with ProcessPoolExecutor(4) as e: print('personas', list(e.map(persona, QUE)))
    if HO != '-':   # Fachadas: color con la máscara de cristales en el canal alfa (0 = vidrio)
        F = Image.new('RGBA', (1024, 8192))
        for i in range(8):
            c = Image.open(f'{HO}/{i}_color.png').convert('RGB').resize((1024, 1024), Image.LANCZOS); c.putalpha(Image.open(f'{HO}/{i}_mascara.png').convert('L').resize((1024, 1024), Image.LANCZOS)); F.paste(c, (0, i * 1024))
        F.save(DE + '/fachadas.webp', quality=80, method=6, exact=True)
