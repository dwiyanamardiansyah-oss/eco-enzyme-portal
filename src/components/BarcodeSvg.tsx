import { useId, useMemo } from 'react';
import { Download } from 'lucide-react';

// Standard ISO/IEC 15417 Code 128 bar/space width patterns (0..106)
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

function encodeCode128B(rawText: string): { bars: Array<{ x: number; w: number }>; totalWidth: number; cleanText: string } {
  // Sanitize to printable ASCII 32..126
  const cleanText = rawText
    .replace(/[^\x20-\x7E]/g, '')
    .trim() || 'ECO-000';

  const codes: number[] = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < cleanText.length; i++) {
    const val = cleanText.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }

  codes.push(checksum % 103);
  codes.push(106); // Stop pattern

  const quietZone = 10;
  let x = quietZone;
  const bars: Array<{ x: number; w: number }> = [];

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] || '';
    for (let j = 0; j < pattern.length; j++) {
      const width = Number(pattern[j]);
      if (j % 2 === 0) {
        bars.push({ x, w: width });
      }
      x += width;
    }
  }

  return { bars, totalWidth: x + quietZone, cleanText };
}

interface BarcodeSvgProps {
  value: string;
  subtitle?: string;
  compact?: boolean;
  showDownload?: boolean;
}

export function BarcodeSvg({ value, subtitle, compact = false, showDownload = false }: BarcodeSvgProps) {
  const svgId = useId();
  const { bars, totalWidth, cleanText } = useMemo(() => encodeCode128B(value), [value]);

  const barHeight = compact ? 36 : 56;
  const viewHeight = compact ? 52 : 78;

  const handleDownload = () => {
    const el = document.getElementById(svgId);
    if (!el) return;
    const serializer = new XMLSerializer();
    const svgStr = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(el);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `barcode-${cleanText}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div className="bg-white border border-[#E2E8E1] rounded-lg px-3 py-2 inline-block">
        <svg
          id={svgId}
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`0 0 ${totalWidth} ${viewHeight}`}
          className={compact ? 'h-12 w-auto max-w-[160px]' : 'h-20 w-auto max-w-full'}
          role="img"
          aria-label={`Barcode ${cleanText}`}
        >
          <rect x="0" y="0" width={totalWidth} height={viewHeight} fill="#FFFFFF" />
          {bars.map((bar, idx) => (
            <rect
              key={idx}
              x={bar.x}
              y={4}
              width={bar.w}
              height={barHeight}
              fill="#17211B"
            />
          ))}
          <text
            x={totalWidth / 2}
            y={barHeight + (compact ? 14 : 18)}
            textAnchor="middle"
            fill="#17211B"
            fontFamily="JetBrains Mono, ui-monospace, monospace"
            fontSize={compact ? 9 : 11}
            fontWeight="600"
          >
            {cleanText}
          </text>
        </svg>
        {subtitle && !compact && (
          <p className="text-[11px] text-center text-[#5A6B5F] mt-1">{subtitle}</p>
        )}
      </div>

      {showDownload && (
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#166534] bg-[#F1F6F2] hover:bg-[#DCFCE7] border border-[#C5D3C4] rounded-lg transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh Label Barcode (SVG)</span>
        </button>
      )}
    </div>
  );
}
