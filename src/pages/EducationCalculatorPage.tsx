import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, BookOpen, Sprout } from 'lucide-react';
import { api, extractErrorMessage, formatDateId, formatNumber } from '../lib/api';
import { PublicLayout } from '../components/PublicLayout';
import { CustomToolsSection } from '../components/CustomToolsSection';
import type { EducationGuideItem } from '../types';

const IMG_SORTING = '/src/assets/images/edu_sorting_organics_1796443400609.jpg';
const IMG_HARVEST = '/src/assets/images/edu_fermentation_process_1796443400856.jpg';

export function EducationCalculatorPage() {
  const [wasteKgInput, setWasteKgInput] = useState<string>('3');
  const [guides, setGuides] = useState<EducationGuideItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('Semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imgErr1, setImgErr1] = useState(false);
  const [imgErr2, setImgErr2] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const eduRes = await api.get<{ guides: EducationGuideItem[] }>('/public/education');
        if (!active) return;
        setGuides(eduRes.data.guides);
      } catch (err) {
        if (!active) return;
        setError(extractErrorMessage(err, 'Gagal memuat materi pusat edukasi.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const calc = useMemo(() => {
    const parsed = Number(wasteKgInput);
    const valid = Number.isFinite(parsed) && parsed > 0;
    const organicKg = valid ? parsed : 0;
    const molassesKg = organicKg / 3;
    const waterLiters = (organicKg / 3) * 10;
    const minContainerLiters = (waterLiters + organicKg + molassesKg) * 1.25;
    const today = new Date();
    const harvestDate = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);
    return {
      valid,
      organicKg,
      molassesKg,
      waterLiters,
      minContainerLiters,
      harvestDateIso: harvestDate.toISOString().slice(0, 10),
    };
  }, [wasteKgInput]);

  const categories = useMemo(() => {
    const set = new Set(guides.map((g) => g.category));
    return ['Semua', ...Array.from(set)];
  }, [guides]);

  const filteredGuides = useMemo(() => {
    if (activeCategory === 'Semua') return guides;
    return guides.filter((g) => g.category === activeCategory);
  }, [guides, activeCategory]);

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-12">
        {/* Header */}
        <div className="max-w-3xl space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17211B]">
            Pusat Edukasi &amp; Kalkulator Rasio 3 : 1 : 10
          </h1>
          <p className="text-sm sm:text-base text-[#47554B]">
            Pelajari cara memilah sampah organik dapur, menghitung takaran bahan secara presisi,
            mendokumentasikan alat eco-enzyme versi Anda sendiri, hingga merawat fermentasi 90 hari.
          </p>
        </div>

        {/* Interactive 3:1:10 Ratio Calculator */}
        <section
          id="kalkulator"
          className="bg-white border border-[#E2E8E1] rounded-xl p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8E1] pb-5">
            <div className="flex items-center gap-3">
              <Calculator className="w-6 h-6 text-[#166534] shrink-0" />
              <div>
                <h2 className="font-display text-xl font-semibold text-[#17211B]">
                  Kalkulator Rasio Eco-Enzyme (3 : 1 : 10)
                </h2>
                <p className="text-xs text-[#5A6B5F]">
                  3 bagian sampah organik : 1 bagian gula merah/molase : 10 bagian air bersih
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {[1.5, 3, 6, 9, 15].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setWasteKgInput(String(preset))}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-md border transition-colors ${
                    Number(wasteKgInput) === preset
                      ? 'bg-[#166534] text-white border-[#166534]'
                      : 'bg-[#FAFBF9] text-[#3F4E44] border-[#E2E8E1] hover:border-[#166534]'
                  }`}
                >
                  {preset} kg
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <label htmlFor="waste-input" className="block text-sm font-semibold text-[#17211B]">
                Berat Sampah Organik Segar (kg)
              </label>
              <div className="relative">
                <input
                  id="waste-input"
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={wasteKgInput}
                  onChange={(e) => setWasteKgInput(e.target.value)}
                  className="w-full px-4 py-3 pr-12 font-mono text-lg font-semibold bg-[#FAFBF9] border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534] tabular-nums"
                  placeholder="Contoh: 3"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono text-sm text-[#5A6B5F]">
                  kg
                </span>
              </div>
              {!calc.valid && (
                <p className="text-xs text-[#B91C1C]">
                  Masukkan angka berat sampah lebih dari 0 kg untuk menghitung takaran.
                </p>
              )}
              <p className="text-xs text-[#5A6B5F] leading-relaxed">
                Gunakan kulit buah dan potongan sayuran segar mentah. Hindari bahan berminyak,
                makanan matang, atau daging agar fermentasi tidak membusuk.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 gap-3 sm:gap-4">
              <div className="p-3.5 sm:p-4 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg">
                <p className="text-[11px] sm:text-xs font-medium text-[#47554B]">
                  Gula Merah / Molase
                </p>
                <p className="mt-1.5 font-mono text-lg sm:text-2xl font-bold text-[#166534] tabular-nums">
                  {formatNumber(calc.molassesKg, 2)} kg
                </p>
                <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">
                  Setara {formatNumber(calc.molassesKg * 1000, 0)} gr
                </p>
              </div>

              <div className="p-3.5 sm:p-4 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg">
                <p className="text-[11px] sm:text-xs font-medium text-[#47554B]">
                  Air Bersih
                </p>
                <p className="mt-1.5 font-mono text-lg sm:text-2xl font-bold text-[#166534] tabular-nums">
                  {formatNumber(calc.waterLiters, 2)} L
                </p>
                <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">
                  Air sumur / PDAM endapan
                </p>
              </div>

              <div className="p-3.5 sm:p-4 bg-[#FAFBF9] border border-[#E2E8E1] rounded-lg">
                <p className="text-[11px] sm:text-xs font-medium text-[#47554B]">
                  Kapasitas Wadah Min.
                </p>
                <p className="mt-1.5 font-mono text-base sm:text-xl font-semibold text-[#17211B] tabular-nums">
                  {formatNumber(calc.minContainerLiters, 1)} L
                </p>
                <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">
                  Termasuk ruang gas ±25%
                </p>
              </div>

              <div className="p-3.5 sm:p-4 bg-[#FAFBF9] border border-[#E2E8E1] rounded-lg">
                <p className="text-[11px] sm:text-xs font-medium text-[#47554B]">
                  Estimasi Panen (+90 Hr)
                </p>
                <p className="mt-1.5 font-mono text-sm sm:text-xl font-semibold text-[#17211B] tabular-nums">
                  {formatDateId(calc.harvestDateIso)}
                </p>
                <p className="mt-1 text-[11px] sm:text-xs text-[#5A6B5F]">Jika dimulai hari ini</p>
              </div>
            </div>
          </div>
        </section>

        {/* Custom Eco-Enzyme Tools Section */}
        <CustomToolsSection />

        {/* Visual Editorial Break */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            <div className="h-56 bg-[#F1F6F2]">
              {!imgErr1 ? (
                <img
                  src={IMG_SORTING}
                  alt="Pemilahan kulit buah dan sayuran organik dengan gula molase"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErr1(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Sprout className="w-10 h-10 text-[#166534]" />
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-xs text-[#5A6B5F]">Persiapan Bahan Baku</p>
              <h3 className="font-display font-semibold text-base text-[#17211B] mt-1">
                Kualitas Pemilahan Menentukan Aroma Panen
              </h3>
              <p className="text-sm text-[#47554B] mt-1">
                Kombinasi kulit jeruk, nanas, dan sisa sayuran segar menghasilkan aroma fermentasi
                asam-segar yang kuat tanpa bau busuk.
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            <div className="h-56 bg-[#F1F6F2]">
              {!imgErr2 ? (
                <img
                  src={IMG_HARVEST}
                  alt="Cairan eco-enzyme matang berwarna keemasan siap disaring"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErr2(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-[#166534]" />
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-xs text-[#5A6B5F]">Hasil Fermentasi 90 Hari</p>
              <h3 className="font-display font-semibold text-base text-[#17211B] mt-1">
                Cairan Emas Serbaguna &amp; Ampas Kompos
              </h3>
              <p className="text-sm text-[#47554B] mt-1">
                Setelah hari ke-90, saring cairan ke botol bersih untuk disalurkan ke warga dan
                jadikan ampas buah sebagai pupuk kompos taman.
              </p>
            </div>
          </div>
        </section>

        {/* Education Guides */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[#17211B]">
              Materi Panduan Lengkap Warga
            </h2>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeCategory === cat
                      ? 'bg-white text-[#166534] border border-[#E2E8E1]'
                      : 'text-[#47554B] hover:text-[#17211B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-sm text-[#5A6B5F]">Memuat panduan edukasi...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredGuides.map((guide, index) => (
                <article
                  key={guide.id}
                  className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden flex flex-col"
                >
                  {guide.imageUrl && (
                    <div className="h-48 bg-[#F1F6F2] border-b border-[#E2E8E1]">
                      <img
                        src={guide.imageUrl}
                        alt={guide.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-6 space-y-3">
                    <div className="text-xs text-[#5A6B5F] flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#166534]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{guide.category}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#17211B]">
                      {guide.title}
                    </h3>
                    <p className="text-sm font-medium text-[#3F4E44]">{guide.summary}</p>
                    <div className="pt-2 border-t border-[#E2E8E1] text-sm text-[#47554B] whitespace-pre-line leading-relaxed">
                      {guide.content}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PublicLayout>
  );
}
