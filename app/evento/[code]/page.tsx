// ============================================================================
// app/evento/[code]/page.tsx — Página pública de invitación al intercambio
// ============================================================================
// Accesible sin haber iniciado sesión. Muestra detalles públicos del evento
// mediante `get_event_by_invite_code` sin exponer datos de otros participantes.
// ============================================================================

import { Suspense } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Gift,
  Lock,
  Settings,
  Users,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getPublicEventByCode } from '@/services/event.service';
import {
  formatDateTime,
  formatPrice,
  getStatusColor,
  getStatusLabel,
} from '@/lib/utils';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';

export const metadata = {
  title: 'Invitación al intercambio',
};

async function EventInviteContent({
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
            No encontramos este intercambio
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            Verifica que el código o enlace <code className="bg-gray-100 px-1.5 py-0.5 rounded">{code}</code> esté
            escrito correctamente.
          </p>
          <Link href="/" className="sg-btn-primary inline-flex">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  // Verificar si el visitante ya tiene sesión y si ya participa o es el organizador
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let alreadyJoined = false;
  let isOrganizer = false;

  if (user) {
    const [{ data: myParticipant }, { data: myEvent }] = await Promise.all([
      supabase
        .from('participants')
        .select('id')
        .eq('event_id', event.id)
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('events')
        .select('id')
        .eq('id', event.id)
        .eq('created_by', user.id)
        .maybeSingle(),
    ]);

    alreadyJoined = Boolean(myParticipant);
    isOrganizer = Boolean(myEvent);
  }

  const now = new Date();
  const isPastDeadline = now > new Date(event.registration_deadline);
  const isFull = event.participant_count >= event.max_participants;
  const canRegister = event.status === 'open' && !isPastDeadline && !isFull;

  const progressPercent = Math.min(
    100,
    Math.round((event.participant_count / event.max_participants) * 100)
  );

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
      <div className="sg-card overflow-hidden">
        {/* Cabecera */}
        <div className="sg-gradient px-6 sm:px-8 py-8 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
              <Gift className="w-3.5 h-3.5 text-[var(--sg-gold)]" />
              Invitación de Amigo Secreto
            </span>
            <span className={`sg-badge ${getStatusColor(event.status)}`}>
              {getStatusLabel(event.status)}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold mb-2">{event.name}</h1>
          {event.description && (
            <p className="text-emerald-100 text-sm sm:text-base leading-relaxed">
              {event.description}
            </p>
          )}
        </div>

        {/* Detalles del evento */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-4 flex items-start gap-3">
              <Calendar className="w-5 h-5 text-[var(--sg-emerald)] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-[var(--sg-text-muted)]">
                  Fecha de entrega
                </p>
                <p className="text-sm font-semibold text-[var(--sg-text-primary)] mt-0.5">
                  {formatDateTime(event.delivery_date)}
                </p>
              </div>
            </div>

            <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-4 flex items-start gap-3">
              <Clock className="w-5 h-5 text-[var(--sg-gold-dark)] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-[var(--sg-text-muted)]">
                  Cierre de inscripciones
                </p>
                <p className="text-sm font-semibold text-[var(--sg-text-primary)] mt-0.5">
                  {formatDateTime(event.registration_deadline)}
                </p>
              </div>
            </div>

            {event.budget && (
              <div className="bg-gray-50 border border-gray-200/70 rounded-xl p-4 flex items-start gap-3 sm:col-span-2">
                <Coins className="w-5 h-5 text-[var(--sg-gold-dark)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--sg-text-muted)]">
                    Presupuesto referencial
                  </p>
                  <p className="text-sm font-semibold text-[var(--sg-text-primary)] mt-0.5">
                    {formatPrice(event.budget, event.currency)} ({event.currency})
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Progreso de inscritos */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-[var(--sg-text-primary)]">
                <Users className="w-4 h-4 text-[var(--sg-emerald)]" />
                Participantes inscritos
              </span>
              <span className="font-bold text-[var(--sg-emerald)]">
                {event.participant_count} / {event.max_participants}
              </span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--sg-emerald)] rounded-full transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-[var(--sg-text-muted)]">
              Se necesitan al menos {event.min_participants} participantes para realizar el sorteo.
            </p>
          </div>

          {/* Garantía de privacidad */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
            <Lock className="w-5 h-5 text-[var(--sg-emerald)] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-[var(--sg-text-secondary)]">
              <strong>Tu identidad y asignación están protegidas:</strong> después de
              registrarte podrás ingresar tus 3 opciones de regalo. Ni el organizador podrá
              saber a quién le tocas ni a quién te toca regalar.
            </p>
          </div>

          {/* Acciones según estado */}
          <div className="pt-2 space-y-3">
            {alreadyJoined ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--sg-emerald-dark)]">
                  <CheckCircle2 className="w-5 h-5 text-[var(--sg-emerald)] shrink-0" />
                  <span>Ya estás registrado en este intercambio</span>
                </div>
                <Link
                  href={`/mis-regalos/${event.id}`}
                  className="sg-btn-primary w-full sm:w-auto"
                >
                  Ir a mi espacio
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : canRegister ? (
              <Link
                href={`/evento/${encodeURIComponent(code)}/registro`}
                className="sg-btn-gold w-full py-4 text-base sm:text-lg"
              >
                Registrarme en este intercambio
                <ArrowRight className="w-5 h-5" />
              </Link>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 text-center">
                {event.status === 'drawn' || event.status === 'completed'
                  ? 'El sorteo de este intercambio ya fue realizado.'
                  : isFull
                    ? 'Este intercambio alcanzó el límite máximo de participantes.'
                    : isPastDeadline
                      ? 'La fecha límite de inscripción ya venció.'
                      : 'Las inscripciones están cerradas temporalmente por el organizador.'}
              </div>
            )}

            {isOrganizer && (
              <div className="text-center pt-1">
                <Link
                  href={`/admin/${event.id}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--sg-emerald)] hover:underline"
                >
                  <Settings className="w-4 h-4" />
                  Ir al panel de organizador
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EventoInvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <div className="min-h-[calc(100vh-4rem)] sg-pattern-bg">
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto px-4 py-14">
            <div className="sg-card p-8 animate-pulse space-y-4">
              <div className="h-32 bg-emerald-100 rounded-xl" />
              <div className="h-24 bg-gray-100 rounded-xl" />
            </div>
          </div>
        }
      >
        <EventInviteContent params={params} />
      </Suspense>
    </div>
  );
}
