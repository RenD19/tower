# Gate Guardians (prototipe)

Tower defense potret untuk HP. "Tower"-nya adalah karakter yang bergerak sendiri, dan musuh hanya datang dari atas.

Buka `index.html` di browser. Tidak ada langkah build.

Permainan dimulai tanpa karakter. Semua kelas berbiaya 75 emas (`COST` di `src/sim.js`) dan emas awal 150, pas untuk dua karakter.
Untuk playtest, menu Pause punya tombol cheat penambah emas.
Tombol di kiri atas arena membuka tracker realtime per karakter: dmg diberikan, dmg diterima, dan penyembuhan (`tally` di `src/sim.js`).
Permainan berhenti sementara selama pemain memasang atau memindahkan karakter, memilih sub class, atau membuka skill tree.
Gelombang 1 dimulai dengan tombol. Sesudah itu gelombang berikutnya masuk sendiri tiap 30 detik (`WAVE_TIME`), walaupun musuh sebelumnya masih ada. Kalau lapangan bersih lebih cepat, karakter pulih, cooldown siap lagi, dan tombolnya bisa dipakai untuk memanggil gelombang lebih awal.
Gelombang 5, 10, 15, 20, 25, dan 30 punya boss dan menjadi checkpoint: gelombang berikutnya baru masuk setelah boss kalah. Urutannya Brute Warlord, Slime King, Bat Queen, Siege Master, Runner Alpha, Slime Emperor (`boss` di `ENEMIES`, kemampuannya di `BOSS`).
Musuh berlari 3x lebih cepat (`RUSH`) sampai masuk daerah serang: melewati garis 550 dari gerbang (`ZONE_Y`) atau terjangkau seorang karakter. Dmg musuh mulai dari 55% angka dasarnya dan naik 7% per gelombang (`dmgScale`).
Permainan terdiri dari 30 gelombang. HP musuh naik 10,5% per gelombang, dan sekitar 16% setelah gelombang 14 (`hpScale`), dan tiap gelombang memberi 70 emas, supaya semua skill baru lengkap sekitar gelombang 20.
Setelah gelombang 7, 14, 21, dan 28 toko buff terbuka dan permainan berhenti sampai pemain menutupnya. Ada 3 pilihan acak: dua buff elemen yang dipakai tim dan satu buff umum. Harganya 120, 240, 360, lalu 480 emas per buff (`SHOP_PRICE`). Elemen tiap sub class, teks buff, dan semua angkanya ada di `src/buffs.js`; aturannya di `src/sim.js` (`amp`, `proc`).
Maksimal 4 karakter. Jarak dekat ditempatkan bebas di area depan; jarak jauh hanya di tiga panggung (kiri, tengah, kanan) dan tidak pernah bergerak.
Batas maju (`advance`) adalah jarak terjauh dari gerbang yang boleh didatangi karakter jarak dekat; jarak gerbang ke tepi atas sekitar 800. Ke samping bebas.
Seret karakter untuk memindahkan posnya (jarak jauh hanya ke panggung lain, dan langsung berpindah).
Karakter jarak dekat hanya bergerak saat ada musuh yang bisa dipukul di dalam batas itu, dan kembali ke pos setelah gelombang selesai.
Musuh yang mendekat dalam jarak 85 akan tertarik, meninggalkan jalurnya, dan menyerang karakter itu.
Bat (terbang) menyerang semua kelas. Karakter jarak dekat tidak bisa mengejarnya, hanya membalas Bat yang sedang menggigitnya.
Tiap kelas hanya bisa menarik sejumlah musuh; sisanya lewat menuju gerbang. Begitu ada jatah kosong, musuh yang sudah lewat dalam jarak 170 berbalik dan tertarik lagi.

