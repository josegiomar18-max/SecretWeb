// ============================================================================
// app/crear-evento/page.tsx — Página para crear un intercambio
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Gift } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import CreateEventForm from '@/components/events/CreateEventForm';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';

export const metadata = {
  title: 'Crear intercambio',
};

function toLocalDatetimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function CreateEventContent() {
  if (!isSupabaseConfigured()) {
    return <SupabaseSetupBanner />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?redirectTo=/crear-evento');
  }

  const now = new Date();
  const deadline = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  deadline.setHours(23, 59, 0, 0);
  const delivery = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  delivery.setHours(19, 0, 0, 0);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Ir a mis eventos
      </Link>

      <div className="mb-8">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--sg-emerald)] mb-2">
          <Gift className="w-4 h-4" />
          <span>Nuevo Amigo Secreto</span>
        </div>
        <h1 className="text-3xl font-bold text-[var(--sg-text-primary)]">
          Crear intercambio de regalos
        </h1>
        <p className="text-[var(--sg-text-secondary)] mt-1">
          Configura los detalles de tu evento y genera un enlace único para compartir con tu grupo.
        </p>
      </div>

      <CreateEventForm
        defaultRegistrationDeadline={toLocalDatetimeInput(deadline)}
        defaultDeliveryDate={toLocalDatetimeInput(delivery)}
      />
    </div>
  );
}

export default function CrearEventoPage() {
  return (
    <div className="min-h-[calc(100vh-4rem)] sg-pattern-bg">
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto px-4 py-12">
            <div className="sg-card p-8 animate-pulse space-y-4">
              <div className="h-8 bg-gray-200 rounded w-1/2" />
              <div className="h-40 bg-gray-100 rounded" />
            </div>
          </div>
        }
      >
        <CreateEventContent />
      </Suspense>
    </div>
  );
}
