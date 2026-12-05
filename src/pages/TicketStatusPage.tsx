import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api, extractErrorMessage, formatDateId, formatNumber } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { StatusLabel } from '../components/StatusLabel';

interface TicketLookupResponse {
  found: boolean;
  kind: 'request' | 'deposit';
  ticket: {
    ticketCode: string;
    citizenName: string;
    areaName?: string;
    requestedLiters?: number;
    purpose?: string;
    locationName?: string;
    weightKg?: number;
    wasteType?: string;
    status: string;
    operatorNote?: string;
    verificationNote?: string;
    createdAt: string;
    updatedAt: string;
  };
}

export function TicketStatusPage() {
  const [searchParams] = useSearchParams();
  const [ticketCode, setTicketCode] = useState(searchParams.get('kode') || '');
  const [whatsapp, setWhatsapp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TicketLookupResponse | null>(null);

  useEffect(() => {
    const prefill = searchParams.get('kode');
    if (prefill) setTicketCode(prefill);
  }, [searchParams]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await api.post<TicketLookupResponse>('/public/tickets/lookup', {
        ticketCode,
        whatsapp,
      });
      setResult(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal memeriksa status tiket.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17211B]">
            Cek Status Tiket Pengajuan
          </h1>
          <p className="text-sm text-[#47554B]">
            Masukkan kode tiket (contoh: <span className="font-mono">REQ-2026002</span> atau{' '}
            <span className="font-mono">STR-2026001</span>) dan nomor WhatsApp yang Anda daftarkan
            untuk verifikasi.
          </p>
        </div>

        <form
          onSubmit={handleLookup}
          className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#17211B]">Kode Tiket</label>
              <input
                type="text"
                required
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
                placeholder="REQ-2026002"
                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#17211B]">Nomor WhatsApp</label>
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="081345678902"
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Memeriksa...' : 'Cek Status Tiket'}</span>
          </button>
        </form>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        {result && (
          <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8E1]">
              <div>
                <p className="text-xs text-[#5A6B5F]">
                  {result.kind === 'request' ? 'Tiket Permintaan Eco-Enzyme' : 'Tiket Laporan Setoran Sampah'}
                </p>
                <p className="font-mono text-xl font-bold text-[#17211B] tabular-nums">
                  {result.ticket.ticketCode}
                </p>
              </div>
              <StatusLabel status={result.ticket.status} />
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5A6B5F]">Nama Warga</dt>
                <dd className="font-medium text-[#17211B] mt-0.5">{result.ticket.citizenName}</dd>
              </div>

              {result.kind === 'request' ? (
                <>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Area / RT-RW</dt>
                    <dd className="font-medium text-[#17211B] mt-0.5">{result.ticket.areaName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Volume Diminta</dt>
                    <dd className="font-mono font-semibold text-[#166534] mt-0.5 tabular-nums">
                      {formatNumber(result.ticket.requestedLiters ?? 0, 2)} Liter
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Keperluan</dt>
                    <dd className="text-[#3F4E44] mt-0.5">{result.ticket.purpose}</dd>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Pos Pengumpulan</dt>
                    <dd className="font-medium text-[#17211B] mt-0.5">{result.ticket.locationName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Berat Sampah</dt>
                    <dd className="font-mono font-semibold text-[#166534] mt-0.5 tabular-nums">
                      {formatNumber(result.ticket.weightKg ?? 0, 2)} kg
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B5F]">Jenis Sampah</dt>
                    <dd className="text-[#3F4E44] mt-0.5">{result.ticket.wasteType}</dd>
                  </div>
                </>
              )}

              <div>
                <dt className="text-xs text-[#5A6B5F]">Tanggal Pengajuan</dt>
                <dd className="font-mono text-xs text-[#3F4E44] mt-0.5">
                  {formatDateId(result.ticket.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5A6B5F]">Pembaruan Terakhir</dt>
                <dd className="font-mono text-xs text-[#3F4E44] mt-0.5">
                  {formatDateId(result.ticket.updatedAt)}
                </dd>
              </div>
            </dl>

            {(result.ticket.operatorNote || result.ticket.verificationNote) && (
              <div className="p-4 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg">
                <p className="text-xs font-semibold text-[#3F4E44]">Catatan Pengurus Lapangan</p>
                <p className="text-sm text-[#17211B] mt-1">
                  {result.ticket.operatorNote || result.ticket.verificationNote}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
