import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, KeyRound } from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { PublicLayout } from '../components/PublicLayout';
import type { AuthUser, UserRole } from '../types';

interface AuthStatusResponse {
  adminClaimed: boolean;
  envPasscodeActive: boolean;
  hasOperators: boolean;
}

export function LoginPage() {
  const { user, loginSuccess } = useAuth();
  const navigate = useNavigate();

  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [roleTab, setRoleTab] = useState<UserRole>('operator');

  // Standard Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // First-run Admin Claim state
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimWa, setClaimWa] = useState('');
  const [claimPassword, setClaimPassword] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/admin' : '/', { replace: true });
      return;
    }

    let active = true;
    async function checkStatus() {
      try {
        const res = await api.get<AuthStatusResponse>('/auth/status');
        if (!active) return;
        setStatus(res.data);
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    checkStatus();
    return () => {
      active = false;
    };
  }, [user, navigate]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/claim-admin', {
        fullName: claimName,
        email: claimEmail,
        whatsapp: claimWa,
        password: claimPassword,
      });
      loginSuccess(res.data.token, res.data.user);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/login', {
        email,
        password,
        role: roleTab,
      });
      loginSuccess(res.data.token, res.data.user);
      navigate(res.data.user.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 sm:px-6 py-6 sm:py-12">
        {loading ? (
          <div className="bg-white border border-[#E2E8E1] rounded-xl p-6 sm:p-8 text-center text-sm text-[#5A6B5F]">
            Memeriksa status portal pengurus...
          </div>
        ) : status && !status.adminClaimed ? (
          <div className="bg-white border border-[#E2E8E1] rounded-xl p-5 sm:p-8 space-y-5 sm:space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#166534]">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-xs font-semibold">Aktivasi Awal Sistem</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-[#17211B]">
                Aktivasi 1 Akun Admin Utama
              </h1>
              <p className="text-sm text-[#47554B]">
                Pengaturan awal satu kali pakai untuk mengaktifkan 1 akun Admin Utama. Setelah akun
                ini aktif, pendaftaran publik otomatis dikunci dan hanya Admin yang dapat membuatkan
                akun untuk orang lain.
              </p>
            </div>

            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-[#B91C1C]">
                {error}
              </div>
            )}

            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Nama Lengkap Admin</label>
                <input
                  type="text"
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  placeholder="Contoh: Ketua Pengelola RW 01"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Email Admin</label>
                <input
                  type="email"
                  required
                  value={claimEmail}
                  onChange={(e) => setClaimEmail(e.target.value)}
                  placeholder="admin@lingkungan.id"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Nomor WhatsApp (Opsional)</label>
                <input
                  type="tel"
                  value={claimWa}
                  onChange={(e) => setClaimWa(e.target.value)}
                  placeholder="081234567890"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">
                  Kata Sandi Baru (Min. 8 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg transition-colors"
              >
                {submitting ? 'Menyimpan...' : 'Aktifkan Akun Admin Utama'}
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-white border border-[#E2E8E1] rounded-xl p-5 sm:p-8 space-y-5 sm:space-y-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[#166534]">
                <KeyRound className="w-5 h-5" />
                <span className="text-xs font-semibold">Portal Pengurus</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-[#17211B]">
                Masuk ke Dashboard
              </h1>
              <p className="text-sm text-[#47554B]">
                Pilih peran Anda untuk mengelola produksi, pemanenan, atau administrasi sistem.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F6F2] border border-[#E2E8E1] rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setRoleTab('operator');
                  setError('');
                }}
                className={`min-h-[40px] py-2 text-xs font-semibold rounded-md transition-colors ${
                  roleTab === 'operator'
                    ? 'bg-white text-[#166534] border border-[#E2E8E1]'
                    : 'text-[#47554B] hover:text-[#17211B]'
                }`}
              >
                Operator Lapangan
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab('admin');
                  setError('');
                }}
                className={`min-h-[40px] py-2 text-xs font-semibold rounded-md transition-colors ${
                  roleTab === 'admin'
                    ? 'bg-white text-[#166534] border border-[#E2E8E1]'
                    : 'text-[#47554B] hover:text-[#17211B]'
                }`}
              >
                Admin Utama
              </button>
            </div>

            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-[#B91C1C]">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Email Pengurus</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@lingkungan.id"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#17211B]">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C5D3C4] rounded-lg focus:outline-none focus:border-[#166534]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 rounded-lg transition-colors"
              >
                {submitting
                  ? 'Memverifikasi...'
                  : roleTab === 'admin'
                    ? 'Masuk sebagai Admin Utama'
                    : 'Masuk sebagai Operator'}
              </button>
            </form>

            {roleTab === 'operator' && status && !status.hasOperators && (
              <p className="text-xs text-[#5A6B5F] pt-2 border-t border-[#E2E8E1]">
                Belum memiliki akun? Pendaftaran umum ditutup—minta <strong>Admin Utama</strong>{' '}
                membuatkan akun Anda melalui menu Kelola Akun di Dashboard Admin.
              </p>
            )}
            {roleTab === 'admin' && (
              <p className="text-xs text-[#5A6B5F] pt-2 border-t border-[#E2E8E1]">
                Pendaftaran akun publik dinonaktifkan. Hanya Admin Utama yang dapat membuat dan
                mengelola akun pengguna lain.
              </p>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
