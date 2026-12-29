"""Memotong lembar aset berlatar magenta menjadi sprite piksel asli, lalu menulis src/art.js.

Gambar dari AI memakai "piksel besar" yang ukurannya tidak tepat sama. Untuk tiap sprite, garis potong dicari
mengikuti tepi piksel itu, lalu tiap kotak diambil satu warna. Hasilnya tajam di ukuran berapa pun.

    python3 tools/slice.py            memproses semua lembar yang ada di folder aset
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/aset-asli'
PARTS = 'head body arm leg wpn off'.split()
SHEETS = {
    '1-karakter.png': (4, 4, 'warrior duelist berserker conqueror knight paladin guardian mage sorcerer archmage destroyer sage arcanist dominator cart summon'.split()),
    '2-monster.png': (5, 4, 'slime jamur babi kelelawar kaktus kadal mata hantu tengkorak golem kucing katak burung kura rubah kunang serigala naga rimba nagaroh'.split()),
    '3-ikon.png': (8, 6, ('sword swirl heart shield wind moon axe flame ice bolt drop star leaf skull golem hammer sun cross quake spirit flask meteor dragon kiri '
                          'helm zirah sepatu cincin gold gem ticket wood stone ore ess egg exp gear tent cart map paw book tower cog check lock list').split()),
    '5-status.png': (8, 5, ('fisik api air angin cahaya gelap st_atk st_spd st_def st_bakar st_racun st_lambat st_lemah st_pecah st_rapuh st_buta st_basah st_dingin st_beku st_pingsan '
                            'p_otot p_insting p_sirkuit p_selubung p_tapak p_celah p_tameng p_balas p_membara p_gema p_akar p_spora p_didih p_doa p_hawa p_panen p_takluk p_kokoh p_sisa p_ikatan').split()),
    '6-rig-warrior.png': (7, 6, [c + '.' + p for p in PARTS for c in 'warrior duelist berserker conqueror knight paladin guardian'.split()]),
    '7-rig-mage.png': (7, 6, [c + '.' + p for p in PARTS for c in 'mage sorcerer archmage destroyer sage arcanist dominator'.split()]),
    '8-vfx-1.png': (8, 5, [k + i for k in ('tebas pusaran hantam napas apibola pakues percik embun tikam angin bulan dinding tombak sumpah bara rantai fokus rimba lumut mataair').split() for i in '12']),
    '9-vfx-2.png': (8, 5, [k + i for k in ('amuk darah gempa cahaya palu berkat badai tpetir lingkar golem wabah restu seribu titah benteng hukuman bintang surya nagaroh musim').split() for i in '12']),
}
KEYS = ['hero', 'foe', 'icon', 'extra', 'rig1', 'rig2', 'vfx1', 'vfx2']


def pitch(img):
    """Lebar rata-rata satu piksel besar, dari pengulangan tepi di seluruh lembar."""
    out = []
    for ax in (1, 0):
        v = np.abs(np.diff(img, axis=ax)).sum(2).sum(1 - ax).astype(float)
        v -= v.mean(); n = np.arange(len(v)); ps = np.arange(3.5, 12, .02)
        out.append(ps[np.argmax([abs((v * np.exp(-2j * np.pi * n / p)).sum()) for p in ps])])
    return float(np.mean(out))


def cuts(edge, p):
    """Garis potong dengan jarak sekitar p yang jatuh di tepi terkuat."""
    n = len(edge); lo, hi = max(2, int(np.floor(p * .72))), int(np.ceil(p * 1.3)); e = edge / (edge.mean() + 1e-9)
    best = np.full(n, -1e18); prev = np.full(n, -1); best[:hi] = 0
    for i in range(lo, n):
        for d in range(lo, hi + 1):
            if i >= d:
                s = best[i - d] + min(e[i], 4) - .55 * ((d - p) / 1.0) ** 2
                if s > best[i]: best[i], prev[i] = s, i - d
    i = n - 1 - int(np.argmax(best[::-1][:hi])); out = [i]
    while prev[i] >= 0: i = prev[i]; out.append(i)
    return out[::-1]


def sprite(img, mask, p):
    ys, xs = np.where(mask); pad = int(p) + 1
    y0, y1, x0, x1 = max(0, ys.min() - pad), ys.max() + pad, max(0, xs.min() - pad), xs.max() + pad
    c, m = img[y0:y1, x0:x1], mask[y0:y1, x0:x1]; key = np.where(m[..., None], c, 0)
    gx = np.r_[0, np.abs(np.diff(key, axis=1)).sum(2).sum(0)]; gy = np.r_[0, np.abs(np.diff(key, axis=0)).sum(2).sum(1)]
    cx, cy = cuts(gx.astype(float), p), cuts(gy.astype(float), p); out = np.zeros((len(cy) - 1, len(cx) - 1, 4), np.uint8)
    for j in range(len(cy) - 1):
        for i in range(len(cx) - 1):
            b, bm = c[cy[j]:cy[j + 1], cx[i]:cx[i + 1]], m[cy[j]:cy[j + 1], cx[i]:cx[i + 1]]
            if bm.mean() < .5: continue
            q = b[1:-1, 1:-1][bm[1:-1, 1:-1]] if min(b.shape[:2]) > 3 and bm[1:-1, 1:-1].any() else b[bm]
            out[j, i, :3] = np.median(q, axis=0); out[j, i, 3] = 255
    ys, xs = np.where(out[..., 3]); return Image.fromarray(out[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')


VIOLET = 'gelap p_gema p_panen fokus1 fokus2 bulan1 bulan2 surya1 surya2 wabah1 wabah2'.split()


def despill(im):
    """Membuang sisa latar magenta yang tercampur di celah dan tepi gambar yang warnanya bukan ungu."""
    a = np.array(im); r, g, b = (a[..., i].astype(int) for i in range(3)); a[(np.minimum(r, b) - g > 80) & (abs(r - b) < 90) & (np.maximum(r, b) > 165), 3] = 0; return Image.fromarray(a, 'RGBA')


def sheet(path, cols, rows, names):
    img = np.array(Image.open(path).convert('RGB')).astype(int); h, w, _ = img.shape
    bg = np.median(np.concatenate([img[:4].reshape(-1, 3), img[-4:].reshape(-1, 3)]), axis=0); dist = np.abs(img - bg).sum(2)
    # Magenta yang tersambung ke tepi lembar adalah latar; di dalam sprite hanya magenta murni yang dibuang, supaya warna ungu aman.
    near, _ = ndimage.label(dist < 170); edge = np.unique(np.r_[near[0], near[-1], near[:, 0], near[:, -1]]); fg = ~(np.isin(near, edge[edge > 0]) | (dist < 45))
    p = pitch(img); lab, n = ndimage.label(fg, np.ones((3, 3))); size = np.bincount(lab.ravel()); com = ndimage.center_of_mass(fg, lab, range(1, n + 1))
    cell = np.full(n + 1, -1)
    for i, (y, x) in enumerate(com, 1):
        if size[i] > 12: cell[i] = min(rows - 1, int(y / h * rows)) * cols + min(cols - 1, int(x / w * cols))
    fx = 'vfx' in path
    if fx:  # serpihan yang melewati batas sel ikut gambar besar terdekat
        box = ndimage.find_objects(lab); gap = lambda a, b: max(0, a[1].start - b[1].stop, b[1].start - a[1].stop) + max(0, a[0].start - b[0].stop, b[0].start - a[0].stop); main = {}
        for i in range(1, n + 1):
            if cell[i] >= 0 and size[i] > size[main.get(cell[i], 0)] * (cell[i] in main): main[cell[i]] = i
        for i in range(1, n + 1):
            c = cell[i]
            if c >= 0 and main[c] != i and size[i] < size[main[c]] * .2: cell[i] = min([c] + [d for d in (c - 1, c + 1) if d in main and d // cols == c // cols], key=lambda d: gap(box[i - 1], box[main[d] - 1]))
    out = {}
    for k, name in enumerate(names):
        m = cell[lab] == k
        if not m.any(): raise SystemExit(f'{path}: sel {k + 1} ({name}) kosong')
        s = sprite(img, m, p); out[name] = despill(s) if (fx or '5-status' in path) and name not in VIOLET else s
    print(os.path.basename(path), 'piksel besar', round(p, 2), {k: v.size for k, v in out.items()}); return out


def pack(sprites):
    """Menata sprite dalam baris dan mengembalikan gambar serta letak tiap sprite."""
    x = y = row = 0; pos = {}; W = 512
    for k, s in sorted(sprites.items(), key=lambda t: -t[1].height):
        if x + s.width > W: x, y, row = 0, y + row + 1, 0
        pos[k] = [x, y, s.width, s.height]; x += s.width + 1; row = max(row, s.height)
    im = Image.new('RGBA', (W, y + row)); [im.paste(s, tuple(pos[k][:2])) for k, s in sprites.items()]; return im, pos


def uri(im, **kw):
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()


art = {}
for i, (f, (c, r, names)) in enumerate(SHEETS.items()):
    path = os.path.join(SRC, f)
    if not os.path.exists(path): continue
    im, pos = pack(sheet(path, c, r, names)); im = im.quantize(255, method=Image.Quantize.FASTOCTREE, dither=0); im.save(os.path.join(ROOT, 'art', f)); art[KEYS[i]] = {'src': uri(im), 'pos': pos}
bg = os.path.join(SRC, '4-latar.png')
if os.path.exists(bg):
    im = Image.open(bg).convert('RGB'); w, h = im.size; s = Image.new('RGB', (1008, 1504)); e = 4  # e: buang garis batas antarsel
    for k in range(8):
        x, y = k % 2 * w / 2, k // 2 * h / 4; c = im.crop((round(x) + e, round(y) + e, round(x + w / 2) - e, round(y + h / 4) - e))
        s.paste(c if c.size == (504, 376) else c.resize((504, 376), Image.LANCZOS), (k % 2 * 504, k // 2 * 376))
    b = io.BytesIO(); s.save(b, 'WEBP', quality=88, method=6); open(os.path.join(ROOT, 'art', '4-latar.webp'), 'wb').write(b.getvalue())
    art['bg'] = {'src': 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()}
open(os.path.join(ROOT, 'src', 'art.js'), 'w').write('// Dibuat oleh tools/slice.py dari lembar aset. Jangan diubah langsung.\nconst Art = ' + json.dumps(art) + ';\n')
print('src/art.js', os.path.getsize(os.path.join(ROOT, 'src', 'art.js')) // 1024, 'KB')
