-- =============================================================================
-- Seed Data Awal: eco_enzyme_db (MySQL 8.0+ / MariaDB)
-- Portal Manajemen Eco-Enzyme Warga Terpadu
-- Catatan: Pastikan database/schema.sql sudah dijalankan terlebih dahulu.
-- =============================================================================

USE eco_enzyme_db;

-- 1. Lokasi Pengumpulan & Wadah Fermentasi
INSERT INTO locations_or_containers (kind, code, name, address_or_detail, capacity_liters) VALUES
('location', 'LOC-RW01', 'Pos Eco-Enzyme Balai RW 01', 'Jl. Melati No. 12, Area Taman Warga RW 01', NULL),
('location', 'LOC-RT04', 'Bank Sampah Anggrek RT 04', 'Gang Anggrek Blok B, Samping Pos Kamling', NULL),
('location', 'LOC-TMB', 'Kebun Komunal Taman Bhakti', 'Jl. Kenanga Selatan Kav. 5', NULL),
('container', 'DRM-A01', 'Drum Fermentasi HDPE 120L #A1', 'Drum biru food-grade dengan katup pelepas gas otomatis', 120.00),
('container', 'DRM-A02', 'Drum Fermentasi HDPE 120L #A2', 'Drum biru food-grade tutup ulir kedap udara', 120.00),
('container', 'DRM-B01', 'Tong Fermentasi 60L #B1', 'Wadah 60 liter khusus fermentasi kulit jeruk dan nanas', 60.00);

-- 2. Area Lingkungan Penyaluran
INSERT INTO environmental_areas (name, coordinator_name, notes) VALUES
('Drainase & Selokan RW 01', 'Bapak Hendra Wijaya', 'Penyiraman rutin tiap Jumat pagi untuk mengurangi bau saluran air'),
('Taman Komunal Melati', 'Ibu Ratna Sari', 'Pupuk cair organik encer 1:1000 untuk tanaman hias dan toga'),
('TPS 3R Kelurahan Hijau', 'Bapak Agus Santoso', 'Pengendali bau sampah organik di area pemilahan');

-- 3. Contoh Batch Fermentasi (Rasio 3:1:10 & Estimasi 90 Hari)
INSERT INTO batches (
    batch_code, location_id, container_id, organic_waste_kg, molasses_kg, water_liters,
    start_date, estimated_harvest_date, actual_harvest_date, harvest_volume_liters, status, notes
) VALUES
(
    'EE-2026-001', 1, 4, 15.00, 5.00, 50.00,
    DATE_SUB(CURDATE(), INTERVAL 96 DAY), DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_SUB(CURDATE(), INTERVAL 4 DAY), 46.50,
    'Sudah Dipanen', 'Campuran kulit jeruk, kulit nanas, dan sisa sayuran hijau. Aroma asam segar.'
),
(
    'EE-2026-002', 2, 5, 18.00, 6.00, 60.00,
    DATE_SUB(CURDATE(), INTERVAL 91 DAY), DATE_SUB(CURDATE(), INTERVAL 1 DAY), NULL, NULL,
    'Siap Panen', 'Sudah melewati 90 hari, pH terukur 3,6, siap disaring dan dibotolkan.'
),
(
    'EE-2026-003', 3, 6, 9.00, 3.00, 30.00,
    DATE_SUB(CURDATE(), INTERVAL 42 DAY), DATE_ADD(CURDATE(), INTERVAL 48 DAY), NULL, NULL,
    'Fermentasi', 'Gas sudah stabil, pengadukan ringan dilakukan pada hari ke-30.'
),
(
    'EE-2026-004', 1, 4, 12.00, 4.00, 40.00,
    DATE_SUB(CURDATE(), INTERVAL 14 DAY), DATE_ADD(CURDATE(), INTERVAL 76 DAY), NULL, NULL,
    'Fermentasi', 'Batch baru hasil setoran sampah dapur warga RW 01.'
);

