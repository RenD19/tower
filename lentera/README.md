# Jejak Lentera

Idle RPG satu pemain yang berjalan sepenuhnya offline, termasuk hasil AFK. Cara mainnya terinspirasi Sword x Staff; nama, kode, dan gambarnya dibuat sendiri.

Buka `index.html` di browser, tanpa langkah build.

| Berkas | Isi |
|---|---|
| `src/data.js` | Kelas, skill, perlengkapan, musuh, daerah, misi, dan angka penyeimbang (`T`) |
| `src/game.js` | Simpanan, ekonomi, AFK (`accrue`, `rates`, `claim`), gacha, ujian harian |
| `src/battle.js` | Pertarungan otomatis |
| `src/sprites.js`, `src/scene.js` | Gambar dan lapangan top-down |
| `src/art.js` | Dibuat otomatis dari lembar aset oleh `tools/slice.py` |
| `sw.js`, `manifest.json` | Versi web tetap jalan offline dan bisa dipasang ke layar utama |
| `src/main.js` | Tampilan dan tombol |

AFK dihitung dari selisih jam perangkat sejak terakhir dibuka, jadi tidak butuh server. Batasnya 8 jam, naik 1 jam per tingkat Tenda sampai 24 jam. Mengubah jam HP ikut mengubah hasilnya.

- Uji aturan: `node --test test/game.test.js`
- Uji layar tanpa jaringan: `node build.js && node test/browser.js`
- Tempo progres pemain simulasi selama 30 hari: `node test/bot.js [0-3]`
- Satu berkas HTML: `node build.js`
- APK: `android/build-apk.sh`. Kunci tanda tangannya tidak disimpan di repo.
- Ganti gambar: taruh lembar bernama `1-karakter.png`, `2-monster.png`, `3-ikon.png`, `4-latar.png` (8 latar top-down, 2 kolom x 4 baris) di satu folder, lalu `python3 tools/slice.py <folder>` (butuh numpy, scipy, Pillow).

Font Pixelify Sans dan Nunito berlisensi OFL, lihat `fonts/`.
