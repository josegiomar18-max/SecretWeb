// ============================================================================
// app/mis-regalos/[eventId]/deseos/page.tsx — Página de Lista de Deseos
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Gift, ShieldAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getMyParticipantInEvent } from '@/services/participant.service';
import { getMyWishes } from '@/services/wish.service';
import WishlistForm from '@/components/wishes/WishlistForm';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';

export const metadata = {
  title: 'Mi lista de deseos',
};

async function WishesContent({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SupabaseSetupBanner />;
  }

  const { eventId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/auth/login?redirectTo=/mis-regalos/${encodeURIComponent(eventId)}/deseos`);
  }

  const [{ data: participant }, { data: event }] = await Promise.all([
    getMyParticipantInEvent(supabase, eventId, user.id),
    supabase.from('events').select('*').eq('id', eventId).maybeSingle(),
  ]);

  if (!participant || !event) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="sg-card p-8 space-y-4">
          <ShieldAlert className="w-14 h-14 text-amber-500 mx-auto" />
          <h1 className="text-2xl font-bold text-[var(--sg-text-primary)]">
            No participas en este evento
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            Debes estar inscrito en el intercambio para registrar tu lista de deseos.
          </p>
          <Link href="/dashboard" className="sg-btn-primary inline-flex">
            Volver a mis eventos
          </Link>
        </div>
      </div>
    );
  }

  const { data: wishes } = await getMyWishes(supabase, participant.id);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <Link
        href={`/mis-regalos/${event.id}`}
        className="inline-flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a mi espacio en {event.name}
      </Link>

      <div>
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--sg-emerald)] mb-1">
          <Gift className="w-4 h-4" />
          <span>Lista de deseos privada</span>
        </div>
        <h1 className="text-3xl font-bold text-[var(--sg-text-primary)]">
          ¿Qué te gustaría recibir?
        </h1>
        <p className="text-sm text-[var(--sg-text-secondary)] mt-1">
          Completa tus tres alternativas. Solo quien te regale podrá consultar esta lista
          después del sorteo.
        </p>
      </div>

      <WishlistForm
        eventId={event.id}
        eventName={event.name}
        eventBudget={event.budget}
        currency={event.currency}
        initialWishes={wishes}
        initialPreferences={participant.preferences ?? {}}
      />
    </div>
  );
}

export default function DeseosPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  return (
    <div className="min-h-[calc(100vh-4rem)] sg-pattern-bg">
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto px-4 py-10">
            <div className="sg-card p-8 animate-pulse space-y-4">
              <div className="h-10 bg-gray-200 rounded w-1/2" />
              <div className="h-44 bg-gray-100 rounded-xl" />
              <div className="h-44 bg-gray-100 rounded-xl" />
            </div>
          </div>
        }
      >
        <WishesContent params={params} />
      </Suspense>
    </div>
  );
}
