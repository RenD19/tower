// Isi skill tree tiap kelas. Cukup ganti teks di bawah; format dan daftar efeknya dijelaskan di README.
// SEMUA ISI INI MASIH PLACEHOLDER, menunggu rancangan asli dari pemilik proyek.
(function (root) {
  const SKILL_TEXT = `
KELAS: Ksatria
Cabang: A = Bertahan, B = Menyerang

[A1] Kulit Baja
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: HP +10% / +20% / +30%

[A2] Teriakan Perang
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: tarikan musuh +3, dmg diterima -20%, selama 5 detik
Pemicu: otomatis tiap 15 detik

[A3] Benteng Hidup
Tipe: aktif
Syarat: A2, tidak bisa bersama B3
Biaya: 2
Level maks: 1
Efek: dmg diterima -40% selama 6 detik
Pemicu: saat HP di bawah 40%, jeda 15 detik

[B1] Tebasan Tajam
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +15% / +30% / +45%

[B2] Balas Dendam
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: aspd +40% selama 4 detik
Pemicu: otomatis tiap 12 detik

[B3] Hantaman Bumi
Tipe: aktif
Syarat: B2, tidak bisa bersama A3
Biaya: 2
Level maks: 1
Efek: dmg 150% atk ke musuh sekitar
Pemicu: setiap 4 serangan

KELAS: Pemburu
Cabang: A = Buas, B = Bertahan

[A1] Kapak Tajam
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +15% / +30% / +45%

[A2] Haus Darah
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: HP +8%
Pemicu: saat crit, jeda 2 detik

[A3] Amukan
Tipe: aktif
Syarat: A2, tidak bisa bersama B3
Biaya: 2
Level maks: 1
Efek: atk +50% selama 5 detik
Pemicu: saat HP di bawah 60%, jeda 12 detik

[B1] Lincah
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: dodge +5% / +10% / +15%, HP +10% / +20% / +30%

[B2] Insting
Tipe: pasif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: crit chance +10%

[B3] Serangan Balik
Tipe: aktif
Syarat: B2, tidak bisa bersama A3
Biaya: 2
Level maks: 1
Efek: dmg 150% atk
Pemicu: saat dodge

KELAS: Pemanah
Cabang: A = Tembakan Cepat, B = Bidikan

[A1] Tangan Cepat
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: aspd +12% / +24% / +36%

[A2] Hujan Panah
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: dmg 120% atk ke musuh sekitar
Pemicu: setiap 5 serangan

[A3] Napas Panjang
Tipe: aktif
Syarat: A2, tidak bisa bersama B3
Biaya: 2
Level maks: 1
Efek: aspd +60% selama 4 detik
Pemicu: otomatis tiap 12 detik

[B1] Mata Elang
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: crit chance +6% / +12% / +18%, crit dmg +20% / +40% / +60%

[B2] Panah Berat
Tipe: pasif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: atk +25%

[B3] Titik Lemah
Tipe: aktif
Syarat: B2, tidak bisa bersama A3
Biaya: 2
Level maks: 1
Efek: dmg diterima musuh +20% selama 3 detik
Pemicu: saat crit

KELAS: Penyihir
Cabang: A = Ledakan, B = Dukungan

[A1] Mantra Kuat
Tipe: pasif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk +15% / +30% / +45%

[A2] Badai Sihir
Tipe: aktif
Syarat: A1 level 2
Biaya: 2
Level maks: 1
Efek: aspd +60% selama 5 detik
Pemicu: otomatis tiap 15 detik

[A3] Ledakan Susulan
Tipe: aktif
Syarat: A2, tidak bisa bersama B3
Biaya: 2
Level maks: 1
Efek: dmg 100% atk ke musuh sekitar
Pemicu: setiap 3 serangan

[B1] Berkah
Tipe: aktif
Syarat: -
Biaya: 1
Level maks: 3
Efek: atk teman +10% / +20% / +30%, selama 5 detik
Pemicu: otomatis tiap 12 detik

[B2] Cahaya Penyembuh
Tipe: aktif
Syarat: B1 level 2
Biaya: 2
Level maks: 1
Efek: HP teman +10%
Pemicu: otomatis tiap 10 detik

[B3] Kabut Dingin
Tipe: aktif
Syarat: B2, tidak bisa bersama A3
Biaya: 2
Level maks: 1
Efek: aspd musuh sekitar -30%, gerak musuh sekitar -30%, selama 3 detik
Pemicu: setiap 4 serangan
`;
  if (typeof module !== 'undefined' && module.exports) module.exports = SKILL_TEXT;
  else root.SKILL_TEXT = SKILL_TEXT;
})(typeof self !== 'undefined' ? self : this);
