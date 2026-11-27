// ============================================================================
// components/layout/Footer.tsx — Pie de página compartido
// ============================================================================

import { Gift, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="bg-[var(--sg-bg-dark)] text-[var(--sg-text-on-dark)] py-12">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b border-white/10 pb-8">
          <div className="flex items-center gap-2.5">
            <Gift className="w-6 h-6 text-[var(--sg-gold)]" />
            <div>
              <span className="font-bold text-lg">Secret Gift</span>
              <p className="text-xs text-emerald-200/70">
                Tu amigo secreto, tu regalo y una sorpresa.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-gray-300">
            <Link href="/crear-evento" className="hover:text-[var(--sg-gold)] transition-colors">
              Crear intercambio
            </Link>
            <Link href="/#unirme" className="hover:text-[var(--sg-gold)] transition-colors">
              Unirme con código
            </Link>
            <Link href="/dashboard" className="hover:text-[var(--sg-gold)] transition-colors">
              Mis eventos
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--sg-gold)]" />
            <span>Asignaciones protegidas con Row Level Security (RLS)</span>
          </div>
          <p>© 2026 Secret Gift · Perú (PEN S/)</p>
        </div>
      </div>
    </footer>
  );
}
