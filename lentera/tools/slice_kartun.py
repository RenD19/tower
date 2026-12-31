"""Memotong lembar gaya kartun berlatar magenta menjadi gambar bertepi halus, lalu menulis src/art-kartun.js.

    python3 tools/slice_kartun.py [folder aset]

Menambah rambut, pakaian, atau senjata: tambahkan lembar baru ke SHEETS dengan nama seperti 'hair.<nama>',
'<set>.hat|body|arm|leg|off', dan 'wpn.<nama>'. Rig membaca nama itu tanpa perubahan kode lain.
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/aset-kartun'
W, M = 'warrior duelist berserker conqueror knight paladin guardian'.split(), 'mage sorcerer archmage destroyer sage arcanist dominator'.split()
PIECE, BACK = 'hat body arm leg wpn off'.split(), 'body leg off'.split()
# Tokoh tidak memakai hiasan kepala (permintaan j), jadi baris 'hat' dilewati.
wardrobe = lambda cls: [None if p == 'hat' else f'{c}.{p}' if p != 'wpn' else f'wpn.{c}' for p in 'hat body arm leg wpn off'.split() for c in cls]
SHEETS = {  # berkas: (kolom, baris, nama tiap sel)
    '1-tokoh.png': (4, 4, [None, None, 'cart', 'golem'] + [None] * 12),  # tubuh dan rambutnya sudah diganti lembar 1d
    '1d-manekin-pose.png': (5, 3, [f'{s}.{p}' for s in ('pria', 'wanita') for p in 'full head body arm leg'.split()] + ['hair.' + k for k in 'pendek panjang kuncir kepang bob'.split()]),
    # Tampak belakang, kotaknya sama dengan 1d. Lengan dan kaki memakai gambar depan. Gambar dari ChatGPT; tools/gambar_belakang.js membuat pola awalnya.
    '1e-manekin-belakang.png': (5, 3, [f'back.{s}.{p}' if p in ('head', 'body') else None for s in ('pria', 'wanita') for p in 'full head body arm leg'.split()] + ['back.hair.' + k for k in 'pendek panjang kuncir kepang bob'.split()]),
    # Nama ikon sama dengan ikon lama di game. 'apel' dst. belum dipakai.
    '3-ikon.png': (8, 5, ['ic.' + k for k in 'sword staff book2 shield helm zirah sepatu cincin gold gem ticket wood stone ore ess egg exp gear tent cart map paw book tower cog check lock list kaus tim bos gerbang rumah medali kompas apel apel2 petir harta jam'.split()]),
    '2-monster.png': (5, 4, ['foe.' + k for k in 'slime jamur babi kelelawar kaktus kadal mata hantu tengkorak golem kucing katak burung kura rubah kunang serigala naga rimba nagaroh'.split()]),
    '5-status.png': (8, 5, 'fisik api air angin cahaya gelap st_atk st_spd st_def st_bakar st_racun st_lambat st_lemah st_pecah st_rapuh st_buta st_basah st_dingin st_beku st_pingsan p_otot p_insting p_sirkuit p_selubung p_tapak p_celah p_tameng p_balas p_membara p_gema p_akar p_spora p_didih p_doa p_hawa p_panen p_takluk p_kokoh p_sisa p_ikatan'.split()),
    '6-pakaian-warrior.png': (7, 6, wardrobe(W)),
    '7-pakaian-mage.png': (7, 6, wardrobe(M)),
    # Tampak belakang pakaian. Lembar Mage berisi pasangan depan dan belakang; hanya yang belakang dipakai. Lengan dan senjata memakai gambar depan.
    '7b-pakaian-belakang-warrior.png': (7, 6, [f'back.{c}.{p}' if p in BACK else None for p in PIECE for c in W]),
    '7b-pakaian-belakang-mage.png': (14, 6, [n for p in PIECE for c in M for n in (None, f'back.{c}.{p}' if p in BACK else None)]),
    '11-bos.png': (4, 2, ['boss.' + k for k in 'slime jamur kadal hantu golem babi tengkorak mata'.split()]),
    # Peta campaign: lima potong untuk tiap daerah (hue 0 sampai 7), lalu benda di peta.
    '12-peta-rintangan.png': (8, 5, [f'map.{h}.{k}' for k in ('tinggi', 'lebar', 'hal1', 'hal2', 'hias') for h in range(8)]),
    '13-peta-benda.png': (4, 3, ['obj.' + k for k in 'kayu kayu2 emas emas2 gerbang portal kuil kuil2 bijih kayubakar esensi api'.split()]),
}
MID = {'belakang-mage': [65, 165, 279, 373, 480, 578, 690, 790, 903, 1005, 1125, 1230, 1358, 1470]}  # tengah kolom yang jaraknya tidak rata, untuk lebar lembar 1536

# Gambar baju ikut membawa lengannya. Rig punya lengan sendiri, jadi lengan di baju dibuang: [warna kain, daerah lengan kiri, sisi baju kiri, daerah kanan, sisi baju kanan, bantalan bahu].
# Koordinat dalam 1/2.7 piksel gambar baju. Bantalan bahu disimpan terpisah ('<set>.pad') supaya bisa menutupi pangkal lengan.
SLEEVE = {
    'warrior': ['#3d3f6e', '0,60 100,40 150,60 172,80 190,130 186,190 165,205 160,270 150,322 90,332 0,330', '160,50 182,120 168,205 48,375', '330,45 350,110 352,195 362,255 380,290 440,290 460,200 380,50', '325,50 350,110 356,200 435,375', ''],
    'duelist': ['#722043', '55,180 155,203 122,340 60,345 0,330 0,250', '125,195 45,400', '372,180 410,180 440,320 405,330 395,290', '385,180 437,400', '30,190 45,130 110,90 150,60 235,110 195,205 170,205'],
    'berserker': ['#8a5a3c', '40,188 100,172 172,175 158,240 160,285 130,350 95,362 40,362 0,340 0,270', '150,175 50,385', '372,165 420,160 440,250 430,320 395,330 378,290', '378,165 430,365', '10,190 10,110 60,50 130,20 200,60 240,150 180,165 120,170'],
    'conqueror': ['#a32534', '40,183 130,203 175,180 158,260 132,335 60,335 0,310 20,250', '155,190 65,405', '388,175 440,185 460,320 415,335 400,290', '392,175 435,395', '10,190 60,60 110,50 205,110 205,140 130,205'],
    'knight': ['#a9a8bb', '35,175 125,188 165,165 155,240 140,270 110,310 60,310 0,280', '160,170 155,245 60,400', '362,165 430,170 445,270 410,310 385,300 365,240', '362,165 362,240 428,400', '5,165 40,90 110,35 160,50 205,120 195,150 120,190'],
    'paladin': ['#f3e4d2', '50,185 110,195 175,165 165,230 140,360 60,360 0,330', '172,170 165,260 80,410', '378,160 430,168 470,330 425,345 405,280', '378,165 450,410', '30,190 50,80 110,35 170,60 222,115 205,150 110,195'],
    'guardian': ['#3a5fae', '75,175 140,190 185,155 175,220 150,325 60,325 0,280', '180,160 175,240 80,390', '372,155 430,165 475,270 420,325 400,290', '375,160 445,390', '25,160 90,60 160,45 222,120 140,190'],
    'mage': ['', '', '', '', '', '75,155 160,70 250,110 255,145 165,180'],
    'sorcerer': ['#a11a35', '75,135 195,160 180,210 170,250 135,345 60,345 0,310', '185,165 172,240 62,345 45,405', '318,150 380,130 440,300 400,345 365,335 340,270', '315,155 322,245 415,405', '60,115 130,65 235,95 200,155'],
    'archmage': ['#2f4fa0', '90,150 165,178 180,180 165,295 100,292 30,260', '170,180 85,295 20,400', '350,160 385,160 430,255 395,275 375,265', '358,165 450,395', '90,135 150,90 255,110 215,130 170,180'],
    'destroyer': ['', '', '', '', '', '70,180 100,100 170,70 285,110 200,165 130,205'],
    'sage': ['#3a5e34', '75,165 150,180 172,170 155,225 140,240 135,315 35,285', '168,180 150,230 20,400', '333,160 385,165 415,285 385,305 365,290', '335,165 408,390', '40,165 80,60 150,60 250,110 150,185'],
    'arcanist': ['#b07ad0', '95,140 135,158 168,150 155,300 130,338 70,335 5,295', '160,155 20,395', '303,150 350,130 412,290 365,335 345,320', '305,155 400,395', '80,110 150,70 220,110 215,130 130,160'],
    'dominator': ['#2c6a86', '90,140 175,155 188,165 170,300 160,355 60,370 5,330 20,280', '180,160 45,420', '', '', '75,115 150,75 240,105 180,155'],
    'back.warrior': ['#3d3f6e', '0,62 156,42 166,104 156,187 135,270 93,286 0,260', '156,42 166,114 151,208 73,353', '348,52 478,208 467,275 389,275 358,187 348,104', '334,42 348,114 358,208 421,353', ''],
    'back.duelist': ['#862a48', '47,171 135,192 104,286 0,270 0,218', '133,187 52,358', '343,187 410,166 447,239 415,275 389,275', '348,185 426,358', ''],
    'back.berserker': ['#a35c45', '31,156 130,156 78,275 0,260', '130,156 47,312', '358,156 436,156 467,249 405,275 363,171', '363,156 436,312', ''],
    'back.conqueror': ['#b32c44', '36,161 151,161 104,280 0,260', '154,156 57,353', '358,166 441,161 467,249 410,275', '358,156 431,343', ''],
    'back.knight': ['#b9b9bd', '21,166 156,166 109,291 0,270', '154,161 140,223 62,353', '358,166 441,161 467,249 395,291 363,228', '358,161 358,228 421,353', ''],
    'back.paladin': ['#fbead2', '52,151 156,156 109,280 0,260', '156,156 73,353', '379,151 447,145 488,249 421,280', '379,151 444,353', ''],
    'back.guardian': ['#4256b5', '21,161 156,161 114,296 0,260', '156,161 62,353', '363,161 441,156 478,249 395,296 358,208', '358,161 358,197 436,353', ''],
}


BODY = (201, 204, 213)  # warna kain manekin di lembar 1d


def sleeveless(img, spec):
    """Mengembalikan (baju tanpa lengan, bantalan bahu kiri)."""
    col, ls, ll, rs, rl, pad = spec; Q = 4; big = (img.width * Q, img.height * Q); pts = lambda t: [(float(a) / 2.7 * Q, float(b) / 2.7 * Q) for a, b in (q.split(',') for q in t.split())]
    def mask(poly):
        m = Image.new('L', big); ImageDraw.Draw(m).polygon(poly, fill=255); return m
    out = img.resize(big, Image.LANCZOS); a0 = np.array(out)
    for area, line, edge in ((ls, ll, 0), (rs, rl, big[0])):
        if not area: continue
        sl, ln = pts(area), pts(line); inside = np.array(mask(ln + [(big[0] - edge, ln[-1][1]), (big[0] - edge, ln[0][1])])) > 0; zone = np.array(mask(sl)) > 0
        a = np.array(out); a[zone & ~inside] = 0; a[zone & inside] = [int(col[i:i + 2], 16) for i in (1, 3, 5)] + [255]; out = Image.fromarray(a)
        st = Image.new('L', big); d = ImageDraw.Draw(st); d.line(ln, fill=255, width=5 * Q, joint='curve'); near = ndimage.binary_dilation(zone, iterations=3 * Q); a = np.array(out); a[(np.array(st) > 0) & near] = [23, 18, 47, 255]; out = Image.fromarray(a)
    padm = np.array(mask(pts(pad))) > 0 if pad else None; p = None
    if pad: b = a0.copy(); b[~padm] = 0; p = Image.fromarray(b).resize(img.size, Image.LANCZOS); a = np.array(out); a[padm] = a0[padm]; out = Image.fromarray(a)
    # sisa garis tipis dari tepi lengan lama dibuang
    a = np.array(out); solid = a[..., 3] > 90; k = np.hypot(*np.ogrid[-9:10, -9:10]) <= 9; lab, n = ndimage.label(ndimage.binary_opening(solid, k)); big_one = lab == 1 + np.argmax(np.bincount(lab.ravel())[1:]); a[~ndimage.binary_dilation(big_one, k)] = 0; k = np.hypot(*np.ogrid[-18:19, -18:19]) <= 18; keep = ndimage.binary_opening(big_one, k); arms = np.zeros(solid.shape, bool)
    for area in (ls, rs):
        if area: arms |= np.array(mask(pts(area))) > 0
    a[ndimage.binary_dilation(arms, iterations=8 * Q) & ~ndimage.binary_dilation(keep, iterations=2)] = 0; out = Image.fromarray(a)
    return out.resize(img.size, Image.LANCZOS), p


def matte(img):
    """Latar magenta menjadi alpha halus. Hanya piksel yang tersambung ke latar yang disentuh, jadi ungu di dalam garis tepi aman."""
    r, g, b = (img[..., i].astype(float) for i in range(3)); key = np.clip((np.minimum(r, b) - g) / 255, 0, 1)
    # Kain ungu dan merah tua ikut sedikit magenta, jadi alpha halus hanya berlaku di pita tipis di sekitar latar yang benar-benar magenta.
    pure = key > .72; near = ndimage.binary_dilation(pure, np.ones((3, 3)), iterations=3); lab, _ = ndimage.label((key > .12) & near, np.ones((3, 3))); ids = np.unique(lab[pure]); bg = np.isin(lab, ids[ids > 0])
    a = np.where(bg, 1 - key, 1.); a[a < .06] = 0; safe = np.maximum(a, .06)[..., None]
    out = np.clip((img - (1 - a[..., None]) * np.array([255, 0, 255])) / safe, 0, 255); out[a == 0] = 0; return np.dstack([out, a * 255]).round().astype(np.uint8)


def split(lab, n, wide):
    """Gambar yang garis tepinya saling menempel dipisah: dikikis sampai putus, lalu tiap piksel ikut inti terdekat."""
    for i, box in enumerate(ndimage.find_objects(lab), 1):
        if box[1].stop - box[1].start < wide: continue
        m = lab[box] == i
        for r in range(1, 14):
            core, k = ndimage.label(ndimage.binary_erosion(m, iterations=r)); size = np.bincount(core.ravel())[1:]; big = [j + 1 for j in range(k) if size[j] > .2 * m.sum()]
            if len(big) == 2: break
        else: continue
        near = ndimage.distance_transform_edt(~np.isin(core, big), return_distances=False, return_indices=True); own = core[tuple(near)]; n += 1; lab[box][m & (own == big[1])] = n
    return lab, n


def sheet(path, cols, rows, names):
    mid = next((np.array(v) for k, v in MID.items() if k in path), None)
    img = matte(np.array(Image.open(path).convert('RGB'))); h, w, _ = img.shape; lab, n = ndimage.label(img[..., 3] > 40, np.ones((3, 3)))
    if mid is not None: lab, n = split(lab, n, w / cols * 1.4)
    size = np.bincount(lab.ravel()); com = ndimage.center_of_mass(lab > 0, lab, range(1, n + 1)); cell = np.full(n + 1, -1)
    for i, (y, x) in enumerate(com, 1):
        if size[i] > 30: cell[i] = min(rows - 1, int(y / h * rows)) * cols + (min(cols - 1, int(x / w * cols)) if mid is None else int(np.argmin(np.abs(mid - x / w * 1536))))
    out = {}
    for k, name in enumerate(names):
        if not name: continue
        m = cell[lab] == k
        if not m.any(): raise SystemExit(f'{path}: sel {k + 1} ({name}) kosong')
        m = ndimage.binary_dilation(m, iterations=2) & ((lab == 0) | m); ys, xs = np.where(m); s = np.where(m[..., None], img, 0)[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; out[name] = Image.fromarray(s, 'RGBA')
    for s in ('pria', 'wanita'):  # punggung manekin: warnanya disamakan dengan tampak depan, dan bayangan di pinggul dibuang karena kaki menyambung tanpa garis
        if f'back.{s}.body' in out:
            a = np.array(out[f'back.{s}.body']).astype(float); light = (a[..., :3].sum(-1) > 480) & (a[..., 3] > 250); med = np.median(a[light][:, :3], 0); low = light & (np.arange(a.shape[0])[:, None] > .72 * a.shape[0])
            a[low, :3] = med; a[light, :3] *= np.array(BODY) / med; out[f'back.{s}.body'] = Image.fromarray(np.clip(a, 0, 255).round().astype(np.uint8), 'RGBA')
    if 'cart' in out:  # sisa latar yang bercampur cahaya lentera
        a = np.array(out['cart']); c = a.astype(int); a[np.minimum(c[..., 0], c[..., 2]) - c[..., 1] > 70, 3] = 0; out['cart'] = Image.fromarray(a, 'RGBA')
    if '11-bos' in path: out = {k: v.resize([round(n * .74) for n in v.size], Image.LANCZOS) for k, v in out.items()}
    if '12-peta' in path:  # kerikil lepas milik pulau melayang ikut terpotong di sel bawahnya
        a = np.array(out['map.7.hal2']); lab, n = ndimage.label(a[..., 3] > 40); size = np.bincount(lab.ravel()); size[0] = 0; a[ndimage.binary_dilation((lab > 0) & (lab != size.argmax()), iterations=2)] = 0; im = Image.fromarray(a, 'RGBA'); out['map.7.hal2'] = im.crop(im.getchannel('A').getbbox())
        out = {k: v.resize([round(n * .7) for n in v.size], Image.LANCZOS) for k, v in out.items()}
    if '13-peta' in path: out = {k: v.resize([round(n * (.8 if k in ('obj.gerbang', 'obj.portal') else .55)) for n in v.size], Image.LANCZOS) for k, v in out.items()}
    if '5-status' in path or '3-ikon' in path: out = {k: v.resize([max(1, round(n * 96 / max(v.size))) for n in v.size], Image.LANCZOS) for k, v in out.items()}  # ikon kecil tidak perlu sebesar aslinya
    for c in [n[:-5] for n in names if n and n.endswith('.body') and n[:-5] in SLEEVE]:
        out[c + '.body'], pad = sleeveless(out[c + '.body'], SLEEVE[c])
        if pad: out[c + '.pad'] = pad
    if 'wpn.conqueror' in out: out['wpn.conqueror'] = out['wpn.conqueror'].rotate(180)  # di lembarnya tergambar terbalik
    print(os.path.basename(path), {k: v.size for k, v in out.items()}); return out


def loop(im, ov=150):
    """Membuat gambar bisa diulang ke atas: tepi atas dan bawah ditumpuk, lalu dipotong di jalur yang paling mirip."""
    a = np.array(im).astype(float); h, w, _ = a.shape; top, bot = a[:ov], a[h - ov:]  # bot berada tepat di atas top saat diulang
    d = ndimage.gaussian_filter(np.abs(top - bot).sum(2), 1.5) + 3; cost = d.copy()
    for x in range(1, w):
        p = np.pad(cost[:, x - 1], 2, constant_values=1e9); cost[:, x] += np.min([p[i:i + ov] for i in range(5)], 0)
    y = int(np.argmin(cost[4:-4, -1])) + 4; m = np.zeros((ov, w))
    for x in range(w - 1, -1, -1):
        m[:y, x] = 1
        if x: lo = max(0, y - 2); y = lo + int(np.argmin(cost[lo:y + 3, x - 1]))
    m = ndimage.gaussian_filter(m, 1.2)[..., None]; a[:ov] = bot * m + top * (1 - m); return Image.fromarray(a[:h - ov].round().astype(np.uint8))


def pack(sprites, width=1024):
    x = y = row = 0; pos = {}
    for k, s in sorted(sprites.items(), key=lambda t: -t[1].height):
        if x + s.width > width: x, y, row = 0, y + row + 2, 0
        pos[k] = [x, y, s.width, s.height]; x += s.width + 2; row = max(row, s.height)
    im = Image.new('RGBA', (width, y + row)); [im.paste(s.convert('RGBA'), tuple(pos[k][:2])) for k, s in sprites.items()]; return im, pos


if __name__ == '__main__':
    art = {}; os.makedirs(os.path.join(ROOT, 'art', 'kartun'), exist_ok=True)
    for f, (c, r, names) in SHEETS.items():
        path = os.path.join(SRC, f)
        if not os.path.exists(path): continue
        im, pos = pack(sheet(path, c, r, names)); b = io.BytesIO(); im.save(b, 'WEBP', quality=86, method=6, alpha_quality=95)
        open(os.path.join(ROOT, 'art', 'kartun', f[:-4] + '.webp'), 'wb').write(b.getvalue()); art[f[:-4]] = {'src': 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(), 'pos': pos}
    for f, first in (('4-latar.png', 0), ('10-latar.png', 4)):  # latar potret, 2 x 2, urutannya sama dengan nilai hue wilayah
        path = os.path.join(SRC, f)
        if not os.path.exists(path): continue
        im = Image.open(path).convert('RGB'); w, h = im.width // 2, im.height // 2; e = 3  # e: buang garis batas antarsel
        im, pos = pack({f'bg.{first + k}': loop(im.crop((k % 2 * w + e, k // 2 * h + e, k % 2 * w + w - e, k // 2 * h + h - e))) for k in range(4)}); b = io.BytesIO(); im.convert('RGB').save(b, 'WEBP', quality=84, method=6)
        open(os.path.join(ROOT, 'art', 'kartun', f[:-4] + '.webp'), 'wb').write(b.getvalue()); art[f[:-4]] = {'src': 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(), 'pos': pos}
    out = os.path.join(ROOT, 'src', 'art-kartun.js')
    open(out, 'w').write('// Dibuat oleh tools/slice_kartun.py. Jangan diubah langsung.\nconst ArtKartun = ' + json.dumps(art) + ';\n'); print('src/art-kartun.js', os.path.getsize(out) // 1024, 'KB')
