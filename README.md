# Penjaga Gerbang (prototipe)

Tower defense potret untuk HP. "Tower"-nya adalah karakter yang bergerak sendiri, dan musuh hanya datang dari atas.

Buka `index.html` di browser. Tidak ada langkah build.

Maksimal 4 karakter. Jarak dekat ditempatkan bebas di area depan; jarak jauh hanya di tiga panggung (kiri, tengah, kanan) dan tidak pernah bergerak.
Batas maju (`advance`) adalah jarak terjauh dari gerbang yang boleh didatangi karakter jarak dekat; jarak gerbang ke tepi atas sekitar 646. Ke samping bebas.
Karakter jarak dekat hanya bergerak saat ada musuh yang bisa dipukul di dalam batas itu, dan kembali ke pos setelah gelombang selesai.
Musuh yang mendekat dalam jarak 85 akan tertarik, meninggalkan jalurnya, dan menyerang karakter itu.
Tiap kelas hanya bisa menarik sejumlah musuh; sisanya lewat menuju gerbang.

| Karakter | Jenis | HP | Tarikan | Jarak | Aturan |
|---|---|---|---|---|---|
| Ksatria | Jarak dekat | 220 | 5 | batas maju 400 | Tank, mencegat musuh terdepan dalam batas majunya |
| Pemburu | Jarak dekat | 130 | 2 | bebas | Mengejar musuh darat ber-HP terbesar, kembali ke pos untuk pulih saat HP di bawah 35% |
| Pemanah | Jarak jauh | 70 | 1 | attack range 420 | Menembak musuh yang paling dekat ke gerbang |
| Penyihir | Jarak jauh | 55 | 1 | attack range 340 | Meledakkan kerumunan terpadat, menembus zirah |

## Mekanisme tempur

Urutan satu serangan: dodge, crit, zirah, lalu pengali dmg yang diterima.

| Unit | Aspd | Dodge | Crit | Efek |
|---|---|---|---|---|
| Ksatria | 1,25 | 5% | 10% x1,5 | Atk musuh -25%, 3 dtk |
| Pemburu | 1,00 | 15% | 25% x2 | Crit: aspd sendiri +40%, 3 dtk |
| Pemanah | 1,35 | 20% | 20% x1,8 | Aspd musuh -25%, 2 dtk |
| Penyihir | 0,53 | 10% | 10% x1,5 | Musuh menerima dmg +25%, 4 dtk; teman jarak dekat -20%, 4 dtk |
| Lendir | 1,00 | - | 5% x1,5 | - |
| Pelari | 1,40 | 25% | 10% x1,5 | - |
| Kelelawar | 1,20 | 15% | 10% x1,5 | Aspd karakter -20%, 3 dtk |
| Raksasa | 0,80 | - | 10% x1,5 | Karakter menerima dmg +25%, 3 dtk |
| Pelempar | 0,60 | - | 10% x1,5 | Atk karakter -20%, 3 dtk |
| Raja Lendir | 0,90 | - | 15% x1,5 | Atk musuh di sekitarnya +30%, 5 dtk |

Efek sejenis dan searah tidak bertumpuk: diambil yang terkuat dan waktunya diperbarui. Buff dan debuff pada stat yang sama saling mengurangi.

## Sub class dan skill tree

Setelah di-deploy, tiap karakter memilih satu sub class secara gratis. Pilihan itu tetap sampai karakter dijual dan tidak boleh sama dalam satu tim, jadi satu kelas hanya bisa dipakai sebanyak jumlah sub class-nya. Tiap sub class punya bonus dan skill tree sendiri.

Isinya ada di `src/skills-data.js` sebagai teks biasa. **Semuanya masih placeholder.** Ganti teksnya, lalu jalankan `npm run skills` untuk melihat bagian yang belum dikenali.

```
KELAS: Ksatria

SUB CLASS: Benteng
Bonus: HP +20%, tarikan +2
Cabang: A = Bertahan, B = Menyerang

[A2] Teriakan Perang
Tipe: aktif
Syarat: A1 level 2, tidak bisa bersama B2
Biaya: 2
Level maks: 1
Efek: tarikan musuh +3, dmg diterima -20%, selama 5 detik
Pemicu: otomatis tiap 15 detik
```

- **Biaya:** 1 poin = 40 emas untuk tiap level (`POINT` di `src/sim.js`).
- **Efek:** HP, atk, aspd, dodge, crit chance, crit dmg, attack range, tarikan, zirah, gerak, dmg diterima. `dmg 150% atk` memberi dmg langsung. Nilai tiap level dipisah garis miring.
- **Sasaran** (hanya skill aktif): diri sendiri, `musuh` (yang sedang dilawan), `musuh sekitar` (radius 120), atau `teman` (seluruh tim). Tanpa `selama`, efek berlangsung 5 detik.
- **Pemicu:** `tiap N detik`, `setiap N serangan`, `saat menyerang`, `saat crit`, `saat dodge`, `saat HP di bawah N%`. Bisa ditambah `jeda N detik` dan `peluang N%`.
- Efek atau pemicu di luar daftar ini perlu ditambahkan di `src/skilltree.js` dan `src/sim.js`.

- `src/sim.js`: aturan, angka, dan gelombang (tanpa DOM). Ubah keseimbangan di sini.
- `src/render.js`: gambar. `src/main.js`: sentuhan dan antarmuka.
- `npm test` menguji aturan. `npm run balance` memainkan 10 gelombang otomatis dengan beberapa strategi.
