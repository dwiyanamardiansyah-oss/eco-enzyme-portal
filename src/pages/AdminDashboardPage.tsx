import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  MapPin,
  Trees,
  BookOpen,
  ScrollText,
  ShieldAlert,
  Download,
  X,
} from 'lucide-react';
import { api, extractErrorMessage, formatDateId, formatNumber, getAuthToken } from '../lib/api';
import { DashboardLayout, type SidebarNavItem } from '../components/DashboardLayout';
import { ProductionChart } from '../components/ProductionChart';
import type {
  AuditLogItem,
  EducationGuideItem,
  EnvironmentalAreaItem,
  InventoryTransactionItem,
  LocationOrContainerItem,
  PublicSummary,
  UserAccountItem,
} from '../types';

type AdminTab =
  | 'overview'
  | 'operators'
  | 'locations'
  | 'areas'
  | 'education'
  | 'ledger'
  | 'audit'
  | 'reports';

const NAV_ITEMS: SidebarNavItem[] = [
  { id: 'overview', label: 'Dashboard Admin', icon: LayoutDashboard },
  { id: 'operators', label: 'Akun Operator', icon: Users },
  { id: 'locations', label: 'Lokasi & Wadah', icon: MapPin },
  { id: 'areas', label: 'Area Lingkungan', icon: Trees },
  { id: 'education', label: 'Panduan Edukasi', icon: BookOpen },
  { id: 'ledger', label: 'Transaksi Stok', icon: ScrollText },
  { id: 'audit', label: 'Audit Log', icon: ShieldAlert },
  { id: 'reports', label: 'Laporan & Ekspor CSV', icon: Download },
];

