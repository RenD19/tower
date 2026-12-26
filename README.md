# Penjaga Gerbang (prototipe)

Tower defense potret untuk HP. "Tower"-nya adalah karakter yang bergerak sendiri, dan musuh hanya datang dari atas.

Buka `index.html` di browser. Tidak ada langkah build.

| Karakter | Jenis | Aturan gerak |
|---|---|---|
| Ksatria | Jarak dekat | Menjaga area di sekitar pos, menahan sampai 3 musuh, tidak pernah keluar area |
| Pemburu | Jarak dekat | Mengejar musuh darat ber-HP terbesar, mundur ke gerbang saat HP di bawah 35% |
| Pemanah | Jarak jauh | Menembak musuh yang paling dekat ke gerbang, mundur kalau didekati |
| Penyihir | Jarak jauh | Berlindung di belakang karakter jarak dekat, meledakkan kerumunan terpadat |

- `src/sim.js`: aturan, angka, dan gelombang (tanpa DOM). Ubah keseimbangan di sini.
- `src/render.js`: gambar. `src/main.js`: sentuhan dan antarmuka.
- `npm test` menguji aturan. `npm run balance` memainkan 10 gelombang otomatis dengan beberapa strategi.
