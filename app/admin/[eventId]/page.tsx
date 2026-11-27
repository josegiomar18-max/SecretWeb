// ============================================================================
// app/admin/[eventId]/page.tsx — Panel de administración del organizador
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getEventForOrganizer } from '@/services/event.service';
import {
  getMyParticipantInEvent,
  getParticipantsForOrganizer,
} from '@/services/participant.service';
import OrganizerPanel from '@/components/events/OrganizerPanel';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';
import { isResendConfigured } from '@/lib/notifications/email';
import { isWhatsAppConfigured } from '@/lib/notifications/whatsapp';

export const metadata = {
  title: 'Panel del organizador',
};

async function AdminEventContent({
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
    redirect(`/auth/login?redirectTo=/admin/${encodeURIComponent(eventId)}`);
  }

  const { data: event, error } = await getEventForOrganizer(supabase, eventId, user.id);

  if (error || !event) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="sg-card p-8 space-y-4">
          <ShieldAlert className="w-14 h-14 text-amber-500 mx-auto" />
          <h1 className="text-2xl font-bold text-[var(--sg-text-primary)]">
            Acceso restringido
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            Este intercambio no existe o solo su organizador puede acceder a este panel.
          </p>
          <Link href="/dashboard" className="sg-btn-primary inline-flex">
            Volver a mis eventos
          </Link>
        </div>
      </div>
    );
  }

  const [{ data: participants }, { data: notifications }, { data: myParticipation }] =
    await Promise.all([
      getParticipantsForOrganizer(supabase, event.id),
      supabase
        .from('notifications')
        .select('*')
        .eq('event_id', event.id)
        .order('created_at', { ascending: false }),
      getMyParticipantInEvent(supabase, event.id, user.id),
    ]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a mis eventos
      </Link>

      <OrganizerPanel
        initialEvent={event}
        participants={participants}
        notifications={notifications ?? []}
        organizerIsParticipant={Boolean(myParticipation)}
        emailConfigured={isResendConfigured()}
        whatsappConfigured={isWhatsAppConfigured()}
      />
    </div>
  );
}

export default function AdminEventPage({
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
              <div className="h-10 bg-gray-200 rounded w-1/2" />
              <div className="h-32 bg-emerald-50 rounded-xl" />
              <div className="h-48 bg-gray-100 rounded-xl" />
            </div>
          </div>
        }
      >
        <AdminEventContent params={params} />
      </Suspense>
    </div>
  );
}
