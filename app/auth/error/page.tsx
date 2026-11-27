// ============================================================================
// app/auth/error/page.tsx — Página de error de autenticación
// ============================================================================

import { Gift, AlertTriangle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function AuthErrorPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 sg-pattern-bg">
      <div className="w-full max-w-md text-center">
        <div className="sg-card p-8">
          <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-[var(--sg-text-primary)] mb-2">
            Error de autenticación
          </h2>
          <p className="text-[var(--sg-text-secondary)] mb-6">
            El enlace de acceso ha expirado o es inválido.
            <br />
            Por favor, solicita un nuevo enlace.
          </p>
          <div className="flex flex-col gap-3">
            <Link href="/auth/login" className="sg-btn-primary w-full">
              <Gift className="w-5 h-5" />
              Solicitar nuevo enlace
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Volver al inicio
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