-- 4. Contoh Setoran Sampah Organik Warga
INSERT INTO waste_deposits (
    ticket_code, citizen_name, whatsapp, location_id, weight_kg, waste_type, status, verification_note
) VALUES
('STR-2026001', 'Ibu Siti Aminah', '081234567801', 1, 6.50, 'Kulit jeruk, kulit apel, dan potongan sawi', 'Terverifikasi', 'Kondisi segar, bebas minyak dan sisa makanan matang.'),
('STR-2026002', 'Bapak Budi Hartono', '081234567802', 2, 5.50, 'Kulit nanas dan bonggol jagung muda', 'Terverifikasi', 'Sudah dicacah oleh warga sebelum diserahkan ke pos.'),
('STR-2026003', 'Ibu Dewi Lestari', '081234567803', 1, 4.00, 'Kulit pepaya dan daun bayam', 'Menunggu', '');

-- 5. Contoh Permintaan Eco-Enzyme Warga
INSERT INTO citizen_requests (
    ticket_code, citizen_name, whatsapp, area_name, requested_liters, purpose, status, operator_note
) VALUES
('REQ-2026001', 'Ibu Kartini', '081345678901', 'RT 02 / RW 01', 2.00, 'Pembersih lantai ramah lingkungan dan penyiram pot tanaman rumah', 'Selesai', 'Sudah diambil di Pos Balai RW 01.'),
('REQ-2026002', 'Bapak Rahmat Hidayat', '081345678902', 'RT 04 / RW 01', 3.00, 'Pengurai bau saluran pembuangan dapur dan kamar mandi', 'Disetujui', 'Stok telah dialokasikan. Silakan ambil di Pos Balai RW 01.'),
('REQ-2026003', 'Ibu Rina Kusuma', '081345678903', 'RT 01 / RW 01', 1.50, 'Perendaman sayur dan perawatan komposter rumah tangga', 'Menunggu', '');

-- 6. Penyaluran Lingkungan Awal
INSERT INTO environmental_distributions (
    area_id, area_name, volume_liters, purpose, responsible_person, distributed_at
) VALUES
(1, 'Drainase & Selokan RW 01', 8.00, 'Pengurai lemak & penghilang bau saluran air blok A-C', 'Bapak Hendra Wijaya', DATE_SUB(CURDATE(), INTERVAL 2 DAY));

-- 7. Stock Ledger Awal (Saldo Akhir = 33.50 Liter)
INSERT INTO inventory_transactions (
    transaction_type, delta_liters, balance_before, balance_after,
    reference_type, reference_id, notes
) VALUES
('MASUK_PANEN', 46.50, 0.00, 46.50, 'batch', 1, 'Panen perdana Batch EE-2026-001'),
('KELUAR_WARGA', -2.00, 46.50, 44.50, 'citizen_request', 1, 'Alokasi permintaan warga REQ-2026001 (Ibu Kartini)'),
('KELUAR_LINGKUNGAN', -8.00, 44.50, 36.50, 'distribution', 1, 'Penyaluran Drainase & Selokan RW 01 (PJ: Bapak Hendra Wijaya)'),
('KELUAR_WARGA', -3.00, 36.50, 33.50, 'citizen_request', 2, 'Alokasi permintaan warga REQ-2026002 (Bapak Rahmat Hidayat)');

