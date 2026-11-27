// ============================================================================
// components/layout/Navbar.tsx — Barra de navegación global
// ============================================================================
// Muestra el logo de Secret Gift, enlaces principales y estado de sesión.
// Es un Client Component que escucha `onAuthStateChange` de Supabase para
// actualizarse al instante al iniciar o cerrar sesión, sin bloquear el
// renderizado estático (compatible con Next.js 16 cacheComponents).
// ============================================================================

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Gift,
  LayoutDashboard,
  PlusCircle,
  LogIn,
  LogOut,
  Menu,
  X,
  UserCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const isBrowserSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('tu-proyecto')
);

export default function Navbar() {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authLoaded, setAuthLoaded] = useState(!isBrowserSupabaseConfigured);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isBrowserSupabaseConfigured) {
      return;
    }

    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
      setAuthLoaded(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      setAuthLoaded(true);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const navLinkClass = (href: string) => {
    const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
    return `inline-flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg transition-colors ${
      isActive
        ? 'bg-emerald-50 text-[var(--sg-emerald)]'
        : 'text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] hover:bg-emerald-50/50'
    }`;
  };

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-emerald-900/10">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <Gift className="w-5 h-5 text-[var(--sg-emerald)]" strokeWidth={2} />
          </div>
          <span className="text-xl font-bold text-[var(--sg-text-primary)] tracking-tight">
            Secret<span className="text-[var(--sg-gold-dark)]"> Gift</span>
          </span>
        </Link>

        {/* Navegación Desktop */}
        <nav className="hidden md:flex items-center gap-1">
          <Link href="/#como-funciona" className={navLinkClass('/#como-funciona')}>
            ¿Cómo funciona?
          </Link>
          <Link href="/#unirme" className={navLinkClass('/#unirme')}>
            Unirme
          </Link>
          {userEmail && (
            <Link href="/dashboard" className={navLinkClass('/dashboard')}>
              <LayoutDashboard className="w-4 h-4" />
              Mis eventos
            </Link>
          )}
          <Link href="/crear-evento" className={navLinkClass('/crear-evento')}>
            <PlusCircle className="w-4 h-4" />
            Crear intercambio
          </Link>
        </nav>

        {/* Acciones de sesión Desktop */}
        <div className="hidden md:flex items-center gap-3">
          {!authLoaded ? (
            <div className="w-28 h-9 rounded-lg bg-gray-100 animate-pulse" />
          ) : userEmail ? (
            <div className="flex items-center gap-2">
              <span
                title={userEmail}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--sg-emerald-dark)] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full max-w-[180px] truncate"
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{userEmail}</span>
              </span>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sg-text-secondary)] hover:text-red-600 px-2.5 py-2 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-4 h-4" />
                  Salir
                </button>
              </form>
            </div>
          ) : (
            <Link href="/auth/login" className="sg-btn-primary text-sm py-2 px-4">
              <LogIn className="w-4 h-4" />
              Iniciar sesión
            </Link>
          )}
        </div>

        {/* Botón menú móvil */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-[var(--sg-text-secondary)] hover:bg-emerald-50"
          aria-label="Abrir menú de navegación"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Menú móvil desplegable */}
      {mobileOpen && (
        <div className="md:hidden border-t border-emerald-900/10 bg-white px-4 py-4 space-y-2">
          <Link
            href="/#como-funciona"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--sg-text-secondary)] hover:bg-emerald-50"
          >
            ¿Cómo funciona?
          </Link>
          <Link
            href="/#unirme"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--sg-text-secondary)] hover:bg-emerald-50"
          >
            Unirme a un intercambio
          </Link>
          <Link
            href="/crear-evento"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--sg-emerald)] bg-emerald-50"
          >
            <PlusCircle className="w-4 h-4" />
            Crear intercambio
          </Link>
          {userEmail ? (
            <>
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--sg-text-primary)] hover:bg-emerald-50"
              >
                <LayoutDashboard className="w-4 h-4" />
                Mis eventos
              </Link>
              <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--sg-text-muted)] truncate">
                  {userEmail}
                </span>
                <form action="/auth/signout" method="post">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 text-sm font-medium text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Cerrar sesión
                  </button>
                </form>
              </div>
            </>
          ) : (
            <Link
              href="/auth/login"
              onClick={() => setMobileOpen(false)}
              className="sg-btn-primary w-full text-sm mt-2"
            >
              <LogIn className="w-4 h-4" />
              Iniciar sesión
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
