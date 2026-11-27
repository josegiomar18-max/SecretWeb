// ============================================================================
// app/mis-regalos/[eventId]/page.tsx — Espacio privado del participante
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Gift,
  Lock,
  MessageCircle,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  getMyParticipantInEvent,
  getParticipantsSummary,
} from '@/services/participant.service';
import { getMyWishes } from '@/services/wish.service';
import { getAnonymousMessagesFeed } from '@/services/message.service';
import {
  formatDateTime,
  formatPrice,
  getCategoryLabel,
  getStatusColor,
  getStatusLabel,
} from '@/lib/utils';
import GiftReveal from '@/components/reveal/GiftReveal';
import DeliveryCountdown from '@/components/reveal/DeliveryCountdown';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';

export const metadata = {
  title: 'Mi intercambio',
};

async function ParticipantSpaceContent({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ deseosGuardados?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SupabaseSetupBanner />;
  }

  const [{ eventId }, query] = await Promise.all([params, searchParams]);
  const deseosGuardados = query.deseosGuardados === '1';

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/auth/login?redirectTo=/mis-regalos/${encodeURIComponent(eventId)}`);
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
            No estás inscrito en este intercambio
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            Solo los participantes registrados pueden acceder a este espacio.
          </p>
          <Link href="/dashboard" className="sg-btn-primary inline-flex">
            Volver a mis eventos
          </Link>
        </div>
      </div>
    );
  }

  const isDrawn = event.status === 'drawn' || event.status === 'completed';

  const [
    { data: participantsSummary },
    { data: myWishes },
    { data: messagesFeed },
    assignmentRes,
    receiverWishesRes,
  ] = await Promise.all([
    getParticipantsSummary(supabase, event.id),
    getMyWishes(supabase, participant.id),
    isDrawn
      ? getAnonymousMessagesFeed(supabase, event.id, user.id)
      : Promise.resolve({ data: null }),
    isDrawn
      ? supabase.rpc('get_my_assignment', { p_event_id: event.id })
      : Promise.resolve({ data: null }),
    isDrawn
      ? supabase.rpc('get_receiver_wishes', { p_event_id: event.id })
      : Promise.resolve({ data: null }),
  ]);

  const myAssignment =
    Array.isArray(assignmentRes.data) && assignmentRes.data.length > 0
      ? assignmentRes.data[0]
      : null;
  const receiverWishes = receiverWishesRes.data ?? [];
  const receivedCount = messagesFeed?.received.length ?? 0;
  const sentCount = messagesFeed?.sent.length ?? 0;
  const prefs = participant.preferences ?? {};

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a mis eventos
      </Link>

      {deseosGuardados && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="w-5 h-5 text-[var(--sg-emerald)] shrink-0" />
          <span>¡Tus 3 opciones de regalo y preferencias se guardaron correctamente!</span>
        </div>
      )}

      {/* Cabecera del evento */}
      <div className="sg-gradient rounded-2xl p-6 sm:p-8 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--sg-gold)]">
            Espacio de {participant.name}
          </span>
          <span className={`sg-badge ${getStatusColor(event.status)}`}>
            {getStatusLabel(event.status)}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold mb-2">{event.name}</h1>
        <p className="text-sm text-emerald-100 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[var(--sg-gold)]" />
          Entrega de regalos: {formatDateTime(event.delivery_date)}
        </p>
      </div>

      {/* Recordatorio y cuenta regresiva */}
      <DeliveryCountdown
        deliveryDate={event.delivery_date}
        eventCompleted={event.status === 'completed'}
      />

      {/* Revelación interactiva del Amigo Secreto */}
      {isDrawn && myAssignment ? (
        <GiftReveal
          eventId={event.id}
          currency={event.currency}
          receiverName={myAssignment.receiver_name}
          receiverWishes={receiverWishes}
          receiverPreferences={myAssignment.receiver_preferences ?? {}}
        />
      ) : (
        <div className="sg-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[var(--sg-emerald)]" />
            <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
              Tu Amigo Secreto
            </h2>
          </div>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            {isDrawn
              ? 'No encontramos una asignación asociada a tu registro (es posible que te hayas inscrito después del sorteo).'
              : 'El sorteo aún no ha sido ejecutado por el organizador. Cuando se realice, aquí podrás abrir tu sobre secreto y ver los deseos de quien te tocó.'}
          </p>
        </div>
      )}

      {/* Acceso a Mensajes Anónimos */}
      {isDrawn && myAssignment && (
        <div className="sg-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-[var(--sg-gold-dark)] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-[var(--sg-text-primary)]">
                Mensajes anónimos
              </h2>
              <p className="text-sm text-[var(--sg-text-secondary)]">
                Recibidos: <strong>{receivedCount}</strong> · Enviados:{' '}
                <strong>{sentCount}</strong>. Envía pistas a {myAssignment.receiver_name} sin
                revelar tu identidad.
              </p>
            </div>
          </div>

          <Link
            href={`/mis-regalos/${event.id}/mensajes`}
            className="sg-btn-primary whitespace-nowrap text-sm"
          >
            Abrir mensajes anónimos
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Mi lista de deseos */}
      <div className="sg-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[var(--sg-emerald)] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-[var(--sg-text-primary)]">
                Tu lista de deseos (3 opciones)
              </h2>
              <p className="text-sm text-[var(--sg-text-secondary)]">
                {participant.wishes_completed
                  ? 'Ya registraste tus tres alternativas de regalo. Puedes editarlas cuando quieras.'
                  : 'Registra tu regalo económico, intermedio y costoso antes del sorteo.'}
              </p>
            </div>
          </div>

          <Link
            href={`/mis-regalos/${event.id}/deseos`}
            className="sg-btn-gold whitespace-nowrap text-sm"
          >
            <Sparkles className="w-4 h-4" />
            {participant.wishes_completed ? 'Editar mis deseos' : 'Completar lista de deseos'}
          </Link>
        </div>

        {myWishes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
            {myWishes.map((wish) => (
              <div
                key={wish.id}
                className="bg-gray-50 border border-gray-200/70 rounded-xl p-4 space-y-1.5"
              >
                <span className="text-xs font-bold text-[var(--sg-emerald)]">
                  {getCategoryLabel(wish.category)}
                </span>
                <p className="font-semibold text-sm text-[var(--sg-text-primary)]">
                  {wish.gift_name}
                </p>
                {wish.estimated_price !== null && (
                  <p className="text-xs font-medium text-[var(--sg-gold-dark)]">
                    Aprox. {formatPrice(wish.estimated_price, event.currency)}
                  </p>
                )}
                {wish.description && (
                  <p className="text-xs text-[var(--sg-text-secondary)]">{wish.description}</p>
                )}
                {wish.product_url &&
                  (wish.product_url.startsWith('http://') ||
                    wish.product_url.startsWith('https://')) && (
                    <a
                      href={wish.product_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sg-emerald)] hover:underline pt-1"
                    >
                      Ver enlace
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
              </div>
            ))}
          </div>
        )}

        {(prefs.favorite_colors?.length ||
          prefs.interests?.length ||
          prefs.personal_tastes ||
          prefs.do_not_want ||
          prefs.additional_info) && (
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 text-xs text-[var(--sg-text-secondary)] space-y-1">
            {prefs.favorite_colors && prefs.favorite_colors.length > 0 && (
              <p>
                <strong>Colores favoritos:</strong> {prefs.favorite_colors.join(', ')}
              </p>
            )}
            {prefs.interests && prefs.interests.length > 0 && (
              <p>
                <strong>Intereses:</strong> {prefs.interests.join(', ')}
              </p>
            )}
            {prefs.personal_tastes && (
              <p>
                <strong>Gustos:</strong> {prefs.personal_tastes}
              </p>
            )}
            {prefs.do_not_want && (
              <p>
                <strong>Prefiero no recibir:</strong> {prefs.do_not_want}
              </p>
            )}
            {prefs.additional_info && (
              <p>
                <strong>Info adicional:</strong> {prefs.additional_info}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Lista de compañeros inscritos (solo nombres) */}
      <div className="sg-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--sg-text-primary)] flex items-center gap-2">
            <Users className="w-5 h-5 text-[var(--sg-emerald)]" />
            Participantes en este intercambio ({participantsSummary.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {participantsSummary.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3 text-sm"
            >
              <span className="font-medium text-[var(--sg-text-primary)]">{p.name}</span>
              {p.wishes_completed ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Deseos listos
                </span>
              ) : (
                <span className="text-xs text-amber-700">Deseos pendientes</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MisRegalosPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ deseosGuardados?: string }>;
}) {
  return (
    <div className="min-h-[calc(100vh-4rem)] sg-pattern-bg">
      <Suspense
        fallback={
          <div className="max-w-4xl mx-auto px-4 py-10">
            <div className="sg-card p-8 animate-pulse space-y-4">
              <div className="h-28 bg-emerald-100 rounded-xl" />
              <div className="h-32 bg-gray-100 rounded-xl" />
            </div>
          </div>
        }
      >
        <ParticipantSpaceContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
