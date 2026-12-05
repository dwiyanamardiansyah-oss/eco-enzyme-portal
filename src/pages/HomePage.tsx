import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Leaf, Calculator, TicketCheck } from 'lucide-react';
import { api, extractErrorMessage, formatDateId, formatNumber } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { StatusLabel } from '../components/StatusLabel';
import { ProductionChart } from '../components/ProductionChart';
import type { BatchItem, PublicSummary } from '../types';

const HERO_IMG = '/src/assets/images/hero_ecoenzyme_community_1796443400826.jpg';

export function HomePage() {
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const [sumRes, batchRes] = await Promise.all([
          api.get<PublicSummary>('/public/summary'),
          api.get<{ batches: BatchItem[] }>('/public/batches'),
        ]);
        if (!active) return;
        setSummary(sumRes.data);
        setBatches(batchRes.data.batches.slice(0, 4));
      } catch (err) {
        if (!active) return;
        setError(extractErrorMessage(err, 'Gagal memuat ringkasan data publik.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      {/* Hero Split Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#166534] tracking-wide">
                Transparansi Pengelolaan Lingkungan Warga
              </p>
              <h1
                className="font-display font-bold text-[#17211B] tracking-tight leading-[1.12]"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
              >
                Kelola sampah organik menjadi eco-enzyme yang terukur dan terbuka.
              </h1>
              <p className="text-base text-[#47554B] leading-relaxed max-w-xl">
                Pantau langsung jumlah sampah organik yang diolah, jadwal panen 90 hari setiap
                batch fermentasi, ketersediaan stok cairan, serta ajukan permintaan atau setoran
                sampah tanpa perlu login.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 pt-2">
              <Link
                to="/pengajuan"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[46px] text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Ajukan Permintaan / Setoran</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                to="/batch"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 min-h-[46px] text-sm font-semibold text-[#166534] hover:text-[#14532D] border border-[#C5D3C4] bg-white rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Lihat Jadwal Panen</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-72 sm:h-88 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-[#E2E8E1] bg-[#F1F6F2]">
              {!imgError ? (
                <img
                  src={HERO_IMG}
                  alt="Kegiatan pengolahan eco-enzyme bersama warga di pos lingkungan"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F1F6F2] to-[#DCFCE7]">
                  <Leaf className="w-12 h-12 text-[#166534] mb-3" />
                  <p className="font-display font-semibold text-[#17211B]">
                    Pos Fermentasi Eco-Enzyme Warga
                  </p>
                  <p className="text-xs text-[#47554B] mt-1">
                    Rasio Baku 3 : 1 : 10 · Fermentasi 90 Hari
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 5-Column KPI Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
            <p className="text-xs font-medium text-[#5A6B5F]">Total Sampah Diolah</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#17211B] tabular-nums">
              {loading ? '...' : `${formatNumber(summary?.totalProcessedWasteKg ?? 0, 1)} kg`}
            </p>
            <p className="mt-1 text-xs text-[#5A6B5F]">
              Setoran terverifikasi: {formatNumber(summary?.totalVerifiedDepositsKg ?? 0, 1)} kg
            </p>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
            <p className="text-xs font-medium text-[#5A6B5F]">Total Produksi Panen</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#17211B] tabular-nums">
              {loading ? '...' : `${formatNumber(summary?.totalProducedLiters ?? 0, 2)} L`}
            </p>
            <p className="mt-1 text-xs text-[#5A6B5F]">
              Dari {summary?.harvestedCount ?? 0} batch selesai panen
            </p>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#5A6B5F]">Stok Tersedia</p>
              {summary && <StatusLabel status={summary.stockStatus} />}
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
              {loading ? '...' : `${formatNumber(summary?.availableStockLiters ?? 0, 2)} L`}
            </p>
            <p className="mt-1 text-xs text-[#5A6B5F]">Siap disalurkan ke warga &amp; lingkungan</p>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
            <p className="text-xs font-medium text-[#5A6B5F]">Batch Fermentasi Aktif</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#17211B] tabular-nums">
              {loading ? '...' : summary?.activeFermentingCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#5A6B5F]">Proses anaerob 90 hari berjalan</p>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
            <p className="text-xs font-medium text-[#5A6B5F]">Batch Siap Panen</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
              {loading ? '...' : summary?.readyToHarvestCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#5A6B5F]">Menunggu penyaringan oleh operator</p>
          </div>
        </div>
      </section>

      {/* Production Chart & Transparency Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8E1] pb-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#17211B]">
                Grafik Produksi &amp; Pengolahan Sampah per Batch
              </h2>
              <p className="text-sm text-[#47554B] mt-1">
                Perbandingan berat sampah organik masuk, estimasi hasil cairan, dan realisasi panen.
              </p>
            </div>
            <Link
              to="/batch"
              className="text-sm font-semibold text-[#166534] hover:underline whitespace-nowrap shrink-0"
            >
              Lihat semua batch &rarr;
            </Link>
          </div>

          {summary ? (
            <ProductionChart data={summary.batchChart} />
          ) : (
            <div className="py-12 text-center text-sm text-[#5A6B5F]">Memuat grafik produksi...</div>
          )}
        </div>
      </section>

      {/* Active Batch Table Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#17211B]">
              Pemantauan Batch Fermentasi Terbaru
            </h2>
            <p className="text-sm text-[#47554B] mt-1">
              Estimasi tanggal panen dihitung otomatis 90 hari kalender sejak tanggal mulai.
            </p>
          </div>
          <Link
            to="/batch"
            className="text-sm font-semibold text-[#166534] hover:underline whitespace-nowrap"
          >
            Buka daftar lengkap &rarr;
          </Link>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden space-y-3">
          {batches.map((b) => (
            <div key={b.id} className="bg-white border border-[#E2E8E1] rounded-xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-semibold text-sm text-[#17211B] tabular-nums">
                    {b.batchCode}
                  </p>
                  <p className="text-xs text-[#47554B]">{b.locationName}</p>
                </div>
                <StatusLabel status={b.status} />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E2E8E1] text-xs">
                <div>
                  <span className="text-[#6D7F72] block">Sampah Diolah</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatNumber(b.organicWasteKg, 1)} kg
                  </span>
                </div>
                <div>
                  <span className="text-[#6D7F72] block">Estimasi Panen</span>
                  <span className="font-mono tabular-nums">
                    {formatDateId(b.estimatedHarvestDate)}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-[#6D7F72] block">Hitung Mundur / Hasil</span>
                  <span className="font-mono font-medium text-[#166534] tabular-nums">
                    {b.status === 'Sudah Dipanen'
                      ? `Dipanen (${formatNumber(b.harvestVolumeLiters ?? 0, 1)} L)`
                      : b.daysRemaining <= 0
                        ? 'Sudah jatuh tempo (Siap Panen)'
                        : `${b.daysRemaining} hari lagi`}
                  </span>
                </div>
              </div>
            </div>
          ))}
          {!loading && batches.length === 0 && (
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 text-center text-sm text-[#5A6B5F]">
              Belum ada batch fermentasi yang tercatat.
            </div>
          )}
        </div>

        {/* Tablet & Desktop Table View */}
        <div className="hidden md:block bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                  <th className="py-3.5 px-4">Kode Batch</th>
                  <th className="py-3.5 px-4">Lokasi Fermentasi</th>
                  <th className="py-3.5 px-4 text-right">Sampah (kg)</th>
                  <th className="py-3.5 px-4">Tanggal Mulai</th>
                  <th className="py-3.5 px-4">Estimasi Panen</th>
                  <th className="py-3.5 px-4 text-right">Hitung Mundur</th>
                  <th className="py-3.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E1] text-sm">
                {batches.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#17211B] tabular-nums whitespace-nowrap">
                      {b.batchCode}
                    </td>
                    <td className="py-3.5 px-4 text-[#3F4E44]">
                      <div>{b.locationName}</div>
                      <div className="text-xs text-[#6D7F72]">{b.containerName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {formatNumber(b.organicWasteKg, 1)} kg
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatDateId(b.startDate)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatDateId(b.estimatedHarvestDate)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {b.status === 'Sudah Dipanen'
                        ? `Dipanen (${formatNumber(b.harvestVolumeLiters ?? 0, 1)} L)`
                        : b.daysRemaining <= 0
                          ? 'Sudah jatuh tempo'
                          : `${b.daysRemaining} hari lagi`}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusLabel status={b.status} />
                    </td>
                  </tr>
                ))}
                {!loading && batches.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-[#5A6B5F]">
                      Belum ada batch fermentasi yang tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Citizen Actions Trio (Unboxed Hairline Grid) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            to="/edukasi"
            className="group p-6 bg-white border border-[#E2E8E1] hover:border-[#166534] rounded-xl transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <Calculator className="w-6 h-6 text-[#166534]" />
              <h3 className="font-display text-lg font-semibold text-[#17211B] group-hover:text-[#166534]">
                Kalkulator Rasio 3 : 1 : 10
              </h3>
              <p className="text-sm text-[#47554B]">
                Hitung takaran gula/molase dan air secara otomatis sesuai berat sampah organik Anda,
                lengkap dengan panduan pemilahan bahan.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#166534]">Buka Kalkulator &amp; Edukasi &rarr;</span>
          </Link>

          <Link
            to="/pengajuan"
            className="group p-6 bg-white border border-[#E2E8E1] hover:border-[#166534] rounded-xl transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <Leaf className="w-6 h-6 text-[#166534]" />
              <h3 className="font-display text-lg font-semibold text-[#17211B] group-hover:text-[#166534]">
                Permintaan &amp; Setoran Sampah
              </h3>
              <p className="text-sm text-[#47554B]">
                Ajukan permintaan eco-enzyme gratis untuk rumah tangga atau laporkan setoran sampah
                organik ke pos lingkungan terdekat.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#166534]">Isi Form Pengajuan &rarr;</span>
          </Link>

          <Link
            to="/cek-tiket"
            className="group p-6 bg-white border border-[#E2E8E1] hover:border-[#166534] rounded-xl transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <TicketCheck className="w-6 h-6 text-[#166534]" />
              <h3 className="font-display text-lg font-semibold text-[#17211B] group-hover:text-[#166534]">
                Cek Status Tiket Pengajuan
              </h3>
              <p className="text-sm text-[#47554B]">
                Masukkan kode tiket dan nomor WhatsApp Anda untuk memantau persetujuan permintaan
                atau verifikasi setoran sampah.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#166534]">Lacak Status Tiket &rarr;</span>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
