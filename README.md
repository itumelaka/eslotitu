# eSlot ITU — Hukuman Slot

PWA pemantauan hukuman slot pelatih SKM OLP (Institut Teknologi Unggas). Rupa sama seperti eOuting dan **berkongsi backend Google Apps Script + Google Sheets eOuting** (tab `HUKUMAN_SLOT`).

- Live: https://itumelaka.github.io/eslotitu/
- **Manual HEP/Admin:** [MANUAL-HEP.md](MANUAL-HEP.md)
- Backend: `gas/Code.gs` dalam repo [itumelaka/eouting](https://github.com/itumelaka/eouting) (blok `eSLOT — HUKUMAN SLOT`).

## Flow
1. **HEP / Admin sahaja** tetapkan hukuman (Warden pantau dashboard sahaja): pilih tarikh dalam kalendar (slot bertugas / sekat outing), pelatih, sebab dan **tugas**. Tugas boleh berbeza bagi setiap pelatih, dan boleh ditukar melalui butang *Tukar tugas* sebelum pelatih mula bertugas.
2. Pelatih **automatik disekat outing** dalam eOuting pada hujung minggu slot (kecuali Kecemasan / Cuti Semester) dan ada amaran pada nama mereka.
3. **Pengumuman bergerak "SLOT MINGGU INI"** di page depan eSlot dan eOuting (nama, kelas, tarikh hujung minggu ini).
4. Pelatih dalam eSlot: **Lapor diri di Unit Biosekuriti** (selfie + GPS, radius 150 m, 6:00–12:00) → **Gambar bertugas** (pilih reban 1–10) → **Gambar habis kerja** (sebelum 2:00 ptg). Tugas **selain reban**: lapor diri di tempat tugas (dalam kawasan ITU) dan tiada nombor reban.
5. Tidak lapor sebelum 12:00 → **TIDAK HADIR + slot ganti automatik** hujung minggu berikutnya. Tiada gambar habis sebelum 2:00 → TIDAK LENGKAP.
6. **Telegram**: slot ditetapkan, setiap gambar pelatih dan tidak hadir dihantar ke bot & group eOuting.
7. **Dashboard** staf: hujung minggu ini, hari ini, akan datang, ringkasan baki slot pelatih, sejarah.

Gaya: `assets/style.css`, `theme.css`, `glass.css`, `dialog.js` disalin daripada eOuting r31.

Nota: Batal slot asal tidak membatalkan slot gantinya; batalkan slot ganti secara berasingan.

## Rupa
- Ikon PWA "eS" (navy). Header hijau + oren dengan logo veterinar, TVET dan Jata kekal asal.
- Ticker dipaksa bergerak walaupun OS set *reduce motion*.

## Versi 1.2.1 (30 Dis 2026)
- Lencana **Disekat** untuk rekod sekat outing (dashboard staf & sejarah pelatih). Petak kalendar dikecilkan (56px, maks 640px).
- GAS **V32**: Telegram satu baris setiap pelatih (`tugas + sekat outing`). Frontend `eslot.js?v=8`, `eslot.css?v=10`, cache `eslot-cache-v14`.

## Versi 1.2.0 (30 Dis 2026)
- **Tarikh bebas** (bukan Sabtu/Ahad sahaja) melalui **kalendar bulanan**. Setiap tarikh ada jenis: 🐔 **Slot bertugas** (lapor diri + gambar, macam sebelum ini) atau 🚫 **Sekat outing** (tiada tugas).
- Kotak tick jenis hukuman setiap pelatih (jika ada kedua-dua jenis tarikh).
- eOuting sekat outing ikut **tarikh** hukuman (Kecemasan & Cuti Semester dikecualikan). Slot bertugas Sabtu/Ahad masih sekat seluruh hujung minggu.
- Slot ganti = hari sama minggu berikutnya; sekat outing minggu slot asal ikut dipindah.
- Pengumuman, ticker dan dashboard papar 7 hari (hari ini + 6). Rekod lama tanpa `jenis` = slot bertugas.
- Perlukan GAS production **V31** (lajur baharu `jenis` dalam HUKUMAN_SLOT). Frontend `eslot.js?v=7`, `eslot.css?v=8`, cache `eslot-cache-v12`.

## Versi 1.1.2 (30 Dis 2026)
- Label login dibetulkan: "HEP tetapkan hukuman, Warden pantau kehadiran slot." (GAS: HEP boleh tetapkan, Warden pantau sahaja). Cache `eslot-cache-v11`.

## Versi 1.1.1 (30 Dis 2026)
- Label login "Staf & HEP" ditukar kepada *Pantau kehadiran hukuman slot* (tetapan slot kekal Admin sahaja).
- Teks input login nampak walaupun Chrome autofill. Semua popup/animasi 3D dipaksa di tengah skrin.
- Frontend `eslot.css?v=7`, cache `eslot-cache-v10`. Tiada perubahan GAS.

## Versi 1.1.0 (23 Dis 2026)
- HEP/Admin tentukan tugas hukuman setiap pelatih. Perlukan GAS production **Version 30**. Frontend `eslot.js?v=6`, `eslot.css?v=6`, cache `eslot-cache-v9`.

## Versi 1.0.0 (19 Dis 2026)
- GAS production **Version 24**. Frontend `eslot.js?v=5`, `eslot.css?v=5`, cache `eslot-cache-v8`.
- Dokumentasi penuh: [docs/ESLOT.md](https://github.com/itumelaka/eouting/blob/main/docs/ESLOT.md) dalam repo eouting.
