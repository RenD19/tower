"""Memotong lembar gaya kartun berlatar magenta menjadi gambar bertepi halus, lalu menulis src/art-kartun.js.

    python3 tools/slice_kartun.py [folder aset]

Menambah rambut, pakaian, atau senjata: tambahkan lembar baru ke SHEETS dengan nama seperti 'hair.<nama>',
'<set>.hat|body|arm|leg|off', dan 'wpn.<nama>'. Rig membaca nama itu tanpa perubahan kode lain.
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/aset-kartun'
W, M = 'warrior duelist berserker conqueror knight paladin guardian'.split(), 'mage sorcerer archmage destroyer sage arcanist dominator'.split()
wardrobe = lambda cls: [f'{c}.{p}' if p != 'wpn' else f'wpn.{c}' for p in 'hat body arm leg wpn off'.split() for c in cls]
SHEETS = {  # berkas: (kolom, baris, nama tiap sel)
    '1-tokoh.png': (4, 4, [None, None, 'cart', 'golem'] + [None] * 12),  # tubuh dan rambutnya sudah diganti lembar 1d
    '1d-manekin-pose.png': (5, 3, [f'{s}.{p}' for s in ('pria', 'wanita') for p in 'full head body arm leg'.split()] + ['hair.' + k for k in 'pendek panjang kuncir kepang bob'.split()]),
    '2-monster.png': (5, 4, ['foe.' + k for k in 'slime jamur babi kelelawar kaktus kadal mata hantu tengkorak golem kucing katak burung kura rubah kunang serigala naga rimba nagaroh'.split()]),
    '5-status.png': (8, 5, 'fisik api air angin cahaya gelap st_atk st_spd st_def st_bakar st_racun st_lambat st_lemah st_pecah st_rapuh st_buta st_basah st_dingin st_beku st_pingsan p_otot p_insting p_sirkuit p_selubung p_tapak p_celah p_tameng p_balas p_membara p_gema p_akar p_spora p_didih p_doa p_hawa p_panen p_takluk p_kokoh p_sisa p_ikatan'.split()),
    '6-pakaian-warrior.png': (7, 6, wardrobe(W)),
    '7-pakaian-mage.png': (7, 6, wardrobe(M)),
}


def matte(img):
    """Latar magenta menjadi alpha halus. Hanya piksel yang tersambung ke latar yang disentuh, jadi ungu di dalam garis tepi aman."""
    r, g, b = (img[..., i].astype(float) for i in range(3)); key = np.clip((np.minimum(r, b) - g) / 255, 0, 1)
    lab, _ = ndimage.label(key > .12, np.ones((3, 3))); pure = np.unique(lab[key > .9]); bg = np.isin(lab, pure[pure > 0])
    a = np.where(bg, 1 - key, 1.); a[a < .06] = 0; safe = np.maximum(a, .06)[..., None]
    out = np.clip((img - (1 - a[..., None]) * np.array([255, 0, 255])) / safe, 0, 255); out[a == 0] = 0; return np.dstack([out, a * 255]).round().astype(np.uint8)


def sheet(path, cols, rows, names):
    img = matte(np.array(Image.open(path).convert('RGB'))); h, w, _ = img.shape; lab, n = ndimage.label(img[..., 3] > 40, np.ones((3, 3)))
    size = np.bincount(lab.ravel()); com = ndimage.center_of_mass(lab > 0, lab, range(1, n + 1)); cell = np.full(n + 1, -1)
    for i, (y, x) in enumerate(com, 1):
        if size[i] > 30: cell[i] = min(rows - 1, int(y / h * rows)) * cols + min(cols - 1, int(x / w * cols))
    out = {}
    for k, name in enumerate(names):
        if not name: continue
        m = cell[lab] == k
        if not m.any(): raise SystemExit(f'{path}: sel {k + 1} ({name}) kosong')
        m = ndimage.binary_dilation(m, iterations=2) & ((lab == 0) | m); ys, xs = np.where(m); s = np.where(m[..., None], img, 0)[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; out[name] = Image.fromarray(s, 'RGBA')
    if 'cart' in out:  # sisa latar yang bercampur cahaya lentera
        a = np.array(out['cart']); c = a.astype(int); a[np.minimum(c[..., 0], c[..., 2]) - c[..., 1] > 70, 3] = 0; out['cart'] = Image.fromarray(a, 'RGBA')
    if '5-status' in path: out = {k: v.resize([max(1, round(n * 96 / max(v.size))) for n in v.size], Image.LANCZOS) for k, v in out.items()}  # ikon kecil tidak perlu sebesar aslinya
    print(os.path.basename(path), {k: v.size for k, v in out.items()}); return out


def pack(sprites, width=1024):
    x = y = row = 0; pos = {}
    for k, s in sorted(sprites.items(), key=lambda t: -t[1].height):
        if x + s.width > width: x, y, row = 0, y + row + 2, 0
        pos[k] = [x, y, s.width, s.height]; x += s.width + 2; row = max(row, s.height)
    im = Image.new('RGBA', (width, y + row)); [im.paste(s, tuple(pos[k][:2])) for k, s in sprites.items()]; return im, pos


if __name__ == '__main__':
    art = {}; os.makedirs(os.path.join(ROOT, 'art', 'kartun'), exist_ok=True)
    for f, (c, r, names) in SHEETS.items():
        path = os.path.join(SRC, f)
        if not os.path.exists(path): continue
        im, pos = pack(sheet(path, c, r, names)); b = io.BytesIO(); im.save(b, 'WEBP', quality=86, method=6, alpha_quality=95)
        open(os.path.join(ROOT, 'art', 'kartun', f[:-4] + '.webp'), 'wb').write(b.getvalue()); art[f[:-4]] = {'src': 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(), 'pos': pos}
    out = os.path.join(ROOT, 'src', 'art-kartun.js')
    open(out, 'w').write('// Dibuat oleh tools/slice_kartun.py. Jangan diubah langsung.\nconst ArtKartun = ' + json.dumps(art) + ';\n'); print('src/art-kartun.js', os.path.getsize(out) // 1024, 'KB')
