import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Barcode, X } from 'lucide-react';
import { api, extractErrorMessage, formatDateId, formatNumber } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { StatusLabel } from '../components/StatusLabel';
import { BarcodeSvg } from '../components/BarcodeSvg';
import type { BatchItem, PublicSummary } from '../types';

export function BatchesPage() {
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [filter, setFilter] = useState<'Semua' | 'Fermentasi' | 'Siap Panen' | 'Sudah Dipanen'>('Semua');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [barcodeBatch, setBarcodeBatch] = useState<BatchItem | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const [batchRes, sumRes] = await Promise.all([
          api.get<{ batches: BatchItem[] }>('/public/batches'),
          api.get<PublicSummary>('/public/summary'),
        ]);
        if (!active) return;
        setBatches(batchRes.data.batches);
        setSummary(sumRes.data);
      } catch (err) {
        if (!active) return;
        setError(extractErrorMessage(err, 'Gagal memuat daftar batch fermentasi.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (filter !== 'Semua' && b.status !== filter) return false;
      if (!q) return true;
      return (
        b.batchCode.toLowerCase().includes(q) ||
        b.locationName.toLowerCase().includes(q) ||
        b.containerName.toLowerCase().includes(q)
      );
    });
  }, [batches, filter, search]);

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17211B]">
              Informasi Batch Fermentasi &amp; Stok Eco-Enzyme
            </h1>
            <p className="text-sm text-[#47554B] mt-1">
              Seluruh batch menggunakan formula baku 3 bagian sampah organik : 1 bagian gula/molase :
              10 bagian air dengan masa fermentasi 90 hari kalender.
            </p>
          </div>
          <Link
            to="/pengajuan"
            className="w-full md:w-auto inline-flex items-center justify-center px-4 min-h-[44px] text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Ajukan Permintaan Stok
          </Link>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        {/* Stock Overview Strip */}
        {summary && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">
                  Stok Tersedia
                </span>
                <StatusLabel status={summary.stockStatus} />
              </div>
              <p className="mt-2 font-mono text-lg sm:text-2xl font-bold text-[#166534] tabular-nums">
                {formatNumber(summary.availableStockLiters, 2)} L
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <span className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">
                Alokasi Warga
              </span>
              <p className="mt-2 font-mono text-lg sm:text-2xl font-bold text-[#17211B] tabular-nums">
                {formatNumber(summary.totalCitizenFulfilledLiters, 2)} L
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <span className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">
                Penyaluran Area
              </span>
              <p className="mt-2 font-mono text-lg sm:text-2xl font-bold text-[#17211B] tabular-nums">
                {formatNumber(summary.totalDistributedEnvLiters, 2)} L
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <span className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">
                Total Batch
              </span>
              <p className="mt-2 font-mono text-lg sm:text-2xl font-bold text-[#17211B] tabular-nums">
                {batches.length} Batch
              </p>
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg">
            {(['Semua', 'Fermentasi', 'Siap Panen', 'Sudah Dipanen'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 min-h-[38px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  filter === tab
                    ? 'bg-white text-[#166534] shadow-xs border border-[#E2E8E1]'
                    : 'text-[#47554B] hover:text-[#17211B]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#5A6B5F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode batch atau lokasi..."
              className="w-full pl-9 pr-3 min-h-[42px] text-sm bg-white border border-[#E2E8E1] rounded-lg focus:outline-none focus:border-[#166534]"
            />
          </div>
        </div>

        {/* Mobile & Tablet Batch Cards */}
        <div className="lg:hidden">
          {loading ? (
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 text-center text-sm text-[#5A6B5F]">
              Memuat daftar batch fermentasi...
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 text-center text-sm text-[#5A6B5F]">
              Tidak ada batch yang sesuai dengan pencarian atau filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              {filtered.map((b) => (
              <div key={b.id} className="bg-white border border-[#E2E8E1] rounded-xl p-4 space-y-3 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono font-semibold text-sm text-[#17211B] tabular-nums">
                      {b.batchCode}
                    </p>
                    <p className="text-xs font-medium text-[#3F4E44]">{b.locationName}</p>
                    <p className="text-[11px] text-[#6D7F72]">{b.containerName}</p>
                  </div>
                  <StatusLabel status={b.status} />
                </div>

                <div className="p-2.5 bg-[#FAFBF9] border border-[#E2E8E1] rounded-lg grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                  <div>
                    <span className="font-sans text-[10px] text-[#6D7F72] block">Sampah</span>
                    {formatNumber(b.organicWasteKg, 1)} kg
                  </div>
                  <div>
                    <span className="font-sans text-[10px] text-[#6D7F72] block">Gula</span>
                    {formatNumber(b.molassesKg, 2)} kg
                  </div>
                  <div>
                    <span className="font-sans text-[10px] text-[#6D7F72] block">Air</span>
                    {formatNumber(b.waterLiters, 1)} L
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[#6D7F72] block">Mulai</span>
                    <span className="font-mono">{formatDateId(b.startDate)}</span>
                  </div>
                  <div>
                    <span className="text-[#6D7F72] block">Estimasi Panen</span>
                    <span className="font-mono">{formatDateId(b.estimatedHarvestDate)}</span>
                  </div>
                </div>

                {b.status === 'Sudah Dipanen' ? (
                  <p className="text-xs font-mono font-semibold text-[#166534]">
                    Panen: {formatNumber(b.harvestVolumeLiters ?? 0, 2)} L (
                    {formatDateId(b.actualHarvestDate)})
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-semibold text-[#17211B]">
                        {b.daysRemaining <= 0 ? 'Hari ke-90+ (Siap)' : `H-${b.daysRemaining} hari`}
                      </span>
                      <span className="text-[#5A6B5F]">{b.progressPercent ?? 0}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#E2E8E1] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#166534]"
                        style={{ width: `${b.progressPercent ?? 0}%` }}
                      />
                    </div>
                  </div>
                )}

                {b.notes && <p className="text-xs text-[#5A6B5F]">{b.notes}</p>}

                <div className="pt-2 border-t border-[#E2E8E1] flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#5A6B5F]">
                    {b.barcode || `ECO-${b.batchCode}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBarcodeBatch(b)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#166534] bg-[#F1F6F2] border border-[#C5D3C4] rounded-lg"
                  >
                    <Barcode className="w-3.5 h-3.5" />
                    <span>Lihat Barcode</span>
                  </button>
                </div>
              </div>
              ))}
            </div>
          )}
        </div>

        {/* Desktop Batches Table */}
        <div className="hidden lg:block bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                  <th className="py-3.5 px-4">Kode Batch</th>
                  <th className="py-3.5 px-4">Lokasi &amp; Wadah</th>
                  <th className="py-3.5 px-4 text-right">Komposisi (3 : 1 : 10)</th>
                  <th className="py-3.5 px-4">Mulai</th>
                  <th className="py-3.5 px-4">Estimasi Panen</th>
                  <th className="py-3.5 px-4">Hitung Mundur</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Barcode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E1] text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-[#5A6B5F]">
                      Memuat daftar batch fermentasi...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-[#5A6B5F]">
                      Tidak ada batch yang sesuai dengan pencarian atau filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAFBF9] align-top">
                      <td className="py-4 px-4 font-mono font-semibold text-[#17211B] tabular-nums whitespace-nowrap">
                        <div>{b.batchCode}</div>
                        {b.notes && (
                          <p className="font-sans font-normal text-xs text-[#6D7F72] mt-1 max-w-[200px] whitespace-normal">
                            {b.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-medium text-[#17211B]">{b.locationName}</div>
                        <div className="text-xs text-[#5A6B5F]">{b.containerName}</div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <div>{formatNumber(b.organicWasteKg, 1)} kg sampah</div>
                        <div className="text-[#5A6B5F]">
                          {formatNumber(b.molassesKg, 2)} kg gula · {formatNumber(b.waterLiters, 1)} L air
                        </div>
                      </td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatDateId(b.startDate)}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        <div>{formatDateId(b.estimatedHarvestDate)}</div>
                        {b.actualHarvestDate && (
                          <div className="text-[#166534] mt-0.5">
                            Aktual: {formatDateId(b.actualHarvestDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums">
                        {b.status === 'Sudah Dipanen' ? (
                          <span className="text-[#166534] font-semibold">
                            Panen: {formatNumber(b.harvestVolumeLiters ?? 0, 2)} L
                          </span>
                        ) : (
                          <div className="space-y-1.5 min-w-[120px]">
                            <div className="font-semibold text-[#17211B]">
                              {b.daysRemaining <= 0 ? 'Hari ke-90+ (Siap)' : `H-${b.daysRemaining} hari`}
                            </div>
                            <div className="w-full h-1.5 bg-[#E2E8E1] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#166534]"
                                style={{ width: `${b.progressPercent ?? 0}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <StatusLabel status={b.status} />
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setBarcodeBatch(b)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#166534] bg-[#F1F6F2] hover:bg-[#DCFCE7] border border-[#C5D3C4] rounded-md"
                        >
                          <Barcode className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {barcodeBatch && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8E1] rounded-xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8E1] pb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#17211B]">
                  Barcode Batch {barcodeBatch.batchCode}
                </h3>
                <p className="text-xs text-[#5A6B5F]">{barcodeBatch.locationName}</p>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeBatch(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#F1F6F2]"
                aria-label="Tutup modal barcode"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col items-center justify-center py-2">
              <BarcodeSvg
                value={barcodeBatch.barcode || `ECO-${barcodeBatch.batchCode}`}
                subtitle={`${barcodeBatch.containerName} · Est. Panen ${formatDateId(barcodeBatch.estimatedHarvestDate)}`}
                showDownload
              />
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
