import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Leaf,
  Calculator,
  Clock,
  Calendar,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Plus,
  Barcode,
  Trash2,
  X,
  Wrench,
  Upload,
  Pencil,
  Image as ImageIcon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api, extractErrorMessage, formatDateId, formatNumber } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PublicLayout } from '../components/PublicLayout';
import { StatusLabel } from '../components/StatusLabel';
import { ProductionChart } from '../components/ProductionChart';
import { BarcodeSvg } from '../components/BarcodeSvg';
import type { BatchItem, LocationOrContainerItem, PublicSummary } from '../types';

const HERO_IMG = '/src/assets/images/hero_ecoenzyme_community_1796443400826.jpg';
const JAR_IMG = '/src/assets/images/edu_fermentation_process_1796443400856.jpg';

function getCountdownParts(targetIsoDate: string, nowMs: number) {
  const [y, m, d] = targetIsoDate.split('-').map(Number);
  // Target harvest at 09:00 local time on the estimated harvest date
  const targetMs = new Date(y, (m || 1) - 1, d || 1, 9, 0, 0).getTime();
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { ready: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { ready: false, days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatMonthYearId(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 'Arsip';
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

interface CustomToolItemLocal {
  id: number;
  name: string;
  category: string;
  capacityOrSpec: string;
  description: string;
  imageDataUrl: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

const TOOL_CATEGORY_OPTIONS = [
  'Wadah Fermentasi',
  'Alat Saring & Panen',
  'Alat Cacah Bahan',
  'Alat Ukur & pH',
  'Botol Penyimpanan',
  'Lainnya',
];

async function compressImageFileToDataUrl(file: File, maxDim = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function CustomToolsSection() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tools, setTools] = useState<CustomToolItemLocal[]>([]);
  const [loading, setLoading] = useState(true);

  const [showToolForm, setShowToolForm] = useState(false);
  const [editingToolId, setEditingToolId] = useState<number | null>(null);
  const [toolName, setToolName] = useState('');
  const [toolCategory, setToolCategory] = useState('Wadah Fermentasi');
  const [toolSpec, setToolSpec] = useState('');
  const [toolAuthor, setToolAuthor] = useState('');
  const [toolDesc, setToolDesc] = useState('');
  const [toolImage, setToolImage] = useState('');
  const [toolBusy, setToolBusy] = useState(false);
  const [toolFeedback, setToolFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const res = await api.get<{ tools: CustomToolItemLocal[] }>('/public/education/tools');
        if (!active) return;
        setTools(res.data.tools);
      } catch (err) {
        if (!active) return;
        setToolFeedback({
          type: 'err',
          text: extractErrorMessage(err, 'Gagal memuat daftar alat eco-enzyme.'),
        });
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const resetToolForm = () => {
    setEditingToolId(null);
    setToolName('');
    setToolCategory('Wadah Fermentasi');
    setToolSpec('');
    setToolAuthor('');
    setToolDesc('');
    setToolImage('');
  };

  const openCreateToolForm = () => {
    resetToolForm();
    setToolFeedback(null);
    setShowToolForm(true);
  };

  const openEditToolForm = (tool: CustomToolItemLocal) => {
    setEditingToolId(tool.id);
    setToolName(tool.name);
    setToolCategory(tool.category);
    setToolSpec(tool.capacityOrSpec);
    setToolAuthor(tool.authorName);
    setToolDesc(tool.description);
    setToolImage(tool.imageDataUrl);
    setToolFeedback(null);
    setShowToolForm(true);
  };

  const handleToolPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setToolImage(compressed);
      setToolFeedback(null);
    } catch (err) {
      setToolFeedback({
        type: 'err',
        text: extractErrorMessage(err, 'Gagal memproses foto alat.'),
      });
    }
  };

  const handleSaveTool = async (e: React.FormEvent) => {
    e.preventDefault();
    setToolBusy(true);
    setToolFeedback(null);
    try {
      const payload = {
        name: toolName,
        category: toolCategory,
        capacityOrSpec: toolSpec,
        authorName: toolAuthor || 'Versi Sendiri',
        description: toolDesc,
        imageDataUrl: toolImage,
      };
      if (editingToolId !== null) {
        const res = await api.patch<{ tool: CustomToolItemLocal }>(
          `/public/education/tools/${editingToolId}`,
          payload
        );
        setTools((prev) => prev.map((t) => (t.id === editingToolId ? res.data.tool : t)));
        setToolFeedback({
          type: 'ok',
          text: `Informasi alat "${res.data.tool.name}" berhasil diperbarui.`,
        });
      } else {
        const res = await api.post<{ tool: CustomToolItemLocal }>('/public/education/tools', payload);
        setTools((prev) => [res.data.tool, ...prev]);
        setToolFeedback({
          type: 'ok',
          text: `Foto dan informasi alat "${res.data.tool.name}" berhasil ditambahkan.`,
        });
      }
      resetToolForm();
      setShowToolForm(false);
    } catch (err) {
      setToolFeedback({
        type: 'err',
        text: extractErrorMessage(err, 'Gagal menyimpan data alat eco-enzyme.'),
      });
    } finally {
      setToolBusy(false);
    }
  };

  const handleDeleteTool = async (tool: CustomToolItemLocal) => {
    setToolBusy(true);
    setToolFeedback(null);
    try {
      await api.delete(`/public/education/tools/${tool.id}`);
      setTools((prev) => prev.filter((t) => t.id !== tool.id));
      setToolFeedback({
        type: 'ok',
        text: `Alat "${tool.name}" berhasil dihapus.`,
      });
    } catch (err) {
      setToolFeedback({
        type: 'err',
        text: extractErrorMessage(err, 'Gagal menghapus data alat.'),
      });
    } finally {
      setToolBusy(false);
    }
  };

  return (
    <section id="alat-ecoenzyme" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#166534]">
            <Wrench className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-xl font-semibold text-[#17211B]">
              Foto &amp; Informasi Alat Eco-Enzyme Versi Sendiri
            </h2>
          </div>
          <p className="text-sm text-[#47554B]">
            Dokumentasi foto dan penjelasan lengkap alat pembuatan serta penyaringan eco-enzyme
            yang dapat dilihat oleh seluruh warga.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => (showToolForm ? setShowToolForm(false) : openCreateToolForm())}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {showToolForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showToolForm ? 'Tutup Form Alat' : 'Tambah Foto & Info Alat'}</span>
          </button>
        )}
      </div>

      {toolFeedback && (
        <div
          className={`p-4 rounded-lg border text-sm flex items-center justify-between gap-4 ${
            toolFeedback.type === 'ok'
              ? 'bg-[#F1F6F2] border-[#166534]/30 text-[#166534]'
              : 'bg-red-50 border-red-200 text-[#B91C1C]'
          }`}
        >
          <span>{toolFeedback.text}</span>
          <button type="button" onClick={() => setToolFeedback(null)} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isAdmin && showToolForm && (
        <form
          onSubmit={handleSaveTool}
          className="bg-white border border-[#E2E8E1] rounded-xl p-4 sm:p-6 lg:p-8 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2E8E1] pb-4 gap-2">
            <h3 className="font-display text-base sm:text-lg font-semibold text-[#17211B]">
              {editingToolId !== null
                ? 'Edit Foto & Informasi Alat Eco-Enzyme'
                : 'Tambah Foto & Informasi Alat Eco-Enzyme'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowToolForm(false);
                resetToolForm();
              }}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#F1F6F2]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-start">
            <div className="md:col-span-5 space-y-3">
              <label className="block text-sm font-medium text-[#17211B]">
                Foto Alat Eco-Enzyme
              </label>
              <div className="border-2 border-dashed border-[#C5D3C4] rounded-xl bg-[#FAFBF9] overflow-hidden">
                {toolImage ? (
                  <div className="relative">
                    <img
                      src={toolImage}
                      alt="Pratinjau foto alat eco-enzyme"
                      className="w-full h-52 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setToolImage('')}
                      className="absolute top-2 right-2 px-2.5 py-1 text-xs font-semibold bg-white/95 text-[#B91C1C] border border-red-200 rounded-md shadow-xs"
                    >
                      Hapus Foto
                    </button>
                  </div>
                ) : (
                  <div className="h-52 flex flex-col items-center justify-center p-4 text-center text-[#5A6B5F]">
                    <ImageIcon className="w-9 h-9 text-[#166534]/60 mb-2" />
                    <p className="text-xs font-medium text-[#3F4E44]">
                      Belum ada foto alat dipilih
                    </p>
                    <p className="text-[11px] mt-0.5">
                      Unggah foto dari galeri/kamera atau tempel URL gambar
                    </p>
                  </div>
                )}
              </div>

              <label className="w-full cursor-pointer inline-flex items-center justify-center gap-2 px-3.5 min-h-[40px] text-xs font-semibold text-[#166534] bg-[#F1F6F2] hover:bg-[#DCFCE7] border border-[#C5D3C4] rounded-lg transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih Foto dari Perangkat</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleToolPhotoUpload}
                  className="sr-only"
                />
              </label>

              <input
                type="url"
                value={toolImage.startsWith('data:') ? '' : toolImage}
                onChange={(e) => setToolImage(e.target.value)}
                placeholder="Atau tempel URL foto (https://...)"
                className="w-full px-3 py-2 text-xs border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
              />
            </div>

            <div className="md:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-[#17211B]">Nama Alat</label>
                  <input
                    type="text"
                    required
                    value={toolName}
                    onChange={(e) => setToolName(e.target.value)}
                    placeholder="Contoh: Drum Fermentasi Katup Airlock"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-[#17211B]">Kategori Alat</label>
                  <select
                    value={toolCategory}
                    onChange={(e) => setToolCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                  >
                    {TOOL_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-[#17211B]">
                    Spesifikasi / Kapasitas
                  </label>
                  <input
                    type="text"
                    value={toolSpec}
                    onChange={(e) => setToolSpec(e.target.value)}
                    placeholder="Contoh: 60 Liter · HDPE + Selang Silicon"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-[#17211B]">
                    Pembuat / Versi
                  </label>
                  <input
                    type="text"
                    value={toolAuthor}
                    onChange={(e) => setToolAuthor(e.target.value)}
                    placeholder="Contoh: Versi Saya / Pos RT 02"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">
                  Penjelasan &amp; Cara Penggunaan Alat
                </label>
                <textarea
                  required
                  rows={4}
                  value={toolDesc}
                  onChange={(e) => setToolDesc(e.target.value)}
                  placeholder="Jelaskan bahan alat, cara merakit, fungsi, dan tips perawatan alat versi Anda..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowToolForm(false);
                    resetToolForm();
                  }}
                  className="px-4 min-h-[42px] text-xs font-semibold border border-[#E2E8E1] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={toolBusy}
                  className="px-5 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg"
                >
                  {toolBusy
                    ? 'Menyimpan...'
                    : editingToolId !== null
                      ? 'Simpan Perubahan Alat'
                      : 'Simpan Foto & Info Alat'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white border border-[#E2E8E1] rounded-xl p-8 text-center text-sm text-[#5A6B5F]">
          Memuat daftar alat eco-enzyme...
        </div>
      ) : tools.length === 0 ? (
        <div className="bg-white border border-dashed border-[#C5D3C4] rounded-xl p-8 text-center space-y-3">
          <Wrench className="w-8 h-8 text-[#166534]/70 mx-auto" />
          <div className="space-y-1">
            <p className="font-display font-semibold text-base text-[#17211B]">
              Belum Ada Foto &amp; Penjelasan Alat Eco-Enzyme
            </p>
            <p className="text-xs text-[#5A6B5F] max-w-md mx-auto">
              {isAdmin
                ? 'Klik tombol "Tambah Foto & Info Alat" untuk mengunggah foto serta penjelasan alat eco-enzyme versi Anda.'
                : 'Belum ada dokumentasi foto dan informasi alat eco-enzyme yang ditambahkan oleh Admin Utama.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {tools.map((tool) => (
            <article
              key={tool.id}
              className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="h-44 sm:h-48 lg:h-52 bg-[#F1F6F2] border-b border-[#E2E8E1]">
                  {tool.imageDataUrl ? (
                    <img
                      src={tool.imageDataUrl}
                      alt={tool.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#5A6B5F] p-4">
                      <Wrench className="w-9 h-9 text-[#166534]/60 mb-1.5" />
                      <span className="text-xs">Tanpa Foto</span>
                    </div>
                  )}
                </div>
                <div className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6B5F]">
                    <span className="font-semibold text-[#166534]">{tool.category}</span>
                    {tool.capacityOrSpec && (
                      <>
                        <span aria-hidden="true">&middot;</span>
                        <span>{tool.capacityOrSpec}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#17211B]">
                    {tool.name}
                  </h3>
                  <p className="text-sm text-[#47554B] whitespace-pre-line leading-relaxed">
                    {tool.description}
                  </p>
                </div>
              </div>
              <div className="px-5 py-3 bg-[#FAFBF9] border-t border-[#E2E8E1] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#5A6B5F] truncate">
                  {tool.authorName} · {formatDateId(tool.updatedAt)}
                </span>
                {isAdmin && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={toolBusy}
                      onClick={() => openEditToolForm(tool)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#3F4E44] border border-[#E2E8E1] bg-white hover:bg-[#F1F6F2] rounded-md"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={toolBusy}
                      onClick={() => handleDeleteTool(tool)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] border border-red-200 bg-white hover:bg-red-50 rounded-md"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const isOperator = user?.role === 'operator';

  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [allBatches, setAllBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);

  // Live 1-second clock for animated countdown
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [reminderEnabled, setReminderEnabled] = useState(true);

  // Accordion & Barcode modal
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [barcodeModalBatch, setBarcodeModalBatch] = useState<BatchItem | null>(null);

  // Operator-only ("akun admin biasa") Add Eco-Enzyme modal on main page
  const [showAddModal, setShowAddModal] = useState(false);
  const [locations, setLocations] = useState<LocationOrContainerItem[]>([]);
  const [containers, setContainers] = useState<LocationOrContainerItem[]>([]);
  const [newLocationId, setNewLocationId] = useState('');
  const [newContainerId, setNewContainerId] = useState('');
  const [newWasteKg, setNewWasteKg] = useState('3');
  const [newStartDate, setNewStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [newNotes, setNewNotes] = useState('');
  const [savingBatch, setSavingBatch] = useState(false);
  const [opFeedback, setOpFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadPublicData = useCallback(async () => {
    try {
      setLoading(true);
      const [sumRes, batchRes] = await Promise.all([
        api.get<PublicSummary>('/public/summary'),
        api.get<{ batches: BatchItem[] }>('/public/batches'),
      ]);
      setSummary(sumRes.data);
      setAllBatches(batchRes.data.batches);
      // Expand first batch in archive by default so user sees details immediately
      if (batchRes.data.batches.length > 0) {
        setExpandedIds((prev) =>
          Object.keys(prev).length === 0 ? { [batchRes.data.batches[0].id]: true } : prev
        );
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal memuat ringkasan data publik.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  // Load operator metadata for "+ Tambah Eco-enzyme" when logged in as operator
  useEffect(() => {
    if (!isOperator) return;
    let active = true;
    async function loadMeta() {
      try {
        const res = await api.get<{
          locations: LocationOrContainerItem[];
          containers: LocationOrContainerItem[];
        }>('/operator/meta');
        if (!active) return;
        setLocations(res.data.locations);
        setContainers(res.data.containers);
        if (res.data.locations.length > 0) {
          setNewLocationId((prev) => prev || String(res.data.locations[0].id));
        }
        if (res.data.containers.length > 0) {
          setNewContainerId((prev) => prev || String(res.data.containers[0].id));
        }
      } catch {
        // Handled if modal submitted
      }
    }
    loadMeta();
    return () => {
      active = false;
    };
  }, [isOperator]);

  // Top 3 batches for Countdown card (prioritize Siap Panen & Fermentasi sorted by closest harvest date)
  const countdownBatches = useMemo(() => {
    const active = allBatches
      .filter((b) => b.status !== 'Sudah Dipanen')
      .slice()
      .sort((a, b) => a.estimatedHarvestDate.localeCompare(b.estimatedHarvestDate));
    if (active.length >= 3) return active.slice(0, 3);
    const harvested = allBatches.filter((b) => b.status === 'Sudah Dipanen');
    return [...active, ...harvested].slice(0, 3);
  }, [allBatches]);

  const readyOrSoonCount = useMemo(
    () =>
      allBatches.filter(
        (b) => b.status === 'Siap Panen' || (b.status === 'Fermentasi' && b.daysRemaining <= 7)
      ).length,
    [allBatches]
  );

  // Group all batches by month/year for "Arsip Fermentasi"
  const groupedArchive = useMemo(() => {
    const groups = new Map<string, { label: string; items: BatchItem[] }>();
    const sorted = allBatches
      .slice()
      .sort((a, b) => b.startDate.localeCompare(a.startDate) || b.id - a.id);

    for (const batch of sorted) {
      const key = batch.startDate.slice(0, 7);
      const label = formatMonthYearId(batch.startDate);
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(batch);
      } else {
        groups.set(key, { label, items: [batch] });
      }
    }
    return Array.from(groups.entries()).map(([key, val]) => ({ key, ...val }));
  }, [allBatches]);

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOperatorCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBatch(true);
    setOpFeedback(null);
    try {
      const res = await api.post<{ batch: BatchItem }>('/operator/batches', {
        locationId: Number(newLocationId),
        containerId: Number(newContainerId),
        organicWasteKg: Number(newWasteKg),
        startDate: newStartDate,
        notes: newNotes,
      });
      setShowAddModal(false);
      setNewNotes('');
      await loadPublicData();
      setExpandedIds((prev) => ({ ...prev, [res.data.batch.id]: true }));
      setBarcodeModalBatch(res.data.batch);
      setOpFeedback({
        type: 'ok',
        text: `Eco-enzyme ${res.data.batch.batchCode} & barcode otomatis (${res.data.batch.barcode}) berhasil ditambahkan!`,
      });
    } catch (err) {
      setOpFeedback({
        type: 'err',
        text: extractErrorMessage(err, 'Gagal menambahkan eco-enzyme baru.'),
      });
    } finally {
      setSavingBatch(false);
    }
  };

  const handleDeleteBatch = async (batch: BatchItem) => {
    setOpFeedback(null);
    try {
      await api.delete(`/operator/batches/${batch.id}`);
      await loadPublicData();
      setOpFeedback({
        type: 'ok',
        text: `Catatan batch ${batch.batchCode} berhasil dihapus.`,
      });
    } catch (err) {
      setOpFeedback({
        type: 'err',
        text: extractErrorMessage(err, 'Gagal menghapus catatan batch.'),
      });
    }
  };

  const previewWaste = Math.max(0, Number(newWasteKg) || 0);
  const previewMolasses = (previewWaste / 3).toFixed(2);
  const previewWater = ((previewWaste / 3) * 10).toFixed(2);
  const previewHarvestDate = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newStartDate)) return '-';
    const [y, m, d] = newStartDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + 90);
    return formatDateId(dt.toISOString().slice(0, 10));
  }, [newStartDate]);

  return (
    <PublicLayout>
      <div className={isOperator ? 'pb-24' : ''}>
        {/* Operator feedback banner when logged in as operator */}
        {isOperator && opFeedback && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <div
              className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-4 ${
                opFeedback.type === 'ok'
                  ? 'bg-[#F1F6F2] border-[#166534]/30 text-[#166534]'
                  : 'bg-red-50 border-red-200 text-[#B91C1C]'
              }`}
            >
              <span>{opFeedback.text}</span>
              <button type="button" onClick={() => setOpFeedback(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Animated Countdown Card (Flagship Main Dashboard Widget) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-6 sm:pb-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="bg-[#161D15] text-white rounded-2xl p-4 sm:p-6 lg:p-7 border border-[#2C372A] shadow-sm space-y-5 sm:space-y-6"
          >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <motion.div
                    animate={{ rotate: [0, 12, -8, 0] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-8 h-8 rounded-full bg-[#243022] border border-[#3B4E37] flex items-center justify-center shrink-0"
                  >
                    <Clock className="w-4 h-4 text-[#A3E635]" />
                  </motion.div>
                  <h2 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[#A3E635]">
                    Countdown
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#B8C4B4]">
                  Eco-enzyme yang akan segera selesai masa fermentasi 90 hari
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
                {isOperator && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpFeedback(null);
                      setShowAddModal(true);
                    }}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] text-xs font-bold text-[#161D15] bg-[#A3E635] hover:bg-[#bef264] rounded-full transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Eco-enzyme</span>
                  </button>
                )}
                <Link
                  to="/batch"
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-3.5 min-h-[38px] text-xs font-medium text-[#E8EFE6] bg-[#252E23] hover:bg-[#2F3B2D] border border-[#354232] rounded-full transition-colors whitespace-nowrap"
                >
                  <span>Lihat semua</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Countdown Batch Cards */}
            {loading ? (
              <div className="py-10 text-center text-sm text-[#A9B5A5]">
                Memuat hitung mundur batch eco-enzyme...
              </div>
            ) : countdownBatches.length === 0 ? (
              <div className="bg-[#20291E] border border-[#2F3C2D] rounded-xl p-6 text-center text-sm text-[#B8C4B4]">
                Belum ada batch eco-enzyme yang sedang difermentasi.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-4">
                {countdownBatches.map((batch, idx) => {
                  const cd = getCountdownParts(batch.estimatedHarvestDate, nowMs);
                  const isReady = batch.status === 'Siap Panen' || (batch.status === 'Fermentasi' && cd.ready);
                  const isHarvested = batch.status === 'Sudah Dipanen';
                  const pct = isReady || isHarvested ? 100 : batch.progressPercent ?? 0;
                  const tabletSpanClass =
                    countdownBatches.length === 3 && idx === 2 ? 'sm:col-span-2 md:col-span-1' : '';

                  return (
                    <motion.div
                      key={batch.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: idx * 0.08 }}
                      whileHover={{ y: -2 }}
                      className={`bg-white text-[#17211B] rounded-2xl p-3 sm:p-3.5 space-y-3 flex flex-col justify-between ${tabletSpanClass}`}
                    >
                      <div className="flex flex-row sm:flex-col items-center sm:items-stretch gap-3">
                        <div className="relative w-20 h-20 sm:w-full sm:h-32 lg:h-36 rounded-xl overflow-hidden bg-[#F1F6F2] border border-[#E2E8E1] shrink-0">
                          <img
                            src={JAR_IMG}
                            alt={`Fermentasi ${batch.batchCode}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#242D22]/90 text-white font-mono text-[10px] sm:text-xs font-bold tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="hidden sm:inline-block absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-white/95 text-[#17211B] font-mono text-[11px] font-semibold border border-[#E2E8E1]">
                            {batch.batchCode}
                          </span>
                        </div>

                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 sm:hidden">
                            <span className="font-mono text-[11px] font-bold text-[#166534]">
                              {batch.batchCode}
                            </span>
                            <span className="text-[11px] text-[#5A6B5F] truncate">
                              {batch.locationName}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5A6B5F]">
                            Dibuat {formatDateId(batch.startDate)}
                            <span className="hidden sm:inline"> · {batch.locationName}</span>
                          </p>
                          <p className="text-xs font-medium text-[#3F4E44] line-clamp-2 sm:line-clamp-1">
                            {batch.notes || `${batch.organicWasteKg} kg sampah · ${batch.containerName}`}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        {isHarvested ? (
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-[#166534]">
                              Sudah dipanen ({formatNumber(batch.harvestVolumeLiters ?? 0, 1)} L)
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#166534]">100%</span>
                          </div>
                        ) : isReady ? (
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#17211B]">
                              <motion.span
                                animate={{ scale: [1, 1.35, 1], opacity: [1, 0.55, 1] }}
                                transition={{ duration: 1.5, repeat: Infinity }}
                                className="w-2 h-2 rounded-full bg-[#65A30D]"
                              />
                              <span>Siap dipanen</span>
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#65A30D]">100%</span>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-[#5A6B5F]">
                                Menuju panen:
                              </span>
                              <span className="font-mono text-xs font-semibold text-[#166534] tabular-nums">
                                {pct}%
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1.5 text-center">
                              <div className="bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg py-1.5">
                                <span className="font-mono text-sm font-bold text-[#17211B] tabular-nums block leading-none">
                                  {cd.days}
                                </span>
                                <span className="text-[10px] text-[#5A6B5F]">Hari</span>
                              </div>
                              <div className="bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg py-1.5">
                                <span className="font-mono text-sm font-bold text-[#17211B] tabular-nums block leading-none">
                                  {pad2(cd.hours)}
                                </span>
                                <span className="text-[10px] text-[#5A6B5F]">Jam</span>
                              </div>
                              <div className="bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg py-1.5">
                                <span className="font-mono text-sm font-bold text-[#17211B] tabular-nums block leading-none">
                                  {pad2(cd.minutes)}
                                </span>
                                <span className="text-[10px] text-[#5A6B5F]">Mnt</span>
                              </div>
                              <div className="bg-[#ECFCCB] border border-[#BEF264] rounded-lg py-1.5">
                                <motion.span
                                  key={cd.seconds}
                                  initial={{ opacity: 0.5, scale: 0.92 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ duration: 0.25 }}
                                  className="font-mono text-sm font-bold text-[#3F6212] tabular-nums block leading-none"
                                >
                                  {pad2(cd.seconds)}
                                </motion.span>
                                <span className="text-[10px] text-[#4D7C0F]">Dtk</span>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="w-full h-1.5 bg-[#E2E8E1] rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.8, ease: 'easeOut' }}
                            className="h-full bg-[#84CC16] rounded-full"
                          />
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Bottom Reminder Bar */}
            <div className="pt-2 border-t border-[#283326] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm">
                <motion.span
                  animate={
                    reminderEnabled
                      ? { scale: [1, 1.35, 1], opacity: [0.9, 0.45, 0.9] }
                      : { scale: 1, opacity: 0.35 }
                  }
                  transition={{ duration: 1.8, repeat: Infinity }}
                  className="w-2.5 h-2.5 rounded-full bg-[#A3E635] shrink-0"
                />
                <span className="text-[#E8EFE6] font-medium">Pengingat panen</span>
                {reminderEnabled && (
                  <span className="text-xs text-[#A3E635]">
                    {readyOrSoonCount > 0
                      ? `(${readyOrSoonCount} batch siap / mendekati panen)`
                      : '(Aktif memantau fermentasi)'}
                  </span>
                )}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminderEnabled}
                aria-label="Aktifkan pengingat panen"
                onClick={() => setReminderEnabled((prev) => !prev)}
                className={`relative w-12 h-7 rounded-full transition-colors p-1 ${
                  reminderEnabled ? 'bg-[#A3E635]' : 'bg-[#2C372A]'
                }`}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  className={`block w-5 h-5 rounded-full ${
                    reminderEnabled ? 'bg-[#161D15] ml-auto' : 'bg-[#94A390] ml-0'
                  }`}
                />
              </button>
            </div>
          </motion.div>
        </section>

        {/* Monthly Fermentation Archive ("Arsip Fermentasi / Eco-enzyme Kamu") */}
        <section id="arsip-fermentasi" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-12 space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#ECFCCB] border border-[#BEF264] flex items-center justify-center shrink-0 mt-0.5">
                <Calendar className="w-5 h-5 text-[#3F6212]" />
              </div>
              <div>
                <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#5A6B5F]">
                  Arsip Fermentasi
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#17211B]">
                  Eco-enzyme Kamu
                </h2>
                <p className="text-xs sm:text-sm text-[#47554B]">
                  Semua catatan batch dan barcode tersusun rapi per bulan
                </p>
              </div>
            </div>

            {isOperator && (
              <button
                type="button"
                onClick={() => {
                  setOpFeedback(null);
                  setShowAddModal(true);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-bold text-[#161D15] bg-[#A3E635] hover:bg-[#bef264] border border-[#84CC16] rounded-xl transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Eco-enzyme</span>
              </button>
            )}
          </div>

          {groupedArchive.length === 0 && !loading ? (
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-8 text-center text-sm text-[#5A6B5F]">
              Belum ada catatan fermentasi eco-enzyme.
            </div>
          ) : (
            <div className="space-y-5 sm:space-y-6">
              {groupedArchive.map((group) => (
                <div key={group.key} className="space-y-3">
                  <div className="bg-[#A3CC52] text-[#17211B] rounded-xl px-4 py-2.5 flex items-center justify-between">
                    <span className="font-display font-bold text-sm sm:text-base capitalize">
                      {group.label}
                    </span>
                    <span className="font-mono text-xs font-bold tracking-wide">
                      {group.items.length} BATCH
                    </span>
                  </div>

                  <div className="space-y-3">
                    {group.items.map((b) => {
                      const expanded = Boolean(expandedIds[b.id]);
                      const pct =
                        b.status === 'Sudah Dipanen' || b.status === 'Siap Panen'
                          ? 100
                          : b.progressPercent ?? 0;

                      return (
                        <div
                          key={b.id}
                          className="bg-white border border-[#E2E8E1] rounded-2xl overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => toggleExpand(b.id)}
                            className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFBF9] transition-colors"
                          >
                            <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                              <img
                                src={JAR_IMG}
                                alt={b.batchCode}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border border-[#E2E8E1] shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-[#5A6B5F]">
                                  <span className="font-mono">{formatDateId(b.startDate)}</span>
                                  <span aria-hidden="true">&middot;</span>
                                  <span className="font-mono font-semibold text-[#166534]">
                                    {b.batchCode}
                                  </span>
                                </div>
                                <h3 className="font-display font-bold text-sm sm:text-base text-[#17211B] line-clamp-2 sm:truncate mt-0.5">
                                  {b.notes || `Batch ${b.batchCode} — ${b.locationName}`}
                                </h3>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                              <div className="hidden sm:block">
                                <StatusLabel status={b.status} />
                              </div>
                              {expanded ? (
                                <ChevronUp className="w-4 h-4 text-[#5A6B5F]" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-[#5A6B5F]" />
                              )}
                            </div>
                          </button>

                          <AnimatePresence initial={false}>
                            {expanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.22 }}
                                className="overflow-hidden"
                              >
                                <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-[#E2E8E1] space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#47554B]">
                                    <span>
                                      {formatNumber(b.waterLiters, 1)} liter air ·{' '}
                                      {formatNumber(b.organicWasteKg, 1)} kg sampah ·{' '}
                                      {formatNumber(b.molassesKg, 2)} kg gula · {b.containerName}
                                    </span>
                                    <div className="sm:hidden">
                                      <StatusLabel status={b.status} />
                                    </div>
                                  </div>

                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="text-[#5A6B5F]">
                                        Target panen {formatDateId(b.estimatedHarvestDate)}
                                      </span>
                                      <span className="font-mono font-bold text-[#65A30D] tabular-nums">
                                        {pct}%
                                      </span>
                                    </div>
                                    <div className="w-full h-2 bg-[#E2E8E1] rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-[#84CC16] rounded-full"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>

                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setBarcodeModalBatch(b)}
                                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-[#166534] bg-[#F1F6F2] hover:bg-[#DCFCE7] border border-[#C5D3C4] rounded-lg transition-colors"
                                    >
                                      <Barcode className="w-4 h-4" />
                                      <span>Lihat &amp; Print Barcode</span>
                                    </button>

                                    {isOperator && b.status !== 'Sudah Dipanen' && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteBatch(b)}
                                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-[#B91C1C] bg-red-50/70 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Hapus catatan</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Custom Eco-Enzyme Tool Photos & Info directly on Main Page */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <CustomToolsSection />
        </div>

        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 sm:pb-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
            <div className="md:col-span-7 lg:col-span-6 flex flex-col justify-between py-1 sm:py-2 space-y-5 sm:space-y-6">
              <div className="space-y-3 sm:space-y-4">
                <p className="text-xs font-medium text-[#166534] tracking-wide">
                  Transparansi Pengelolaan Lingkungan Warga
                </p>
                <h1
                  className="font-display font-bold text-[#17211B] tracking-tight leading-[1.12]"
                  style={{ fontSize: 'clamp(1.65rem, 3.2vw, 2.85rem)', textWrap: 'balance' }}
                >
                  Kelola sampah organik menjadi eco-enzyme yang terukur dan terbuka.
                </h1>
                <p className="text-sm sm:text-base text-[#47554B] leading-relaxed max-w-xl">
                  Pantau langsung jumlah sampah organik yang diolah, jadwal panen 90 hari setiap
                  batch fermentasi, ketersediaan stok cairan, serta ajukan permintaan atau setoran
                  sampah tanpa perlu login.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 pt-1">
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

            <div className="md:col-span-5 lg:col-span-6">
              <div className="h-52 sm:h-68 md:h-full min-h-[220px] md:min-h-[260px] lg:min-h-[300px] rounded-xl overflow-hidden border border-[#E2E8E1] bg-[#F1F6F2]">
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

        {/* Full-width Responsive KPI Strip: 2-col on HP, 2+3 balanced on Tablet, 5-col on Desktop */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-12">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="col-span-2 sm:col-span-3 lg:col-span-1 bg-white border border-[#E2E8E1] rounded-xl p-4 sm:p-5">
              <p className="text-xs font-medium text-[#5A6B5F]">Total Sampah Diolah</p>
              <p className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-2xl font-semibold text-[#17211B] tabular-nums">
                {loading ? '...' : `${formatNumber(summary?.totalProcessedWasteKg ?? 0, 1)} kg`}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">
                Setoran terverifikasi: {formatNumber(summary?.totalVerifiedDepositsKg ?? 0, 1)} kg
              </p>
            </div>

            <div className="col-span-1 sm:col-span-3 lg:col-span-1 bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <p className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">Total Produksi Panen</p>
              <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#17211B] tabular-nums">
                {loading ? '...' : `${formatNumber(summary?.totalProducedLiters ?? 0, 2)} L`}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">
                Dari {summary?.harvestedCount ?? 0} batch panen
              </p>
            </div>

            <div className="col-span-1 sm:col-span-2 lg:col-span-1 bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">Stok Tersedia</p>
                {summary && <StatusLabel status={summary.stockStatus} />}
              </div>
              <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#166534] tabular-nums">
                {loading ? '...' : `${formatNumber(summary?.availableStockLiters ?? 0, 2)} L`}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">Siap disalurkan</p>
            </div>

            <div className="col-span-1 sm:col-span-2 lg:col-span-1 bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <p className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">Fermentasi Aktif</p>
              <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#17211B] tabular-nums">
                {loading ? '...' : summary?.activeFermentingCount ?? 0}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">Proses 90 hari</p>
            </div>

            <div className="col-span-1 sm:col-span-2 lg:col-span-1 bg-white border border-[#E2E8E1] rounded-xl p-3.5 sm:p-5">
              <p className="text-[11px] sm:text-xs font-medium text-[#5A6B5F]">Batch Siap Panen</p>
              <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#B45309] tabular-nums">
                {loading ? '...' : summary?.readyToHarvestCount ?? 0}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">Siap disaring</p>
            </div>
          </div>
        </section>

        {/* Production Chart & Transparency Overview */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-14">
          <div className="bg-white border border-[#E2E8E1] rounded-xl p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 border-b border-[#E2E8E1] pb-4 sm:pb-5">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#17211B]">
                  Grafik Produksi &amp; Pengolahan Sampah per Batch
                </h2>
                <p className="text-xs sm:text-sm text-[#47554B] mt-1">
                  Perbandingan berat sampah organik masuk, estimasi hasil cairan, dan realisasi panen.
                </p>
              </div>
              <Link
                to="/batch"
                className="text-xs sm:text-sm font-semibold text-[#166534] hover:underline whitespace-nowrap shrink-0"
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

        {/* Citizen Actions */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <Link
              to="/edukasi"
              className="group p-5 sm:p-6 bg-white border border-[#E2E8E1] hover:border-[#166534] rounded-xl transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <Calculator className="w-6 h-6 text-[#166534]" />
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#17211B] group-hover:text-[#166534]">
                  Kalkulator Rasio 3 : 1 : 10 &amp; Alat Edukasi
                </h3>
                <p className="text-xs sm:text-sm text-[#47554B]">
                  Hitung takaran gula/molase dan air secara otomatis sesuai berat sampah organik Anda,
                  lengkap dengan galeri alat eco-enzyme versi sendiri.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#166534]">Buka Kalkulator &amp; Edukasi &rarr;</span>
            </Link>

            <Link
              to="/pengajuan"
              className="group p-5 sm:p-6 bg-white border border-[#E2E8E1] hover:border-[#166534] rounded-xl transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <Leaf className="w-6 h-6 text-[#166534]" />
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#17211B] group-hover:text-[#166534]">
                  Permintaan &amp; Setoran Sampah
                </h3>
                <p className="text-xs sm:text-sm text-[#47554B]">
                  Ajukan permintaan eco-enzyme gratis untuk rumah tangga atau laporkan setoran sampah
                  organik ke pos lingkungan terdekat.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#166534]">Isi Form Pengajuan &rarr;</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Floating Bottom Action Bar — EXCLUSIVE to Operator ("akun admin biasa") */}
      {isOperator && (
        <div className="fixed bottom-3 sm:bottom-4 inset-x-0 z-40 px-3 sm:px-4 pointer-events-none flex justify-center">
          <div className="pointer-events-auto bg-[#161D15] border border-[#2F3C2D] rounded-2xl p-1.5 shadow-lg flex items-center gap-1.5 max-w-md w-full">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex flex-col items-center justify-center px-2.5 sm:px-3.5 py-2 rounded-xl text-[11px] font-medium text-[#D2DDD0] hover:bg-[#252E23] transition-colors shrink-0"
            >
              <Leaf className="w-4 h-4 text-[#A3E635] mb-0.5" />
              <span>Beranda</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpFeedback(null);
                setShowAddModal(true);
              }}
              className="flex-1 min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl bg-[#B4DE5B] hover:bg-[#c5ec71] text-[#161D15] font-display font-bold text-xs sm:text-sm transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Tambah Eco-enzyme</span>
            </button>

            <a
              href="#arsip-fermentasi"
              className="flex flex-col items-center justify-center px-3.5 py-2 rounded-xl text-[11px] font-medium text-[#D2DDD0] hover:bg-[#252E23] transition-colors shrink-0"
            >
              <Calendar className="w-4 h-4 text-[#D2DDD0] mb-0.5" />
              <span>Arsip</span>
            </a>
          </div>
        </div>
      )}

      {/* Modal: Operator Add Eco-Enzyme directly from Main Page */}
      {isOperator && showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleOperatorCreateBatch}
            className="bg-white border border-[#E2E8E1] rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8E1] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#17211B]">
                  Tambah Eco-Enzyme Baru
                </h3>
                <p className="text-xs text-[#5A6B5F]">
                  Rasio 3:1:10, estimasi panen +90 hari, dan barcode dibuat otomatis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#F1F6F2]"
                aria-label="Tutup modal tambah eco-enzyme"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#3F4E44]">Lokasi Fermentasi</label>
                <select
                  required
                  value={newLocationId}
                  onChange={(e) => setNewLocationId(e.target.value)}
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
                  value={newContainerId}
                  onChange={(e) => setNewContainerId(e.target.value)}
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
                  value={newWasteKg}
                  onChange={(e) => setNewWasteKg(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#3F4E44]">Tanggal Mulai</label>
                <input
                  type="date"
                  required
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                />
              </div>
            </div>

            <div className="p-3 bg-[#F1F6F2] border border-[#E2E8E1] rounded-xl text-xs text-[#3F4E44] space-y-1.5">
              <div className="flex flex-wrap gap-4 font-mono tabular-nums">
                <span>Sampah: {previewWaste} kg</span>
                <span>Gula: {previewMolasses} kg</span>
                <span>Air: {previewWater} L</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E2E8E1]">
                <span className="font-mono text-[#5A6B5F]">Target Panen: {previewHarvestDate}</span>
                <span className="inline-flex items-center gap-1 text-[#166534] font-semibold">
                  <Barcode className="w-3.5 h-3.5" />
                  <span>Barcode otomatis</span>
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#3F4E44]">
                Nama / Catatan Bahan Eco-Enzyme
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Contoh: Eco jeruk & nanas atau campuran kulit buah"
                className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold border border-[#E2E8E1] rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingBatch}
                className="w-full sm:w-auto px-5 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg"
              >
                {savingBatch ? 'Menyimpan...' : 'Simpan & Buat Barcode'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Barcode Preview & Download */}
      {barcodeModalBatch && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8E1] rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8E1] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#17211B]">
                  Barcode {barcodeModalBatch.batchCode}
                </h3>
                <p className="text-xs text-[#5A6B5F]">
                  {barcodeModalBatch.locationName} · {barcodeModalBatch.containerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeModalBatch(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#F1F6F2]"
                aria-label="Tutup modal barcode"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col items-center justify-center py-2">
              <BarcodeSvg
                value={barcodeModalBatch.barcode || `ECO-${barcodeModalBatch.batchCode}`}
                subtitle={`Target Panen ${formatDateId(barcodeModalBatch.estimatedHarvestDate)}`}
                showDownload
              />
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
