import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  AuthenticatedRequest,
  hashPassword,
  requireAuth,
  requireRole,
  signAuthToken,
  verifyPassword,
} from './server/auth.ts';
import {
  addDaysToIsoDate,
  appendAuditLog,
  getCurrentStockLiters,
  normalizePhoneDigits,
  readState,
  withTransaction,
} from './server/store.ts';
import type { BatchStatus, DepositStatus, RequestStatus, UserRole } from './server/types.ts';

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function computeDaysRemaining(estimatedHarvestDate: string): number {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [hy, hm, hd] = estimatedHarvestDate.split('-').map(Number);
  const todayMs = Date.UTC(ty, tm - 1, td);
  const harvestMs = Date.UTC(hy, hm - 1, hd);
  return Math.ceil((harvestMs - todayMs) / (1000 * 60 * 60 * 24));
}

function computeDaysElapsed(startDate: string): number {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const todayMs = Date.UTC(ty, tm - 1, td);
  const startMs = Date.UTC(sy, sm - 1, sd);
  return Math.max(0, Math.floor((todayMs - startMs) / (1000 * 60 * 60 * 24)));
}

function generateTicketCode(prefix: 'REQ' | 'STR', seq: number): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const seqPart = String(seq).padStart(4, '0');
  return `${prefix}-${datePart}-${seqPart}`;
}

