// ============================================================================
// components/events/OrganizerPanel.tsx — Panel interactivo del organizador
// ============================================================================
// Muestra estadísticas, enlace compartible, lista de inscritos, estado de
// listas de deseos, controles de estado del evento y resumen de notificaciones.
//
// ⚠️  GARANTÍA DE PRIVACIDAD: Este componente nunca recibe ni muestra
//     asignaciones ni detalles privados de deseos.
// ============================================================================

'use client';

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Gift,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Play,
  RefreshCw,
  Share2,
  ShieldCheck,
  Shuffle,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  formatDateTime,
  formatPrice,
  getStatusColor,
  getStatusLabel,
} from '@/lib/utils';
import type { EventRow, EventStatus, NotificationRow, ParticipantRow } from '@/types/database';

interface OrganizerPanelProps {
  initialEvent: EventRow;
  participants: ParticipantRow[];
  notifications: NotificationRow[];
  organizerIsParticipant: boolean;
  emailConfigured: boolean;
  whatsappConfigured: boolean;
}

export default function OrganizerPanel({
  initialEvent,
  participants,
  notifications,
  organizerIsParticipant,
  emailConfigured,
  whatsappConfigured,
}: OrganizerPanelProps) {
  const router = useRouter();
  const [event, setEvent] = useState<EventRow>(initialEvent);
  const [copied, setCopied] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [showDrawModal, setShowDrawModal] = useState(false);
  const [allowIncompleteWishes, setAllowIncompleteWishes] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [drawSuccessCount, setDrawSuccessCount] = useState<number | null>(null);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  // useSyncExternalStore permite leer window.location.origin en el cliente
  // sin causar hydration mismatch ni usar setState dentro de useEffect.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ''
  );
  const inviteUrl = origin
    ? `${origin}/evento/${event.invite_code}`
    : `/evento/${event.invite_code}`;

  const totalParticipants = participants.length;
  const wishesReadyCount = participants.filter((p) => p.wishes_completed).length;
  const pendingWishesCount = totalParticipants - wishesReadyCount;
  const minReached = totalParticipants >= event.min_participants;
  const allWishesReady = totalParticipants > 0 && pendingWishesCount === 0;
  const canStartDraw =
    (event.status === 'open' || event.status === 'closed') && minReached;

  const sentNotifications = notifications.filter((n) => n.status === 'sent').length;
  const failedNotifications = notifications.filter((n) => n.status === 'failed').length;
  const pendingNotifications = notifications.filter((n) => n.status === 'pending').length;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback silencioso si el navegador restringe clipboard
    }
  };

  const handleStatusChange = async (newStatus: EventStatus) => {
    setUpdatingStatus(true);
    setStatusError(null);

    try {
      const response = await fetch(`/api/events/${event.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      const result = await response.json();
      if (!response.ok) {
        setStatusError(result.error ?? 'No se pudo actualizar el estado');
      } else {
        setEvent(result.event);
        router.refresh();
      }
    } catch {
      setStatusError('Error de conexión al actualizar el estado.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleExecuteDraw = async () => {
    setDrawing(true);
    setDrawError(null);

    try {
      const response = await fetch('/api/draw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: event.id,
          allow_incomplete_wishes: allWishesReady ? false : allowIncompleteWishes,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setDrawError(result.error ?? 'No se pudo ejecutar el sorteo.');
        setDrawing(false);
        return;
      }

      setEvent((prev) => ({ ...prev, status: 'drawn' }));
      setDrawSuccessCount(result.total_assignments ?? totalParticipants);
      if (result.notifications) {
        const n = result.notifications;
        setNotifFeedback(
          `Notificaciones procesadas: ${n.emailsSent} correo(s) enviado(s), ${n.emailsFailed} fallido(s)` +
            (n.whatsappConfigured
              ? `, ${n.whatsappSent} WhatsApp enviado(s).`
              : ' (WhatsApp no configurado).')
        );
      }
      setShowDrawModal(false);
      router.refresh();
    } catch {
      setDrawError('Error de conexión al ejecutar el sorteo.');
    } finally {
      setDrawing(false);
    }
  };

  const handleNotificationAction = async (
    action: 'retry_draw_notifications' | 'send_delivery_reminder'
  ) => {
    setNotifLoading(true);
    setNotifFeedback(null);
    setNotifError(null);

    try {
      const response = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: event.id, action }),
      });

      const result = await response.json();
      if (!response.ok) {
        setNotifError(result.error ?? 'No se pudieron enviar las notificaciones.');
      } else {
        const s = result.summary;
        if (action === 'retry_draw_notifications') {
          setNotifFeedback(
            `Reintento completado: ${s.emailsSent} correo(s) nuevo(s), ${s.emailsFailed} con error, ${s.emailsSkipped} ya habían sido enviados.`
          );
        } else {
          setNotifFeedback(
            `Recordatorio de entrega: ${s.emailsSent} correo(s) enviado(s), ${s.emailsFailed} con error.`
          );
        }
        router.refresh();
      }
    } catch {
      setNotifError('Error de conexión al procesar notificaciones.');
    } finally {
      setNotifLoading(false);
    }
  };

  const participantNameMap = new Map(participants.map((p) => [p.id, p.name]));

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `🎁 ¡Te invito al Amigo Secreto "${event.name}"! Regístrate y agrega tu lista de deseos aquí: ${inviteUrl}`
  )}`;

  return (
    <div className="space-y-8">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--sg-emerald)]">
              Panel del Organizador
            </span>
            <span className={`sg-badge ${getStatusColor(event.status)}`}>
              {getStatusLabel(event.status)}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--sg-text-primary)]">
            {event.name}
          </h1>
          {event.description && (
            <p className="text-sm text-[var(--sg-text-secondary)] mt-1 max-w-2xl">
              {event.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {organizerIsParticipant ? (
            <Link href={`/mis-regalos/${event.id}`} className="sg-btn-primary text-sm">
              <Gift className="w-4 h-4" />
              Mi espacio de participante
            </Link>
          ) : (
            event.status === 'open' && (
              <Link
                href={`/evento/${event.invite_code}/registro`}
                className="sg-btn-secondary text-sm"
              >
                <UserPlus className="w-4 h-4" />
                Participar también en el sorteo
              </Link>
            )
          )}
        </div>
      </div>

      {/* Banner de privacidad obligatoria */}
      <div className="bg-emerald-950 text-white rounded-2xl p-5 flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
          <Lock className="w-5 h-5 text-[var(--sg-gold)]" />
        </div>
        <div>
          <h2 className="font-bold text-base text-[var(--sg-gold)]">
            Asignaciones protegidas · Modo Ciego
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100 mt-1">
            Por diseño y seguridad a nivel de base de datos (Row Level Security), este panel
            nunca muestra quién regala a quién ni los regalos privados que cada participante
            solicitó. Solo puedes monitorear inscripciones, listas completas y notificaciones.
          </p>
        </div>
      </div>

      {/* Tarjeta de enlace compartible */}
      <div className="sg-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[var(--sg-emerald)]" />
            <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
              Enlace de invitación
            </h2>
          </div>
          <span className="text-xs text-[var(--sg-text-muted)]">
            Código: <strong className="text-[var(--sg-text-primary)]">{event.invite_code}</strong>
          </span>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            aria-label="Enlace de invitación"
            className="sg-input bg-gray-50 text-sm font-mono text-[var(--sg-text-secondary)]"
          />
          <button
            type="button"
            onClick={handleCopyInvite}
            className="sg-btn-primary whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                ¡Copiado!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copiar enlace
              </>
            )}
          </button>
          <a
            href={whatsappShareHref}
            target="_blank"
            rel="noreferrer"
            className="sg-btn-gold whitespace-nowrap"
          >
            <Share2 className="w-4 h-4" />
            Enviar por WhatsApp
          </a>
        </div>
      </div>

      {/* Estadísticas principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sg-card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-[var(--sg-text-muted)]">
              Inscritos
            </span>
            <Users className="w-4 h-4 text-[var(--sg-emerald)]" />
          </div>
          <p className="text-2xl font-bold text-[var(--sg-text-primary)]">
            {totalParticipants}{' '}
            <span className="text-sm font-normal text-[var(--sg-text-muted)]">
              / {event.max_participants}
            </span>
          </p>
          <p className="text-xs text-[var(--sg-text-secondary)] mt-1">
            Mínimo requerido: {event.min_participants}
          </p>
        </div>

        <div className="sg-card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-[var(--sg-text-muted)]">
              Listas de deseos
            </span>
            <Gift className="w-4 h-4 text-[var(--sg-gold-dark)]" />
          </div>
          <p className="text-2xl font-bold text-[var(--sg-text-primary)]">
            {wishesReadyCount}{' '}
            <span className="text-sm font-normal text-[var(--sg-text-muted)]">
              / {totalParticipants}
            </span>
          </p>
          <p className="text-xs text-[var(--sg-text-secondary)] mt-1">
            {totalParticipants - wishesReadyCount === 0 && totalParticipants > 0
              ? 'Todos listos'
              : `${totalParticipants - wishesReadyCount} pendiente(s)`}
          </p>
        </div>

        <div className="sg-card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-[var(--sg-text-muted)]">
              Cierre inscripciones
            </span>
            <Clock className="w-4 h-4 text-[var(--sg-gold-dark)]" />
          </div>
          <p className="text-sm font-bold text-[var(--sg-text-primary)]">
            {formatDateTime(event.registration_deadline)}
          </p>
          {event.budget && (
            <p className="text-xs text-[var(--sg-text-secondary)] mt-1 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              Ref.: {formatPrice(event.budget, event.currency)}
            </p>
          )}
        </div>

        <div className="sg-card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-[var(--sg-text-muted)]">
              Fecha de entrega
            </span>
            <Calendar className="w-4 h-4 text-[var(--sg-emerald)]" />
          </div>
          <p className="text-sm font-bold text-[var(--sg-text-primary)]">
            {formatDateTime(event.delivery_date)}
          </p>
        </div>
      </div>

      {/* Controles de estado + Preparación del sorteo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Control de inscripciones / cierre */}
        <div className="sg-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
            Control del intercambio
          </h2>
          <p className="text-sm text-[var(--sg-text-secondary)]">
            Gestiona si el enlace sigue aceptando nuevos participantes o cierra el evento
            cuando concluya la entrega de regalos.
          </p>

          {statusError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
              {statusError}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {event.status === 'draft' && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusChange('open')}
                className="sg-btn-primary text-sm cursor-pointer disabled:opacity-50"
              >
                {updatingStatus ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                Abrir inscripciones
              </button>
            )}

            {event.status === 'open' && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusChange('closed')}
                className="sg-btn-secondary text-sm cursor-pointer disabled:opacity-50"
              >
                {updatingStatus && <Loader2 className="w-4 h-4 animate-spin" />}
                Cerrar inscripciones
              </button>
            )}

            {event.status === 'closed' && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusChange('open')}
                className="sg-btn-secondary text-sm cursor-pointer disabled:opacity-50"
              >
                {updatingStatus && <Loader2 className="w-4 h-4 animate-spin" />}
                Reabrir inscripciones
              </button>
            )}

            {event.status === 'drawn' && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusChange('completed')}
                className="sg-btn-primary text-sm cursor-pointer disabled:opacity-50"
              >
                {updatingStatus && <Loader2 className="w-4 h-4 animate-spin" />}
                Cerrar evento (Finalizado)
              </button>
            )}

            {event.status === 'completed' && (
              <span className="text-sm text-purple-700 font-medium">
                Este intercambio ya fue cerrado definitivamente.
              </span>
            )}
          </div>
        </div>

        {/* Estado del sorteo */}
        <div className="sg-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[var(--sg-text-primary)] flex items-center gap-2">
              <Shuffle className="w-5 h-5 text-[var(--sg-emerald)]" />
              Preparación del sorteo
            </h2>
            {event.status === 'drawn' || event.status === 'completed' ? (
              <span className="sg-badge bg-blue-100 text-blue-700">Completado</span>
            ) : (
              <span className="sg-badge bg-amber-100 text-amber-700">Pendiente</span>
            )}
          </div>

          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  minReached ? 'text-[var(--sg-emerald)]' : 'text-gray-300'
                }`}
              />
              <span className={minReached ? 'text-[var(--sg-text-primary)]' : 'text-[var(--sg-text-muted)]'}>
                Mínimo de participantes alcanzado ({totalParticipants}/{event.min_participants})
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  allWishesReady ? 'text-[var(--sg-emerald)]' : 'text-gray-300'
                }`}
              />
              <span className={allWishesReady ? 'text-[var(--sg-text-primary)]' : 'text-[var(--sg-text-muted)]'}>
                Todos completaron su lista de deseos ({wishesReadyCount}/{totalParticipants})
              </span>
            </li>
          </ul>

          {event.status !== 'drawn' && event.status !== 'completed' ? (
            <div className="pt-1 space-y-2.5">
              {event.status === 'draft' && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  El evento está en borrador. Ábrelo primero para poder ejecutar el sorteo.
                </p>
              )}

              {!allWishesReady && minReached && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Faltan {pendingWishesCount} participante(s) por completar su lista de deseos.
                  Aún puedes confirmar el sorteo manualmente si no quieres esperar.
                </p>
              )}

              <button
                type="button"
                disabled={!canStartDraw || drawing}
                onClick={() => {
                  setDrawError(null);
                  setAllowIncompleteWishes(false);
                  setShowDrawModal(true);
                }}
                className="sg-btn-gold w-full disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                Iniciar sorteo
              </button>

              {!minReached && (
                <p className="text-xs text-[var(--sg-text-muted)]">
                  Necesitas al menos {event.min_participants} participantes inscritos para
                  habilitar el sorteo.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {drawSuccessCount !== null && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800 flex items-center gap-2 font-medium">
                  <Sparkles className="w-4 h-4 text-[var(--sg-emerald)] shrink-0" />
                  <span>
                    ¡Sorteo completado! Se asignaron {drawSuccessCount} parejas en secreto.
                  </span>
                </div>
              )}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>El sorteo ya se ejecutó de forma irreversible y privada.</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lista de participantes registrados */}
      <div className="sg-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
            Participantes registrados ({totalParticipants})
          </h2>
          <span className="text-xs text-[var(--sg-text-muted)]">
            Vista operativa sin datos de deseos ni asignaciones
          </span>
        </div>

        {participants.length === 0 ? (
          <div className="text-center py-10 text-sm text-[var(--sg-text-secondary)]">
            Aún no hay participantes inscritos. Comparte el enlace de invitación arriba para
            que tu grupo se registre.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {participants.map((p) => (
              <div
                key={p.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-[var(--sg-text-primary)]">{p.name}</p>
                  <p className="text-xs text-[var(--sg-text-muted)]">{p.email}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`sg-badge ${
                      p.whatsapp_consent
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    <MessageCircle className="w-3 h-3 mr-1" />
                    {p.whatsapp_consent ? 'WhatsApp OK' : 'Solo correo'}
                  </span>

                  <span
                    className={`sg-badge ${
                      p.wishes_completed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {p.wishes_completed ? '✓ Deseos completos' : '⏳ Deseos pendientes'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Estado de notificaciones */}
      <div className="sg-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[var(--sg-emerald)]" />
            <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
              Estado de notificaciones
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              className={`sg-badge ${
                emailConfigured
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Mail className="w-3 h-3 mr-1" />
              {emailConfigured ? 'Resend conectado' : 'Resend pendiente (.env.local)'}
            </span>
            <span
              className={`sg-badge ${
                whatsappConfigured
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              <MessageCircle className="w-3 h-3 mr-1" />
              {whatsappConfigured ? 'WhatsApp Cloud activo' : 'WhatsApp opcional no configurado'}
            </span>
          </div>
        </div>

        {notifFeedback && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs sm:text-sm text-emerald-800">
            {notifFeedback}
          </div>
        )}

        {notifError && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs sm:text-sm text-red-700">
            {notifError}
          </div>
        )}

        {notifications.length === 0 ? (
          <p className="text-sm text-[var(--sg-text-secondary)]">
            Todavía no se han enviado notificaciones. Al ejecutar el sorteo, el sistema
            notifica automáticamente por correo (y WhatsApp si está configurado y autorizado).
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="bg-emerald-50 rounded-xl p-4">
                <p className="text-2xl font-bold text-emerald-700">{sentNotifications}</p>
                <p className="text-xs text-emerald-800">Enviadas</p>
              </div>
              <div className="bg-amber-50 rounded-xl p-4">
                <p className="text-2xl font-bold text-amber-700">{pendingNotifications}</p>
                <p className="text-xs text-amber-800">Pendientes</p>
              </div>
              <div className="bg-red-50 rounded-xl p-4">
                <p className="text-2xl font-bold text-red-700">{failedNotifications}</p>
                <p className="text-xs text-red-800">Con error</p>
              </div>
            </div>

            <div className="divide-y divide-gray-100 border-t border-gray-100 pt-2">
              {notifications.slice(0, 30).map((n) => (
                <div
                  key={n.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[var(--sg-text-primary)]">
                      {participantNameMap.get(n.participant_id) ?? 'Participante'}
                    </span>{' '}
                    <span className="text-[var(--sg-text-muted)]">
                      · {n.channel === 'email' ? 'Correo' : 'WhatsApp'} ·{' '}
                      {n.notification_type === 'delivery_reminder'
                        ? 'Recordatorio'
                        : 'Resultado del sorteo'}
                    </span>
                    {n.error_message && (
                      <p className="text-red-600 mt-0.5">{n.error_message}</p>
                    )}
                  </div>

                  <span
                    className={`sg-badge w-fit ${
                      n.status === 'sent'
                        ? 'bg-emerald-100 text-emerald-800'
                        : n.status === 'failed'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {n.status === 'sent'
                      ? 'Enviada'
                      : n.status === 'failed'
                        ? 'Fallida'
                        : 'Pendiente'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(event.status === 'drawn' || event.status === 'completed') && (
          <div className="flex flex-wrap gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              disabled={notifLoading}
              onClick={() => handleNotificationAction('retry_draw_notifications')}
              className="sg-btn-secondary text-xs sm:text-sm py-2.5 px-4 cursor-pointer disabled:opacity-50"
            >
              {notifLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Reenviar pendientes o fallidas
            </button>

            {event.status === 'drawn' && (
              <button
                type="button"
                disabled={notifLoading}
                onClick={() => handleNotificationAction('send_delivery_reminder')}
                className="sg-btn-primary text-xs sm:text-sm py-2.5 px-4 cursor-pointer disabled:opacity-50"
              >
                <Bell className="w-4 h-4" />
                Enviar recordatorio de fecha de entrega
              </button>
            )}
          </div>
        )}
      </div>

      {/* Modal de confirmación antes de ejecutar el sorteo */}
      {showDrawModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="draw-modal-title"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-[var(--sg-gold-dark)] flex items-center justify-center shrink-0">
                  <Shuffle className="w-5 h-5" />
                </div>
                <h3
                  id="draw-modal-title"
                  className="text-lg font-bold text-[var(--sg-text-primary)]"
                >
                  Confirmar ejecución del sorteo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !drawing && setShowDrawModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-sm text-[var(--sg-text-secondary)] space-y-3">
              <p>
                Estás a punto de sortear <strong>{event.name}</strong> entre{' '}
                <strong>{totalParticipants} participantes</strong>.
              </p>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-900 space-y-1">
                <p className="font-semibold">Reglas garantizadas:</p>
                <p>• Nadie podrá regalarse a sí mismo (algoritmo de Sattolo).</p>
                <p>• Las asignaciones se guardan de forma irreversible y privada.</p>
                <p>• Ni siquiera tú como organizador podrás ver los resultados.</p>
              </div>

              {!allWishesReady && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Hay <strong>{pendingWishesCount} participante(s)</strong> que aún no
                      completan su lista de deseos.
                    </span>
                  </div>
                  <label className="flex items-start gap-2 text-xs text-[var(--sg-text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowIncompleteWishes}
                      onChange={(e) => setAllowIncompleteWishes(e.target.checked)}
                      className="mt-0.5 accent-[var(--sg-emerald)]"
                    />
                    <span>
                      Entiendo esto y confirmo iniciar el sorteo sin esperar sus listas de
                      deseos.
                    </span>
                  </label>
                </div>
              )}
            </div>

            {drawError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs sm:text-sm text-red-700">
                {drawError}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={drawing}
                onClick={() => setShowDrawModal(false)}
                className="sg-btn-secondary flex-1 text-sm cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={drawing || (!allWishesReady && !allowIncompleteWishes)}
                onClick={handleExecuteDraw}
                className="sg-btn-gold flex-1 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {drawing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sorteando...
                  </>
                ) : (
                  <>
                    <Shuffle className="w-4 h-4" />
                    Sí, iniciar sorteo
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
