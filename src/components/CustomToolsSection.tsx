import React, { useEffect, useState } from 'react';
import {
  Wrench,
  Plus,
  Upload,
  Pencil,
  Trash2,
  X,
  Image as ImageIcon,
} from 'lucide-react';
import { api, extractErrorMessage, formatDateId } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { CustomToolItem } from '../types';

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

export function CustomToolsSection() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tools, setTools] = useState<CustomToolItem[]>([]);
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
        const res = await api.get<{ tools: CustomToolItem[] }>('/public/education/tools');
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

  const openEditToolForm = (tool: CustomToolItem) => {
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
        const res = await api.patch<{ tool: CustomToolItem }>(
          `/public/education/tools/${editingToolId}`,
          payload
        );
        setTools((prev) => prev.map((t) => (t.id === editingToolId ? res.data.tool : t)));
        setToolFeedback({
          type: 'ok',
          text: `Informasi alat "${res.data.tool.name}" berhasil diperbarui.`,
        });
      } else {
        const res = await api.post<{ tool: CustomToolItem }>('/public/education/tools', payload);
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

  const handleDeleteTool = async (tool: CustomToolItem) => {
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