export function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [users, setUsers] = useState<UserAccountItem[]>([]);
  const [locContainers, setLocContainers] = useState<LocationOrContainerItem[]>([]);
  const [areas, setAreas] = useState<EnvironmentalAreaItem[]>([]);
  const [guides, setGuides] = useState<EducationGuideItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransactionItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // Form: New Account (Admin only)
  const [opName, setOpName] = useState('');
  const [opEmail, setOpEmail] = useState('');
  const [opWa, setOpWa] = useState('');
  const [opPassword, setOpPassword] = useState('');
  const [opRole, setOpRole] = useState<'operator' | 'admin'>('operator');

  // Form: New Location/Container
  const [lcKind, setLcKind] = useState<'location' | 'container'>('location');
  const [lcCode, setLcCode] = useState('');
  const [lcName, setLcName] = useState('');
  const [lcDetail, setLcDetail] = useState('');
  const [lcCap, setLcCap] = useState('120');

  // Form: New Area
  const [areaName, setAreaName] = useState('');
  const [areaCoord, setAreaCoord] = useState('');
  const [areaNotes, setAreaNotes] = useState('');

  // Form: New Education Guide
  const [eduCat, setEduCat] = useState('');
  const [eduTitle, setEduTitle] = useState('');
  const [eduSummary, setEduSummary] = useState('');
  const [eduContent, setEduContent] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [sumRes, userRes, lcRes, areaRes, eduRes, txRes, auditRes] = await Promise.all([
        api.get<PublicSummary>('/public/summary'),
        api.get<{ users: UserAccountItem[] }>('/admin/users'),
        api.get<{ items: LocationOrContainerItem[] }>('/admin/locations-containers'),
        api.get<{ areas: EnvironmentalAreaItem[] }>('/admin/areas'),
        api.get<{ guides: EducationGuideItem[] }>('/admin/education'),
        api.get<{ transactions: InventoryTransactionItem[] }>('/operator/transactions'),
        api.get<{ logs: AuditLogItem[] }>('/admin/audit-logs'),
      ]);
      setSummary(sumRes.data);
      setUsers(userRes.data.users);
      setLocContainers(lcRes.data.items);
      setAreas(areaRes.data.areas);
      setGuides(eduRes.data.guides);
      setTransactions(txRes.data.transactions);
      setAuditLogs(auditRes.data.logs);
    } catch (err) {
      setFeedback({ type: 'err', text: extractErrorMessage(err) });
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const showOk = (text: string) => setFeedback({ type: 'ok', text });
  const showErr = (err: unknown) => setFeedback({ type: 'err', text: extractErrorMessage(err) });

  const handleCreateOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/users', {
        fullName: opName,
        email: opEmail,
        whatsapp: opWa,
        password: opPassword,
        role: opRole,
      });
      setOpName('');
      setOpEmail('');
      setOpWa('');
      setOpPassword('');
      setOpRole('operator');
      await loadAll();
      showOk(
        `Akun ${opRole === 'admin' ? 'Admin' : 'Operator'} baru berhasil dibuat dengan kata sandi terenkripsi.`
      );
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleUser = async (u: UserAccountItem) => {
    setBusy(true);
    try {
      await api.patch(`/admin/users/${u.id}`, { isActive: !u.isActive });
      await loadAll();
      showOk(`Akun ${u.fullName} berhasil ${!u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLocContainer = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/locations-containers', {
        kind: lcKind,
        code: lcCode,
        name: lcName,
        addressOrDetail: lcDetail,
        capacityLiters: lcKind === 'container' ? Number(lcCap) : null,
      });
      setLcCode('');
      setLcName('');
      setLcDetail('');
      await loadAll();
      showOk(`${lcKind === 'location' ? 'Lokasi pengumpulan' : 'Wadah fermentasi'} berhasil ditambahkan.`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLocContainer = async (item: LocationOrContainerItem) => {
    setBusy(true);
    try {
      await api.patch(`/admin/locations-containers/${item.id}`, { isActive: !item.isActive });
      await loadAll();
      showOk(`Status ${item.name} diperbarui.`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateArea = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/areas', {
        name: areaName,
        coordinatorName: areaCoord,
        notes: areaNotes,
      });
      setAreaName('');
      setAreaCoord('');
      setAreaNotes('');
      await loadAll();
      showOk('Area lingkungan baru berhasil ditambahkan.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleArea = async (area: EnvironmentalAreaItem) => {
    setBusy(true);
    try {
      await api.patch(`/admin/areas/${area.id}`, { isActive: !area.isActive });
      await loadAll();
      showOk(`Status area ${area.name} diperbarui.`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/education', {
        category: eduCat,
        title: eduTitle,
        summary: eduSummary,
        content: eduContent,
        sortOrder: guides.length + 1,
      });
      setEduCat('');
      setEduTitle('');
      setEduSummary('');
      setEduContent('');
      await loadAll();
      showOk('Panduan edukasi baru berhasil diterbitkan.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleGuide = async (g: EducationGuideItem) => {
    setBusy(true);
    try {
      await api.patch(`/admin/education/${g.id}`, { isPublished: !g.isPublished });
      await loadAll();
      showOk(`Panduan "${g.title}" ${!g.isPublished ? 'dipublikasikan' : 'disembunyikan'}.`);
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGuide = async (id: number) => {
    setBusy(true);
    try {
      await api.delete(`/admin/education/${id}`);
      await loadAll();
      showOk('Panduan edukasi dihapus.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCsv = async (
    type: 'transactions' | 'batches' | 'requests' | 'deposits' | 'distributions' | 'audit'
  ) => {
    try {
      const token = getAuthToken();
      const response = await fetch(`/api/admin/export-csv?type=${type}`, {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      });
      if (!response.ok) {
        throw new Error('Gagal mengunduh laporan CSV.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eco-enzyme-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await loadAll();
      showOk(`Laporan CSV (${type}) berhasil diunduh.`);
    } catch (err) {
      showErr(err);
    }
  };

  const breadcrumb = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard Admin';

  return (
    <DashboardLayout
      roleTitle="Admin Utama"
      breadcrumb={breadcrumb}
      items={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={(id) => {
        setActiveTab(id as AdminTab);
        setFeedback(null);
      }}
      headerAction={
        <button
          type="button"
          onClick={() => handleDownloadCsv('transactions')}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 min-h-[40px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="sm:hidden">Ekspor CSV</span>
          <span className="hidden sm:inline">Ekspor Stock Ledger CSV</span>
        </button>
      }
    >
      {feedback && (
        <div
          className={`mb-6 p-4 rounded-lg border text-sm flex items-center justify-between gap-4 ${
            feedback.type === 'ok'
              ? 'bg-[#F1F6F2] border-[#166534]/30 text-[#166534]'
              : 'bg-red-50 border-red-200 text-[#B91C1C]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Stok Tersedia</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#166534] tabular-nums">
                {formatNumber(summary?.availableStockLiters ?? 0, 2)} L
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Operator Aktif</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#17211B] tabular-nums">
                {users.filter((u) => u.role === 'operator' && u.isActive).length}
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Lokasi &amp; Wadah Aktif</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#17211B] tabular-nums">
                {locContainers.filter((l) => l.isActive).length}
              </p>
            </div>
            <div className="bg-white border border-[#E2E8E1] rounded-xl p-5">
              <p className="text-xs text-[#5A6B5F]">Total Audit Log</p>
              <p className="mt-2 font-mono text-2xl font-bold text-[#17211B] tabular-nums">
                {auditLogs.length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8E1] rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold mb-4">Ringkasan Produksi Batch</h2>
            {summary && <ProductionChart data={summary.batchChart} />}
          </div>
        </div>
      )}

      {/* TAB: OPERATORS */}
      {activeTab === 'operators' && (
        <div className="space-y-6">
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold">Kelola Akun Pengurus &amp; Operator</h1>
            <p className="text-xs text-[#5A6B5F]">
              Pendaftaran umum dinonaktifkan. Hanya Admin Utama yang dapat membuatkan akun baru
              untuk orang lain.
            </p>
          </div>

          <form
            onSubmit={handleCreateOperator}
            className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold">Buatkan Akun Baru</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <input
                type="text"
                required
                value={opName}
                onChange={(e) => setOpName(e.target.value)}
                placeholder="Nama Lengkap"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="email"
                required
                value={opEmail}
                onChange={(e) => setOpEmail(e.target.value)}
                placeholder="Email Login"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="tel"
                value={opWa}
                onChange={(e) => setOpWa(e.target.value)}
                placeholder="No. WhatsApp"
                className="px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="password"
                required
                minLength={6}
                value={opPassword}
                onChange={(e) => setOpPassword(e.target.value)}
                placeholder="Kata Sandi (min. 6)"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              <select
                value={opRole}
                onChange={(e) => setOpRole(e.target.value as 'operator' | 'admin')}
                className="px-3 py-2 text-sm bg-white border border-[#C5D3C4] rounded-lg"
              >
                <option value="operator">Operator Lapangan</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
            >
              Buat Akun Baru
            </button>
          </form>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {users.map((u) => (
                <div key={u.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#17211B] truncate">{u.fullName}</p>
                      <p className="text-xs text-[#47554B] truncate">{u.email}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        u.isActive ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {u.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-mono font-semibold uppercase text-[#5A6B5F]">
                      Peran: {u.role}
                    </span>
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleUser(u)}
                        className="px-3 min-h-[38px] text-xs font-semibold border border-[#C5D3C4] rounded-lg hover:bg-[#F1F6F2]"
                      >
                        {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Nama</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Peran</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-medium">{u.fullName}</td>
                      <td className="py-3 px-4 text-xs text-[#47554B]">{u.email}</td>
                      <td className="py-3 px-4 text-xs font-semibold uppercase">{u.role}</td>
                      <td className="py-3 px-4 text-xs">
                        <span className={u.isActive ? 'text-[#166534] font-semibold' : 'text-[#B91C1C]'}>
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleUser(u)}
                            className="px-3 py-1 text-xs font-semibold border border-[#C5D3C4] rounded-md hover:bg-[#F1F6F2]"
                          >
                            {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: LOCATIONS & CONTAINERS */}
      {activeTab === 'locations' && (
        <div className="space-y-6">
          <h1 className="font-display text-xl font-bold">
            Manajemen Lokasi Pengumpulan &amp; Wadah Fermentasi
          </h1>

          <form
            onSubmit={handleCreateLocContainer}
            className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold">Tambah Lokasi / Wadah Baru</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <select
                value={lcKind}
                onChange={(e) => setLcKind(e.target.value as 'location' | 'container')}
                className="px-3 py-2 text-sm bg-white border border-[#C5D3C4] rounded-lg"
              >
                <option value="location">Lokasi Pengumpulan</option>
                <option value="container">Wadah Fermentasi</option>
              </select>
              <input
                type="text"
                required
                value={lcCode}
                onChange={(e) => setLcCode(e.target.value.toUpperCase())}
                placeholder="Kode (mis. LOC-02 / DRM-03)"
                className="px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="text"
                required
                value={lcName}
                onChange={(e) => setLcName(e.target.value)}
                placeholder="Nama Lokasi / Wadah"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="text"
                required
                value={lcDetail}
                onChange={(e) => setLcDetail(e.target.value)}
                placeholder="Alamat atau spesifikasi"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              {lcKind === 'container' && (
                <input
                  type="number"
                  required
                  min="1"
                  value={lcCap}
                  onChange={(e) => setLcCap(e.target.value)}
                  placeholder="Kapasitas (L)"
                  className="px-3 py-2 text-sm font-mono border border-[#C5D3C4] rounded-lg"
                />
              )}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
            >
              Simpan Data
            </button>
          </form>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {locContainers.map((item) => (
                <div key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#5A6B5F]">
                        {item.code} · {item.kind === 'location' ? 'Lokasi' : 'Wadah'}
                      </p>
                      <p className="text-sm font-semibold text-[#17211B] mt-0.5">{item.name}</p>
                      <p className="text-xs text-[#5A6B5F]">{item.addressOrDetail}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        item.isActive ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {item.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="font-mono text-xs text-[#47554B] tabular-nums">
                      {item.capacityLiters ? `Kapasitas: ${item.capacityLiters} L` : 'Pos Pengumpulan'}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleLocContainer(item)}
                      className="px-3 min-h-[38px] text-xs font-semibold border border-[#C5D3C4] rounded-lg hover:bg-[#F1F6F2]"
                    >
                      {item.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Jenis</th>
                    <th className="py-3 px-4">Nama &amp; Detail</th>
                    <th className="py-3 px-4 text-right">Kapasitas</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {locContainers.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 px-4 font-mono text-xs font-semibold">{item.code}</td>
                      <td className="py-3 px-4 text-xs">
                        {item.kind === 'location' ? 'Lokasi' : 'Wadah'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{item.name}</div>
                        <div className="text-xs text-[#5A6B5F]">{item.addressOrDetail}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {item.capacityLiters ? `${item.capacityLiters} L` : '-'}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className={item.isActive ? 'text-[#166534] font-semibold' : 'text-[#B91C1C]'}>
                          {item.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleLocContainer(item)}
                          className="px-3 py-1 text-xs font-semibold border border-[#C5D3C4] rounded-md"
                        >
                          {item.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ENVIRONMENTAL AREAS */}
      {activeTab === 'areas' && (
        <div className="space-y-6">
          <h1 className="font-display text-xl font-bold">Manajemen Area Lingkungan Penyaluran</h1>

          <form
            onSubmit={handleCreateArea}
            className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                type="text"
                required
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                placeholder="Nama Area (mis. Taman RT 05)"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="text"
                required
                value={areaCoord}
                onChange={(e) => setAreaCoord(e.target.value)}
                placeholder="Nama Koordinator"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="text"
                value={areaNotes}
                onChange={(e) => setAreaNotes(e.target.value)}
                placeholder="Catatan jadwal / kebutuhan"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
            >
              Tambah Area Lingkungan
            </button>
          </form>

          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {areas.map((a) => (
                <div key={a.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#17211B]">{a.name}</p>
                      <p className="text-xs text-[#47554B] mt-0.5">Koordinator: {a.coordinatorName}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        a.isActive ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {a.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  {a.notes && <p className="text-xs text-[#5A6B5F]">{a.notes}</p>}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleArea(a)}
                      className="px-3 min-h-[38px] text-xs font-semibold border border-[#C5D3C4] rounded-lg hover:bg-[#F1F6F2]"
                    >
                      {a.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Area Lingkungan</th>
                    <th className="py-3 px-4">Koordinator</th>
                    <th className="py-3 px-4">Catatan</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {areas.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-medium">{a.name}</td>
                      <td className="py-3 px-4 text-xs">{a.coordinatorName}</td>
                      <td className="py-3 px-4 text-xs text-[#5A6B5F]">{a.notes || '-'}</td>
                      <td className="py-3 px-4 text-xs">
                        <span className={a.isActive ? 'text-[#166534] font-semibold' : 'text-[#B91C1C]'}>
                          {a.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleArea(a)}
                          className="px-3 py-1 text-xs font-semibold border border-[#C5D3C4] rounded-md"
                        >
                          {a.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: EDUCATION GUIDES */}
      {activeTab === 'education' && (
        <div className="space-y-6">
          <h1 className="font-display text-xl font-bold">Manajemen Panduan Edukasi</h1>

          <form
            onSubmit={handleCreateGuide}
            className="bg-white border border-[#E2E8E1] rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold">Tambah Artikel Panduan Baru</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={eduCat}
                onChange={(e) => setEduCat(e.target.value)}
                placeholder="Kategori (mis. Panduan Praktik)"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
              <input
                type="text"
                required
                value={eduTitle}
                onChange={(e) => setEduTitle(e.target.value)}
                placeholder="Judul Panduan"
                className="px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
              />
            </div>
            <input
              type="text"
              required
              value={eduSummary}
              onChange={(e) => setEduSummary(e.target.value)}
              placeholder="Ringkasan singkat"
              className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
            />
            <textarea
              required
              rows={3}
              value={eduContent}
              onChange={(e) => setEduContent(e.target.value)}
              placeholder="Isi panduan lengkap untuk warga..."
              className="w-full px-3 py-2 text-sm border border-[#C5D3C4] rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
            >
              Terbitkan Panduan
            </button>
          </form>

          <div className="space-y-3">
            {guides.map((g) => (
              <div
                key={g.id}
                className="bg-white border border-[#E2E8E1] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-xs text-[#5A6B5F]">
                    {g.category} · {g.isPublished ? 'Dipublikasikan' : 'Disembunyikan'}
                  </p>
                  <h3 className="font-display font-semibold text-base">{g.title}</h3>
                  <p className="text-xs text-[#47554B]">{g.summary}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleGuide(g)}
                    className="px-3 min-h-[38px] text-xs font-semibold border border-[#C5D3C4] rounded-md"
                  >
                    {g.isPublished ? 'Sembunyikan' : 'Publikasikan'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteGuide(g.id)}
                    className="px-3 min-h-[38px] text-xs font-semibold text-[#B91C1C] border border-red-200 rounded-md"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: STOCK LEDGER */}
      {activeTab === 'ledger' && (
        <div className="space-y-5">
          <h1 className="font-display text-xl font-bold">Riwayat Transaksi Stok (Stock Ledger)</h1>
          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {transactions.map((t) => (
                <div key={t.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#17211B]">
                        {t.transactionType}
                      </p>
                      <p className="font-mono text-xs text-[#5A6B5F] mt-0.5">
                        {formatDateId(t.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        t.deltaLiters >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {t.deltaLiters >= 0 ? `+${t.deltaLiters}` : t.deltaLiters} L
                    </span>
                  </div>
                  <p className="text-xs text-[#3F4E44]">{t.notes}</p>
                  <p className="text-xs font-mono text-[#5A6B5F] tabular-nums">
                    Saldo Akhir: <span className="font-semibold text-[#17211B]">{t.balanceAfter} L</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">Jenis</th>
                    <th className="py-3 px-4 text-right">Mutasi</th>
                    <th className="py-3 px-4 text-right">Saldo Akhir</th>
                    <th className="py-3 px-4">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        {formatDateId(t.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold">{t.transactionType}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          t.deltaLiters >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {t.deltaLiters >= 0 ? `+${t.deltaLiters}` : t.deltaLiters} L
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {t.balanceAfter} L
                      </td>
                      <td className="py-3 px-4 text-xs text-[#3F4E44]">{t.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="space-y-5">
          <h1 className="font-display text-xl font-bold">Audit Log Aktivitas Sistem</h1>
          <div className="bg-white border border-[#E2E8E1] rounded-xl overflow-hidden">
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E2E8E1]">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#17211B]">{log.action}</span>
                    <span className="font-mono text-xs text-[#5A6B5F] shrink-0">
                      {log.entityType}#{log.entityId}
                    </span>
                  </div>
                  <p className="text-xs text-[#3F4E44]">{log.details}</p>
                  <div className="flex items-center justify-between text-xs text-[#5A6B5F] pt-1 border-t border-[#E2E8E1]">
                    <span>
                      <strong className="text-[#17211B]">{log.actorName}</strong> ({log.actorRole})
                    </span>
                    <span className="font-mono">{formatDateId(log.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F6F2] border-b border-[#E2E8E1] text-xs font-semibold text-[#3F4E44]">
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">Aktor</th>
                    <th className="py-3 px-4">Aksi</th>
                    <th className="py-3 px-4">Entitas</th>
                    <th className="py-3 px-4">Rincian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E1] text-sm">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        {formatDateId(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-semibold">{log.actorName}</span>{' '}
                        <span className="text-[#5A6B5F]">({log.actorRole})</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold">{log.action}</td>
                      <td className="py-3 px-4 font-mono text-xs">
                        {log.entityType}#{log.entityId}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#3F4E44]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: REPORTS & CSV EXPORT */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-xl font-bold">Laporan &amp; Ekspor Data CSV</h1>
            <p className="text-xs text-[#5A6B5F] mt-1">
              Unduh seluruh data operasional dalam format CSV yang kompatibel dengan Microsoft
              Excel dan Google Sheets.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                {
                  type: 'transactions',
                  title: 'Laporan Stock Ledger',
                  desc: 'Seluruh transaksi masuk/keluar/pembalikan stok cairan eco-enzyme.',
                },
                {
                  type: 'batches',
                  title: 'Laporan Batch Fermentasi',
                  desc: 'Data bahan 3:1:10, tanggal mulai, estimasi panen, dan hasil panen.',
                },
                {
                  type: 'requests',
                  title: 'Laporan Permintaan Warga',
                  desc: 'Daftar tiket permintaan warga beserta status dan volume alokasi.',
                },
                {
                  type: 'deposits',
                  title: 'Laporan Setoran Sampah',
                  desc: 'Catatan berat sampah organik dari warga dan hasil verifikasi.',
                },
                {
                  type: 'distributions',
                  title: 'Laporan Penyaluran Lingkungan',
                  desc: 'Riwayat penyaluran area lingkungan beserta penanggung jawab.',
                },
                {
                  type: 'audit',
                  title: 'Laporan Audit Log',
                  desc: 'Rekam jejak seluruh perubahan data oleh admin, operator, dan warga.',
                },
              ] as const
            ).map((card) => (
              <div
                key={card.type}
                className="bg-white border border-[#E2E8E1] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <h2 className="font-display font-semibold text-base">{card.title}</h2>
                  <p className="text-xs text-[#47554B]">{card.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadCsv(card.type)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh CSV</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
