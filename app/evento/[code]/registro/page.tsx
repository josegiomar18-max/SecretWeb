// ============================================================================
// app/evento/[code]/registro/page.tsx — Página de registro de participante
// ============================================================================

import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getPublicEventByCode } from '@/services/event.service';
import { formatDate } from '@/lib/utils';
import ParticipantForm from '@/components/participants/ParticipantForm';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';

export const metadata = {
  title: 'Registro al intercambio',
};

async function RegisterContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SupabaseSetupBanner />;
  }

  const { code } = await params;
  const supabase = await createClient();

  const { data: event, error } = await getPublicEventByCode(supabase, code);

  if (error || !event) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="sg-card p-8 space-y-4">
          <XCircle className="w-14 h-14 text-amber-500 mx-auto" />
          <h1 className="text-2xl font-bold text-[var(--sg-text-primary)]">
            Evento no encontrado
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            El código de invitación no es válido o el intercambio fue eliminado.
          </p>
          <Link href="/" className="sg-btn-primary inline-flex">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Verificar si ya está registrado
  if (user) {
    const { data: existingParticipant } = await supabase
      .from('participants')
      .select('id')
      .eq('event_id', event.id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existingParticipant) {
      return (
        <div className="max-w-lg mx-auto px-4 py-16 text-center">
          <div className="sg-card p-8 space-y-4">
            <CheckCircle2 className="w-14 h-14 text-[var(--sg-emerald)] mx-auto" />
            <h1 className="text-2xl font-bold text-[var(--sg-text-primary)]">
              Ya estás inscrito en {event.name}
            </h1>
            <p className="text-sm text-[var(--sg-text-secondary)]">
              Tu registro ya fue confirmado anteriormente. Puedes revisar o completar tu lista de
              deseos desde tu espacio privado.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Link href={`/mis-regalos/${event.id}`} className="sg-btn-primary">
                Ir a mi espacio
              </Link>
              <Link href={`/evento/${encodeURIComponent(code)}`} className="sg-btn-secondary">
                Ver invitación
              </Link>
            </div>
          </div>
        </div>
      );
    }
  }

  // Verificar si el evento acepta nuevos registros
  const now = new Date();
  const isPastDeadline = now > new Date(event.registration_deadline);
  const isFull = event.participant_count >= event.max_participants;
  const canRegister = event.status === 'open' && !isPastDeadline && !isFull;

  if (!canRegister) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="sg-card p-8 space-y-4">
          <XCircle className="w-14 h-14 text-amber-500 mx-auto" />
          <h1 className="text-2xl font-bold text-[var(--sg-text-primary)]">
            Inscripciones cerradas
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            {event.status === 'drawn' || event.status === 'completed'
              ? 'El sorteo de este intercambio ya se llevó a cabo.'
              : isFull
                ? 'Este intercambio ya alcanzó el límite máximo de participantes.'
                : isPastDeadline
                  ? 'La fecha límite de inscripción ha expirado.'
                  : 'El organizador aún no abre las inscripciones o las cerró.'}
          </p>
          <Link href={`/evento/${encodeURIComponent(code)}`} className="sg-btn-secondary inline-flex">
            Volver al detalle del evento
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <Link
        href={`/evento/${encodeURIComponent(code)}`}
        className="inline-flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a la invitación
      </Link>

      {/* Resumen compacto del evento */}
      <div className="bg-emerald-950 text-white rounded-2xl p-6 mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--sg-gold)] mb-1">
          Te estás uniendo a
        </p>
        <h1 className="text-2xl font-bold mb-2">{event.name}</h1>
        <div className="flex flex-wrap gap-4 text-xs text-emerald-100">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[var(--sg-gold)]" />
            Entrega: {formatDate(event.delivery_date)}
          </span>
          <span>
            Inscritos: {event.participant_count}/{event.max_participants}
          </span>
        </div>
      </div>

      <ParticipantForm
        eventId={event.id}
        eventName={event.name}
        inviteCode={code}
        authenticatedEmail={user?.email ?? null}
      />
    </div>
  );
}

export default function RegistroEventoPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <div className="min-h-[calc(100vh-4rem)] sg-pattern-bg">
      <Suspense
        fallback={
          <div className="max-w-2xl mx-auto px-4 py-12">
            <div className="sg-card p-8 animate-pulse space-y-4">
              <div className="h-24 bg-emerald-100 rounded-xl" />
              <div className="h-48 bg-gray-100 rounded-xl" />
            </div>
          </div>
        }
      >
        <RegisterContent params={params} />
      </Suspense>
    </div>
  );
}
