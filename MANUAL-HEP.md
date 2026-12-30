# Manual Pengguna eSlot ITU — HEP dan Admin

**Sistem Digital Pemantauan Hukuman Slot, Institut Teknologi Unggas (ITU)**
Versi sistem: eSlot v1.2.1 (30 Disember 2026)
Pautan: https://itumelaka.github.io/eslotitu/

---

## 1. Pengenalan

eSlot digunakan oleh HEP dan Admin untuk menetapkan hukuman kepada pelatih SKM OLP, serta memantau pelaksanaannya. eSlot berkongsi data dengan eOuting. Hukuman yang ditetapkan akan menyekat permohonan outing pelatih dalam eOuting secara automatik.

Terdapat dua jenis hukuman:

| Jenis | Maksud | Tindakan pelatih |
|---|---|---|
| 🐔 **Slot bertugas** | Pelatih menjalankan tugas hukuman pada tarikh tersebut (contoh: bertugas di reban). Outing disekat. | Lapor diri, ambil gambar bertugas dan gambar habis kerja melalui eSlot. |
| 🚫 **Sekat outing** | Pelatih tidak dibenarkan memohon outing pada tarikh tersebut. Tiada tugas. | Tiada. Sistem hanya menyekat permohonan outing. |

**Pengecualian:** Permohonan **Kecemasan** dan **Cuti Semester** tetap dibenarkan walaupun pelatih sedang menjalani hukuman.

## 2. Peranan pengguna

| Peranan | Kebenaran |
|---|---|
| **HEP** | Menetapkan hukuman, menukar tugas, menanda Selesai / Tidak Hadir, menambah slot ganti dan membatalkan rekod. |
| **Admin** | Sama seperti HEP. |
| **Warden** | Memantau dashboard sahaja. Tidak boleh menetapkan atau mengubah hukuman. |
| **Pelatih** | Melihat hukuman sendiri dan melapor diri untuk slot bertugas. |

## 3. Log masuk

1. Buka https://itumelaka.github.io/eslotitu/
2. Pilih **Staf & HEP** (untuk HEP) atau **Admin**.
3. HEP: pilih nama dan masukkan PIN. Admin: masukkan ID dan PIN Admin.
4. Tekan **Masuk**.

> PIN adalah sulit. Jangan kongsi PIN dengan pelatih atau pihak lain.

## 4. Menetapkan hukuman

Pergi ke tab **Tetapkan Slot**.

### Langkah 1: Pilih tarikh dalam kalendar
1. Gunakan butang **‹** dan **›** untuk menukar bulan.
2. Pilih jenis di bahagian atas kalendar:
   - **🐔 Slot bertugas**, atau
   - **🚫 Sekat outing**
3. Tekan tarikh yang dikehendaki. Tarikh akan bertukar warna:
   - **Hijau lime dengan 🐔** = slot bertugas
   - **Merah dengan 🚫** = sekat outing
4. Untuk membuang tarikh, tekan tarikh itu sekali lagi (dalam jenis yang sama).
5. Ulang untuk jenis yang satu lagi jika perlu. Satu tetapan boleh mengandungi kedua-dua jenis.

Petunjuk kalendar:
- Sabtu dan Ahad berwarna merah.
- Tarikh yang telah berlalu berwarna kelabu dan tidak boleh dipilih.
- **Titik oren** pada tarikh = sudah ada rekod hukuman pada tarikh tersebut.
- Ringkasan tarikh yang dipilih dipaparkan di bawah kalendar.

**Contoh:** Pelatih tidak dibenarkan outing pada Selasa dan Rabu, dan menjalankan slot bertugas pada Sabtu minggu yang sama:
- Pilih **🚫 Sekat outing**, tekan **Selasa** dan **Rabu**.
- Pilih **🐔 Slot bertugas**, tekan **Sabtu**.

### Langkah 2: Pilih pelatih
1. Taip nama atau kelas dalam kotak carian.
2. Tandakan pelatih yang terlibat. Lebih daripada seorang boleh dipilih.

### Langkah 3: Jenis hukuman setiap pelatih
Bahagian ini hanya muncul jika tarikh yang dipilih mengandungi **kedua-dua** jenis (slot bertugas dan sekat outing).
- Setiap pelatih mempunyai dua kotak: **🐔 Slot bertugas** dan **🚫 Sekat outing**.
- Nyahtanda kotak jika pelatih itu **tidak** dikenakan jenis hukuman tersebut.
- Setiap pelatih mesti dikenakan sekurang-kurangnya satu jenis.

### Langkah 4: Tugas hukuman (untuk slot bertugas sahaja)
1. Pilih tugas utama (contoh: *Bertugas di reban*).
2. Jika perlu, tetapkan tugas berbeza bagi pelatih tertentu.
3. Bahagian ini disembunyikan jika semua tarikh yang dipilih adalah sekat outing.

