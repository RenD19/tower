# Jejak Lentera

Idle RPG satu pemain yang berjalan sepenuhnya offline, termasuk hasil AFK. Cara mainnya terinspirasi Sword x Staff; nama, kode, dan gambarnya dibuat sendiri.

Buka `index.html` di browser, tanpa langkah build.

| Berkas | Isi |
|---|---|
| `src/data.js` | Kelas, skill, perlengkapan, musuh, daerah, misi, dan angka penyeimbang (`T`) |
| `src/game.js` | Simpanan, ekonomi, AFK (`accrue`, `rates`, `claim`), gacha, ujian harian |
| `src/battle.js` | Pertarungan otomatis bergiliran di arena tegak 8 x 10 petak. Aturan (`turn`) terpisah dari tempo (`step`) dan tampilan (`B.ev`) |
| `src/rig.js` | Rangka tokoh dan gerakan tiap skill (`CLIPS`) |
| `src/sprites.js`, `src/scene.js` | Gambar dan lapangan top-down |
| `src/tokoh.js` | Tokoh modular gaya kartun: tubuh pria/wanita, rambut, pakaian per kelas, dan senjata. Tampak depan dan belakang (kunci gerakan `v: 1` = membelakangi layar, dengan seluruh pose tercermin; separuh putaran `s` juga memperlihatkan punggung). Belum dipakai game, menunggu lembar pakaian |
| `src/vfx.js`, `src/benda.js` | Efek 40 skill dari kode, 12 di antaranya memakai gambar benda (`tools/potong_benda.py <lembar 8> <keluaran>`). Dipakai bersama gambar kartun. Belum dimuat game. |
| `tools/gambar_belakang.js` | Menggambar pola lembar tampak belakang `1e` dari lembar manekin `1d`. Lembar yang terpasang adalah gambar ulang ChatGPT dari pola itu |
| `src/art-kartun.js` | Dibuat otomatis oleh `tools/slice_kartun.py` |
| `src/art.js` | Dibuat otomatis dari lembar aset oleh `tools/slice.py` |
| `sw.js`, `manifest.json` | Versi web tetap jalan offline dan bisa dipasang ke layar utama |
| `src/main.js` | Tampilan dan tombol |

## Pertarungan

- Giliran: jeda = 1000 / akar(SPD). Satu ronde = aksi sebanyak peserta; kalah kalau ronde habis. Jeda skill dan status dihitung dalam giliran pemiliknya.
- Dmg: buta dan menghindar dulu, lalu ATK x skill x ATK / (ATK + DEF) x elemen x penguat, terakhir kritikal atau block (dmg 50%, dikurangi akurasi penyerang).
- Bos besar mengancang-ancang satu giliran (petak merah), lalu menghantam petak itu.
- 4 skill aktif dan 4 pasif. Simpanan versi 1 (5 slot) dipindahkan di `Game.load`.

AFK dihitung dari selisih jam perangkat sejak terakhir dibuka, jadi tidak butuh server. Batasnya 8 jam, naik 1 jam per tingkat Tenda sampai 24 jam. Permata dan gulungan (15 summon per hari, `SUMMON` di `src/game.js`) punya batas 24 jam sendiri. Mengubah jam HP ikut mengubah hasilnya.

- Uji aturan: `node --test test/game.test.js`
- Uji layar tanpa jaringan: `node build.js && node test/browser.js`
- Tempo progres pemain simulasi selama 30 hari: `node test/bot.js [0-3]`
- Satu berkas HTML: `node build.js`
- APK: `android/build-apk.sh`. Kunci tanda tangannya tidak disimpan di repo.
- Ganti gambar: taruh lembar bernama `1-karakter.png`, `2-monster.png`, `3-ikon.png`, `4-latar.png` (8 latar top-down, 2 kolom x 4 baris), `5-status.png` (40 ikon elemen, status, pasif), `6-rig-warrior.png` dan `7-rig-mage.png` (7 kelas x 6 bagian tubuh), `8-vfx-1.png` dan `9-vfx-2.png` (20 skill x 2 gambar) di satu folder, lalu `python3 tools/slice.py <folder>` (butuh numpy, scipy, Pillow).

Font Pixelify Sans dan Nunito berlisensi OFL, lihat `fonts/`.
