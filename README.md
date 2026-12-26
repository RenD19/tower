# Penjaga Gerbang (prototipe)

Tower defense potret untuk HP. "Tower"-nya adalah karakter yang bergerak sendiri, dan musuh hanya datang dari atas.

Buka `index.html` di browser. Tidak ada langkah build.

Batas maju (`advance`) adalah jarak terjauh dari gerbang yang boleh didatangi suatu kelas; jarak gerbang ke tepi atas sekitar 446.
Ke samping selalu bebas. 
Karakter hanya bergerak saat ada musuh dalam jarak serang (batas maju + jangkauan serangan). Selain itu ia diam di tempat, dan kembali ke pos setelah gelombang selesai.
Musuh yang mendekat dalam jarak 75 akan tertarik, meninggalkan jalurnya, dan menyerang karakter itu.
Tiap kelas hanya bisa menarik sejumlah musuh; sisanya lewat menuju gerbang.

| Karakter | Jenis | HP | Tarikan | Batas maju | Aturan |
|---|---|---|---|---|---|
| Ksatria | Jarak dekat | 220 | 5 | 280 | Tank, mencegat musuh terdepan dalam batas majunya |
| Pemburu | Jarak dekat | 130 | 2 | bebas | Mengejar musuh darat ber-HP terbesar di mana pun, kembali ke pos untuk pulih saat HP di bawah 35% |
| Pemanah | Jarak jauh | 70 | 1 | 200 | Menembak musuh yang paling dekat ke gerbang, menjauh kalau didekati |
| Penyihir | Jarak jauh | 55 | 1 | 150 | Berlindung di belakang karakter jarak dekat, meledakkan kerumunan terpadat |

- `src/sim.js`: aturan, angka, dan gelombang (tanpa DOM). Ubah keseimbangan di sini.
- `src/render.js`: gambar. `src/main.js`: sentuhan dan antarmuka.
- `npm test` menguji aturan. `npm run balance` memainkan 10 gelombang otomatis dengan beberapa strategi.
