# Potong 8-vfx-benda.png (12 benda, latar magenta) menjadi benda.js. Pakai: python3 potong_benda.py lembar.png benda.js [pratinjau.png]
import sys, io, json, base64
import numpy as np
from PIL import Image
from scipy import ndimage as nd
IDS = 'hantam dinding berkat benteng palu hukuman golem nagaroh rimba restu sumpah bintang'.split(); TINGGI = 300
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); H, W, _ = im.shape
m = np.minimum(im[..., 0], im[..., 2]) - im[..., 1]                       # kadar magenta
bg = np.median(im[m > 220], axis=0); full = min(bg[0], bg[2]) - bg[1]
a = np.clip(1 - (m - 50) / (full * .93 - 50), 0, 1); near = nd.binary_dilation(m > 200, iterations=3); a[~near] = 1
rgb = np.clip((im - (1 - a[..., None]) * bg) / np.maximum(a, .05)[..., None], 0, 255)
# tepi campuran diwarnai seperti garis tepi terdekat supaya tidak ada sisa merah muda
solid = a > .97; i = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); e = ~solid; rgb[e] = rgb[i[0][e], i[1][e]]
lab, n = nd.label(a > .5); sl = nd.find_objects(lab); area = nd.sum(a > .5, lab, range(1, n + 1)); big = [k for k in range(n) if area[k] > 3000]
assert len(big) == 12, f'ada {len(big)} benda, harus 12'
out = {}; prev = Image.new('RGBA', (1240, 960), (116, 163, 94, 255))
for k in big:
    y, x = sl[k]; c = (int(((y.start + y.stop) / 2) / H * 3), int(((x.start + x.stop) / 2) / W * 4)); id = IDS[c[0] * 4 + c[1]]; assert id not in out, id
    p = 2; box = (slice(max(0, y.start - p), y.stop + p), slice(max(0, x.start - p), x.stop + p)); own = nd.binary_dilation(lab[box] == k + 1, iterations=2)
    px = np.dstack([rgb[box], a[box] * own * 255]).round().astype('uint8'); q = Image.fromarray(px, 'RGBA')
    if q.height > TINGGI: q = q.resize((round(q.width * TINGGI / q.height), TINGGI), Image.LANCZOS)
    b = io.BytesIO(); q.save(b, 'WEBP', quality=88, method=6, exact=False); out[id] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    prev.alpha_composite(q.resize((q.width * 290 // q.height if q.width <= q.height else 300, 290 if q.width <= q.height else q.height * 300 // q.width)), (5 + c[1] * 310, 5 + c[0] * 318))
open(sys.argv[2], 'w').write('// Dibuat oleh potong_benda.py dari 8-vfx-benda.png. Jangan diubah dengan tangan.\nconst BENDA = ' + json.dumps({k: out[k] for k in IDS}, indent=0) + ";\nif (typeof module !== 'undefined') module.exports = BENDA;\n")
if len(sys.argv) > 3: prev.save(sys.argv[3])
