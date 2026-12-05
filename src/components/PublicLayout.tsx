import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Leaf } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();

  const portalHref = user
    ? user.role === 'admin'
      ? '/admin'
      : '/operator'
    : '/login';
  const portalLabel = user
    ? user.role === 'admin'
      ? 'Dashboard Admin'
      : 'Dashboard Operator'
    : 'Portal Pengurus';

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 ${
      isActive
        ? 'text-[#166534] border-[#166534]'
        : 'text-[#47554B] border-transparent hover:text-[#17211B] hover:border-[#C5D3C4]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#17211B] overflow-x-hidden">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E8E1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand wordmark only */}
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[#166534] whitespace-nowrap shrink-0"
          >
            EcoEnzyme Warga
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden lg:flex items-center gap-6">
            <NavLink to="/" end className={navClass}>
              Beranda
            </NavLink>
            <NavLink to="/batch" className={navClass}>
              Batch &amp; Stok
            </NavLink>
            <NavLink to="/edukasi" className={navClass}>
              Edukasi
            </NavLink>
            <NavLink to="/pengajuan" className={navClass}>
              Pengajuan
            </NavLink>
            <NavLink to="/cek-tiket" className={navClass}>
              Cek Tiket
            </NavLink>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={portalHref}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {portalLabel}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[#E2E8E1] text-[#17211B] hover:bg-[#F1F6F2]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E2E8E1] bg-white px-4 py-3 space-y-1">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-2 rounded-lg text-sm font-medium text-[#17211B] hover:bg-[#F1F6F2] hover:text-[#166534]"
            >
              Beranda
            </Link>
            <Link
              to="/batch"
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-2 rounded-lg text-sm font-medium text-[#17211B] hover:bg-[#F1F6F2] hover:text-[#166534]"
            >
              Batch &amp; Stok
            </Link>
            <Link
              to="/edukasi"
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-2 rounded-lg text-sm font-medium text-[#17211B] hover:bg-[#F1F6F2] hover:text-[#166534]"
            >
              Edukasi &amp; Kalkulator
            </Link>
            <Link
              to="/pengajuan"
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-2 rounded-lg text-sm font-medium text-[#17211B] hover:bg-[#F1F6F2] hover:text-[#166534]"
            >
              Form Pengajuan
            </Link>
            <Link
              to="/cek-tiket"
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-2 rounded-lg text-sm font-medium text-[#17211B] hover:bg-[#F1F6F2] hover:text-[#166534]"
            >
              Cek Status Tiket
            </Link>
            <div className="pt-2 border-t border-[#E2E8E1]">
              <Link
                to={portalHref}
                onClick={() => setMobileOpen(false)}
                className="block w-full text-center px-4 py-3 text-sm font-semibold text-white bg-[#166534] rounded-lg"
              >
                {portalLabel}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-[#E2E8E1] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#166534] font-display font-semibold text-base">
              <Leaf className="w-4 h-4 shrink-0" />
              <span>Portal Manajemen Eco-Enzyme Warga Terpadu</span>
            </div>
            <p className="text-xs text-[#5A6B5F] max-w-xl">
              Keterbukaan informasi publik pengelolaan sampah organik, fermentasi rasio 3:1:10,
              serta penyaluran eco-enzyme untuk lingkungan warga.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#47554B]">
            <Link to="/batch" className="hover:text-[#166534]">
              Daftar Batch
            </Link>
            <Link to="/edukasi" className="hover:text-[#166534]">
              Kalkulator 3:1:10
            </Link>
            <Link to="/pengajuan" className="hover:text-[#166534]">
              Lapor Setoran
            </Link>
            <Link to="/cek-tiket" className="hover:text-[#166534]">
              Lacak Tiket
            </Link>
            <Link to="/login" className="hover:text-[#166534]">
              Masuk Pengurus
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
