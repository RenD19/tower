// Sub class tiap kelas beserta skill tree-nya. Cukup ganti teks di bawah; format dan daftar efeknya ada di README.
// SEMUA ISI INI MASIH PLACEHOLDER, menunggu rancangan asli dari pemilik proyek.
(function (root) {
  const SKILL_TEXT = `
KELAS: Ksatria

SUB CLASS: Benteng
Bonus: HP +20%, tarikan +2
Cabang: A = Bertahan, B = Memancing

[A1] Kulit Baja
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: HP +10% / +20% / +30%

[A2] Benteng Hidup
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: dmg diterima -40% selama 6 detik
Pemicu: saat HP di bawah 40%, jeda 15 detik

[B1] Zirah Tebal
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: zirah +2 / +4 / +6

[B2] Teriakan Perang
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: tarikan musuh +3, dmg diterima -20%, selama 5 detik
Pemicu: otomatis tiap 15 detik

SUB CLASS: Paladin
Bonus: atk +20%, dodge +5%
Cabang: A = Menyerang, B = Melindungi

[A1] Tebasan Tajam
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +15% / +30% / +45%

[A2] Hantaman Suci
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: dmg 150% atk ke musuh sekitar
Pemicu: setiap 4 serangan

[B1] Doa Penyembuh
Tipe: aktif
Syarat: -
Biaya: 1
Level maks: 3
Efek: HP teman +4% / +6% / +8%
Pemicu: otomatis tiap 10 detik

[B2] Berkah Perisai
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: dmg diterima teman -20% selama 5 detik
Pemicu: otomatis tiap 14 detik

KELAS: Pemburu

SUB CLASS: Pengamuk
Bonus: atk +15%, HP +10%
Cabang: A = Amarah, B = Ketahanan

[A1] Kapak Berat
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +15% / +30% / +45%

[A2] Amukan
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: atk +50% selama 5 detik
Pemicu: saat HP di bawah 60%, jeda 12 detik

[B1] Tubuh Kekar
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: HP +10% / +20% / +30%

[B2] Haus Darah
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: HP +8%
Pemicu: saat crit, jeda 2 detik

SUB CLASS: Pembunuh
Bonus: crit chance +10%, dodge +10%
Cabang: A = Mematikan, B = Lincah

[A1] Titik Vital
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: crit dmg +25% / +50% / +75%

[A2] Insting
Tipe: pasif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: crit chance +15%

[B1] Langkah Ringan
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: dodge +5% / +10% / +15%

[B2] Serangan Balik
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: dmg 150% atk
Pemicu: saat dodge

KELAS: Pemanah

SUB CLASS: Penembak Jitu
Bonus: crit dmg +40%, attack range +15%
Cabang: A = Bidikan, B = Kelemahan

[A1] Mata Elang
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: crit chance +8% / +16% / +24%

[A2] Panah Berat
Tipe: pasif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: atk +30%

[B1] Panah Tajam
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +10% / +20% / +30%

[B2] Titik Lemah
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: dmg diterima musuh +20% selama 3 detik
Pemicu: saat crit

SUB CLASS: Penembak Cepat
Bonus: aspd +20%
Cabang: A = Kecepatan, B = Hujan Panah

[A1] Tangan Cepat
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: aspd +12% / +24% / +36%

[A2] Napas Panjang
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: aspd +60% selama 4 detik
Pemicu: otomatis tiap 12 detik

[B1] Panah Ringan
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +10% / +20% / +30%

[B2] Hujan Panah
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: dmg 120% atk ke musuh sekitar
Pemicu: setiap 5 serangan

KELAS: Penyihir

SUB CLASS: Penyihir Api
Bonus: atk +20%
Cabang: A = Ledakan, B = Bara

[A1] Mantra Kuat
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +15% / +30% / +45%

[A2] Ledakan Susulan
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: dmg 100% atk ke musuh sekitar
Pemicu: setiap 3 serangan

[B1] Api Cepat
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: aspd +8% / +16% / +24%

[B2] Badai Api
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: aspd +60% selama 5 detik
Pemicu: otomatis tiap 15 detik

SUB CLASS: Penyihir Es
Bonus: attack range +10%, dodge +10%
Cabang: A = Beku, B = Dukungan

[A1] Kabut Dingin
Tipe: aktif
Syarat: -
Biaya: 1
Level maks: 3
Efek: gerak musuh sekitar -15% / -25% / -35%, selama 3 detik
Pemicu: setiap 2 serangan

[A2] Beku Total
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: aspd musuh sekitar -40% selama 3 detik
Pemicu: setiap 4 serangan

[B1] Berkah
Tipe: aktif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk teman +10% / +20% / +30%, selama 5 detik
Pemicu: otomatis tiap 12 detik

[B2] Embun Penyembuh
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: HP teman +10%
Pemicu: otomatis tiap 10 detik
`;
  if (typeof module !== 'undefined' && module.exports) module.exports = SKILL_TEXT;
  else root.SKILL_TEXT = SKILL_TEXT;
})(typeof self !== 'undefined' ? self : this);
