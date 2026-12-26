# Gate Guardians (prototipe)

Tower defense potret untuk HP. "Tower"-nya adalah karakter yang bergerak sendiri, dan musuh hanya datang dari atas.

Buka `index.html` di browser. Tidak ada langkah build.

Permainan dimulai tanpa karakter. Semua kelas berbiaya 75 emas (`COST` di `src/sim.js`) dan emas awal 150, pas untuk dua karakter.
Untuk playtest, menu Pause punya tombol cheat penambah emas.
Permainan berhenti sementara selama pemain memasang atau memindahkan karakter, memilih sub class, atau membuka skill tree.
Gelombang 1 dimulai dengan tombol. Sesudah itu gelombang berikutnya masuk sendiri tiap 20 detik (`WAVE_TIME`), walaupun musuh sebelumnya masih ada. Kalau lapangan bersih lebih cepat, karakter pulih, cooldown siap lagi, dan tombolnya bisa dipakai untuk memanggil gelombang lebih awal.
Maksimal 4 karakter. Jarak dekat ditempatkan bebas di area depan; jarak jauh hanya di tiga panggung (kiri, tengah, kanan) dan tidak pernah bergerak.
Batas maju (`advance`) adalah jarak terjauh dari gerbang yang boleh didatangi karakter jarak dekat; jarak gerbang ke tepi atas sekitar 800. Ke samping bebas.
Seret karakter untuk memindahkan posnya (jarak jauh hanya ke panggung lain, dan langsung berpindah).
Karakter jarak dekat hanya bergerak saat ada musuh yang bisa dipukul di dalam batas itu, dan kembali ke pos setelah gelombang selesai.
Musuh yang mendekat dalam jarak 85 akan tertarik, meninggalkan jalurnya, dan menyerang karakter itu.
Bat (terbang) menyerang semua kelas. Karakter jarak dekat tidak bisa mengejarnya, hanya membalas Bat yang sedang menggigitnya.
Tiap kelas hanya bisa menarik sejumlah musuh; sisanya lewat menuju gerbang. Begitu ada jatah kosong, musuh yang sudah lewat dalam jarak 170 berbalik dan tertarik lagi.

Gate punya 3000 HP (`GATE_HP`). Musuh yang lolos menguranginya: 100, Brute 300, Slime King langsung habis.
Karakter yang kehabisan HP pingsan, lalu HP-nya terisi 10% per detik (`REVIVE`) dengan memakai HP gate sebanyak yang terisi. Setelah penuh ia bertarung lagi dari posnya.
Proporsinya adalah stat `gateCost` (dasar 100%); skill dan buff mengubahnya dengan `gate cost -20%`. Pemulihan selalu menyisakan 1 HP gate; kalau tidak cukup, pengisian menunggu sampai gelombang selesai, lalu gratis.

| Karakter | Jenis | HP | Tarikan | Jarak | Aturan |
|---|---|---|---|---|---|
| Guardian | Jarak dekat | 220 | 8 | batas maju 400 | Tank, mencegat musuh terdepan dalam batas majunya |
| Fighter | Jarak dekat | 130 | 4 | bebas, mulai maju di 400 | Menunggu musuh berjarak 400 dari gerbang (`engage`), lalu mengejar yang ber-HP terbesar, kembali ke pos untuk pulih saat HP di bawah 35% |
| Archer | Jarak jauh | 70 | 2 | attack range 420 | Menembak musuh yang paling dekat ke gerbang; sub class dan skill menambah jumlah target |
| Mage | Jarak jauh | 55 | 2 | attack range 340 | Meledakkan kerumunan terpadat, menembus zirah |

## Mekanisme tempur

Urutan satu serangan: dodge, crit, zirah, lalu pengali dmg yang diterima.

| Unit | Aspd | Dodge | Crit | Efek |
|---|---|---|---|---|
| Guardian | 1,25 | 5% | 10% x1,5 | Atk musuh -25%, 3 dtk |
| Fighter | 1,00 | 15% | 25% x2 | Crit: aspd sendiri +40%, 3 dtk |
| Archer | 1,35 | 20% | 20% x1,8 | Aspd musuh -25%, 2 dtk |
| Mage | 0,53 | 10% | 10% x1,5 | Musuh menerima dmg +25%, 4 dtk; teman jarak dekat -20%, 4 dtk |
| Slime | 1,00 | - | 5% x1,5 | - |
| Runner | 1,40 | 25% | 10% x1,5 | - |
| Bat | 1,20 | 15% | 10% x1,5 | Aspd karakter -20%, 3 dtk |
| Brute | 0,80 | - | 10% x1,5 | Karakter menerima dmg +25%, 3 dtk |
| Thrower | 0,60 | - | 10% x1,5 | Atk karakter -20%, 3 dtk |
| Slime King | 0,90 | - | 15% x1,5 | Atk musuh di sekitarnya +30%, 5 dtk |

