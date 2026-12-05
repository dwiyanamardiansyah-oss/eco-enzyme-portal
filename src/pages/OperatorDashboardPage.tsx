import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FlaskConical,
  Inbox,
  Recycle,
  Trees,
  ScrollText,
  Plus,
  X,
} from 'lucide-react';
import { api, extractErrorMessage, formatDateId, formatNumber } from '../lib/api';
import { DashboardLayout, type SidebarNavItem } from '../components/DashboardLayout';
import { StatusLabel } from '../components/StatusLabel';
import type {
  BatchItem,
  CitizenRequestItem,
  DistributionItem,
  EnvironmentalAreaItem,
  InventoryTransactionItem,
  LocationOrContainerItem,
  WasteDepositItem,
} from '../types';

type OpTab = 'overview' | 'batches' | 'requests' | 'deposits' | 'distributions' | 'ledger';

const NAV_ITEMS: SidebarNavItem[] = [
  { id: 'overview', label: 'Ringkasan Operator', icon: LayoutDashboard },
  { id: 'batches', label: 'Batch & Pemanenan', icon: FlaskConical },
  { id: 'requests', label: 'Permintaan Warga', icon: Inbox },
  { id: 'deposits', label: 'Setoran Sampah', icon: Recycle },
  { id: 'distributions', label: 'Penyaluran Lingkungan', icon: Trees },
  { id: 'ledger', label: 'Riwayat Stok (Ledger)', icon: ScrollText },
];

