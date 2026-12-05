import { CheckCircle2, Clock, AlertTriangle, XCircle, FlaskConical } from 'lucide-react';

interface StatusLabelProps {
  status: string;
}

/**
 * Menampilkan status dengan ikon eksplisit + teks berwarna (bukan pill kapsul atau warna saja).
 */
export function StatusLabel({ status }: StatusLabelProps) {
  switch (status) {
    case 'Sudah Dipanen':
    case 'Disetujui':
    case 'Selesai':
    case 'Terverifikasi':
    case 'Tersedia':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Siap Panen':
    case 'Menunggu':
    case 'Menipis':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Fermentasi':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] whitespace-nowrap">
          <FlaskConical className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Ditolak':
    case 'Kosong':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#47554B] whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
  }
}