function escapeCsvCell(val: unknown): string {
  let str = val === null || val === undefined ? '' : String(val);
  // Neutralize CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // =========================================================================
  // AUTH ROUTES
  // =========================================================================

  app.get('/api/auth/status', (_req, res) => {
    const state = readState();
    const envPasscodeActive = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const adminClaimed = state.users.some((u) => u.role === 'admin' && u.isActive);
    res.json({
      adminClaimed: adminClaimed || envPasscodeActive,
      envPasscodeActive,
      hasOperators: state.users.some((u) => u.role === 'operator' && u.isActive),
    });
  });

  app.post('/api/auth/claim-admin', async (req, res) => {
    try {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        return res.status(409).json({
          error: 'Passcode Admin sudah dikonfigurasi di server. Gunakan halaman login standar.',
        });
      }

      const fullName = String(req.body?.fullName || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const whatsapp = String(req.body?.whatsapp || '').trim();
      const password = String(req.body?.password || '');

      if (fullName.length < 3) {
        throw new HttpError(400, 'Nama lengkap admin minimal 3 karakter.');
      }
      if (!email.includes('@') || email.length < 5) {
        throw new HttpError(400, 'Masukkan alamat email yang valid.');
      }
      if (password.length < 8) {
        throw new HttpError(400, 'Kata sandi admin minimal 8 karakter.');
      }

      const result = await withTransaction((draft) => {
        const existingAdmin = draft.users.find((u) => u.role === 'admin');
        if (existingAdmin) {
          throw new HttpError(409, 'Akun Admin Utama sudah diklaim sebelumnya.');
        }
        if (draft.users.some((u) => u.email === email)) {
          throw new HttpError(409, 'Email sudah terdaftar.');
        }

        const now = new Date().toISOString();
        const id = draft.meta.nextIds.users++;
        const user = {
          id,
          fullName,
          email,
          whatsapp,
          passwordHash: hashPassword(password),
          role: 'admin' as UserRole,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        draft.users.push(user);

        appendAuditLog(draft, {
          actorId: id,
          actorName: fullName,
          actorRole: 'admin',
          action: 'CLAIM_ADMIN_ACCOUNT',
          entityType: 'user',
          entityId: String(id),
          details: `Aktivasi akun Admin Utama pertama (${email}).`,
        });

        return user;
      });

      const token = signAuthToken({
        userId: result.id,
        email: result.email,
        fullName: result.fullName,
        role: result.role,
      });

      res.status(201).json({
        token,
        user: {
          id: result.id,
          fullName: result.fullName,
          email: result.email,
          role: result.role,
        },
      });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Claim admin error:', err);
      res.status(500).json({ error: 'Gagal mengaktifkan akun Admin Utama.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const requestedRole = req.body?.role as UserRole | undefined;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      }

      const state = readState();
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();

      // If ADMIN_PASSCODE environment override is set and matches for admin login
      if (envPasscode && password === envPasscode && (!requestedRole || requestedRole === 'admin')) {
        const matchedAdmin = state.users.find((u) => u.email === email && u.role === 'admin' && u.isActive);
        const token = signAuthToken({
          userId: matchedAdmin ? matchedAdmin.id : 0,
          email,
          fullName: matchedAdmin ? matchedAdmin.fullName : 'Admin Utama',
          role: 'admin',
          isEnvAdmin: !matchedAdmin,
        });
        await withTransaction((draft) => {
          appendAuditLog(draft, {
            actorId: matchedAdmin ? matchedAdmin.id : null,
            actorName: matchedAdmin ? matchedAdmin.fullName : 'Admin Utama',
            actorRole: 'admin',
            action: 'LOGIN',
            entityType: 'auth',
            entityId: email,
            details: 'Admin Utama berhasil masuk ke sistem.',
          });
        });
        return res.json({
          token,
          user: {
            id: matchedAdmin ? matchedAdmin.id : 0,
            fullName: matchedAdmin ? matchedAdmin.fullName : 'Admin Utama',
            email,
            role: 'admin',
          },
        });
      }

      const user = state.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      }
      if (!user.isActive) {
        return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Admin.' });
      }
      if (requestedRole && user.role !== requestedRole) {
        return res.status(403).json({
          error: `Akun ini terdaftar sebagai ${user.role === 'admin' ? 'Admin Utama' : 'Operator'}, silakan pilih tab login yang sesuai.`,
        });
      }

      const token = signAuthToken({
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      });

      await withTransaction((draft) => {
        appendAuditLog(draft, {
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'LOGIN',
          entityType: 'auth',
          entityId: user.email,
          details: `${user.role === 'admin' ? 'Admin Utama' : 'Operator'} masuk ke dashboard.`,
        });
      });

      res.json({
        token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
        },
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan saat memproses login.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.auth });
  });

  // =========================================================================
  // PUBLIC ROUTES (NO LOGIN REQUIRED)
  // =========================================================================

  app.get('/api/public/summary', (_req, res) => {
    const state = readState();
    const totalProcessedWasteKg = round2(
      state.batches.reduce((acc, b) => acc + Number(b.organicWasteKg || 0), 0)
    );
    const totalProducedLiters = round2(
      state.batches
        .filter((b) => b.status === 'Sudah Dipanen')
        .reduce((acc, b) => acc + Number(b.harvestVolumeLiters || 0), 0)
    );
    const availableStockLiters = getCurrentStockLiters(state);
    const activeFermentingCount = state.batches.filter((b) => b.status === 'Fermentasi').length;
    const readyToHarvestCount = state.batches.filter((b) => b.status === 'Siap Panen').length;
    const harvestedCount = state.batches.filter((b) => b.status === 'Sudah Dipanen').length;
    const totalVerifiedDepositsKg = round2(
      state.wasteDeposits
        .filter((d) => d.status === 'Terverifikasi')
        .reduce((acc, d) => acc + Number(d.weightKg || 0), 0)
    );
    const totalDistributedEnvLiters = round2(
      state.environmentalDistributions.reduce((acc, d) => acc + Number(d.volumeLiters || 0), 0)
    );
    const totalCitizenFulfilledLiters = round2(
      state.citizenRequests
        .filter((r) => r.status === 'Disetujui' || r.status === 'Selesai')
        .reduce((acc, r) => acc + Number(r.requestedLiters || 0), 0)
    );

    let stockStatus: 'Tersedia' | 'Menipis' | 'Kosong' = 'Tersedia';
    if (availableStockLiters <= 0) {
      stockStatus = 'Kosong';
    } else if (availableStockLiters < 10) {
      stockStatus = 'Menipis';
    }

    // Batch breakdown for simple public chart
    const batchChart = state.batches.map((b) => ({
      batchCode: b.batchCode,
      organicWasteKg: b.organicWasteKg,
      estimatedYieldLiters: round2(b.waterLiters * 0.85),
      actualHarvestLiters: b.harvestVolumeLiters ?? 0,
      status: b.status,
    }));

    res.json({
      totalProcessedWasteKg,
      totalProducedLiters,
      availableStockLiters,
      stockStatus,
      activeFermentingCount,
      readyToHarvestCount,
      harvestedCount,
      totalVerifiedDepositsKg,
      totalDistributedEnvLiters,
      totalCitizenFulfilledLiters,
      batchChart,
    });
  });

  app.get('/api/public/batches', (_req, res) => {
    const state = readState();
    const locMap = new Map(state.locationsOrContainers.map((l) => [l.id, l]));

    const batches = state.batches
      .slice()
      .sort((a, b) => b.id - a.id)
      .map((b) => {
        const location = locMap.get(b.locationId);
        const container = locMap.get(b.containerId);
        const daysRemaining = computeDaysRemaining(b.estimatedHarvestDate);
        const daysElapsed = computeDaysElapsed(b.startDate);
        const progressPercent = Math.min(100, Math.max(0, Math.round((daysElapsed / 90) * 100)));

        return {
          ...b,
          locationName: location ? location.name : 'Pos Lingkungan',
          containerName: container ? container.name : 'Wadah Fermentasi',
          daysRemaining,
          daysElapsed,
          progressPercent,
        };
      });

    res.json({ batches });
  });

  app.get('/api/public/locations', (_req, res) => {
    const state = readState();
    const locations = state.locationsOrContainers.filter((l) => l.kind === 'location' && l.isActive);
    res.json({ locations });
  });

  app.get('/api/public/areas', (_req, res) => {
    const state = readState();
    const areas = state.environmentalAreas.filter((a) => a.isActive);
    res.json({ areas });
  });

  app.get('/api/public/education', (_req, res) => {
    const state = readState();
    const guides = state.educationGuides
      .filter((g) => g.isPublished)
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder);
    res.json({ guides });
  });

  app.get('/api/public/education/tools', (_req, res) => {
    const state = readState();
    const tools = (state.customTools || []).slice().sort((a, b) => b.id - a.id);
    res.json({ tools });
  });

  app.post(
    '/api/public/education/tools',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const name = String(req.body?.name || '').trim();
        const category = String(req.body?.category || 'Alat Fermentasi').trim();
        const capacityOrSpec = String(req.body?.capacityOrSpec || '').trim();
        const description = String(req.body?.description || '').trim();
        const imageDataUrl = String(req.body?.imageDataUrl || '').trim();
        const authorName = String(
          req.body?.authorName || req.auth?.fullName || 'Admin Utama'
        ).trim();

        if (name.length < 2) {
          throw new HttpError(400, 'Nama alat eco-enzyme wajib diisi (minimal 2 karakter).');
        }
        if (description.length < 5) {
          throw new HttpError(
            400,
            'Informasi atau cara penggunaan alat wajib diisi (minimal 5 karakter).'
          );
        }
        if (
          imageDataUrl &&
          !imageDataUrl.startsWith('data:image/') &&
          !imageDataUrl.startsWith('http://') &&
          !imageDataUrl.startsWith('https://') &&
          !imageDataUrl.startsWith('/')
        ) {
          throw new HttpError(400, 'Format foto alat tidak valid.');
        }

        const created = await withTransaction((draft) => {
          if (!Array.isArray(draft.customTools)) draft.customTools = [];
          const id = draft.meta.nextIds.customTools ?? 1;
          draft.meta.nextIds.customTools = id + 1;
          const now = new Date().toISOString();
          const tool = {
            id,
            name,
            category: category || 'Alat Fermentasi',
            capacityOrSpec,
            description,
            imageDataUrl,
            authorName: authorName || req.auth?.fullName || 'Admin Utama',
            createdAt: now,
            updatedAt: now,
          };
          draft.customTools.push(tool);

          appendAuditLog(draft, {
            actorId: req.auth?.userId || null,
            actorName: req.auth?.fullName || 'Admin Utama',
            actorRole: 'admin',
            action: 'CREATE_CUSTOM_TOOL',
            entityType: 'custom_tool',
            entityId: String(id),
            details: `Admin Utama menambahkan foto & info alat eco-enzyme "${name}".`,
          });

          return tool;
        });

        res.status(201).json({ tool: created });
      } catch (err) {
        if (err instanceof HttpError) {
          return res.status(err.status).json({ error: err.message });
        }
        console.error('Create custom tool error:', err);
        res.status(500).json({ error: 'Gagal menyimpan informasi alat eco-enzyme.' });
      }
    }
  );

  app.patch(
    '/api/public/education/tools/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = Number(req.params.id);
        const updated = await withTransaction((draft) => {
          const tool = (draft.customTools || []).find((t) => t.id === id);
          if (!tool) {
            throw new HttpError(404, 'Data alat tidak ditemukan.');
          }
          if (req.body?.name !== undefined) {
            const nextName = String(req.body.name).trim();
            if (nextName.length < 2) throw new HttpError(400, 'Nama alat minimal 2 karakter.');
            tool.name = nextName;
          }
          if (req.body?.category !== undefined) {
            tool.category = String(req.body.category).trim() || 'Alat Fermentasi';
          }
          if (req.body?.capacityOrSpec !== undefined) {
            tool.capacityOrSpec = String(req.body.capacityOrSpec).trim();
          }
          if (req.body?.description !== undefined) {
            const nextDesc = String(req.body.description).trim();
            if (nextDesc.length < 5) throw new HttpError(400, 'Informasi alat minimal 5 karakter.');
            tool.description = nextDesc;
          }
          if (req.body?.imageDataUrl !== undefined) {
            const img = String(req.body.imageDataUrl).trim();
            if (
              img &&
              !img.startsWith('data:image/') &&
              !img.startsWith('http://') &&
              !img.startsWith('https://') &&
              !img.startsWith('/')
            ) {
              throw new HttpError(400, 'Format foto alat tidak valid.');
            }
            tool.imageDataUrl = img;
          }
          if (req.body?.authorName !== undefined) {
            tool.authorName = String(req.body.authorName).trim() || req.auth?.fullName || 'Admin Utama';
          }
          tool.updatedAt = new Date().toISOString();

          appendAuditLog(draft, {
            actorId: req.auth?.userId || null,
            actorName: req.auth?.fullName || 'Admin Utama',
            actorRole: 'admin',
            action: 'UPDATE_CUSTOM_TOOL',
            entityType: 'custom_tool',
            entityId: String(id),
            details: `Admin Utama memperbarui info alat eco-enzyme "${tool.name}".`,
          });

          return tool;
        });

        res.json({ tool: updated });
      } catch (err) {
        if (err instanceof HttpError) {
          return res.status(err.status).json({ error: err.message });
        }
        console.error('Update custom tool error:', err);
        res.status(500).json({ error: 'Gagal memperbarui informasi alat eco-enzyme.' });
      }
    }
  );

  app.delete(
    '/api/public/education/tools/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = Number(req.params.id);
        await withTransaction((draft) => {
          if (!Array.isArray(draft.customTools)) draft.customTools = [];
          const idx = draft.customTools.findIndex((t) => t.id === id);
          if (idx === -1) {
            throw new HttpError(404, 'Data alat tidak ditemukan.');
          }
          const [removed] = draft.customTools.splice(idx, 1);
          appendAuditLog(draft, {
            actorId: req.auth?.userId || null,
            actorName: req.auth?.fullName || 'Admin Utama',
            actorRole: 'admin',
            action: 'DELETE_CUSTOM_TOOL',
            entityType: 'custom_tool',
            entityId: String(id),
            details: `Admin Utama menghapus data alat eco-enzyme "${removed.name}".`,
          });
        });

        res.json({ ok: true });
      } catch (err) {
        if (err instanceof HttpError) {
          return res.status(err.status).json({ error: err.message });
        }
        console.error('Delete custom tool error:', err);
        res.status(500).json({ error: 'Gagal menghapus informasi alat eco-enzyme.' });
      }
    }
  );

  app.post('/api/public/requests', async (req, res) => {
    try {
      const citizenName = String(req.body?.citizenName || '').trim();
      const whatsapp = String(req.body?.whatsapp || '').trim();
      const areaName = String(req.body?.areaName || '').trim();
      const requestedLiters = Number(req.body?.requestedLiters);
      const purpose = String(req.body?.purpose || '').trim();

      if (citizenName.length < 2) {
        throw new HttpError(400, 'Nama warga wajib diisi (minimal 2 karakter).');
      }
      if (normalizePhoneDigits(whatsapp).length < 9) {
        throw new HttpError(400, 'Nomor WhatsApp tidak valid (minimal 9 digit angka).');
      }
      if (areaName.length < 2) {
        throw new HttpError(400, 'Area / RT-RW wajib diisi.');
      }
      if (!Number.isFinite(requestedLiters) || requestedLiters <= 0) {
        throw new HttpError(400, 'Jumlah permintaan eco-enzyme harus lebih besar dari 0 liter.');
      }
      if (purpose.length < 5) {
        throw new HttpError(400, 'Tuliskan keperluan penggunaan eco-enzyme (minimal 5 karakter).');
      }

      const created = await withTransaction((draft) => {
        const currentStock = getCurrentStockLiters(draft);
        if (requestedLiters > currentStock) {
          throw new HttpError(
            400,
            `Permintaan melebihi stok yang tersedia saat ini (${currentStock.toFixed(2)} liter).`
          );
        }

        const id = draft.meta.nextIds.citizenRequests++;
        const ticketCode = generateTicketCode('REQ', id);
        const now = new Date().toISOString();

        const record = {
          id,
          ticketCode,
          citizenName,
          whatsapp,
          areaName,
          requestedLiters: round2(requestedLiters),
          purpose,
          status: 'Menunggu' as RequestStatus,
          processedBy: null,
          operatorNote: '',
          createdAt: now,
          updatedAt: now,
        };
        draft.citizenRequests.push(record);

        appendAuditLog(draft, {
          actorId: null,
          actorName: citizenName,
          actorRole: 'warga',
          action: 'CREATE_CITIZEN_REQUEST',
          entityType: 'citizen_request',
          entityId: ticketCode,
          details: `Pengajuan permintaan eco-enzyme ${record.requestedLiters} L oleh ${citizenName}.`,
        });

        return record;
      });

      res.status(201).json({ request: created });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Create request error:', err);
      res.status(500).json({ error: 'Gagal menyimpan pengajuan permintaan eco-enzyme.' });
    }
  });

  app.post('/api/public/deposits', async (req, res) => {
    try {
      const citizenName = String(req.body?.citizenName || '').trim();
      const whatsapp = String(req.body?.whatsapp || '').trim();
      const locationId = Number(req.body?.locationId);
      const weightKg = Number(req.body?.weightKg);
      const wasteType = String(req.body?.wasteType || '').trim();

      if (citizenName.length < 2) {
        throw new HttpError(400, 'Nama penyetor wajib diisi.');
      }
      if (normalizePhoneDigits(whatsapp).length < 9) {
        throw new HttpError(400, 'Nomor WhatsApp tidak valid.');
      }
      if (!Number.isInteger(locationId)) {
        throw new HttpError(400, 'Pilih lokasi pos pengumpulan yang valid.');
      }
      if (!Number.isFinite(weightKg) || weightKg <= 0) {
        throw new HttpError(400, 'Berat sampah organik harus lebih besar dari 0 kg.');
      }
      if (wasteType.length < 3) {
        throw new HttpError(400, 'Tuliskan jenis sampah organik (misal: kulit jeruk & sisa sayur).');
      }

      const created = await withTransaction((draft) => {
        const location = draft.locationsOrContainers.find(
          (l) => l.id === locationId && l.kind === 'location' && l.isActive
        );
        if (!location) {
          throw new HttpError(400, 'Lokasi pengumpulan tidak ditemukan atau tidak aktif.');
        }

        const id = draft.meta.nextIds.wasteDeposits++;
        const ticketCode = generateTicketCode('STR', id);
        const now = new Date().toISOString();

        const record = {
          id,
          ticketCode,
          citizenName,
          whatsapp,
          locationId,
          weightKg: round2(weightKg),
          wasteType,
          status: 'Menunggu' as DepositStatus,
          verifiedBy: null,
          verificationNote: '',
          createdAt: now,
          updatedAt: now,
        };
        draft.wasteDeposits.push(record);

        appendAuditLog(draft, {
          actorId: null,
          actorName: citizenName,
          actorRole: 'warga',
          action: 'CREATE_WASTE_DEPOSIT',
          entityType: 'waste_deposit',
          entityId: ticketCode,
          details: `Laporan setoran sampah organik ${record.weightKg} kg di ${location.name}.`,
        });

        return { ...record, locationName: location.name };
      });

      res.status(201).json({ deposit: created });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Create deposit error:', err);
      res.status(500).json({ error: 'Gagal menyimpan laporan setoran sampah.' });
    }
  });

  // =========================================================================
  // OPERATOR ROUTES (OPERATOR + ADMIN)
  // =========================================================================

  app.get('/api/operator/meta', requireAuth, requireRole('operator', 'admin'), (_req, res) => {
    const state = readState();
    res.json({
      locations: state.locationsOrContainers.filter((l) => l.kind === 'location' && l.isActive),
      containers: state.locationsOrContainers.filter((l) => l.kind === 'container' && l.isActive),
      areas: state.environmentalAreas.filter((a) => a.isActive),
      currentStockLiters: getCurrentStockLiters(state),
    });
  });

  app.get('/api/operator/dashboard', requireAuth, requireRole('operator', 'admin'), (_req, res) => {
    const state = readState();
    const locMap = new Map(state.locationsOrContainers.map((l) => [l.id, l]));
    const currentStockLiters = getCurrentStockLiters(state);

    const batchesWithMeta = state.batches
      .slice()
      .sort((a, b) => b.id - a.id)
      .map((b) => ({
        ...b,
        locationName: locMap.get(b.locationId)?.name || '-',
        containerName: locMap.get(b.containerId)?.name || '-',
        daysRemaining: computeDaysRemaining(b.estimatedHarvestDate),
      }));

    res.json({
      summary: {
        currentStockLiters,
        fermentingCount: state.batches.filter((b) => b.status === 'Fermentasi').length,
        readyToHarvestCount: state.batches.filter((b) => b.status === 'Siap Panen').length,
        pendingRequestsCount: state.citizenRequests.filter((r) => r.status === 'Menunggu').length,
        approvedRequestsCount: state.citizenRequests.filter((r) => r.status === 'Disetujui').length,
        pendingDepositsCount: state.wasteDeposits.filter((d) => d.status === 'Menunggu').length,
        verifiedDepositsKg: round2(
          state.wasteDeposits
            .filter((d) => d.status === 'Terverifikasi')
            .reduce((sum, d) => sum + d.weightKg, 0)
        ),
      },
      readyBatches: batchesWithMeta.filter((b) => b.status === 'Siap Panen'),
      pendingRequests: state.citizenRequests.filter((r) => r.status === 'Menunggu').slice(0, 5),
      pendingDeposits: state.wasteDeposits.filter((d) => d.status === 'Menunggu').slice(0, 5),
    });
  });

  app.get('/api/operator/batches', requireAuth, requireRole('operator', 'admin'), (_req, res) => {
    const state = readState();
    const locMap = new Map(state.locationsOrContainers.map((l) => [l.id, l]));
    const batches = state.batches
      .slice()
      .sort((a, b) => b.id - a.id)
      .map((b) => ({
        ...b,
        locationName: locMap.get(b.locationId)?.name || '-',
        containerName: locMap.get(b.containerId)?.name || '-',
        daysRemaining: computeDaysRemaining(b.estimatedHarvestDate),
        daysElapsed: computeDaysElapsed(b.startDate),
      }));
    res.json({ batches });
  });

  app.post('/api/operator/batches', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const locationId = Number(req.body?.locationId);
      const containerId = Number(req.body?.containerId);
      const organicWasteKg = Number(req.body?.organicWasteKg);
      const startDate = String(req.body?.startDate || new Date().toISOString().slice(0, 10)).trim();
      const notes = String(req.body?.notes || '').trim();
      const customCode = String(req.body?.batchCode || '').trim().toUpperCase();

      if (!Number.isInteger(locationId) || !Number.isInteger(containerId)) {
        throw new HttpError(400, 'Pilih lokasi dan wadah fermentasi yang valid.');
      }
      if (!Number.isFinite(organicWasteKg) || organicWasteKg <= 0) {
        throw new HttpError(400, 'Berat sampah organik harus lebih besar dari 0 kg.');
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        throw new HttpError(400, 'Format tanggal mulai harus YYYY-MM-DD.');
      }

      // Enforce 3 : 1 : 10 ratio
      const molassesKg = round2(organicWasteKg / 3);
      const waterLiters = round2((organicWasteKg / 3) * 10);
      const estimatedHarvestDate = addDaysToIsoDate(startDate, 90);

      const created = await withTransaction((draft) => {
        const loc = draft.locationsOrContainers.find((l) => l.id === locationId && l.kind === 'location' && l.isActive);
        const cont = draft.locationsOrContainers.find((l) => l.id === containerId && l.kind === 'container' && l.isActive);
        if (!loc || !cont) {
          throw new HttpError(400, 'Lokasi atau wadah fermentasi tidak ditemukan atau nonaktif.');
        }

        const id = draft.meta.nextIds.batches++;
        const batchCode = customCode || `EE-${startDate.slice(0, 4)}-${String(id).padStart(3, '0')}`;
        if (draft.batches.some((b) => b.batchCode.toUpperCase() === batchCode)) {
          throw new HttpError(409, `Kode batch ${batchCode} sudah digunakan.`);
        }
        const barcode = `ECO-${batchCode}`;

        const now = new Date().toISOString();
        const daysRemaining = computeDaysRemaining(estimatedHarvestDate);
        const initialStatus: BatchStatus = daysRemaining <= 0 ? 'Siap Panen' : 'Fermentasi';

        const batch = {
          id,
          batchCode,
          barcode,
          locationId,
          containerId,
          operatorId: req.auth!.userId || null,
          organicWasteKg: round2(organicWasteKg),
          molassesKg,
          waterLiters,
          startDate,
          estimatedHarvestDate,
          actualHarvestDate: null,
          harvestVolumeLiters: null,
          status: initialStatus,
          notes,
          createdAt: now,
          updatedAt: now,
        };
        draft.batches.push(batch);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'CREATE_BATCH',
          entityType: 'batch',
          entityId: batchCode,
          details: `Membuat batch ${batchCode} dengan barcode ${barcode} (${batch.organicWasteKg} kg sampah, ${molassesKg} kg gula, ${waterLiters} L air). Estimasi panen ${estimatedHarvestDate}.`,
        });

        const daysElapsed = computeDaysElapsed(startDate);
        const progressPercent = Math.min(100, Math.max(0, Math.round((daysElapsed / 90) * 100)));

        return {
          ...batch,
          locationName: loc.name,
          containerName: cont.name,
          daysRemaining,
          daysElapsed,
          progressPercent,
        };
      });

      res.status(201).json({ batch: created });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Create batch error:', err);
      res.status(500).json({ error: 'Gagal membuat batch fermentasi baru.' });
    }
  });

  app.patch('/api/operator/batches/:id/status', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const nextStatus = req.body?.status as BatchStatus;
      if (!['Fermentasi', 'Siap Panen'].includes(nextStatus)) {
        throw new HttpError(400, 'Status hanya dapat diubah ke "Fermentasi" atau "Siap Panen". Gunakan endpoint panen untuk memanen.');
      }

      const updated = await withTransaction((draft) => {
        const batch = draft.batches.find((b) => b.id === id);
        if (!batch) {
          throw new HttpError(404, 'Batch tidak ditemukan.');
        }
        if (batch.status === 'Sudah Dipanen') {
          throw new HttpError(400, 'Batch yang sudah dipanen tidak dapat diubah statusnya kembali.');
        }
        const prev = batch.status;
        batch.status = nextStatus;
        batch.updatedAt = new Date().toISOString();

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'UPDATE_BATCH_STATUS',
          entityType: 'batch',
          entityId: batch.batchCode,
          details: `Status batch ${batch.batchCode} diubah dari "${prev}" menjadi "${nextStatus}".`,
        });

        return batch;
      });

      res.json({ batch: updated });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal memperbarui status batch.' });
    }
  });

  app.delete('/api/operator/batches/:id', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      await withTransaction((draft) => {
        const idx = draft.batches.findIndex((b) => b.id === id);
        if (idx === -1) {
          throw new HttpError(404, 'Batch tidak ditemukan.');
        }
        const target = draft.batches[idx];
        if (target.status === 'Sudah Dipanen') {
          throw new HttpError(400, 'Batch yang sudah dipanen dan masuk ke stok tidak dapat dihapus.');
        }
        draft.batches.splice(idx, 1);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'DELETE_BATCH',
          entityType: 'batch',
          entityId: target.batchCode,
          details: `Menghapus catatan batch ${target.batchCode}.`,
        });
      });

      res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal menghapus catatan batch.' });
    }
  });

  app.post('/api/operator/batches/:id/harvest', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const harvestVolumeLiters = Number(req.body?.harvestVolumeLiters);
      const actualHarvestDate = String(req.body?.actualHarvestDate || new Date().toISOString().slice(0, 10)).trim();
      const notes = String(req.body?.notes || '').trim();

      if (!Number.isFinite(harvestVolumeLiters) || harvestVolumeLiters <= 0) {
        throw new HttpError(400, 'Volume hasil panen harus lebih besar dari 0 liter.');
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(actualHarvestDate)) {
        throw new HttpError(400, 'Format tanggal panen tidak valid.');
      }

      const result = await withTransaction((draft) => {
        const batch = draft.batches.find((b) => b.id === id);
        if (!batch) {
          throw new HttpError(404, 'Batch tidak ditemukan.');
        }
        if (batch.status === 'Sudah Dipanen') {
          throw new HttpError(400, `Batch ${batch.batchCode} sudah dipanen sebelumnya dan tidak dapat dipanen ulang.`);
        }

        const vol = round2(harvestVolumeLiters);
        const now = new Date().toISOString();
        batch.status = 'Sudah Dipanen';
        batch.actualHarvestDate = actualHarvestDate;
        batch.harvestVolumeLiters = vol;
        if (notes) {
          batch.notes = batch.notes ? `${batch.notes} | Panen: ${notes}` : `Panen: ${notes}`;
        }
        batch.updatedAt = now;

        const balanceBefore = getCurrentStockLiters(draft);
        const balanceAfter = round2(balanceBefore + vol);
        const txId = draft.meta.nextIds.inventoryTransactions++;

        const tx = {
          id: txId,
          transactionType: 'MASUK_PANEN' as const,
          deltaLiters: vol,
          balanceBefore,
          balanceAfter,
          referenceType: 'batch' as const,
          referenceId: batch.id,
          notes: `Panen batch ${batch.batchCode} (+${vol} liter)${notes ? ` - ${notes}` : ''}`,
          createdBy: req.auth!.userId || null,
          createdAt: now,
        };
        draft.inventoryTransactions.push(tx);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'HARVEST_BATCH',
          entityType: 'batch',
          entityId: batch.batchCode,
          details: `Panen batch ${batch.batchCode} menghasilkan ${vol} L. Stok bertambah dari ${balanceBefore} L menjadi ${balanceAfter} L.`,
        });

        return { batch, transaction: tx, currentStockLiters: balanceAfter };
      });

      res.json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Harvest error:', err);
      res.status(500).json({ error: 'Gagal memproses pemanenan batch.' });
    }
  });

  app.get('/api/operator/requests', requireAuth, requireRole('operator', 'admin'), (_req, res) => {
    const state = readState();
    const requests = state.citizenRequests.slice().sort((a, b) => b.id - a.id);
    res.json({ requests, currentStockLiters: getCurrentStockLiters(state) });
  });

  app.patch('/api/operator/requests/:id', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const nextStatus = req.body?.status as RequestStatus;
      const operatorNote = String(req.body?.operatorNote || '').trim();

      if (!['Disetujui', 'Selesai', 'Ditolak'].includes(nextStatus)) {
        throw new HttpError(400, 'Status target tidak valid.');
      }

      const result = await withTransaction((draft) => {
        const reqItem = draft.citizenRequests.find((r) => r.id === id);
        if (!reqItem) {
          throw new HttpError(404, 'Permintaan warga tidak ditemukan.');
        }

        const prevStatus = reqItem.status;
        if (prevStatus === nextStatus) {
          throw new HttpError(400, `Permintaan sudah berstatus "${nextStatus}".`);
        }
        if (prevStatus === 'Selesai' || prevStatus === 'Ditolak') {
          throw new HttpError(400, `Permintaan yang sudah berstatus "${prevStatus}" tidak dapat diubah lagi.`);
        }

        const now = new Date().toISOString();
        let balanceAfter = getCurrentStockLiters(draft);

        // Rule: Menunggu -> Disetujui => deduct stock atomically
        if (prevStatus === 'Menunggu' && nextStatus === 'Disetujui') {
          if (reqItem.requestedLiters > balanceAfter) {
            throw new HttpError(
              400,
              `Stok tidak mencukupi untuk menyetujui permintaan ${reqItem.requestedLiters} L. Stok tersedia: ${balanceAfter} L.`
            );
          }
          const balanceBefore = balanceAfter;
          balanceAfter = round2(balanceBefore - reqItem.requestedLiters);
          const txId = draft.meta.nextIds.inventoryTransactions++;
          draft.inventoryTransactions.push({
            id: txId,
            transactionType: 'KELUAR_WARGA',
            deltaLiters: -reqItem.requestedLiters,
            balanceBefore,
            balanceAfter,
            referenceType: 'citizen_request',
            referenceId: reqItem.id,
            notes: `Alokasi permintaan warga ${reqItem.ticketCode} (${reqItem.citizenName})`,
            createdBy: req.auth!.userId || null,
            createdAt: now,
          });
        }
        // Rule: Menunggu -> Selesai directly is disallowed so approval/allocation step is explicit
        else if (prevStatus === 'Menunggu' && nextStatus === 'Selesai') {
          throw new HttpError(400, 'Setujui permintaan terlebih dahulu sebelum menandainya sebagai Selesai.');
        }
        // Rule: Disetujui -> Selesai => stock MUST NOT be deducted again!
        else if (prevStatus === 'Disetujui' && nextStatus === 'Selesai') {
          // No stock mutation
        }
        // Rule: Disetujui -> Ditolak => reverse stock via reversing transaction!
        else if (prevStatus === 'Disetujui' && nextStatus === 'Ditolak') {
          const balanceBefore = balanceAfter;
          balanceAfter = round2(balanceBefore + reqItem.requestedLiters);
          const txId = draft.meta.nextIds.inventoryTransactions++;
          draft.inventoryTransactions.push({
            id: txId,
            transactionType: 'PEMBALIKAN_WARGA',
            deltaLiters: reqItem.requestedLiters,
            balanceBefore,
            balanceAfter,
            referenceType: 'citizen_request',
            referenceId: reqItem.id,
            notes: `Pembalikan stok pembatalan tiket ${reqItem.ticketCode} (${reqItem.citizenName})`,
            createdBy: req.auth!.userId || null,
            createdAt: now,
          });
        }

        reqItem.status = nextStatus;
        reqItem.processedBy = req.auth!.userId || null;
        if (operatorNote) reqItem.operatorNote = operatorNote;
        reqItem.updatedAt = now;

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'PROCESS_CITIZEN_REQUEST',
          entityType: 'citizen_request',
          entityId: reqItem.ticketCode,
          details: `Tiket ${reqItem.ticketCode} diubah dari "${prevStatus}" ke "${nextStatus}". Saldo stok: ${balanceAfter} L.`,
        });

        return { request: reqItem, currentStockLiters: balanceAfter };
      });

      res.json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Process request error:', err);
      res.status(500).json({ error: 'Gagal memproses permintaan warga.' });
    }
  });

  app.get('/api/operator/deposits', requireAuth, requireRole('operator', 'admin'), (_req, res) => {
    const state = readState();
    const locMap = new Map(state.locationsOrContainers.map((l) => [l.id, l.name]));
    const deposits = state.wasteDeposits
      .slice()
      .sort((a, b) => b.id - a.id)
      .map((d) => ({
        ...d,
        locationName: locMap.get(d.locationId) || 'Pos Pengumpulan',
      }));
    res.json({ deposits });
  });

  app.patch('/api/operator/deposits/:id', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = req.body?.status as DepositStatus;
      const verificationNote = String(req.body?.verificationNote || '').trim();

      if (!['Terverifikasi', 'Ditolak'].includes(status)) {
        throw new HttpError(400, 'Status verifikasi setoran tidak valid.');
      }

      const updated = await withTransaction((draft) => {
        const deposit = draft.wasteDeposits.find((d) => d.id === id);
        if (!deposit) {
          throw new HttpError(404, 'Laporan setoran tidak ditemukan.');
        }
        if (deposit.status !== 'Menunggu') {
          throw new HttpError(400, `Setoran sudah diproses dengan status "${deposit.status}".`);
        }
        deposit.status = status;
        deposit.verifiedBy = req.auth!.userId || null;
        deposit.verificationNote = verificationNote;
        deposit.updatedAt = new Date().toISOString();

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'VERIFY_WASTE_DEPOSIT',
          entityType: 'waste_deposit',
          entityId: deposit.ticketCode,
          details: `Setoran sampah ${deposit.ticketCode} (${deposit.weightKg} kg) ditandai "${status}".`,
        });

        return deposit;
      });

      res.json({ deposit: updated });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal memverifikasi setoran sampah.' });
    }
  });

  app.get('/api/operator/distributions', requireAuth, requireRole('operator', 'admin'), (_req, res) => {
    const state = readState();
    const distributions = state.environmentalDistributions.slice().sort((a, b) => b.id - a.id);
    res.json({ distributions, currentStockLiters: getCurrentStockLiters(state) });
  });

  app.post('/api/operator/distributions', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const areaId = req.body?.areaId ? Number(req.body.areaId) : null;
      const customAreaName = String(req.body?.areaName || '').trim();
      const volumeLiters = Number(req.body?.volumeLiters);
      const purpose = String(req.body?.purpose || '').trim();
      const responsiblePerson = String(req.body?.responsiblePerson || '').trim();
      const distributedAt = String(req.body?.distributedAt || new Date().toISOString().slice(0, 10)).trim();

      if (!Number.isFinite(volumeLiters) || volumeLiters <= 0) {
        throw new HttpError(400, 'Volume penyaluran harus lebih besar dari 0 liter.');
      }
      if (purpose.length < 4) {
        throw new HttpError(400, 'Tujuan penyaluran lingkungan wajib diisi.');
      }
      if (responsiblePerson.length < 2) {
        throw new HttpError(400, 'Nama penanggung jawab wajib dicatat.');
      }

      const result = await withTransaction((draft) => {
        let areaName = customAreaName;
        if (areaId) {
          const area = draft.environmentalAreas.find((a) => a.id === areaId && a.isActive);
          if (!area) {
            throw new HttpError(400, 'Area lingkungan tidak ditemukan atau tidak aktif.');
          }
          areaName = area.name;
        }
        if (!areaName) {
          throw new HttpError(400, 'Pilih atau isi nama area lingkungan tujuan.');
        }

        const balanceBefore = getCurrentStockLiters(draft);
        const vol = round2(volumeLiters);
        if (vol > balanceBefore) {
          throw new HttpError(
            400,
            `Stok tidak mencukupi untuk penyaluran ${vol} L. Stok tersedia: ${balanceBefore} L.`
          );
        }

        const balanceAfter = round2(balanceBefore - vol);
        const now = new Date().toISOString();
        const distId = draft.meta.nextIds.environmentalDistributions++;
        const distribution = {
          id: distId,
          areaId,
          areaName,
          volumeLiters: vol,
          purpose,
          responsiblePerson,
          recordedBy: req.auth!.userId || null,
          distributedAt,
          createdAt: now,
          updatedAt: now,
        };
        draft.environmentalDistributions.push(distribution);

        const txId = draft.meta.nextIds.inventoryTransactions++;
        const transaction = {
          id: txId,
          transactionType: 'KELUAR_LINGKUNGAN' as const,
          deltaLiters: -vol,
          balanceBefore,
          balanceAfter,
          referenceType: 'distribution' as const,
          referenceId: distId,
          notes: `Penyaluran ${areaName} (PJ: ${responsiblePerson}) - ${purpose}`,
          createdBy: req.auth!.userId || null,
          createdAt: now,
        };
        draft.inventoryTransactions.push(transaction);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'RECORD_DISTRIBUTION',
          entityType: 'distribution',
          entityId: String(distId),
          details: `Penyaluran ${vol} L ke ${areaName} (PJ: ${responsiblePerson}). Sisa stok: ${balanceAfter} L.`,
        });

        return { distribution, transaction, currentStockLiters: balanceAfter };
      });

      res.status(201).json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Distribution error:', err);
      res.status(500).json({ error: 'Gagal mencatat penyaluran lingkungan.' });
    }
  });

  app.get('/api/operator/transactions', requireAuth, requireRole('operator', 'admin'), (_req, res) => {
    const state = readState();
    const userMap = new Map(state.users.map((u) => [u.id, u.fullName]));
    const transactions = state.inventoryTransactions
      .slice()
      .sort((a, b) => b.id - a.id)
      .map((t) => ({
        ...t,
        createdByName: t.createdBy ? userMap.get(t.createdBy) || 'Pengurus' : 'Sistem',
      }));
    res.json({ transactions, currentStockLiters: getCurrentStockLiters(state) });
  });

  app.post('/api/operator/stock-adjustment', requireAuth, requireRole('operator', 'admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const mode = req.body?.mode === 'reduce' ? 'reduce' : 'add';
      const liters = Number(req.body?.liters);
      const sourceType = String(req.body?.sourceType || '').trim();
      const notes = String(req.body?.notes || '').trim();

      if (!Number.isFinite(liters) || liters <= 0) {
        throw new HttpError(400, 'Jumlah volume eco-enzyme harus lebih besar dari 0 liter.');
      }
      if (notes.length < 4) {
        throw new HttpError(400, 'Keterangan atau sumber eco-enzyme wajib diisi (minimal 4 karakter).');
      }

      const result = await withTransaction((draft) => {
        const balanceBefore = getCurrentStockLiters(draft);
        const amount = round2(liters);
        const deltaLiters = mode === 'add' ? amount : -amount;
        const balanceAfter = round2(balanceBefore + deltaLiters);

        if (balanceAfter < 0) {
          throw new HttpError(
            400,
            `Pengurangan melebihi stok tersedia (${balanceBefore} L). Stok tidak boleh bernilai negatif.`
          );
        }

        const now = new Date().toISOString();
        const txId = draft.meta.nextIds.inventoryTransactions++;
        const fullNote = sourceType ? `${sourceType}: ${notes}` : notes;

        const transaction = {
          id: txId,
          transactionType: 'PENYESUAIAN' as const,
          deltaLiters,
          balanceBefore,
          balanceAfter,
          referenceType: 'manual' as const,
          referenceId: txId,
          notes: fullNote,
          createdBy: req.auth!.userId || null,
          createdAt: now,
        };
        draft.inventoryTransactions.push(transaction);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: mode === 'add' ? 'ADD_STOCK_ADJUSTMENT' : 'REDUCE_STOCK_ADJUSTMENT',
          entityType: 'inventory_transaction',
          entityId: String(txId),
          details: `${mode === 'add' ? 'Menambah' : 'Mengurangi'} stok ${amount} L (${fullNote}). Saldo: ${balanceBefore} L -> ${balanceAfter} L.`,
        });

        return { transaction, currentStockLiters: balanceAfter };
      });

      res.status(201).json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error('Stock adjustment error:', err);
      res.status(500).json({ error: 'Gagal mencatat penyesuaian stok eco-enzyme.' });
    }
  });

  // =========================================================================
  // ADMIN ONLY ROUTES
  // =========================================================================

  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const state = readState();
    res.json({
      currentStockLiters: getCurrentStockLiters(state),
      totalUsers: state.users.length,
      activeOperators: state.users.filter((u) => u.role === 'operator' && u.isActive).length,
      totalLocations: state.locationsOrContainers.filter((l) => l.kind === 'location').length,
      totalContainers: state.locationsOrContainers.filter((l) => l.kind === 'container').length,
      totalAreas: state.environmentalAreas.length,
      totalGuides: state.educationGuides.length,
      totalBatches: state.batches.length,
      totalTransactions: state.inventoryTransactions.length,
      totalAuditLogs: state.auditLogs.length,
    });
  });

  app.get('/api/admin/users', requireAuth, requireRole('admin'), (_req, res) => {
    const state = readState();
    const users = state.users
      .slice()
      .sort((a, b) => b.id - a.id)
      .map(({ passwordHash: _omit, ...safeUser }) => safeUser);
    res.json({ users });
  });

  app.post('/api/admin/users', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const fullName = String(req.body?.fullName || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const whatsapp = String(req.body?.whatsapp || '').trim();
      const password = String(req.body?.password || '');
      const role = (req.body?.role === 'admin' ? 'admin' : 'operator') as UserRole;

      if (fullName.length < 3) {
        throw new HttpError(400, 'Nama lengkap minimal 3 karakter.');
      }
      if (!email.includes('@')) {
        throw new HttpError(400, 'Email tidak valid.');
      }
      if (password.length < 6) {
        throw new HttpError(400, 'Kata sandi minimal 6 karakter.');
      }

      const created = await withTransaction((draft) => {
        if (draft.users.some((u) => u.email === email)) {
          throw new HttpError(409, 'Email tersebut sudah digunakan oleh akun lain.');
        }
        const now = new Date().toISOString();
        const id = draft.meta.nextIds.users++;
        const user = {
          id,
          fullName,
          email,
          whatsapp,
          passwordHash: hashPassword(password),
          role,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        draft.users.push(user);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'CREATE_USER',
          entityType: 'user',
          entityId: String(id),
          details: `Menambahkan akun ${role} baru: ${fullName} (${email}).`,
        });

        const { passwordHash: _omit, ...safeUser } = user;
        return safeUser;
      });

      res.status(201).json({ user: created });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal menambahkan akun pengguna.' });
    }
  });

  app.patch('/api/admin/users/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const fullName = req.body?.fullName !== undefined ? String(req.body.fullName).trim() : undefined;
      const whatsapp = req.body?.whatsapp !== undefined ? String(req.body.whatsapp).trim() : undefined;
      const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : undefined;
      const newPassword = req.body?.password ? String(req.body.password) : undefined;

      const updated = await withTransaction((draft) => {
        const user = draft.users.find((u) => u.id === id);
        if (!user) {
          throw new HttpError(404, 'Akun pengguna tidak ditemukan.');
        }
        if (isActive === false && req.auth!.userId === user.id) {
          throw new HttpError(400, 'Anda tidak dapat menonaktifkan akun Anda sendiri.');
        }
        if (fullName !== undefined) {
          if (fullName.length < 3) throw new HttpError(400, 'Nama lengkap minimal 3 karakter.');
          user.fullName = fullName;
        }
        if (whatsapp !== undefined) user.whatsapp = whatsapp;
        if (isActive !== undefined) user.isActive = isActive;
        if (newPassword !== undefined) {
          if (newPassword.length < 6) throw new HttpError(400, 'Kata sandi baru minimal 6 karakter.');
          user.passwordHash = hashPassword(newPassword);
        }
        user.updatedAt = new Date().toISOString();

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'UPDATE_USER',
          entityType: 'user',
          entityId: String(id),
          details: `Memperbarui akun ${user.fullName} (Aktif: ${user.isActive ? 'Ya' : 'Tidak'}).`,
        });

        const { passwordHash: _omit, ...safeUser } = user;
        return safeUser;
      });

      res.json({ user: updated });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal memperbarui akun pengguna.' });
    }
  });

  app.get('/api/admin/locations-containers', requireAuth, requireRole('admin'), (_req, res) => {
    const state = readState();
    res.json({ items: state.locationsOrContainers.slice().sort((a, b) => b.id - a.id) });
  });

  app.post('/api/admin/locations-containers', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const kind = req.body?.kind === 'container' ? 'container' : 'location';
      const code = String(req.body?.code || '').trim().toUpperCase();
      const name = String(req.body?.name || '').trim();
      const addressOrDetail = String(req.body?.addressOrDetail || '').trim();
      const capacityLiters =
        kind === 'container' && req.body?.capacityLiters ? Number(req.body.capacityLiters) : null;

      if (code.length < 2 || name.length < 3 || addressOrDetail.length < 3) {
        throw new HttpError(400, 'Kode, nama, dan detail/alamat wajib diisi.');
      }
      if (kind === 'container' && (!capacityLiters || capacityLiters <= 0)) {
        throw new HttpError(400, 'Kapasitas wadah fermentasi harus lebih besar dari 0 liter.');
      }

      const created = await withTransaction((draft) => {
        if (draft.locationsOrContainers.some((i) => i.code.toUpperCase() === code)) {
          throw new HttpError(409, `Kode ${code} sudah terdaftar.`);
        }
        const now = new Date().toISOString();
        const id = draft.meta.nextIds.locationsOrContainers++;
        const item = {
          id,
          kind: kind as 'location' | 'container',
          code,
          name,
          addressOrDetail,
          capacityLiters,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        draft.locationsOrContainers.push(item);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: kind === 'location' ? 'CREATE_LOCATION' : 'CREATE_CONTAINER',
          entityType: 'location_or_container',
          entityId: code,
          details: `Menambahkan ${kind === 'location' ? 'lokasi' : 'wadah'} ${name} (${code}).`,
        });
        return item;
      });

      res.status(201).json({ item: created });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal menyimpan lokasi atau wadah.' });
    }
  });

  app.patch('/api/admin/locations-containers/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const updated = await withTransaction((draft) => {
        const item = draft.locationsOrContainers.find((i) => i.id === id);
        if (!item) throw new HttpError(404, 'Data tidak ditemukan.');
        if (req.body?.name !== undefined) item.name = String(req.body.name).trim();
        if (req.body?.addressOrDetail !== undefined) item.addressOrDetail = String(req.body.addressOrDetail).trim();
        if (req.body?.capacityLiters !== undefined && item.kind === 'container') {
          item.capacityLiters = Number(req.body.capacityLiters);
        }
        if (req.body?.isActive !== undefined) item.isActive = Boolean(req.body.isActive);
        item.updatedAt = new Date().toISOString();

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'UPDATE_LOCATION_OR_CONTAINER',
          entityType: 'location_or_container',
          entityId: item.code,
          details: `Memperbarui ${item.name} (Aktif: ${item.isActive ? 'Ya' : 'Tidak'}).`,
        });
        return item;
      });
      res.json({ item: updated });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal memperbarui data.' });
    }
  });

  app.get('/api/admin/areas', requireAuth, requireRole('admin'), (_req, res) => {
    const state = readState();
    res.json({ areas: state.environmentalAreas.slice().sort((a, b) => b.id - a.id) });
  });

  app.post('/api/admin/areas', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const coordinatorName = String(req.body?.coordinatorName || '').trim();
      const notes = String(req.body?.notes || '').trim();

      if (name.length < 3 || coordinatorName.length < 2) {
        throw new HttpError(400, 'Nama area dan nama koordinator wajib diisi.');
      }

      const created = await withTransaction((draft) => {
        if (draft.environmentalAreas.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
          throw new HttpError(409, 'Nama area lingkungan sudah terdaftar.');
        }
        const now = new Date().toISOString();
        const id = draft.meta.nextIds.environmentalAreas++;
        const area = {
          id,
          name,
          coordinatorName,
          notes,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        draft.environmentalAreas.push(area);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'CREATE_AREA',
          entityType: 'environmental_area',
          entityId: String(id),
          details: `Menambahkan area lingkungan ${name} (Koordinator: ${coordinatorName}).`,
        });
        return area;
      });

      res.status(201).json({ area: created });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal menambahkan area lingkungan.' });
    }
  });

  app.patch('/api/admin/areas/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const updated = await withTransaction((draft) => {
        const area = draft.environmentalAreas.find((a) => a.id === id);
        if (!area) throw new HttpError(404, 'Area tidak ditemukan.');
        if (req.body?.name !== undefined) area.name = String(req.body.name).trim();
        if (req.body?.coordinatorName !== undefined) area.coordinatorName = String(req.body.coordinatorName).trim();
        if (req.body?.notes !== undefined) area.notes = String(req.body.notes).trim();
        if (req.body?.isActive !== undefined) area.isActive = Boolean(req.body.isActive);
        area.updatedAt = new Date().toISOString();

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'UPDATE_AREA',
          entityType: 'environmental_area',
          entityId: String(id),
          details: `Memperbarui area lingkungan ${area.name}.`,
        });
        return area;
      });
      res.json({ area: updated });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal memperbarui area lingkungan.' });
    }
  });

  app.get('/api/admin/education', requireAuth, requireRole('admin'), (_req, res) => {
    const state = readState();
    res.json({
      guides: state.educationGuides.slice().sort((a, b) => a.sortOrder - b.sortOrder),
    });
  });

  app.post('/api/admin/education', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const category = String(req.body?.category || '').trim();
      const title = String(req.body?.title || '').trim();
      const summary = String(req.body?.summary || '').trim();
      const content = String(req.body?.content || '').trim();
      const imageUrl = String(req.body?.imageUrl || '').trim();
      const sortOrder = Number(req.body?.sortOrder || 1);

      if (category.length < 2 || title.length < 3 || summary.length < 5 || content.length < 10) {
        throw new HttpError(400, 'Kategori, judul, ringkasan, dan konten panduan wajib diisi lengkap.');
      }

      const created = await withTransaction((draft) => {
        const id = draft.meta.nextIds.educationGuides++;
        const slugBase = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const slug = `${slugBase}-${id}`;
        const now = new Date().toISOString();
        const guide = {
          id,
          slug,
          category,
          title,
          summary,
          content,
          ...(imageUrl ? { imageUrl } : {}),
          sortOrder: Number.isFinite(sortOrder) ? sortOrder : id,
          isPublished: true,
          createdAt: now,
          updatedAt: now,
        };
        draft.educationGuides.push(guide);

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'CREATE_EDUCATION_GUIDE',
          entityType: 'education_guide',
          entityId: String(id),
          details: `Menambahkan panduan edukasi "${title}".`,
        });
        return guide;
      });

      res.status(201).json({ guide: created });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal menambahkan panduan edukasi.' });
    }
  });

  app.patch('/api/admin/education/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      const updated = await withTransaction((draft) => {
        const guide = draft.educationGuides.find((g) => g.id === id);
        if (!guide) throw new HttpError(404, 'Panduan edukasi tidak ditemukan.');
        if (req.body?.category !== undefined) guide.category = String(req.body.category).trim();
        if (req.body?.title !== undefined) guide.title = String(req.body.title).trim();
        if (req.body?.summary !== undefined) guide.summary = String(req.body.summary).trim();
        if (req.body?.content !== undefined) guide.content = String(req.body.content).trim();
        if (req.body?.imageUrl !== undefined) guide.imageUrl = String(req.body.imageUrl).trim() || undefined;
        if (req.body?.sortOrder !== undefined) guide.sortOrder = Number(req.body.sortOrder);
        if (req.body?.isPublished !== undefined) guide.isPublished = Boolean(req.body.isPublished);
        guide.updatedAt = new Date().toISOString();

        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'UPDATE_EDUCATION_GUIDE',
          entityType: 'education_guide',
          entityId: String(id),
          details: `Memperbarui panduan edukasi "${guide.title}".`,
        });
        return guide;
      });
      res.json({ guide: updated });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal memperbarui panduan edukasi.' });
    }
  });

  app.delete('/api/admin/education/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    try {
      const id = Number(req.params.id);
      await withTransaction((draft) => {
        const idx = draft.educationGuides.findIndex((g) => g.id === id);
        if (idx === -1) throw new HttpError(404, 'Panduan edukasi tidak ditemukan.');
        const [removed] = draft.educationGuides.splice(idx, 1);
        appendAuditLog(draft, {
          actorId: req.auth!.userId || null,
          actorName: req.auth!.fullName,
          actorRole: req.auth!.role,
          action: 'DELETE_EDUCATION_GUIDE',
          entityType: 'education_guide',
          entityId: String(id),
          details: `Menghapus panduan edukasi "${removed.title}".`,
        });
      });
      res.json({ ok: true });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      res.status(500).json({ error: 'Gagal menghapus panduan edukasi.' });
    }
  });

  app.get('/api/admin/audit-logs', requireAuth, requireRole('admin'), (_req, res) => {
    const state = readState();
    res.json({ logs: state.auditLogs.slice().sort((a, b) => b.id - a.id) });
  });

  app.get('/api/admin/export-csv', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res) => {
    const type = String(req.query.type || 'transactions');
    const state = readState();
    const locMap = new Map(state.locationsOrContainers.map((l) => [l.id, l.name]));

    let csvContent = '';
    let filename = `eco-enzyme-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

    if (type === 'batches') {
      csvContent = toCsv(
        [
          'ID',
          'Kode Batch',
          'Barcode',
          'Lokasi',
          'Wadah',
          'Sampah Organik (kg)',
          'Gula/Molase (kg)',
          'Air (L)',
          'Tanggal Mulai',
          'Estimasi Panen',
          'Tanggal Panen Aktual',
          'Hasil Panen (L)',
          'Status',
          'Catatan',
        ],
        state.batches.map((b) => [
          b.id,
          b.batchCode,
          b.barcode || `ECO-${b.batchCode}`,
          locMap.get(b.locationId) || '-',
          locMap.get(b.containerId) || '-',
          b.organicWasteKg,
          b.molassesKg,
          b.waterLiters,
          b.startDate,
          b.estimatedHarvestDate,
          b.actualHarvestDate || '-',
          b.harvestVolumeLiters ?? '-',
          b.status,
          b.notes,
        ])
      );
    } else if (type === 'requests') {
      csvContent = toCsv(
        ['ID', 'Kode Tiket', 'Nama Warga', 'WhatsApp', 'Area', 'Jumlah (L)', 'Keperluan', 'Status', 'Catatan Operator', 'Tanggal Dibuat'],
        state.citizenRequests.map((r) => [
          r.id,
          r.ticketCode,
          r.citizenName,
          r.whatsapp,
          r.areaName,
          r.requestedLiters,
          r.purpose,
          r.status,
          r.operatorNote,
          r.createdAt,
        ])
      );
    } else if (type === 'deposits') {
      csvContent = toCsv(
        ['ID', 'Kode Tiket', 'Nama Warga', 'WhatsApp', 'Lokasi', 'Berat (kg)', 'Jenis Sampah', 'Status', 'Catatan', 'Tanggal'],
        state.wasteDeposits.map((d) => [
          d.id,
          d.ticketCode,
          d.citizenName,
          d.whatsapp,
          locMap.get(d.locationId) || '-',
          d.weightKg,
          d.wasteType,
          d.status,
          d.verificationNote,
          d.createdAt,
        ])
      );
    } else if (type === 'distributions') {
      csvContent = toCsv(
        ['ID', 'Area Lingkungan', 'Volume (L)', 'Tujuan', 'Penanggung Jawab', 'Tanggal Penyaluran'],
        state.environmentalDistributions.map((d) => [
          d.id,
          d.areaName,
          d.volumeLiters,
          d.purpose,
          d.responsiblePerson,
          d.distributedAt,
        ])
      );
    } else if (type === 'audit') {
      csvContent = toCsv(
        ['ID', 'Waktu', 'Aktor', 'Peran', 'Aksi', 'Entitas', 'ID Entitas', 'Detail'],
        state.auditLogs.map((l) => [
          l.id,
          l.createdAt,
          l.actorName,
          l.actorRole,
          l.action,
          l.entityType,
          l.entityId,
          l.details,
        ])
      );
    } else {
      filename = `eco-enzyme-stock-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      csvContent = toCsv(
        ['ID', 'Waktu', 'Jenis Transaksi', 'Perubahan (L)', 'Saldo Sebelum (L)', 'Saldo Sesudah (L)', 'Referensi', 'Keterangan'],
        state.inventoryTransactions.map((t) => [
          t.id,
          t.createdAt,
          t.transactionType,
          t.deltaLiters,
          t.balanceBefore,
          t.balanceAfter,
          `${t.referenceType}#${t.referenceId}`,
          t.notes,
        ])
      );
    }

    await withTransaction((draft) => {
      appendAuditLog(draft, {
        actorId: req.auth!.userId || null,
        actorName: req.auth!.fullName,
        actorRole: req.auth!.role,
        action: 'EXPORT_CSV',
        entityType: 'report',
        entityId: type,
        details: `Mengekspor laporan CSV kategori "${type}".`,
      });
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  });

  // =========================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC ASSETS (PROD)
  // =========================================================================

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Portal Manajemen Eco-Enzyme Warga Terpadu running on http://0.0.0.0:${port}`);
  });
}

startServer();