export function OperatorDashboardPage() {
  const [activeTab, setActiveTab] = useState<OpTab>('overview');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentStock, setCurrentStock] = useState(0);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [requests, setRequests] = useState<CitizenRequestItem[]>([]);
  const [deposits, setDeposits] = useState<WasteDepositItem[]>([]);
  const [distributions, setDistributions] = useState<DistributionItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransactionItem[]>([]);
  const [locations, setLocations] = useState<LocationOrContainerItem[]>([]);
  const [containers, setContainers] = useState<LocationOrContainerItem[]>([]);
  const [areas, setAreas] = useState<EnvironmentalAreaItem[]>([]);

  // Modal: Create Batch
  const [showNewBatch, setShowNewBatch] = useState(false);
  const [newBatchLocationId, setNewBatchLocationId] = useState('');
  const [newBatchContainerId, setNewBatchContainerId] = useState('');
  const [newBatchWasteKg, setNewBatchWasteKg] = useState('6');
  const [newBatchStartDate, setNewBatchStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [newBatchNotes, setNewBatchNotes] = useState('');

  // Modal: Harvest Batch
  const [harvestTarget, setHarvestTarget] = useState<BatchItem | null>(null);
  const [harvestVolume, setHarvestVolume] = useState('');
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [harvestNotes, setHarvestNotes] = useState('');

  // Modal: Batch Detail
  const [detailBatch, setDetailBatch] = useState<BatchItem | null>(null);

  // Form: Distribution
  const [distAreaId, setDistAreaId] = useState('');
  const [distVolume, setDistVolume] = useState('2');
  const [distPurpose, setDistPurpose] = useState('');
  const [distPic, setDistPic] = useState('');
  const [distDate, setDistDate] = useState(new Date().toISOString().slice(0, 10));

  // Modal: Direct Add / Adjust Eco-Enzyme Stock
  const [showStockAdjust, setShowStockAdjust] = useState(false);
  const [adjMode, setAdjMode] = useState<'add' | 'reduce'>('add');
  const [adjLiters, setAdjLiters] = useState('5');
  const [adjSource, setAdjSource] = useState('Stok Awal / Donasi Eco-Enzyme Matang');
  const [adjNotes, setAdjNotes] = useState('');

  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [metaRes, batchRes, reqRes, depRes, distRes, txRes] = await Promise.all([
        api.get<{
          locations: LocationOrContainerItem[];
          containers: LocationOrContainerItem[];
          areas: EnvironmentalAreaItem[];
          currentStockLiters: number;
        }>('/operator/meta'),
        api.get<{ batches: BatchItem[] }>('/operator/batches'),
        api.get<{ requests: CitizenRequestItem[]; currentStockLiters: number }>('/operator/requests'),
        api.get<{ deposits: WasteDepositItem[] }>('/operator/deposits'),
        api.get<{ distributions: DistributionItem[] }>('/operator/distributions'),
        api.get<{ transactions: InventoryTransactionItem[]; currentStockLiters: number }>(
          '/operator/transactions'
        ),
      ]);

      setLocations(metaRes.data.locations);
      setContainers(metaRes.data.containers);
      setAreas(metaRes.data.areas);
      setCurrentStock(txRes.data.currentStockLiters);
      setBatches(batchRes.data.batches);
      setRequests(reqRes.data.requests);
      setDeposits(depRes.data.deposits);
      setDistributions(distRes.data.distributions);
      setTransactions(txRes.data.transactions);

      if (metaRes.data.locations.length > 0 && !newBatchLocationId) {
        setNewBatchLocationId(String(metaRes.data.locations[0].id));
      }
      if (metaRes.data.containers.length > 0 && !newBatchContainerId) {
        setNewBatchContainerId(String(metaRes.data.containers[0].id));
      }
      if (metaRes.data.areas.length > 0 && !distAreaId) {
        setDistAreaId(String(metaRes.data.areas[0].id));
      }
    } catch (err) {
      setFeedback({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [newBatchLocationId, newBatchContainerId, distAreaId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const showOk = (text: string) => setFeedback({ type: 'ok', text });
  const showErr = (err: unknown) => setFeedback({ type: 'err', text: extractErrorMessage(err) });

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api.post('/operator/batches', {
        locationId: Number(newBatchLocationId),
        containerId: Number(newBatchContainerId),
        organicWasteKg: Number(newBatchWasteKg),
        startDate: newBatchStartDate,
        notes: newBatchNotes,
      });
      setShowNewBatch(false);
      setNewBatchNotes('');
      await loadAll();
      showOk('Batch fermentasi baru berhasil dibuat dengan rasio 3:1:10 dan estimasi panen +90 hari.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (batchId: number, status: 'Fermentasi' | 'Siap Panen') => {
    setBusy(true);
    setFeedback(null);
    try {
      await api.patch(`/operator/batches/${batchId}/status`, { status });
      await loadAll();
      showOk(`Status batch berhasil diubah menjadi "${status}".`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleHarvestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!harvestTarget) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.post(`/operator/batches/${harvestTarget.id}/harvest`, {
        harvestVolumeLiters: Number(harvestVolume),
        actualHarvestDate: harvestDate,
        notes: harvestNotes,
      });
      setHarvestTarget(null);
      setHarvestVolume('');
      setHarvestNotes('');
      await loadAll();
      showOk('Panen berhasil dicatat. Stok eco-enzyme bertambah otomatis di Stock Ledger.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleProcessRequest = async (
    reqItem: CitizenRequestItem,
    status: 'Disetujui' | 'Selesai' | 'Ditolak'
  ) => {
    const note =
      status === 'Disetujui'
        ? 'Stok dialokasikan. Silakan ambil di pos lingkungan.'
        : status === 'Selesai'
          ? 'Telah diserahkan kepada warga.'
          : 'Permintaan dibatalkan atau ditolak oleh operator.';
    setBusy(true);
    setFeedback(null);
    try {
      await api.patch(`/operator/requests/${reqItem.id}`, { status, operatorNote: note });
      await loadAll();
      showOk(`Permintaan ${reqItem.ticketCode} berhasil diperbarui ke "${status}".`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyDeposit = async (dep: WasteDepositItem, status: 'Terverifikasi' | 'Ditolak') => {
    setBusy(true);
    setFeedback(null);
    try {
      await api.patch(`/operator/deposits/${dep.id}`, {
        status,
        verificationNote:
          status === 'Terverifikasi'
            ? 'Sampah organik sesuai standar dan masuk antrian produksi.'
            : 'Sampah tidak memenuhi syarat pemilahan eco-enzyme.',
      });
      await loadAll();
      showOk(`Setoran ${dep.ticketCode} ditandai "${status}".`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordDistribution = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api.post('/operator/distributions', {
        areaId: Number(distAreaId),
        volumeLiters: Number(distVolume),
        purpose: distPurpose,
        responsiblePerson: distPic,
        distributedAt: distDate,
      });
      setDistPurpose('');
      setDistPic('');
      await loadAll();
      showOk('Penyaluran lingkungan dicatat dan stok otomatis dikurangi.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleStockAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api.post('/operator/stock-adjustment', {
        mode: adjMode,
        liters: Number(adjLiters),
        sourceType: adjSource,
        notes: adjNotes,
      });
      setShowStockAdjust(false);
      setAdjNotes('');
      await loadAll();
      showOk(
        adjMode === 'add'
          ? 'Penambahan stok eco-enzyme berhasil dicatat di Stock Ledger.'
          : 'Pengurangan penyesuaian stok berhasil dicatat di Stock Ledger.'
      );
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const currentBreadcrumb = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  // Live 3:1:10 calculation preview for new batch form
  const previewWaste = Math.max(0, Number(newBatchWasteKg) || 0);
  const previewMolasses = (previewWaste / 3).toFixed(2);
  const previewWater = ((previewWaste / 3) * 10).toFixed(2);

  return (
    <DashboardLayout
      roleTitle="Panel Produksi & Stok"
      breadcrumb={currentBreadcrumb}
      items={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={(id) => {
        setActiveTab(id as OpTab);
        setFeedback(null);
      }}
      headerAction={
        <div className="flex items-center gap-1.5 sm:gap-3">
          <span className="text-xs font-mono font-semibold text-[#166534] tabular-nums hidden md:inline">
            Stok: {formatNumber(currentStock, 2)} L
          </span>
          <button
            type="button"
            onClick={() => {
              setAdjMode('add');
              setShowStockAdjust(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 min-h-[40px] text-xs font-semibold text-[#166534] bg-[#F1F6F2] hover:bg-[#DCFCE7] border border-[#C5D3C4] rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Stok</span>
            <span className="hidden sm:inline">Tambah Stok</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('batches');
              setShowNewBatch(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 min-h-[40px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Batch</span>
            <span className="hidden sm:inline">Tambah Batch</span>
          </button>
        </div>
      }
    >
      {feedback && (
        <div
          className={`mb-6 p-4 rounded-lg border text-sm flex items-center justify-between gap-4 ${
            feedback.type === 'ok'
              ? 'bg-[#F1F6F2] border-[#166534]/30 text-[#166534]'
              : 'bg-red-50 border-red-200 text-[#B91C1C]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Stok Eco-Enzyme Tersedia</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#166534] tabular-nums">
                {formatNumber(currentStock, 2)} L
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Batch Siap Panen</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#B45309] tabular-nums">
                {batches.filter((b) => b.status === 'Siap Panen').length}
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Permintaan Menunggu</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#17211B] tabular-nums">
                {requests.filter((r) => r.status === 'Menunggu').length}
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Setoran Perlu Verifikasi</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#17211B] tabular-nums">
                {deposits.filter((d) => d.status === 'Menunggu').length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Batch Siap Panen</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('batches')}
                  className="text-xs font-semibold text-[#166534] hover:underline"
                >
                  Kelola Batch &rarr;
                </button>
              </div>
              {batches.filter((b) => b.status === 'Siap Panen').length === 0 ? (
                <p className="text-sm text-[#5A6B5F]">Tidak ada batch yang menunggu panen saat ini.</p>
              ) : (
                <div className="divide-y divide-[#E2E8E1]">
                  {batches
                    .filter((b) => b.status === 'Siap Panen')
                    .map((b) => (
                      <div
                        key={b.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div>
                          <p className="font-mono text-sm font-semibold text-[#17211B]">
                            {b.batchCode}
                          </p>
                          <p className="text-xs text-[#5A6B5F]">
                            {b.locationName} · Est. {formatNumber(b.waterLiters * 0.85, 1)} L
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setHarvestTarget(b);
                            setHarvestVolume(String(Math.round(b.waterLiters * 0.85)));
                          }}
                          className="w-full sm:w-auto px-3 min-h-[38px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg text-center"
                        >
                          Panen Sekarang
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Antrian Permintaan Warga</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className="text-xs font-semibold text-[#166534] hover:underline"
                >
                  Lihat Semua &rarr;
                </button>
              </div>
              {requests.filter((r) => r.status === 'Menunggu').length === 0 ? (
                <p className="text-sm text-[#5A6B5F]">Semua permintaan warga telah diproses.</p>
              ) : (
                <div className="divide-y divide-[#E2E8E1]">
                  {requests
                    .filter((r) => r.status === 'Menunggu')
                    .map((r) => (
                      <div
                        key={r.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#17211B]">
                            {r.citizenName}{' '}
                            <span className="font-mono text-xs text-[#5A6B5F]">
                              ({r.ticketCode})
                            </span>
                          </p>
                          <p className="text-xs text-[#5A6B5F]">
                            Meminta {formatNumber(r.requestedLiters, 2)} L · {r.areaName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('requests')}
                          className="w-full sm:w-auto px-3 min-h-[38px] text-xs font-semibold border border-[#C5D3C4] rounded-lg hover:bg-[#F1F6F2] text-center"
                        >
                          Proses
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: BATCHES */}
      {activeTab === 'batches' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-xl font-bold text-[#17211B]">
                Manajemen Batch Fermentasi &amp; Pemanenan
              </h1>
              <p className="text-xs text-[#5A6B5F] mt-0.5">
                Rasio 3:1:10 dan estimasi panen +90 hari dihitung otomatis saat batch dibuat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewBatch((v) => !v)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>{showNewBatch ? 'Tutup Form' : 'Buat Batch Baru'}</span>
            </button>
          </div>

          {showNewBatch && (
            <form
              onSubmit={handleCreateBatch}
              className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-base font-semibold">Tambah Batch Fermentasi Baru</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#3F4E44]">Lokasi Fermentasi</label>
                  <select
                    required
                    value={newBatchLocationId}
                    onChange={(e) => setNewBatchLocationId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#C5D3C4] rounded-lg"
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#3F4E44]">Wadah Fermentasi</label>
                  <select
                    required
                    value={newBatchContainerId}
                    onChange={(e) => setNewBatchContainerId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#C5D3C4] rounded-lg"
                  >
                    {containers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.capacityLiters} L)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#3F4E44]">
                    Berat Sampah Organik (kg)
                  </label>
                  <input
                    type="number"
                    required
                    min="0.3"
                    step="0.1"
                    value={newBatchWasteKg}
                    onChange={(e) => setNewBatchWasteKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#3F4E44]">Tanggal Mulai</label>
                  <input
                    type="date"
                    required
                    value={newBatchStartDate}
                    onChange={(e) => setNewBatchStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                  />
                </div>
              </div>

              <div className="p-3 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg text-xs text-[#3F4E44] flex flex-wrap gap-6 font-mono tabular-nums">
                <span>Rasio Otomatis:</span>
                <span>Sampah: {previewWaste} kg</span>
                <span>Gula/Molase: {previewMolasses} kg</span>
                <span>Air: {previewWater} L</span>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#3F4E44]">Catatan Bahan (Opsional)</label>
                <input
                  type="text"
                  value={newBatchNotes}
                  onChange={(e) => setNewBatchNotes(e.target.value)}
                  placeholder="Misal: Campuran kulit jeruk, nanas, dan sisa sayuran hijau"
                  className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewBatch(false)}
                  className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold border border-[#E2E8E1] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                >
                  Simpan Batch
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {loading ? (
                <div className="py-8 text-center text-sm text-[#5A6B5F]">Memuat batch...</div>
              ) : (
                batches.map((b) => (
                  <div key={b.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => setDetailBatch(b)}
                          className="font-mono text-sm font-semibold text-[#166534] hover:underline tabular-nums text-left"
                        >
                          {b.batchCode}
                        </button>
                        <p className="text-xs font-medium text-[#17211B] mt-0.5">{b.locationName}</p>
                        <p className="text-xs text-[#5A6B5F]">{b.containerName}</p>
                      </div>
                      <StatusLabel status={b.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAFBF9] border border-[#E2E8E1] rounded-lg p-3">
                      <div>
                        <p className="text-[#5A6B5F]">Rasio 3:1:10</p>
                        <p className="font-mono font-medium text-[#17211B] mt-0.5 tabular-nums">
                          {b.organicWasteKg} kg / {b.molassesKg} kg / {b.waterLiters} L
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5A6B5F]">Estimasi Panen</p>
                        <p className="font-mono font-medium text-[#17211B] mt-0.5 tabular-nums">
                          {formatDateId(b.estimatedHarvestDate)}
                        </p>
                        <p className="font-mono text-[#5A6B5F] tabular-nums">
                          {b.status === 'Sudah Dipanen'
                            ? `Hasil: ${formatNumber(b.harvestVolumeLiters ?? 0, 2)} L`
                            : b.daysRemaining <= 0
                              ? 'Siap dipanen'
                              : `H-${b.daysRemaining} hari`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {b.status === 'Fermentasi' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusChange(b.id, 'Siap Panen')}
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold border border-[#C5D3C4] rounded-lg hover:bg-[#F1F6F2]"
                        >
                          Tandai Siap Panen
                        </button>
                      )}
                      {b.status !== 'Sudah Dipanen' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setHarvestTarget(b);
                            setHarvestVolume(String(Math.round(b.waterLiters * 0.85)));
                          }}
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                        >
                          Panen
                        </button>
                      )}
                      {b.status === 'Sudah Dipanen' && (
                        <button
                          type="button"
                          onClick={() => setDetailBatch(b)}
                          className="w-full min-h-[40px] px-3 text-xs font-medium text-[#47554B] border border-[#E2E8E1] rounded-lg"
                        >
                          Detail Batch
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Lokasi &amp; Wadah</th>
                    <th className="py-3 px-4 text-right">Rasio (3:1:10)</th>
                    <th className="py-3 px-4">Estimasi Panen</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi Operator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-[#5A6B5F]">
                        Memuat batch...
                      </td>
                    </tr>
                  ) : (
                    batches.map((b) => (
                      <tr key={b.id} className="hover:bg-[#FAFBF9]">
                        <td className="py-3.5 px-4 font-mono font-semibold tabular-nums">
                          <button
                            type="button"
                            onClick={() => setDetailBatch(b)}
                            className="text-[#166534] hover:underline"
                          >
                            {b.batchCode}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium">{b.locationName}</div>
                          <div className="text-xs text-[#5A6B5F]">{b.containerName}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                          {b.organicWasteKg} kg / {b.molassesKg} kg / {b.waterLiters} L
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs tabular-nums">
                          <div>{formatDateId(b.estimatedHarvestDate)}</div>
                          <div className="text-[#5A6B5F]">
                            {b.status === 'Sudah Dipanen'
                              ? `Hasil: ${formatNumber(b.harvestVolumeLiters ?? 0, 2)} L`
                              : b.daysRemaining <= 0
                                ? 'Siap dipanen'
                                : `H-${b.daysRemaining} hari`}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusLabel status={b.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                          {b.status === 'Fermentasi' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStatusChange(b.id, 'Siap Panen')}
                              className="px-2.5 py-1.5 text-xs font-semibold border border-[#C5D3C4] rounded-md hover:bg-[#F1F6F2]"
                            >
                              Tandai Siap Panen
                            </button>
                          )}
                          {b.status !== 'Sudah Dipanen' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setHarvestTarget(b);
                                setHarvestVolume(String(Math.round(b.waterLiters * 0.85)));
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-md"
                            >
                              Panen
                            </button>
                          )}
                          {b.status === 'Sudah Dipanen' && (
                            <button
                              type="button"
                              onClick={() => setDetailBatch(b)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#47554B] border border-[#E2E8E1] rounded-md"
                            >
                              Detail
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Harvest Modal */}
          {harvestTarget && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
              <form
                onSubmit={handleHarvestSubmit}
                className="bg-white border border-[#E2E8E1] rounded-xl max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold">
                    Panen Batch {harvestTarget.batchCode}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setHarvestTarget(null)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#F1F6F2]"
                    aria-label="Tutup modal panen"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-[#47554B]">
                  Panen hanya dapat dilakukan satu kali. Volume hasil panen akan otomatis menambah
                  stok eco-enzyme di Stock Ledger.
                </p>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Volume Hasil Panen (Liter)</label>
                  <input
                    type="number"
                    required
                    min="0.1"
                    step="0.1"
                    value={harvestVolume}
                    onChange={(e) => setHarvestVolume(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Tanggal Panen Aktual</label>
                  <input
                    type="date"
                    required
                    value={harvestDate}
                    onChange={(e) => setHarvestDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Catatan Panen (pH / Aroma)</label>
                  <input
                    type="text"
                    value={harvestNotes}
                    onChange={(e) => setHarvestNotes(e.target.value)}
                    placeholder="Contoh: pH 3.5, aroma sitrus segar"
                    className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
                  />
                </div>
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setHarvestTarget(null)}
                    className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold border border-[#E2E8E1] rounded-lg"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                  >
                    Konfirmasi Panen &amp; Tambah Stok
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Batch Detail Modal */}
          {detailBatch && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
              <div className="bg-white border border-[#E2E8E1] rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[#E2E8E1] pb-3 gap-2">
                  <h3 className="font-display text-lg font-semibold">
                    Detail Batch {detailBatch.batchCode}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setDetailBatch(null)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#F1F6F2]"
                    aria-label="Tutup detail batch"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Status</dt>
                    <dd className="mt-1">
                      <StatusLabel status={detailBatch.status} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Lokasi</dt>
                    <dd className="mt-1 font-medium">{detailBatch.locationName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Wadah</dt>
                    <dd className="mt-1">{detailBatch.containerName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Komposisi 3:1:10</dt>
                    <dd className="mt-1 font-mono text-xs">
                      {detailBatch.organicWasteKg} kg · {detailBatch.molassesKg} kg ·{' '}
                      {detailBatch.waterLiters} L
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Mulai Fermentasi</dt>
                    <dd className="mt-1 font-mono text-xs">{formatDateId(detailBatch.startDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Estimasi Panen</dt>
                    <dd className="mt-1 font-mono text-xs">
                      {formatDateId(detailBatch.estimatedHarvestDate)}
                    </dd>
                  </div>
                  {detailBatch.actualHarvestDate && (
                    <>
                      <div>
                        <dt className="text-xs text-[#5A6B5F]">Panen Aktual</dt>
                        <dd className="mt-1 font-mono text-xs">
                          {formatDateId(detailBatch.actualHarvestDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#5A6B5F]">Volume Hasil</dt>
                        <dd className="mt-1 font-mono font-semibold text-[#166534]">
                          {formatNumber(detailBatch.harvestVolumeLiters ?? 0, 2)} Liter
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
                {detailBatch.notes && (
                  <div className="p-3 bg-[#F1F6F2] rounded-lg text-xs text-[#3F4E44]">
                    {detailBatch.notes}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: CITIZEN REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-bold text-[#17211B]">
                Pengajuan Permintaan Eco-Enzyme Warga
              </h1>
              <p className="text-xs text-[#5A6B5F] mt-0.5">
                Menyetujui permintaan mengurangi stok. Menolak permintaan yang sudah disetujui
                otomatis mengembalikan stok melalui transaksi pembalik.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#166534] tabular-nums">
              Stok Tersedia: {formatNumber(currentStock, 2)} L
            </span>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {requests.map((r) => (
                <div key={r.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#17211B]">{r.ticketCode}</p>
                      <p className="text-sm font-semibold text-[#17211B] mt-0.5">{r.citizenName}</p>
                      <p className="text-xs text-[#5A6B5F]">
                        {r.areaName} · <span className="font-mono">{r.whatsapp}</span>
                      </p>
                    </div>
                    <StatusLabel status={r.status} />
                  </div>

                  <div className="flex items-center justify-between text-xs bg-[#FAFBF9] border border-[#E2E8E1] rounded-lg p-3 gap-3">
                    <div className="min-w-0">
                      <p className="text-[#5A6B5F]">Keperluan</p>
                      <p className="text-[#3F4E44] mt-0.5">{r.purpose}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[#5A6B5F]">Volume</p>
                      <p className="font-mono text-sm font-bold text-[#166534] tabular-nums mt-0.5">
                        {formatNumber(r.requestedLiters, 2)} L
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {r.status === 'Menunggu' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleProcessRequest(r, 'Disetujui')}
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleProcessRequest(r, 'Ditolak')}
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-[#B91C1C] border border-red-200 hover:bg-red-50 rounded-lg"
                        >
                          Tolak
                        </button>
                      </>
                    )}
                    {r.status === 'Disetujui' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleProcessRequest(r, 'Selesai')}
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                        >
                          Selesaikan
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleProcessRequest(r, 'Ditolak')}
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-[#B91C1C] border border-red-200 hover:bg-red-50 rounded-lg"
                        >
                          Batalkan
                        </button>
                      </>
                    )}
                    {(r.status === 'Selesai' || r.status === 'Ditolak') && (
                      <span className="text-xs text-[#6D7F72]">Status final</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Tiket</th>
                    <th className="py-3 px-4">Warga &amp; Area</th>
                    <th className="py-3 px-4 text-right">Volume</th>
                    <th className="py-3 px-4">Keperluan</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {requests.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        <div>{r.ticketCode}</div>
                        <div className="text-[#5A6B5F] font-normal">{r.whatsapp}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium">{r.citizenName}</div>
                        <div className="text-xs text-[#5A6B5F]">{r.areaName}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatNumber(r.requestedLiters, 2)} L
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#3F4E44] max-w-xs">{r.purpose}</td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={r.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        {r.status === 'Menunggu' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleProcessRequest(r, 'Disetujui')}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-md"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleProcessRequest(r, 'Ditolak')}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] border border-red-200 hover:bg-red-50 rounded-md"
                            >
                              Tolak
                            </button>
                          </>
                        )}
                        {r.status === 'Disetujui' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleProcessRequest(r, 'Selesai')}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-md"
                            >
                              Selesaikan
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleProcessRequest(r, 'Ditolak')}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] border border-red-200 hover:bg-red-50 rounded-md"
                            >
                              Batalkan (Kembalikan Stok)
                            </button>
                          </>
                        )}
                        {(r.status === 'Selesai' || r.status === 'Ditolak') && (
                          <span className="text-xs text-[#6D7F72]">Final</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: WASTE DEPOSITS */}
      {activeTab === 'deposits' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-xl font-bold text-[#17211B]">
              Verifikasi Setoran Sampah Organik Warga
            </h1>
            <p className="text-xs text-[#5A6B5F] mt-0.5">
              Setoran terverifikasi dicatat sebagai pasokan bahan baku sampah organik dan tidak
              langsung menambah stok cairan eco-enzyme.
            </p>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {deposits.map((d) => (
                <div key={d.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#17211B]">{d.ticketCode}</p>
                      <p className="text-sm font-semibold text-[#17211B] mt-0.5">{d.citizenName}</p>
                      <p className="text-xs text-[#5A6B5F]">
                        {d.locationName} · <span className="font-mono">{d.whatsapp}</span>
                      </p>
                    </div>
                    <StatusLabel status={d.status} />
                  </div>

                  <div className="flex items-center justify-between text-xs bg-[#FAFBF9] border border-[#E2E8E1] rounded-lg p-3 gap-3">
                    <div className="min-w-0">
                      <p className="text-[#5A6B5F]">Jenis Sampah</p>
                      <p className="text-[#3F4E44] mt-0.5">{d.wasteType}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[#5A6B5F]">Berat</p>
                      <p className="font-mono text-sm font-bold text-[#166534] tabular-nums mt-0.5">
                        {formatNumber(d.weightKg, 2)} kg
                      </p>
                    </div>
                  </div>

                  {d.status === 'Menunggu' ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVerifyDeposit(d, 'Terverifikasi')}
                        className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                      >
                        Verifikasi
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVerifyDeposit(d, 'Ditolak')}
                        className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-[#B91C1C] border border-red-200 hover:bg-red-50 rounded-lg"
                      >
                        Tolak
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#6D7F72]">Sudah diproses</p>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Tiket</th>
                    <th className="py-3 px-4">Penyetor</th>
                    <th className="py-3 px-4">Pos Pengumpulan</th>
                    <th className="py-3 px-4 text-right">Berat (kg)</th>
                    <th className="py-3 px-4">Jenis Sampah</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {deposits.map((d) => (
                    <tr key={d.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        <div>{d.ticketCode}</div>
                        <div className="text-[#5A6B5F] font-normal">{d.whatsapp}</div>
                      </td>
                      <td className="py-3.5 px-4 font-medium">{d.citizenName}</td>
                      <td className="py-3.5 px-4 text-xs text-[#3F4E44]">{d.locationName}</td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatNumber(d.weightKg, 2)} kg
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#3F4E44] max-w-xs">{d.wasteType}</td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={d.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        {d.status === 'Menunggu' ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleVerifyDeposit(d, 'Terverifikasi')}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-md"
                            >
                              Verifikasi
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleVerifyDeposit(d, 'Ditolak')}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] border border-red-200 hover:bg-red-50 rounded-md"
                            >
                              Tolak
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-[#6D7F72]">Diproses</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ENVIRONMENTAL DISTRIBUTIONS */}
      {activeTab === 'distributions' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-xl font-bold text-[#17211B]">
              Penyaluran Eco-Enzyme untuk Lingkungan
            </h1>
            <p className="text-xs text-[#5A6B5F] mt-0.5">
              Setiap penyaluran otomatis mengurangi stok dan wajib mencatat penanggung jawab.
            </p>
          </div>

          <form
            onSubmit={handleRecordDistribution}
            className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold">Catat Penyaluran Baru</h2>
              <span className="font-mono text-xs font-semibold text-[#166534] tabular-nums">
                Stok Maksimal: {formatNumber(currentStock, 2)} L
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">Area Lingkungan</label>
                <select
                  required
                  value={distAreaId}
                  onChange={(e) => setDistAreaId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#C5D3C4] rounded-lg"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Volume Penyaluran (Liter)</label>
                <input
                  type="number"
                  required
                  min="0.1"
                  step="0.1"
                  value={distVolume}
                  onChange={(e) => setDistVolume(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Penanggung Jawab Lapangan</label>
                <input
                  type="text"
                  required
                  value={distPic}
                  onChange={(e) => setDistPic(e.target.value)}
                  placeholder="Nama petugas / koordinator"
                  className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Tanggal Penyaluran</label>
                <input
                  type="date"
                  required
                  value={distDate}
                  onChange={(e) => setDistDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Tujuan &amp; Lokasi Detail</label>
              <input
                type="text"
                required
                value={distPurpose}
                onChange={(e) => setDistPurpose(e.target.value)}
                placeholder="Contoh: Penyiraman saluran air Blok B dan pengurangan bau TPS"
                className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-5 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
            >
              Catat Penyaluran &amp; Kurangi Stok
            </button>
          </form>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {distributions.map((d) => (
                <div key={d.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#17211B]">{d.areaName}</p>
                      <p className="font-mono text-xs text-[#5A6B5F] mt-0.5">
                        {formatDateId(d.distributedAt)}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#B45309] tabular-nums">
                      -{formatNumber(d.volumeLiters, 2)} L
                    </span>
                  </div>
                  <p className="text-xs text-[#3F4E44]">{d.purpose}</p>
                  <p className="text-xs text-[#5A6B5F]">
                    Penanggung jawab: <span className="font-medium text-[#17211B]">{d.responsiblePerson}</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Area Lingkungan</th>
                    <th className="py-3 px-4 text-right">Volume</th>
                    <th className="py-3 px-4">Tujuan</th>
                    <th className="py-3 px-4">Penanggung Jawab</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {distributions.map((d) => (
                    <tr key={d.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                        {formatDateId(d.distributedAt)}
                      </td>
                      <td className="py-3.5 px-4 font-medium">{d.areaName}</td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#B45309] tabular-nums">
                        -{formatNumber(d.volumeLiters, 2)} L
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#3F4E44]">{d.purpose}</td>
                      <td className="py-3.5 px-4 text-xs font-medium">{d.responsiblePerson}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: STOCK LEDGER */}
      {activeTab === 'ledger' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-bold text-[#17211B]">
                Riwayat Mutasi Stok (Stock Ledger)
              </h1>
              <p className="text-xs text-[#5A6B5F] mt-0.5">
                Setiap perubahan stok tercatat secara berurutan dengan saldo sebelum dan sesudah.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
              <span className="font-mono text-sm font-bold text-[#166534] tabular-nums">
                Saldo Saat Ini: {formatNumber(currentStock, 2)} L
              </span>
              <button
                type="button"
                onClick={() => {
                  setAdjMode('add');
                  setShowStockAdjust(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah / Sesuaikan Stok</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {transactions.map((t) => (
                <div key={t.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#17211B]">
                        {t.transactionType}
                      </p>
                      <p className="font-mono text-xs text-[#5A6B5F] mt-0.5">
                        {formatDateId(t.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        t.deltaLiters >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {t.deltaLiters >= 0
                        ? `+${formatNumber(t.deltaLiters, 2)}`
                        : formatNumber(t.deltaLiters, 2)}{' '}
                      L
                    </span>
                  </div>
                  <p className="text-xs text-[#3F4E44]">{t.notes}</p>
                  <div className="flex items-center justify-between text-xs font-mono text-[#5A6B5F] tabular-nums pt-1 border-t border-[#E2E8E1]">
                    <span>Sebelum: {formatNumber(t.balanceBefore, 2)} L</span>
                    <span className="font-semibold text-[#17211B]">
                      Akhir: {formatNumber(t.balanceAfter, 2)} L
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">Jenis Transaksi</th>
                    <th className="py-3 px-4 text-right">Mutasi (L)</th>
                    <th className="py-3 px-4 text-right">Saldo Sebelum</th>
                    <th className="py-3 px-4 text-right">Saldo Akhir</th>
                    <th className="py-3 px-4">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        {formatDateId(t.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#17211B]">
                        {t.transactionType}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          t.deltaLiters >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {t.deltaLiters >= 0 ? `+${formatNumber(t.deltaLiters, 2)}` : formatNumber(t.deltaLiters, 2)} L
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {formatNumber(t.balanceBefore, 2)} L
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatNumber(t.balanceAfter, 2)} L
                      </td>
                      <td className="py-3 px-4 text-xs text-[#3F4E44]">{t.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Direct Stock Addition / Adjustment */}
      {showStockAdjust && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleStockAdjustSubmit}
            className="bg-white border border-[#E2E8E1] rounded-xl max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">
                Tambah / Penyesuaian Stok Eco-Enzyme
              </h3>
              <button type="button" onClick={() => setShowStockAdjust(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#47554B]">
              Gunakan fitur ini untuk mencatat stok eco-enzyme matang (stok awal pos, donasi warga,
              atau koreksi pengukuran). Setiap perubahan wajib tercatat di Stock Ledger.
            </p>

            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg">
              <button
                type="button"
                onClick={() => setAdjMode('add')}
                className={`py-2 text-xs font-semibold rounded-md ${
                  adjMode === 'add'
                    ? 'bg-white text-[#166534] border border-[#E2E8E1]'
                    : 'text-[#47554B]'
                }`}
              >
                Tambah Stok (+)
              </button>
              <button
                type="button"
                onClick={() => setAdjMode('reduce')}
                className={`py-2 text-xs font-semibold rounded-md ${
                  adjMode === 'reduce'
                    ? 'bg-white text-[#B91C1C] border border-[#E2E8E1]'
                    : 'text-[#47554B]'
                }`}
              >
                Koreksi Kurang (-)
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Sumber / Kategori</label>
              <select
                value={adjSource}
                onChange={(e) => setAdjSource(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#C5D3C4] rounded-lg"
              >
                <option value="Stok Awal / Donasi Eco-Enzyme Matang">
                  Stok Awal / Donasi Eco-Enzyme Matang
                </option>
                <option value="Hasil Saringan Tambahan Pos">Hasil Saringan Tambahan Pos</option>
                <option value="Koreksi Hitung Ulang Wadah">Koreksi Hitung Ulang Wadah</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Volume (Liter)</label>
              <input
                type="number"
                required
                min="0.1"
                step="0.1"
                value={adjLiters}
                onChange={(e) => setAdjLiters(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Keterangan Wajib</label>
              <input
                type="text"
                required
                minLength={4}
                value={adjNotes}
                onChange={(e) => setAdjNotes(e.target.value)}
                placeholder="Contoh: 5 botol 1L donasi matang dari Ibu Wati RT 02"
                className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowStockAdjust(false)}
                className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold border border-[#E2E8E1] rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
              >
                {adjMode === 'add' ? 'Simpan & Tambah Stok' : 'Simpan Koreksi Stok'}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