Gate punya 3000 HP (`GATE_HP`). Musuh yang lolos menguranginya: 100, Brute 300, boss langsung habis.
Karakter yang kehabisan HP pingsan, lalu HP-nya terisi 10% per detik (`REVIVE`) dengan memakai HP gate sebanyak yang terisi. Setelah penuh ia bertarung lagi dari posnya.
Proporsinya adalah stat `gateCost` (dasar 100%); skill dan buff bisa mengubahnya. Pemulihan selalu menyisakan 1 HP gate; kalau tidak cukup, pengisian menunggu sampai gelombang selesai, lalu gratis.

| Karakter | Jenis | HP | Tarikan | Jarak | Aturan |
|---|---|---|---|---|---|
| Guardian | Jarak dekat | 220 | 8 | batas maju 400 | Tank, mencegat musuh terdepan dalam batas majunya |
| Fighter | Jarak dekat | 130 | 4 | bebas, mulai maju di 550 | Menunggu musuh berjarak 550 dari gerbang (`engage`), lalu mengejar yang ber-HP terbesar, kembali ke pos untuk pulih saat HP di bawah 35% |
| Hunter | Jarak jauh | 70 | 2 | attack range 420 | Menembak musuh yang paling dekat ke gerbang; sub class dan skill menambah jumlah target |
| Mage | Jarak jauh | 55 | 2 | attack range 340 | Meledakkan kerumunan terpadat, menembus zirah |

## Mekanisme tempur

Urutan satu serangan: dodge, crit, zirah, lalu pengali dmg yang diterima.

| Unit | Aspd | Dodge | Crit | Efek |
|---|---|---|---|---|
| Guardian | 1,25 | 5% | 10% x1,5 | Atk musuh -25%, 3 dtk |
| Fighter | 1,00 | 15% | 25% x2 | Crit: aspd sendiri +40%, 3 dtk |
| Hunter | 1,35 | 20% | 20% x1,8 | Aspd musuh -25%, 2 dtk |
| Mage | 0,53 | 10% | 10% x1,5 | Musuh menerima dmg +25%, 4 dtk; teman jarak dekat -20%, 4 dtk |
| Slime | 1,00 | - | 5% x1,5 | - |
| Runner | 1,40 | 25% | 10% x1,5 | - |
| Bat | 1,20 | 15% | 10% x1,5 | Aspd karakter -20%, 3 dtk |
| Brute | 0,80 | - | 10% x1,5 | Karakter menerima dmg +25%, 3 dtk |
| Thrower | 0,60 | - | 10% x1,5 | Atk karakter -20%, 3 dtk |
| Brute Warlord (boss) | 0,70 | - | 10% x1,5 | Tiap 7 dtk hantaman tanah: semua di dekatnya stun 1,2 dtk |
| Slime King (boss) | 0,90 | - | 15% x1,5 | Tiap 6 dtk memanggil 2 Slime; atk musuh di sekitarnya +30%, 5 dtk |
| Bat Queen (boss) | 1,10 | 10% | 15% x1,5 | Terbang. Tiap 7 dtk memanggil 3 Bat dan menurunkan aspd karakter di dekatnya 30%, 4 dtk |
| Siege Master (boss) | 0,55 | - | 10% x1,5 | Menyerang dari jarak 190. Tiap 6 dtk melempar batu ke semua karakter |
| Runner Alpha (boss) | 1,60 | 30% | 20% x1,5 | Tiap 7 dtk memanggil 3 Runner; kecepatan musuh di sekitarnya +50%, 4 dtk |
| Slime Emperor (boss) | 0,90 | - | 15% x1,5 | Seperti Slime King; pecah menjadi dua Slime King saat kalah |

Efek sejenis dan searah tidak bertumpuk: diambil yang terkuat dan waktunya diperbarui. Buff dan debuff pada stat yang sama saling mengurangi.

## Sub class dan skill tree

