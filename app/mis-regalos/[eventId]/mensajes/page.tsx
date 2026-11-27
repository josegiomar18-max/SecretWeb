// ============================================================================
// app/mis-regalos/[eventId]/mensajes/page.tsx — Página de mensajes anónimos
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, MessageCircle, ShieldAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getMyParticipantInEvent } from '@/services/participant.service';
import { getAnonymousMessagesFeed } from '@/services/message.service';
import AnonymousMessagesPanel from '@/components/messages/AnonymousMessagesPanel';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';

export const metadata = {
  title: 'Mensajes anónimos',
};

async function MessagesContent({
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
    redirect(`/auth/login?redirectTo=/mis-regalos/${encodeURIComponent(eventId)}/mensajes`);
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
            Acceso restringido
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            Debes participar en este intercambio para usar los mensajes anónimos.
          </p>
          <Link href="/dashboard" className="sg-btn-primary inline-flex">
            Volver a mis eventos
          </Link>
        </div>
      </div>
    );
  }

  const isDrawn = event.status === 'drawn' || event.status === 'completed';

  const [{ data: feed }, assignmentRes] = await Promise.all([
    getAnonymousMessagesFeed(supabase, event.id, user.id),
    isDrawn
      ? supabase.rpc('get_my_assignment', { p_event_id: event.id })
      : Promise.resolve({ data: null }),
  ]);

  const receiverName =
    Array.isArray(assignmentRes.data) && assignmentRes.data.length > 0
      ? assignmentRes.data[0].receiver_name
      : null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-6">
      <Link
        href={`/mis-regalos/${event.id}`}
        className="inline-flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a mi espacio en {event.name}
      </Link>

      <div>
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--sg-emerald)] mb-1">
          <MessageCircle className="w-4 h-4" />
          <span>Mensajería anónima</span>
        </div>
        <h1 className="text-3xl font-bold text-[var(--sg-text-primary)]">
          Mensajes de {event.name}
        </h1>
        <p className="text-sm text-[var(--sg-text-secondary)] mt-1">
          Envía pistas sin revelar tu nombre y lee los mensajes que te dejó tu amigo secreto.
        </p>
      </div>

      <AnonymousMessagesPanel
        eventId={event.id}
        eventStatus={event.status}
        receiverName={receiverName}
        initialReceived={feed?.received ?? []}
        initialSent={feed?.sent ?? []}
      />
    </div>
  );
}

export default function MensajesAnonimosPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  return (
    <div className="min-h-[calc(100vh-4rem)] sg-pattern-bg">
      <Suspense
        fallback={
          <div className="max-w-5xl mx-auto px-4 py-10">
            <div className="sg-card p-8 animate-pulse space-y-4">
              <div className="h-10 bg-gray-200 rounded w-1/3" />
              <div className="h-64 bg-gray-100 rounded-xl" />
            </div>
          </div>
        }
      >
        <MessagesContent params={params} />
      </Suspense>
    </div>
  );
}
