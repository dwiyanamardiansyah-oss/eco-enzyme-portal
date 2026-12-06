import fs from 'fs';
import path from 'path';
import type { DatabaseState } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function isoDaysOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoDateTimeDaysOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function addDaysToIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function createInitialSeedState(): DatabaseState {
  const now = new Date().toISOString();
  return {
    meta: {
      nextIds: {
        users: 1,
        locationsOrContainers: 7,
        environmentalAreas: 4,
        batches: 5,
        wasteDeposits: 4,
        citizenRequests: 4,
        environmentalDistributions: 2,
        inventoryTransactions: 4,
        educationGuides: 7,
        customTools: 1,
        auditLogs: 3,
      },
    },
    // Users start empty so the Admin Utama claims the first password securely on first run
    // (or via ADMIN_PASSCODE secret), then Admin creates Operator accounts from Dashboard Admin.
    users: [],
    locationsOrContainers: [
      {
        id: 1,
        kind: 'location',
        code: 'LOC-RW01',
        name: 'Pos Eco-Enzyme Balai RW 01',
        addressOrDetail: 'Jl. Melati No. 12, Area Taman Warga RW 01',
        capacityLiters: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
        kind: 'location',
        code: 'LOC-RT04',
        name: 'Bank Sampah Anggrek RT 04',
        addressOrDetail: 'Gang Anggrek Blok B, Samping Pos Kamling',
        capacityLiters: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 3,
        kind: 'location',
        code: 'LOC-TMB',
        name: 'Kebun Komunal Taman Bhakti',
        addressOrDetail: 'Jl. Kenanga Selatan Kav. 5',
        capacityLiters: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 4,
        kind: 'container',
        code: 'DRM-A01',
        name: 'Drum Fermentasi HDPE 120L #A1',
        addressOrDetail: 'Drum biru food-grade dengan katup pelepas gas otomatis',
        capacityLiters: 120,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 5,
        kind: 'container',
        code: 'DRM-A02',
        name: 'Drum Fermentasi HDPE 120L #A2',
        addressOrDetail: 'Drum biru food-grade tutup ulir kedap udara',
        capacityLiters: 120,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 6,
        kind: 'container',
        code: 'DRM-B01',
        name: 'Tong Fermentasi 60L #B1',
        addressOrDetail: 'Wadah 60 liter khusus fermentasi kulit jeruk dan nanas',
        capacityLiters: 60,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    environmentalAreas: [
      {
        id: 1,
        name: 'Drainase & Selokan RW 01',
        coordinatorName: 'Bapak Hendra Wijaya',
        notes: 'Penyiraman rutin tiap Jumat pagi untuk mengurangi bau saluran air',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
        name: 'Taman Komunal Melati',
        coordinatorName: 'Ibu Ratna Sari',
        notes: 'Pupuk cair organik encer 1:1000 untuk tanaman hias dan toga',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 3,
        name: 'TPS 3R Kelurahan Hijau',
        coordinatorName: 'Bapak Agus Santoso',
        notes: 'Pengendali bau sampah organik di area pemilahan',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    batches: [
      {
        id: 1,
        batchCode: 'EE-2026-001',
        locationId: 1,
        containerId: 4,
        operatorId: null,
        organicWasteKg: 15,
        molassesKg: 5,
        waterLiters: 50,
        startDate: isoDaysOffset(-96),
        estimatedHarvestDate: isoDaysOffset(-6),
        actualHarvestDate: isoDaysOffset(-4),
        harvestVolumeLiters: 46.5,
        status: 'Sudah Dipanen',
        notes: 'Campuran kulit jeruk, kulit nanas, dan sisa sayuran hijau. Aroma asam segar.',
        createdAt: isoDateTimeDaysOffset(-96),
        updatedAt: isoDateTimeDaysOffset(-4),
      },
      {
        id: 2,
        batchCode: 'EE-2026-002',
        locationId: 2,
        containerId: 5,
        operatorId: null,
        organicWasteKg: 18,
        molassesKg: 6,
        waterLiters: 60,
        startDate: isoDaysOffset(-91),
        estimatedHarvestDate: isoDaysOffset(-1),
        actualHarvestDate: null,
        harvestVolumeLiters: null,
        status: 'Siap Panen',
        notes: 'Sudah melewati 90 hari, pH terukur 3,6, siap disaring dan dibotolkan.',
        createdAt: isoDateTimeDaysOffset(-91),
        updatedAt: isoDateTimeDaysOffset(-1),
      },
      {
        id: 3,
        batchCode: 'EE-2026-003',
        locationId: 3,
        containerId: 6,
        operatorId: null,
        organicWasteKg: 9,
        molassesKg: 3,
        waterLiters: 30,
        startDate: isoDaysOffset(-42),
        estimatedHarvestDate: isoDaysOffset(48),
        actualHarvestDate: null,
        harvestVolumeLiters: null,
        status: 'Fermentasi',
        notes: 'Gas sudah stabil, pengadukan ringan dilakukan pada hari ke-30.',
        createdAt: isoDateTimeDaysOffset(-42),
        updatedAt: isoDateTimeDaysOffset(-12),
      },
      {
        id: 4,
        batchCode: 'EE-2026-004',
        locationId: 1,
        containerId: 4,
        operatorId: null,
        organicWasteKg: 12,
        molassesKg: 4,
        waterLiters: 40,
        startDate: isoDaysOffset(-14),
        estimatedHarvestDate: isoDaysOffset(76),
        actualHarvestDate: null,
        harvestVolumeLiters: null,
        status: 'Fermentasi',
        notes: 'Batch baru hasil setoran sampah dapur warga RW 01.',
        createdAt: isoDateTimeDaysOffset(-14),
        updatedAt: isoDateTimeDaysOffset(-14),
      },
    ],
    wasteDeposits: [
      {
        id: 1,
        ticketCode: 'STR-2026001',
        citizenName: 'Ibu Siti Aminah',
        whatsapp: '081234567801',
        locationId: 1,
        weightKg: 6.5,
        wasteType: 'Kulit jeruk, kulit apel, dan potongan sawi',
        status: 'Terverifikasi',
        verifiedBy: null,
        verificationNote: 'Kondisi segar, bebas minyak dan sisa makanan matang.',
        createdAt: isoDateTimeDaysOffset(-15),
        updatedAt: isoDateTimeDaysOffset(-14),
      },
      {
        id: 2,
        ticketCode: 'STR-2026002',
        citizenName: 'Bapak Budi Hartono',
        whatsapp: '081234567802',
        locationId: 2,
        weightKg: 5.5,
        wasteType: 'Kulit nanas dan bonggol jagung muda',
        status: 'Terverifikasi',
        verifiedBy: null,
        verificationNote: 'Sudah dicacah oleh warga sebelum diserahkan ke pos.',
        createdAt: isoDateTimeDaysOffset(-14),
        updatedAt: isoDateTimeDaysOffset(-13),
      },
      {
        id: 3,
        ticketCode: 'STR-2026003',
        citizenName: 'Ibu Dewi Lestari',
        whatsapp: '081234567803',
        locationId: 1,
        weightKg: 4.0,
        wasteType: 'Kulit pepaya dan daun bayam',
        status: 'Menunggu',
        verifiedBy: null,
        verificationNote: '',
        createdAt: isoDateTimeDaysOffset(-1),
        updatedAt: isoDateTimeDaysOffset(-1),
      },
    ],
    citizenRequests: [
      {
        id: 1,
        ticketCode: 'REQ-2026001',
        citizenName: 'Ibu Kartini',
        whatsapp: '081345678901',
        areaName: 'RT 02 / RW 01',
        requestedLiters: 2,
        purpose: 'Pembersih lantai ramah lingkungan dan penyiram pot tanaman rumah',
        status: 'Selesai',
        processedBy: null,
        operatorNote: 'Sudah diambil di Pos Balai RW 01.',
        createdAt: isoDateTimeDaysOffset(-4),
        updatedAt: isoDateTimeDaysOffset(-3),
      },
      {
        id: 2,
        ticketCode: 'REQ-2026002',
        citizenName: 'Bapak Rahmat Hidayat',
        whatsapp: '081345678902',
        areaName: 'RT 04 / RW 01',
        requestedLiters: 3,
        purpose: 'Pengurai bau saluran pembuangan dapur dan kamar mandi',
        status: 'Disetujui',
        processedBy: null,
        operatorNote: 'Stok telah dialokasikan. Silakan ambil di Pos Balai RW 01.',
        createdAt: isoDateTimeDaysOffset(-2),
        updatedAt: isoDateTimeDaysOffset(-1),
      },
      {
        id: 3,
        ticketCode: 'REQ-2026003',
        citizenName: 'Ibu Rina Kusuma',
        whatsapp: '081345678903',
        areaName: 'RT 01 / RW 01',
        requestedLiters: 1.5,
        purpose: 'Perendaman sayur dan perawatan komposter rumah tangga',
        status: 'Menunggu',
        processedBy: null,
        operatorNote: '',
        createdAt: isoDateTimeDaysOffset(0),
        updatedAt: isoDateTimeDaysOffset(0),
      },
    ],
    environmentalDistributions: [
      {
        id: 1,
        areaId: 1,
        areaName: 'Drainase & Selokan RW 01',
        volumeLiters: 8,
        purpose: 'Pengurai lemak & penghilang bau saluran air blok A-C',
        responsiblePerson: 'Bapak Hendra Wijaya',
        recordedBy: null,
        distributedAt: isoDaysOffset(-2),
        createdAt: isoDateTimeDaysOffset(-2),
        updatedAt: isoDateTimeDaysOffset(-2),
      },
    ],
    inventoryTransactions: [
      {
        id: 1,
        transactionType: 'MASUK_PANEN',
        deltaLiters: 46.5,
        balanceBefore: 0,
        balanceAfter: 46.5,
        referenceType: 'batch',
        referenceId: 1,
        notes: 'Panen perdana Batch EE-2026-001',
        createdBy: null,
        createdAt: isoDateTimeDaysOffset(-4),
      },
      {
        id: 2,
        transactionType: 'KELUAR_WARGA',
        deltaLiters: -2,
        balanceBefore: 46.5,
        balanceAfter: 44.5,
        referenceType: 'citizen_request',
        referenceId: 1,
        notes: 'Alokasi permintaan warga REQ-2026001 (Ibu Kartini)',
        createdBy: null,
        createdAt: isoDateTimeDaysOffset(-4),
      },
      {
        id: 3,
        transactionType: 'KELUAR_LINGKUNGAN',
        deltaLiters: -8,
        balanceBefore: 44.5,
        balanceAfter: 36.5,
        referenceType: 'distribution',
        referenceId: 1,
        notes: 'Penyaluran Drainase & Selokan RW 01 (PJ: Bapak Hendra Wijaya)',
        createdBy: null,
        createdAt: isoDateTimeDaysOffset(-2),
      },
      {
        id: 4,
        transactionType: 'KELUAR_WARGA',
        deltaLiters: -3,
        balanceBefore: 36.5,
        balanceAfter: 33.5,
        referenceType: 'citizen_request',
        referenceId: 2,
        notes: 'Alokasi permintaan warga REQ-2026002 (Bapak Rahmat Hidayat)',
        createdBy: null,
        createdAt: isoDateTimeDaysOffset(-1),
      },
    ],
    educationGuides: [
      {
        id: 1,
        slug: 'pengertian-eco-enzyme',
        category: 'Dasar Eco-Enzyme',
        title: 'Apa Itu Eco-Enzyme?',
        summary:
          'Cairan serbaguna hasil fermentasi sampah organik dapur, gula atau molase, dan air selama 90 hari.',
        content:
          'Eco-enzyme pertama kali diperkenalkan oleh Dr. Rosukon Poompanvong dari Thailand. Cairan berwarna cokelat keemasan beraroma asam segar ini dihasilkan dari fermentasi anaerob bahan organik (kulit buah dan sisa sayuran mentah), gula merah atau molase, dan air bersih selama 3 bulan (90 hari). Eco-enzyme berfungsi sebagai pembersih alami ramah lingkungan, pengurai limbah saluran air, pengendali bau kompos, serta nutrisi pelengkap tanaman.',
        sortOrder: 1,
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
        slug: 'pemilahan-sampah-organik',
        category: 'Persiapan Bahan',
        title: 'Cara Memilah Sampah Organik untuk Eco-Enzyme',
        summary:
          'Gunakan kulit buah dan sisa sayur segar yang belum dimasak serta bebas minyak dan daging.',
        content:
          'BAHAN YANG BOLEH: Kulit jeruk, kulit nanas, kulit mangga, kulit pepaya, potongan batang kangkung atau bayam mentah, kulit apel, serta ampas tebu segar.\n\nBAHAN YANG DILARANG: Sisa makanan matang, minyak goreng, santan, daging, tulang, ikan, bahan berjamur busuk, serta sampah keras seperti biji mangga atau batok kelapa.',
        sortOrder: 2,
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 3,
        slug: 'rasio-3-1-10',
        category: 'Formula Produksi',
        title: 'Memahami Rasio Emas 3 : 1 : 10',
        summary:
          'Perbandingan baku 3 bagian sampah organik : 1 bagian gula/molase : 10 bagian air.',
        content:
          'Untuk mendapatkan fermentasi yang stabil tanpa pembusukan, gunakan rasio berat/volume 3 : 1 : 10. Contoh praktis untuk wadah 20 liter:\n- 3 kg sampah organik segar\n- 1 kg molase atau gula merah tebu (bukan gula pasir putih)\n- 10 liter air sumur atau PDAM yang sudah diendapkan.\nSisakan minimal 20-30% ruang kosong di bagian atas wadah untuk menampung gas fermentasi.',
        sortOrder: 3,
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 4,
        slug: 'langkah-pembuatan',
        category: 'Panduan Praktik',
        title: 'Langkah Pembuatan & Perawatan 90 Hari',
        summary:
          'Tahapan mencampur bahan, melepas gas pada bulan pertama, hingga penyaringan panen.',
        content:
          '1. Isi wadah plastik HDPE bermulut lebar dengan 10 bagian air.\n2. Larutkan 1 bagian molase atau gula merah hingga merata.\n3. Masukkan 3 bagian sampah organik yang sudah dicacah kecil, aduk rata.\n4. Tutup rapat dan beri label tanggal mulai serta estimasi panen (+90 hari).\n5. Pada hari ke-1 sampai ke-14, buka tutup wadah sebentar setiap 1-2 hari untuk melepas gas CO2.\n6. Setelah 90 hari, saring cairan ke botol bersih dan manfaatkan ampasnya sebagai kompos.',
        sortOrder: 4,
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 5,
        slug: 'panduan-penggunaan',
        category: 'Aplikasi Harian',
        title: 'Takaran Pengenceran & Penggunaan Eco-Enzyme',
        summary:
          'Panduan dosis aman untuk rumah tangga, tanaman kebun, dan sanitasi lingkungan.',
        content:
          '- Pembersih lantai & kaca: 1 tutup botol (15 ml) dalam 1 ember air (5 liter).\n- Pengurai bau saluran air & toilet: tuang 50-100 ml cairan murni pada malam hari.\n- Pupuk daun / siram tanaman: campur 1 ml eco-enzyme dengan 1.000 ml (1 liter) air.\n- Pencuci buah & sayur: rendam dengan 15 ml eco-enzyme dalam 2 liter air selama 15 menit lalu bilas.',
        sortOrder: 5,
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 6,
        slug: 'solusi-masalah-fermentasi',
        category: 'Pemecahan Masalah',
        title: 'Mengatasi Jamur Hitam, Bau Busuk, atau Belatung',
        summary:
          'Diagnosa cepat dan solusi jika fermentasi mengalami kendala di tengah jalan.',
        content:
          '- Lapisan jamur putih di permukaan: Wajar dan sehat (lapisan yeast/mama enzyme). Biarkan atau aduk perlahan.\n- Bau busuk menyengat atau muncul ulat: Tutup wadah kurang rapat atau takaran gula kurang. Tambahkan gula/molase sebanyak takaran awal, tutup rapat kembali, dan simpan di tempat teduh hangat selama 3 hari.\n- Jamur hitam tebal: Tambahkan 1 bagian gula lagi dan aduk rata agar bakteri baik kembali dominan.',
        sortOrder: 6,
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    auditLogs: [
      {
        id: 1,
        actorId: null,
        actorName: 'Sistem Awal',
        actorRole: 'system',
        action: 'SEED_DATABASE',
        entityType: 'system',
        entityId: 'init',
        details: 'Inisialisasi data contoh lokasi, wadah, batch, dan panduan edukasi warga.',
        createdAt: isoDateTimeDaysOffset(-96),
      },
      {
        id: 2,
        actorId: null,
        actorName: 'Sistem Awal',
        actorRole: 'system',
        action: 'HARVEST_BATCH',
        entityType: 'batch',
        entityId: 'EE-2026-001',
        details: 'Panen Batch EE-2026-001 menghasilkan 46,50 liter stok eco-enzyme.',
        createdAt: isoDateTimeDaysOffset(-4),
      },
    ],
    customTools: [],
  };
}

function ensureDbFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

export function readState(): DatabaseState {
  ensureDbFile();
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as DatabaseState;
  if (!Array.isArray(parsed.customTools)) {
    parsed.customTools = [];
  }
  if (typeof parsed.meta.nextIds.customTools !== 'number') {
    const maxId = parsed.customTools.reduce((m, t) => Math.max(m, t.id), 0);
    parsed.meta.nextIds.customTools = maxId + 1;
  }
  for (const b of parsed.batches) {
    if (!b.barcode) {
      b.barcode = `ECO-${b.batchCode}`;
    }
  }
  return parsed;
}

let txQueue: Promise<unknown> = Promise.resolve();

/**
 * Menjalankan operasi perubahan data secara atomik dan terurut (antrian mutex),
 * sehingga mencegah kondisi balapan (race condition) atau stok ganda/negatif.
 */
export function withTransaction<T>(fn: (draft: DatabaseState) => T): Promise<T> {
  const run = txQueue.then(() => {
    const current = readState();
    const draft = structuredClone(current);
    const result = fn(draft);
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(draft, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
    return result;
  });

  // Ensure queue continues even if an individual transaction throws a business validation error
  txQueue = run.catch(() => undefined);
  return run;
}

export function getCurrentStockLiters(state: DatabaseState): number {
  if (state.inventoryTransactions.length === 0) return 0;
  const last = state.inventoryTransactions[state.inventoryTransactions.length - 1];
  return Number(last.balanceAfter.toFixed(2));
}

export function normalizePhoneDigits(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    return '0' + digits.slice(2);
  }
  return digits;
}

export function appendAuditLog(
  draft: DatabaseState,
  params: {
    actorId: number | null;
    actorName: string;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    details: string;
  }
): void {
  const id = draft.meta.nextIds.auditLogs++;
  draft.auditLogs.push({
    id,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    details: params.details,
    createdAt: new Date().toISOString(),
  });
}
