import { formatNumber } from '../lib/api';

interface BatchChartPoint {
  batchCode: string;
  organicWasteKg: number;
  estimatedYieldLiters: number;
  actualHarvestLiters: number;
  status: string;
}

export function ProductionChart({ data }: { data: BatchChartPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-[#5A6B5F]">
        Belum ada data batch fermentasi untuk ditampilkan pada grafik.
      </div>
    );
  }

  const maxVal = Math.max(
    10,
    ...data.map((d) => Math.max(d.organicWasteKg, d.estimatedYieldLiters, d.actualHarvestLiters))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-4 text-xs text-[#4F6154]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-xs bg-[#86EFAC] border border-[#16A34A]" />
            <span>Sampah Organik (kg)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-xs bg-[#DCFCE7] border border-[#15803D]" />
            <span>Estimasi Hasil Cairan (L)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-xs bg-[#166534]" />
            <span>Hasil Panen Aktual (L)</span>
          </div>
        </div>
        <span className="font-mono tabular-nums text-[#5A6B5F]">
          {data.length} Batch Tercatat
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 pt-2">
        {data.map((item) => {
          const wastePct = Math.round((item.organicWasteKg / maxVal) * 100);
          const estPct = Math.round((item.estimatedYieldLiters / maxVal) * 100);
          const actualPct = Math.round((item.actualHarvestLiters / maxVal) * 100);

          return (
            <div
              key={item.batchCode}
              className="p-3.5 sm:p-4 bg-[#FAFBF9] border border-[#E2E8E1] rounded-lg space-y-2.5 sm:space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#17211B] tabular-nums">
                  {item.batchCode}
                </span>
                <span className="text-[11px] text-[#5A6B5F]">{item.status}</span>
              </div>

              <div className="h-24 sm:h-28 flex items-end gap-2.5 pt-2 sm:pt-3 border-b border-[#E2E8E1] pb-1">
                <div className="flex-1 flex flex-col items-center justify-end h-full">
                  <div
                    className="w-full bg-[#86EFAC] border border-[#16A34A]/40 rounded-t-xs transition-all duration-300"
                    style={{ height: `${Math.max(8, wastePct)}%` }}
                    title={`Sampah: ${item.organicWasteKg} kg`}
                  />
                </div>
                <div className="flex-1 flex flex-col items-center justify-end h-full">
                  <div
                    className="w-full bg-[#DCFCE7] border border-[#15803D]/50 rounded-t-xs transition-all duration-300"
                    style={{ height: `${Math.max(8, estPct)}%` }}
                    title={`Estimasi Cairan: ${item.estimatedYieldLiters} L`}
                  />
                </div>
                <div className="flex-1 flex flex-col items-center justify-end h-full">
                  <div
                    className="w-full bg-[#166534] rounded-t-xs transition-all duration-300"
                    style={{ height: item.actualHarvestLiters > 0 ? `${Math.max(8, actualPct)}%` : '3px' }}
                    title={`Panen Aktual: ${item.actualHarvestLiters} L`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1 text-[11px] font-mono tabular-nums text-[#4F6154]">
                <div>
                  <span className="block text-[10px] text-[#6D7F72] font-sans">Sampah</span>
                  {formatNumber(item.organicWasteKg, 1)} kg
                </div>
                <div>
                  <span className="block text-[10px] text-[#6D7F72] font-sans">Est.</span>
                  {formatNumber(item.estimatedYieldLiters, 1)} L
                </div>
                <div>
                  <span className="block text-[10px] text-[#6D7F72] font-sans">Panen</span>
                  {item.actualHarvestLiters > 0 ? `${formatNumber(item.actualHarvestLiters, 1)} L` : '-'}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
