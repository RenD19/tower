# Penjaga Gerbang (prototipe)

Tower defense potret untuk HP. "Tower"-nya adalah karakter yang bergerak sendiri, dan musuh hanya datang dari atas.

Buka `index.html` di browser. Tidak ada langkah build.

Tiap karakter hanya boleh bergerak sejauh `roam` dari posnya (lebar lapangan 360).

| Karakter | Jenis | Batas gerak | Aturan |
|---|---|---|---|
| Ksatria | Jarak dekat | 80 | Mencegat musuh terdepan di areanya, menahan sampai 3 musuh |
| Pemburu | Jarak dekat | 130 | Mengejar musuh darat ber-HP terbesar di areanya, kembali ke pos untuk pulih saat HP di bawah 35% |
| Pemanah | Jarak jauh | 60 | Menembak musuh yang paling dekat ke gerbang, menjauh kalau didekati |
| Penyihir | Jarak jauh | 45 | Berlindung di belakang karakter jarak dekat, meledakkan kerumunan terpadat |

- `src/sim.js`: aturan, angka, dan gelombang (tanpa DOM). Ubah keseimbangan di sini.
- `src/render.js`: gambar. `src/main.js`: sentuhan dan antarmuka.
- `npm test` menguji aturan. `npm run balance` memainkan 10 gelombang otomatis dengan beberapa strategi.
