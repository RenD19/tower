# Jejak Lentera

Idle RPG satu pemain dengan tim tiga tokoh yang berjalan sepenuhnya offline, termasuk hasil AFK. Cara mainnya terinspirasi Sword x Staff; nama, kode, dan gambarnya dibuat sendiri. Teks di dalam game berbahasa Inggris; id di kode tetap bahasa Indonesia.

Buka `index.html` di browser, tanpa langkah build.

| Berkas | Isi |
|---|---|
| `src/skills.js` | 194 skill Class I sampai IV, satu baris untuk tiap baris CSV skill, dan panggilan (`CALLS`). Penjelasan singkatannya ada di awal berkas |
| `src/data.js` | Kelas, status, perlengkapan, musuh, daerah, misi, dan angka penyeimbang (`T`) |
| `src/game.js` | Simpanan, ekonomi, AFK (`accrue`, `rates`, `claim`), gacha, ujian harian |
| `src/map.js` | Pembuat peta campaign: ruangan 12 x 14 petak, jalan utama, ruang samping, penjaga, peti, dan rintangan. Nomor tahap = benih |
| `src/battle.js` | Menjelajah berbaris (`explore`) dan pertarungan otomatis bergiliran di petak peta yang sama. Aturan (`turn`) terpisah dari tempo (`step`) dan tampilan (`B.ev`) |
| `src/rig.js` | Rangka tokoh dan gerakan tiap skill (`CLIPS`) |
| `src/sprites.js`, `src/scene.js` | Gambar dan lapangan top-down |
| `src/tokoh.js` | Tokoh modular gaya kartun: tubuh pria/wanita, rambut, pakaian per kelas, dan senjata. Tampak depan dan belakang (kunci gerakan `v: 1` = membelakangi layar, dengan seluruh pose tercermin; separuh putaran `s` juga memperlihatkan punggung). Baru dimuat di versi percobaan |
| `src/vfx.js`, `src/benda.js` | Efek skill dari kode, 12 di antaranya memakai gambar benda (`tools/potong_benda.py <lembar 8> <keluaran>`). Dipakai bersama gambar kartun. Baru dimuat di versi percobaan. |
| `tools/gambar_belakang.js` | Menggambar pola lembar tampak belakang `1e` dari lembar manekin `1d`. Lembar yang terpasang adalah gambar ulang ChatGPT dari pola itu |
| `src/art-kartun.js` | Dibuat otomatis oleh `tools/slice_kartun.py` |
| `src/art.js` | Dibuat otomatis dari lembar aset oleh `tools/slice.py` |
| `sw.js`, `manifest.json` | Versi web tetap jalan offline dan bisa dipasang ke layar utama |
| `src/main.js` | Tampilan dan tombol |
| `src/percobaan.js` | Kelonggaran Lentera Trial: semua tahap terbuka, level cepat, persediaan terisi terus. Tidak dimuat `index.html`; hanya disisipkan pembuat versi percobaan. Jangan dibawa ke game asli |

## Kelancaran

Gambar besar tidak diperkecil tiap frame: `sharp()` di `src/scene.js` memotretnya sekali seukuran piksel layar, `posed()` menyimpan pose tokoh (24 pose per detik), dan `bake()` memotret tiap ruangan peta satu kali; `ground()` hanya menempelnya, paling banyak 6 ruangan disimpan. `cover()` menggambar ulang pohon dan batu hanya di kotak tokoh yang berdiri di belakangnya. Ketajaman arena paling tinggi 2x dan turun sendiri kalau HP tetap berat (`pace`). Pengaturan "Show FPS" menampilkan kecepatannya.

## Campaign

