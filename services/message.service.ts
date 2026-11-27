// ============================================================================
// services/message.service.ts — Mensajes anónimos con anti-spam y privacidad
// ============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAppBaseUrl } from '@/lib/utils';
import { sanitizeAnonymousMessageText } from '@/lib/validations/message';
import {
  buildAnonymousMessageEmailHtml,
  isResendConfigured,
  sendEmailWithResend,
} from '@/lib/notifications/email';

type TypedSupabaseClient = SupabaseClient<Database>;

export interface PublicMessageItem {
  id: string;
  message: string;
  created_at: string;
}

export interface AnonymousMessagesFeed {
  received: PublicMessageItem[];
  sent: PublicMessageItem[];
}

const COOLDOWN_SECONDS = 15;
const MAX_MESSAGES_PER_24H = 10;
const MAX_MESSAGES_PER_EVENT = 20;

/**
 * Obtiene los mensajes recibidos (SIN sender_id vía RPC SECURITY DEFINER)
 * y los mensajes enviados por el propio usuario hacia su destinatario.
 */
export async function getAnonymousMessagesFeed(
  supabase: TypedSupabaseClient,
  eventId: string,
  userId: string
): Promise<{ data: AnonymousMessagesFeed | null; error: string | null }> {
  const { data: myParticipant } = await supabase
    .from('participants')
    .select('id')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .maybeSingle();

  if (!myParticipant) {
    return { data: null, error: 'No estás inscrito en este intercambio.' };
  }

  const [{ data: receivedRows, error: recvError }, { data: sentRows, error: sentError }] =
    await Promise.all([
      supabase.rpc('get_anonymous_messages_for_me', { p_event_id: eventId }),
      supabase
        .from('anonymous_messages')
        .select('id, message, created_at')
        .eq('event_id', eventId)
        .eq('sender_id', myParticipant.id)
        .order('created_at', { ascending: false }),
    ]);

  if (recvError) {
    return { data: null, error: recvError.message };
  }

  if (sentError) {
    return { data: null, error: sentError.message };
  }

  return {
    data: {
      received: (receivedRows ?? []).map((row) => ({
        id: row.message_id,
        message: row.message,
        created_at: row.received_at,
      })),
      sent: sentRows ?? [],
    },
    error: null,
  };
}

/**
 * Envía un mensaje anónimo del participante actual hacia su destinatario asignado.
 * Aplica sanitización anti-XSS, validación de estado y control anti-spam en BD.
 */