Setelah di-deploy, tiap karakter memilih satu sub class secara gratis. Pilihan itu tetap sampai karakter dijual dan tidak boleh sama dalam satu tim, jadi satu kelas hanya bisa dipakai sebanyak jumlah sub class-nya. Tiap sub class punya bonus dan skill tree sendiri.

Semua isinya rancangan asli pemilik proyek, dan ada di `src/skills-data.js` sebagai teks biasa. Setelah mengubah teksnya, jalankan `npm run skills` untuk melihat bagian yang belum dikenali.

| Kelas | Sub class |
|---|---|
| Guardian | Commander, Ghoul King, Abyss Lord |
| Fighter | Warrior, Vampire Lord, Witch, Specter, Nightshade |
| Hunter | Inferno Hunter, Ranger |
| Mage | Pyromancer, Archmage, Lich, Frost Mage, Druid, Alchemist, Bishop |

Tiap pohon punya 4 cabang (A sampai D) dan satu Ultimate:

- 1 = skill dasar, 2 = upgrade A, 3 = upgrade B, 4 = upgrade ketiga.
- Upgrade A dan B boleh dipelajari bersamaan; bonus dmg yang sejenis dijumlahkan. Upgrade ketiga butuh salah satunya.
- Satu karakter maksimal belajar 13 skill termasuk Ultimate (`MAX_SKILLS`), dari 17 yang tersedia.
- Ultimate butuh 9 poin talent pada karakter itu sendiri.
- 1 poin Cost = 60 emas (`POINT` di `src/sim.js`). Alchemist mendapat potion pertamanya gratis.

Isinya ada di tiga tempat:

- `src/skills-data.js`: nama, syarat, dan teks yang tampil. Ini tidak menentukan aturannya.
- `src/kits/`: aturan tiap skill, satu berkas per kelas dan satu bagian per sub class.
- `src/numbers.js`: angka yang tidak disebut di rancangan, jadi masih sementara. `{nama}` atau `{nama%}` di teks skill diisi dari sini, jadi teks dan aturan selalu sama.

```
SUBCLASS: Ranger (Elf, Marksman)
Bonus: Multi Arrow: ATK Power -50, attacks 3 targets simultaneously
Branches: A = Multi, B = Focus, C = Refraction, D = Arrow Rain

[B3] Focus (B Upgrade)
Type: passive
Requires: B1
Cost: 1
Max level: 1
Effect: Monsters hit 5 times by Ranger take heavy Spell DMG ({burst%} ATK) and are Immobilized for 2s
```

Syarat `A2 or A3` berarti cukup salah satu. Pembacanya juga menerima kata kunci Indonesia (KELAS, SUB CLASS, Cabang, Tipe, Syarat, Biaya, Level maks, Efek, Pemicu).

Aturan umum skill:

- ATK Power dan Spell Power `+50` berarti +50%. CRIT Rate dan Dodge `+10` berarti +10 poin persen. Attack range `+100` berarti 100 satuan.
- Dmg skill tidak bisa crit kecuali disebut. Spell DMG menembus zirah.
- HP Regen mengisi 0,4% HP maksimal per detik, dan 3x lipat (Regen Boost) setelah 4 detik tanpa kena dmg.
- Ignite dan Poison: 20% atk per detik. Chill: gerak dan aspd -30%. Paralyze dan Freeze: tidak bisa bergerak dan menyerang. Immobilize: tidak bisa bergerak. Fear: lari menjauh dari gerbang.
- Tumpukan "until death" bertahan antar gelombang dan hilang saat karakter pingsan.
- Cooldown tetap berjalan saat pingsan dan tidak terpakai kalau skill tidak punya sasaran.

- `src/sim.js`: aturan, angka, dan gelombang (tanpa DOM). Kekuatan musuh ada di sini (`hpScale`, `WAVES`).
- `src/render.js`: gambar. `src/main.js`: sentuhan dan antarmuka.
- `npm test` menguji aturan. `npm run balance` memainkan 30 gelombang otomatis dengan beberapa strategi.