Efek sejenis dan searah tidak bertumpuk: diambil yang terkuat dan waktunya diperbarui. Buff dan debuff pada stat yang sama saling mengurangi.

## Sub class dan skill tree

Setelah di-deploy, tiap karakter memilih satu sub class secara gratis. Pilihan itu tetap sampai karakter dijual dan tidak boleh sama dalam satu tim, jadi satu kelas hanya bisa dipakai sebanyak jumlah sub class-nya. Tiap sub class punya bonus dan skill tree sendiri.

Semua isinya rancangan asli pemilik proyek, dan ada di `src/skills-data.js` sebagai teks biasa. Setelah mengubah teksnya, jalankan `npm run skills` untuk melihat bagian yang belum dikenali.

| Kelas | Sub class |
|---|---|
| Guardian | Commander, Ghoul King, Abyss Lord |
| Fighter | Warrior, Vampire Lord, Witch, Specter, Nightshade |
| Archer | Inferno Hunter, Ranger |
| Mage | Pyromancer, Archmage, Lich, Frost Mage, Druid, Alchemist, Bishop |

Teks game berbahasa Inggris, jadi isi yang tampil (nama, bonus, efek, pemicu) ditulis dalam bahasa Inggris:

```
CLASS: Guardian

SUBCLASS: Commander
Bonus: HP +15%, dmg reduction +5%
Branches: A = Command, C = Charge

[A2] Command
Type: active
Requires: A1 level 1, cannot combine with B2
Cost: 2
Max level: 2
Effect: heals 1 / 3 allies for 8% of own HP and grants move speed +50% for 5s
Trigger: cooldown 12s
Code: command count=1/3 heal=8% speed=50% secs=5
```

Pembacanya juga menerima kata kunci Indonesia (KELAS, SUB CLASS, Cabang, Tipe, Syarat, Biaya, Level maks, Efek, Pemicu).


- **Cost:** 1 poin = 40 emas untuk tiap level (`POINT` di `src/sim.js`).
- **Effect:** HP, atk, aspd, dodge, crit chance, crit dmg, attack range, aggro (tarikan), armor, move speed, dmg taken, dmg reduction, `heal 5% of dmg dealt`, healing given, gate cost (HP gate yang terpakai saat pulih dari pingsan), targets (jumlah musuh per serangan), heal per kill. `attack range +50` berarti 50 satuan, `+10%` berarti persen. `deal 150% atk` memberi dmg langsung, `heal 5%` memulihkan HP. Nilai tiap level dipisah garis miring.
- **Sasaran** (hanya skill aktif): diri sendiri, `enemy` (yang sedang dilawan), `nearby enemies` (radius 120), atau `ally`/`allies` (seluruh tim). Tanpa `for Ns`, efek berlangsung 5 detik.
- **Trigger:** `cooldown Ns` (sama dengan `every Ns`), `every N attacks`, `when hit`, `after taking N hits`, `on kill`, `every N% HP lost`, `on lethal dmg`, `on attack`, `on crit`, `on dodge`, `when HP below N%`, `when HP above N%`. Bisa ditambah `cooldown Ns` dan `N% chance`.
- **Code** (opsional): menunjuk aturan khusus di `src/sim.js`, misalnya `Code: ricochet count=1/2 dmg=30%`. Kalau ada, angka yang berlaku diambil dari sini dan `Effect` hanya teks tampilan, jadi ubah keduanya bersamaan. `Code:` juga boleh ditulis di bawah `Bonus:`; saat itu bagian bonus setelah titik koma hanya teks tampilan.
- **Cooldown:** siap di awal gelombang, tetap berjalan saat pingsan, dan tidak terpakai kalau skill tidak punya sasaran. Skill dengan hitungan (serangan, HP yang hilang) tidak memakai cooldown.
- **% HP** pada dmg dan penyembuhan berarti HP maksimal karakter itu sendiri. **Stat panggilan** (`part=30%`) berlaku untuk HP dan atk.
- Efek atau pemicu di luar daftar ini perlu ditambahkan di `src/skilltree.js` dan `src/sim.js`.

- `src/sim.js`: aturan, angka, dan gelombang (tanpa DOM). Ubah keseimbangan di sini.
- `src/render.js`: gambar. `src/main.js`: sentuhan dan antarmuka.
- `npm test` menguji aturan. `npm run balance` memainkan 10 gelombang otomatis dengan beberapa strategi.