export async function sendAnonymousMessage(
  supabase: TypedSupabaseClient,
  userId: string,
  eventId: string,
  rawMessage: string
): Promise<{
  data: PublicMessageItem | null;
  error: string | null;
  statusCode: number;
}> {
  const cleanMessage = sanitizeAnonymousMessageText(rawMessage);
  if (cleanMessage.length < 1 || cleanMessage.length > 500) {
    return {
      data: null,
      error: 'El mensaje debe tener entre 1 y 500 caracteres de texto válido.',
      statusCode: 400,
    };
  }

  // 1. Verificar participante y estado del evento
  const [{ data: myParticipant }, { data: event }] = await Promise.all([
    supabase
      .from('participants')
      .select('id')
      .eq('event_id', eventId)
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('events')
      .select('id, name, status')
      .eq('id', eventId)
      .maybeSingle(),
  ]);

  if (!myParticipant || !event) {
    return {
      data: null,
      error: 'No participas en este intercambio.',
      statusCode: 403,
    };
  }

  if (event.status !== 'drawn') {
    return {
      data: null,
      error:
        event.status === 'completed'
          ? 'Este intercambio ya finalizó y no admite nuevos mensajes.'
          : 'Los mensajes anónimos se habilitan después de realizar el sorteo.',
      statusCode: 400,
    };
  }

  // 2. Obtener asignación del remitente (solo su propia fila vía RPC)
  const { data: assignmentRows, error: assignError } = await supabase.rpc(
    'get_my_assignment',
    { p_event_id: eventId }
  );

  const assignment =
    Array.isArray(assignmentRows) && assignmentRows.length > 0
      ? assignmentRows[0]
      : null;

  if (assignError || !assignment) {
    return {
      data: null,
      error: 'Aún no tienes un destinatario asignado en este evento.',
      statusCode: 400,
    };
  }

  // 3. Control anti-spam persistente en base de datos
  const { data: previousMessages, error: historyError } = await supabase
    .from('anonymous_messages')
    .select('created_at')
    .eq('event_id', eventId)
    .eq('sender_id', myParticipant.id)
    .order('created_at', { ascending: false })
    .limit(MAX_MESSAGES_PER_EVENT);

  if (historyError) {
    return { data: null, error: historyError.message, statusCode: 500 };
  }

  const history = previousMessages ?? [];
  if (history.length >= MAX_MESSAGES_PER_EVENT) {
    return {
      data: null,
      error: `Alcanzaste el máximo de ${MAX_MESSAGES_PER_EVENT} mensajes anónimos en este evento.`,
      statusCode: 429,
    };
  }

  const nowMs = Date.now();
  if (history[0]) {
    const diffSec = (nowMs - new Date(history[0].created_at).getTime()) / 1000;
    if (diffSec < COOLDOWN_SECONDS) {
      return {
        data: null,
        error: `Por seguridad contra spam, espera ${Math.ceil(COOLDOWN_SECONDS - diffSec)} segundos antes de enviar otro mensaje.`,
        statusCode: 429,
      };
    }
  }

  const oneDayAgoMs = nowMs - 24 * 60 * 60 * 1000;
  const last24hCount = history.filter(
    (m) => new Date(m.created_at).getTime() >= oneDayAgoMs
  ).length;
  if (last24hCount >= MAX_MESSAGES_PER_24H) {
    return {
      data: null,
      error: `Has alcanzado el límite de ${MAX_MESSAGES_PER_24H} mensajes anónimos en las últimas 24 horas.`,
      statusCode: 429,
    };
  }

  // 4. Insertar respetando política RLS `giver_insert_message_to_receiver`
  const { data: inserted, error: insertError } = await supabase
    .from('anonymous_messages')
    .insert({
      event_id: eventId,
      sender_id: myParticipant.id,
      receiver_id: assignment.receiver_id,
      message: cleanMessage,
    })
    .select('id, message, created_at')
    .single();

  if (insertError || !inserted) {
    return {
      data: null,
      error: insertError?.message ?? 'No se pudo enviar el mensaje anónimo.',
      statusCode: 400,
    };
  }

  // 5. Notificación opcional por correo al destinatario (sin revelar remitente)
  if (isResendConfigured()) {
    try {
      const admin = createAdminClient();
      const { data: receiverRow } = await admin
        .from('participants')
        .select('id, name, email')
        .eq('id', assignment.receiver_id)
        .maybeSingle();

      if (receiverRow?.email) {
        const baseUrl = getAppBaseUrl();
        const messagesUrl = `${baseUrl}/mis-regalos/${event.id}/mensajes`;
        const emailResult = await sendEmailWithResend({
          to: receiverRow.email,
          subject: `💬 Recibiste un mensaje anónimo en ${event.name}`,
          html: buildAnonymousMessageEmailHtml({
            toEmail: receiverRow.email,
            receiverName: receiverRow.name,
            eventName: event.name,
            messagePreview: cleanMessage,
            messagesUrl,
          }),
        });

        await admin.from('notifications').insert({
          participant_id: receiverRow.id,
          event_id: event.id,
          channel: 'email',
          notification_type: 'anonymous_message',
          status: emailResult.ok ? 'sent' : 'failed',
          sent_at: emailResult.ok ? new Date().toISOString() : null,
          error_message: emailResult.ok
            ? null
            : (emailResult.error ?? 'Error al notificar mensaje').slice(0, 250),
        });
      }
    } catch {
      // El mensaje ya fue guardado; un fallo de email no debe romper la respuesta.
    }
  }

  return { data: inserted, error: null, statusCode: 201 };
}
