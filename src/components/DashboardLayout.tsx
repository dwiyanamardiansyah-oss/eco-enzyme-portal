import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardLayoutProps {
  roleTitle: string;
  breadcrumb: string;
  items: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardLayout({
  roleTitle,
  breadcrumb,
  items,
  activeTab,
  onSelectTab,
  headerAction,
  children,
}: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#FAFBF9] text-[#17211B]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar (260px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-[#E2E8E1] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#E2E8E1] flex items-center justify-between">
          <Link to="/" className="font-display font-bold text-base text-[#166534] whitespace-nowrap">
            EcoEnzyme Warga
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-[#47554B] hover:bg-[#F1F6F2]"
            aria-label="Tutup sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 border-b border-[#E2E8E1] bg-[#F1F6F2]/60">
          <p className="text-xs font-medium text-[#5A6B5F]">{roleTitle}</p>
          <p className="text-sm font-semibold text-[#17211B] truncate mt-0.5">
            {user?.fullName || 'Pengurus'}
          </p>
          <p className="text-xs text-[#5A6B5F] truncate">{user?.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  isActive
                    ? 'bg-[#166534] text-white'
                    : 'text-[#3F4E44] hover:bg-[#F1F6F2] hover:text-[#17211B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E2E8E1] space-y-1">
          {user?.role === 'admin' && (
            <Link
              to={roleTitle === 'Admin Utama' ? '/operator' : '/admin'}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#166534] bg-[#F1F6F2] hover:bg-[#DCFCE7]"
            >
              <span>
                {roleTitle === 'Admin Utama' ? 'Buka Panel Produksi & Stok' : 'Kembali ke Dashboard Admin'}
              </span>
            </Link>
          )}
          <Link
            to="/"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#47554B] hover:bg-[#F1F6F2]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Halaman Publik</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-red-50"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar Sesi</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-30 min-h-16 bg-white border-b border-[#E2E8E1] px-3 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[#E2E8E1] text-[#17211B] shrink-0"
              aria-label="Buka menu dashboard"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm text-[#5A6B5F] truncate">
              <span className="hidden sm:inline">{roleTitle}</span>
              <span className="hidden sm:inline mx-2" aria-hidden="true">/</span>
              <span className="font-semibold text-[#17211B]">{breadcrumb}</span>
            </div>
          </div>

          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