### Langkah 5: Sebab hukuman
Isi sebab hukuman (contoh: *Ponteng kelas*). Sebab **tidak** dipaparkan dalam pengumuman awam.

### Langkah 6: Sahkan
1. Tekan **Tetapkan Hukuman**.
2. Semak ringkasan dalam kotak pengesahan (tarikh, jenis dan nama pelatih).
3. Tekan **Tetapkan**.
4. Notifikasi dihantar ke kumpulan Telegram eOuting.

> Jika pelatih sudah mempunyai rekod pada tarikh yang sama, rekod tersebut akan dilangkau dan dinyatakan dalam mesej selepas simpan.

## 5. Memantau hukuman (Dashboard)

Tab **Dashboard** memaparkan:
- **7 hari ini**: hukuman dari hari ini hingga 6 hari ke hadapan.
- **Hari ini**: hukuman pada hari ini sahaja.
- **Akan datang**: hukuman selepas tempoh 7 hari.

Kad ringkasan: Slot bertugas, Sekat outing, Belum lapor, Lapor / bertugas, Selesai, Tidak hadir / lengkap.

Setiap rekod memaparkan nama, kelas, tarikh, jenis hukuman dan status. Rekod sekat outing berlencana **Disekat**.

## 6. Tindakan ke atas rekod

| Tindakan | Slot bertugas | Sekat outing |
|---|---|---|
| **Tukar tugas** (sebelum pelatih mula) | Ya | Tidak |
| **Selesai** | Ya | Tidak (automatik selepas tarikh berlalu) |
| **Tidak hadir** (pada atau selepas tarikh slot) | Ya, slot ganti ditambah automatik | Tidak |
| **Slot ganti** | Ya | Tidak |
| **Batal** | Ya | Ya |

**Membatalkan hukuman:** Tekan **Batal** pada rekod, isi catatan (pilihan) dan tekan **Sahkan**. Tarikh tersebut tidak lagi disekat dalam eOuting.

> Membatalkan slot asal **tidak** membatalkan slot ganti atau sekat outing yang telah dipindahkan. Batalkan setiap rekod secara berasingan.

## 7. Proses automatik

| Keadaan | Tindakan sistem |
|---|---|
| Pelatih tidak lapor diri sebelum **12:00 tengah hari** pada tarikh slot bertugas | Ditanda **Tidak Hadir** dan **slot ganti** ditambah pada **hari yang sama minggu berikutnya**. |
| Slot asal mempunyai sekat outing dalam minggu yang sama | Sekat outing turut **dipindahkan** ke minggu slot ganti. |
| Tiada gambar habis kerja sebelum **2:00 petang** | Ditanda **Tidak Lengkap**. |
| Tarikh sekat outing telah berlalu | Ditanda **Selesai** secara automatik. |

## 8. Kesan dalam eOuting

- Pelatih **tidak boleh** memohon Outing Biasa, Outing Sabtu/Ahad atau Pulang Bermalam pada tarikh yang disekat.
- Slot bertugas pada **Sabtu atau Ahad** menyekat **seluruh hujung minggu** tersebut.
- Slot bertugas pada hari biasa dan sekat outing hanya menyekat **tarikh itu sahaja**.
- **Kecemasan** dan **Cuti Semester** tetap dibenarkan.
- Pelatih melihat banner **"⚠️ Anda dikenakan Hukuman"** beserta senarai tarikh yang disekat.
- Pengumuman bergerak **"HUKUMAN 7 HARI"** di halaman depan eSlot dan eOuting memaparkan nama dan kelas pelatih yang dihukum dalam tempoh 7 hari (🚫 = sekat outing).

## 9. Waktu slot bertugas

| Tahap | Waktu |
|---|---|
| Lapor diri (selfie + lokasi) | 6:00 pagi – 12:00 tengah hari |
| Gambar habis kerja | Sebelum 2:00 petang |

Lokasi lapor diri: Unit Biosekuriti (radius 150 m). Bagi tugas selain reban, lapor diri di tempat tugas dalam lingkungan 1 km dari Unit Biosekuriti.

## 10. Soalan lazim

**Bolehkah hukuman ditetapkan pada hari biasa?**
Boleh. Mana-mana tarikh yang belum berlalu boleh dipilih.

**Pelatih yang sama dihukum dua kali pada tarikh sama?**
Tidak. Sistem akan melangkau rekod kedua pada tarikh yang sama.

**Bagaimana menarik balik hukuman yang tersilap?**
Batalkan rekod tersebut di Dashboard (Bahagian 6).

**Siapa yang menerima notifikasi?**
Kumpulan Telegram eOuting, setiap kali hukuman ditetapkan dan setiap kali pelatih menghantar gambar.

---

*Untuk masalah teknikal, hubungi ICT PIC ITU.*