- 8 daerah x 15 tahap; setelah tahap 120 daerahnya berulang. Tiap tahap punya 3 kelompok penjaga: jalan (peti kayu), ruang samping (peti emas, boleh dilewatkan), dan gerbang. Pertarungan mulai begitu tim masuk ke ruangan yang masih dijaga (`muster`): ketiganya masuk dulu, lalu bertarung dari petak masing-masing.
- `S.camp[n]` menyimpan bintang dan peti yang sudah diambil sebagai satu angka. `S.run` menyimpan tempat terakhir di tengah tahap; pertarungan yang ditinggalkan diulang dari sebelum mulai.
- Quick Explore: 20 kali sehari untuk tahap yang sudah selesai. Ujian dan menara memakai peta satu ruangan (`Peta.single`).
- Gambar rintangan dan benda: lembar `12-peta-rintangan.png` dan `13-peta-benda.png`, dipotong `tools/slice_kartun.py`.

## Pertarungan

- Giliran: jeda = 1000 / akar(SPD). Satu ronde = aksi sebanyak peserta; kalah kalau ketiga tokoh jatuh atau ronde habis. Tokoh yang jatuh bangkit dengan 30% HP setelah pertarungan; batas ronde berlaku per pertarungan. Jeda skill dan status dihitung dalam giliran pemiliknya.
- Technique: semua yang siap dipakai dalam satu giliran, dari slot kiri. CD N = menunggu N giliran, juga di awal pertarungan (CD 1 di giliran 2, 4, 6). Zero Initial CD = siap di giliran 1. Tidak ada serangan biasa. Technique tanpa sasaran dilewati dan tetap siap.
- Panggilan berdiri di petak dan punya HP serta giliran sendiri (`B.sums`). Tiruan (`link`) berada di `B.foes`. Petak terbakar ada di `B.fire`.
- Dmg: buta dan menghindar dulu, lalu ATK x skill x ATK / (ATK + DEF) x elemen x penguat, terakhir kritikal atau block (dmg 50%, dikurangi akurasi penyerang).
- Bos besar mengancang-ancang satu giliran (petak merah), lalu menghantam petak itu.
- Tiap tokoh: 4 Technique (aktif) dan 4 Charm (pasif) dari jalur kelasnya. Skill dipakai bersama; satu perlengkapan hanya untuk satu tokoh. Level dan peningkatan slot juga bersama.
- Tokoh kartun selalu menghadap pemain. Punggungnya hanya terlihat selama gerakan ke atas (`.atas`) dan putaran.
- Simpanan versi 3. Dari versi 2, skill lama ditukar lewat `MOVED` di `src/game.js` dan salinannya disimpan di `jejak-lentera-v2`. Versi 1 dipindahkan di `Game.load`: tokoh lama menjadi tokoh pertama, dan salinannya disimpan di `jejak-lentera-v1`.

AFK dihitung dari selisih jam perangkat sejak terakhir dibuka, jadi tidak butuh server. Batasnya 8 jam, naik 1 jam per tingkat Tenda sampai 24 jam. Permata dan gulungan (20 summon per hari, `SUMMON` di `src/game.js`) punya batas 24 jam sendiri. Mengubah jam HP ikut mengubah hasilnya.

- Uji aturan: `node --test test/game.test.js`
- Uji layar tanpa jaringan: `node build.js && node test/browser.js`, dan semua Technique di arena: `node test/arena.js`
- Tempo progres pemain simulasi selama 30 hari: `node test/bot.js GCN 7 7,30` (jalur kelas ketiga tokoh dari C/G/D/N, benih acak, hari yang dilaporkan)
- Satu berkas HTML: `node build.js`
- APK: `android/build-apk.sh`. Kunci tanda tangannya tidak disimpan di repo.
- Ganti gambar: taruh lembar bernama `1-karakter.png`, `2-monster.png`, `3-ikon.png`, `4-latar.png` (8 latar top-down, 2 kolom x 4 baris), `5-status.png` (40 ikon elemen, status, pasif), `6-rig-warrior.png` dan `7-rig-mage.png` (7 kelas x 6 bagian tubuh), `8-vfx-1.png` dan `9-vfx-2.png` (20 skill x 2 gambar) di satu folder, lalu `python3 tools/slice.py <folder>` (butuh numpy, scipy, Pillow).

Font Pixelify Sans dan Nunito berlisensi OFL, lihat `fonts/`.