-- 8. Panduan Edukasi Lengkap
INSERT INTO education_guides (slug, category, title, summary, content, sort_order) VALUES
(
    'pengertian-eco-enzyme',
    'Dasar Eco-Enzyme',
    'Apa Itu Eco-Enzyme?',
    'Cairan serbaguna hasil fermentasi sampah organik dapur, gula atau molase, dan air selama 90 hari.',
    'Eco-enzyme pertama kali diperkenalkan oleh Dr. Rosukon Poompanvong dari Thailand. Cairan berwarna cokelat keemasan beraroma asam segar ini dihasilkan dari fermentasi anaerob bahan organik (kulit buah dan sisa sayuran mentah), gula merah atau molase, dan air bersih selama 3 bulan (90 hari). Eco-enzyme berfungsi sebagai pembersih alami ramah lingkungan, pengurai limbah saluran air, pengendali bau kompos, serta nutrisi pelengkap tanaman.',
    1
),
(
    'pemilahan-sampah-organik',
    'Persiapan Bahan',
    'Cara Memilah Sampah Organik untuk Eco-Enzyme',
    'Gunakan kulit buah dan sisa sayur segar yang belum dimasak serta bebas minyak dan daging.',
    'BAHAN YANG BOLEH: Kulit jeruk, kulit nanas, kulit mangga, kulit pepaya, potongan batang kangkung atau bayam mentah, kulit apel, serta ampas tebu segar.\n\nBAHAN YANG DILARANG: Sisa makanan matang, minyak goreng, santan, daging, tulang, ikan, bahan berjamur busuk, serta sampah keras seperti biji mangga atau batok kelapa.',
    2
),
(
    'rasio-3-1-10',
    'Formula Produksi',
    'Memahami Rasio Emas 3 : 1 : 10',
    'Perbandingan baku 3 bagian sampah organik : 1 bagian gula/molase : 10 bagian air.',
    'Untuk mendapatkan fermentasi yang stabil tanpa pembusukan, gunakan rasio berat/volume 3 : 1 : 10. Contoh praktis untuk wadah 20 liter:\n- 3 kg sampah organik segar\n- 1 kg molase atau gula merah tebu (bukan gula pasir putih)\n- 10 liter air sumur atau PDAM yang sudah diendapkan.\nSisakan minimal 20-30% ruang kosong di bagian atas wadah untuk menampung gas fermentasi.',
    3
),
(
    'langkah-pembuatan',
    'Panduan Praktik',
    'Langkah Pembuatan & Perawatan 90 Hari',
    'Tahapan mencampur bahan, melepas gas pada bulan pertama, hingga penyaringan panen.',
    '1. Isi wadah plastik HDPE bermulut lebar dengan 10 bagian air.\n2. Larutkan 1 bagian molase atau gula merah hingga merata.\n3. Masukkan 3 bagian sampah organik yang sudah dicacah kecil, aduk rata.\n4. Tutup rapat dan beri label tanggal mulai serta estimasi panen (+90 hari).\n5. Pada hari ke-1 sampai ke-14, buka tutup wadah sebentar setiap 1-2 hari untuk melepas gas CO2.\n6. Setelah 90 hari, saring cairan ke botol bersih dan manfaatkan ampasnya sebagai kompos.',
    4
),
(
    'panduan-penggunaan',
    'Aplikasi Harian',
    'Takaran Pengenceran & Penggunaan Eco-Enzyme',
    'Panduan dosis aman untuk rumah tangga, tanaman kebun, dan sanitasi lingkungan.',
    '- Pembersih lantai & kaca: 1 tutup botol (15 ml) dalam 1 ember air (5 liter).\n- Pengurai bau saluran air & toilet: tuang 50-100 ml cairan murni pada malam hari.\n- Pupuk daun / siram tanaman: campur 1 ml eco-enzyme dengan 1.000 ml (1 liter) air.\n- Pencuci buah & sayur: rendam dengan 15 ml eco-enzyme dalam 2 liter air selama 15 menit lalu bilas.',
    5
),
(
    'solusi-masalah-fermentasi',
    'Pemecahan Masalah',
    'Mengatasi Jamur Hitam, Bau Busuk, atau Belatung',
    'Diagnosa cepat dan solusi jika fermentasi mengalami kendala di tengah jalan.',
    '- Lapisan jamur putih di permukaan: Wajar dan sehat (lapisan yeast/mama enzyme). Biarkan atau aduk perlahan.\n- Bau busuk menyengat atau muncul ulat: Tutup wadah kurang rapat atau takaran gula kurang. Tambahkan gula/molase sebanyak takaran awal, tutup rapat kembali, dan simpan di tempat teduh hangat selama 3 hari.\n- Jamur hitam tebal: Tambahkan 1 bagian gula lagi dan aduk rata agar bakteri baik kembali dominan.',
    6
);
