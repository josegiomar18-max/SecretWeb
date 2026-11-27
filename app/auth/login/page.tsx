// ============================================================================
// app/auth/login/page.tsx — Página de inicio de sesión (Server Component)
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import LoginForm from './login-form';
import { Gift } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';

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

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const { redirectTo: rawRedirect } = await searchParams;
  const redirectTo =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard';

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      redirect(redirectTo);
    }
  }

  return <LoginForm />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
