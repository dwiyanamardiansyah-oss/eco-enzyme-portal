import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, Check } from 'lucide-react';
import { api, extractErrorMessage, formatNumber } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import type { CitizenRequestItem, EnvironmentalAreaItem, LocationOrContainerItem, PublicSummary, WasteDepositItem } from '../types';

export function SubmissionPage() {
  const [mode, setMode] = useState<'request' | 'deposit'>('request');
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [locations, setLocations] = useState<LocationOrContainerItem[]>([]);
  const [areas, setAreas] = useState<EnvironmentalAreaItem[]>([]);

  // Request Form State
  const [reqName, setReqName] = useState('');
  const [reqWa, setReqWa] = useState('');
  const [reqArea, setReqArea] = useState('');
  const [reqLiters, setReqLiters] = useState('1');
  const [reqPurpose, setReqPurpose] = useState('');

  // Deposit Form State
  const [depName, setDepName] = useState('');
  const [depWa, setDepWa] = useState('');
  const [depLocationId, setDepLocationId] = useState<string>('');
  const [depWeight, setDepWeight] = useState('2');
  const [depWasteType, setDepWasteType] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdTicket, setCreatedTicket] = useState<{
    kind: 'request' | 'deposit';
    ticketCode: string;
    whatsapp: string;
    detail: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [sumRes, locRes, areaRes] = await Promise.all([
          api.get<PublicSummary>('/public/summary'),
          api.get<{ locations: LocationOrContainerItem[] }>('/public/locations'),
          api.get<{ areas: EnvironmentalAreaItem[] }>('/public/areas'),
        ]);
        if (!active) return;
        setSummary(sumRes.data);
        setLocations(locRes.data.locations);
        setAreas(areaRes.data.areas);
        if (locRes.data.locations.length > 0) {
          setDepLocationId(String(locRes.data.locations[0].id));
        }
      } catch {
        // Handled on submit if needed
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ request: CitizenRequestItem }>('/public/requests', {
        citizenName: reqName,
        whatsapp: reqWa,
        areaName: reqArea,
        requestedLiters: Number(reqLiters),
        purpose: reqPurpose,
      });
      setCreatedTicket({
        kind: 'request',
        ticketCode: res.data.request.ticketCode,
        whatsapp: res.data.request.whatsapp,
        detail: `Permintaan ${res.data.request.requestedLiters} liter atas nama ${res.data.request.citizenName}`,
      });
      setReqName('');
      setReqWa('');
      setReqArea('');
      setReqLiters('1');
      setReqPurpose('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ deposit: WasteDepositItem }>('/public/deposits', {
        citizenName: depName,
        whatsapp: depWa,
        locationId: Number(depLocationId),
        weightKg: Number(depWeight),
        wasteType: depWasteType,
      });
      setCreatedTicket({
        kind: 'deposit',
        ticketCode: res.data.deposit.ticketCode,
        whatsapp: res.data.deposit.whatsapp,
        detail: `Setoran ${res.data.deposit.weightKg} kg sampah organik (${res.data.deposit.wasteType})`,
      });
      setDepName('');
      setDepWa('');
      setDepWeight('2');
      setDepWasteType('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17211B]">
            Layanan Pengajuan Warga
          </h1>
          <p className="text-sm text-[#47554B]">
            Tidak perlu membuat akun. Setelah mengirim formulir, Anda akan mendapatkan kode tiket
            unik untuk memantau proses melalui halaman Cek Tiket.
          </p>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F6F2] border border-[#E2E8E1] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('request');
              setError('');
              setCreatedTicket(null);
            }}
            className={`min-h-[44px] py-2 px-2 sm:px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              mode === 'request'
                ? 'bg-white text-[#166534] border border-[#E2E8E1]'
                : 'text-[#47554B] hover:text-[#17211B]'
            }`}
          >
            Permintaan Eco-Enzyme
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('deposit');
              setError('');
              setCreatedTicket(null);
            }}
            className={`min-h-[44px] py-2 px-2 sm:px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              mode === 'deposit'
                ? 'bg-white text-[#166534] border border-[#E2E8E1]'
                : 'text-[#47554B] hover:text-[#17211B]'
            }`}
          >
            Laporan Setoran Sampah
          </button>
        </div>

        {createdTicket && (
          <div className="bg-[#F1F6F2] border border-[#166534]/30 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#166534] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#17211B]">
                  Pengajuan Berhasil Tercatat
                </h2>
                <p className="text-sm text-[#3F4E44]">{createdTicket.detail}</p>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8E1] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#5A6B5F]">Kode Tiket Anda (Simpan untuk pelacakan)</p>
                <p className="font-mono text-xl font-bold text-[#166534] tabular-nums mt-0.5">
                  {createdTicket.ticketCode}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(createdTicket.ticketCode)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] text-xs font-semibold border border-[#E2E8E1] rounded-lg hover:bg-[#FAFBF9]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Tersalin' : 'Salin Kode'}</span>
                </button>
                <Link
                  to={`/cek-tiket?kode=${encodeURIComponent(createdTicket.ticketCode)}`}
                  className="inline-flex items-center justify-center px-3.5 min-h-[40px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                >
                  Cek Status Sekarang
                </Link>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        {mode === 'request' ? (
          <form
            onSubmit={handleRequestSubmit}
            className="bg-white border border-[#E2E8E1] rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E8E1]">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#17211B]">
                  Form Permintaan Eco-Enzyme Warga
                </h2>
                <p className="text-xs text-[#5A6B5F]">
                  Permintaan tidak dapat melebihi stok cairan yang tersedia saat ini.
                </p>
              </div>
              {summary && (
                <div className="text-xs font-mono font-semibold text-[#166534] tabular-nums">
                  Stok saat ini: {formatNumber(summary.availableStockLiters, 2)} L
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Nama Lengkap Warga</label>
                <input
                  type="text"
                  required
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="Contoh: Ibu Sari Wulandari"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Nomor WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={reqWa}
                  onChange={(e) => setReqWa(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Area / RT-RW</label>
                <input
                  type="text"
                  required
                  list="area-suggestions"
                  value={reqArea}
                  onChange={(e) => setReqArea(e.target.value)}
                  placeholder="Contoh: RT 03 / RW 01"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
                <datalist id="area-suggestions">
                  {areas.map((a) => (
                    <option key={a.id} value={a.name} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">
                  Jumlah Permintaan (Liter)
                </label>
                <input
                  type="number"
                  required
                  min="0.25"
                  step="0.25"
                  value={reqLiters}
                  onChange={(e) => setReqLiters(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#17211B]">Keperluan Penggunaan</label>
              <textarea
                required
                rows={3}
                value={reqPurpose}
                onChange={(e) => setReqPurpose(e.target.value)}
                placeholder="Contoh: Pembersih alami rumah tangga dan perawatan tanaman pekarangan"
                className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? 'Mengirim Pengajuan...' : 'Kirim Permintaan Eco-Enzyme'}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleDepositSubmit}
            className="bg-white border border-[#E2E8E1] rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div className="pb-4 border-b border-[#E2E8E1]">
              <h2 className="font-display text-lg font-semibold text-[#17211B]">
                Form Laporan Setoran Sampah Organik
              </h2>
              <p className="text-xs text-[#5A6B5F] mt-1">
                Setoran akan diverifikasi oleh operator pos. Sampah terverifikasi dicatat sebagai
                bahan baku batch fermentasi berikutnya.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Nama Penyetor</label>
                <input
                  type="text"
                  required
                  value={depName}
                  onChange={(e) => setDepName(e.target.value)}
                  placeholder="Contoh: Bapak Ahmad Fauzi"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Nomor WhatsApp</label>
                <input
                  type="tel"
                  required
                  value={depWa}
                  onChange={(e) => setDepWa(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Lokasi Pos Setoran</label>
                <select
                  required
                  value={depLocationId}
                  onChange={(e) => setDepLocationId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">
                  Perkiraan Berat Sampah (kg)
                </label>
                <input
                  type="number"
                  required
                  min="0.1"
                  step="0.1"
                  value={depWeight}
                  onChange={(e) => setDepWeight(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#17211B]">
                Jenis Sampah Organik yang Disetor
              </label>
              <input
                type="text"
                required
                value={depWasteType}
                onChange={(e) => setDepWasteType(e.target.value)}
                placeholder="Contoh: Kulit jeruk, kulit nanas, dan potongan daun bayam mentah"
                className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? 'Mengirim Laporan...' : 'Kirim Laporan Setoran'}
            </button>
          </form>
        )}
      </div>
    </PublicLayout>
  );
}
