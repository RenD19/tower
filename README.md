# Penjaga Gerbang (prototipe)

Tower defense potret untuk HP. "Tower"-nya adalah karakter yang bergerak sendiri, dan musuh hanya datang dari atas.

Buka `index.html` di browser. Tidak ada langkah build.

Tiap karakter hanya boleh bergerak sejauh `roam` dari posnya (lebar lapangan 360).
Musuh yang mendekat dalam jarak 75 akan tertarik, meninggalkan jalurnya, dan menyerang karakter itu.
Tiap kelas hanya bisa menarik sejumlah musuh; sisanya lewat menuju gerbang.

| Karakter | Jenis | HP | Tarikan | Batas gerak | Aturan |
|---|---|---|---|---|---|
| Ksatria | Jarak dekat | 220 | 5 | 80 | Tank, mencegat musuh terdepan di areanya |
| Pemburu | Jarak dekat | 130 | 2 | 130 | Mengejar musuh darat ber-HP terbesar di areanya, kembali ke pos untuk pulih saat HP di bawah 35% |
| Pemanah | Jarak jauh | 70 | 1 | 60 | Menembak musuh yang paling dekat ke gerbang, menjauh kalau didekati |
| Penyihir | Jarak jauh | 55 | 1 | 45 | Berlindung di belakang karakter jarak dekat, meledakkan kerumunan terpadat |

- `src/sim.js`: aturan, angka, dan gelombang (tanpa DOM). Ubah keseimbangan di sini.
- `src/render.js`: gambar. `src/main.js`: sentuhan dan antarmuka.
- `npm test` menguji aturan. `npm run balance` memainkan 10 gelombang otomatis dengan beberapa strategi.
