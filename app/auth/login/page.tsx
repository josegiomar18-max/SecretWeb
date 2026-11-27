// ============================================================================
// app/auth/login/page.tsx — Página de inicio de sesión (Server Component)
// ============================================================================
// Next.js 16 requiere que las páginas con hooks del cliente (useState,
// useSearchParams) estén envueltas en un Suspense boundary.
// Por eso separamos: este archivo es el Server Component que envuelve,
// y LoginForm es el Client Component con la lógica interactiva.
// ============================================================================

import { Suspense } from 'react';
import LoginForm from './login-form';
import { Gift } from 'lucide-react';

// Fallback mientras carga el Client Component
function LoginSkeleton() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 sg-pattern-bg">
      <div className="w-full max-w-md">
        <div className="sg-card p-8 text-center">
          <Gift className="w-8 h-8 text-[var(--sg-emerald)] mx-auto mb-4 animate-pulse" />
          <p className="text-[var(--sg-text-secondary)]">Cargando...</p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
