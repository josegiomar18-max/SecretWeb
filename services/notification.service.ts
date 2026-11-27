// ============================================================================
// services/notification.service.ts — Orquestador de notificaciones (servidor)
// ============================================================================
// Usa `createAdminClient()` exclusivamente en el servidor para leer
// asignaciones y deseos, enviar avisos individuales y registrar el estado
// técnico en `notifications` (sin guardar datos confidenciales del sorteo).
// ============================================================================

import { createAdminClient } from '@/lib/supabase/admin';
import { getAppBaseUrl } from '@/lib/utils';
import {
  buildDeliveryReminderEmailHtml,
  buildDrawResultEmailHtml,
  buildDrawResultEmailText,
  isResendConfigured,
  sendEmailWithResend,
} from '@/lib/notifications/email';
import {
  isWhatsAppConfigured,
  sendWhatsAppDrawTemplate,
} from '@/lib/notifications/whatsapp';
import type { NotificationRow, WishCategory, WishRow } from '@/types/database';

export interface NotificationDispatchSummary {
  emailsSent: number;
  emailsFailed: number;
  emailsSkipped: number;
  whatsappSent: number;
  whatsappFailed: number;
  emailConfigured: boolean;
  whatsappConfigured: boolean;
}

const CATEGORY_ORDER: Record<WishCategory, number> = {
  economic: 1,
  intermediate: 2,
  expensive: 3,
};

async function upsertNotificationStatus(
  existingId: string | undefined,
  payload: {
    participant_id: string;
    event_id: string;
    channel: 'email' | 'whatsapp';
    notification_type: 'draw_result' | 'delivery_reminder';
    status: 'sent' | 'failed';
    error_message: string | null;
  }
) {
  const admin = createAdminClient();
  const sentAt = payload.status === 'sent' ? new Date().toISOString() : null;

  if (existingId) {
    await admin
      .from('notifications')
      .update({
        status: payload.status,
        sent_at: sentAt,
        error_message: payload.error_message,
      })
      .eq('id', existingId);
    return;
  }

  await admin.from('notifications').insert({
    participant_id: payload.participant_id,
    event_id: payload.event_id,
    channel: payload.channel,
    notification_type: payload.notification_type,
    status: payload.status,
    sent_at: sentAt,
    error_message: payload.error_message,
  });
}

/**
 * Envía (o reintenta) las notificaciones individuales tras el sorteo.
 * Idempotente: si un participante ya tiene `draw_result` como `sent` en un
 * canal, no se le vuelve a enviar por ese canal.
 */
export async function sendDrawNotificationsForEvent(
  eventId: string
): Promise<{ data: NotificationDispatchSummary | null; error: string | null }> {
  const admin = createAdminClient();
  const emailConfigured = isResendConfigured();
  const whatsappConfigured = isWhatsAppConfigured();

  const { data: event, error: eventError } = await admin
    .from('events')
    .select('id, name, delivery_date, currency, status')
    .eq('id', eventId)
    .maybeSingle();

  if (eventError || !event) {
    return { data: null, error: eventError?.message ?? 'Evento no encontrado.' };
  }

  if (event.status !== 'drawn' && event.status !== 'completed') {
    return {
      data: null,
      error: 'Solo se pueden enviar resultados cuando el sorteo ya fue ejecutado.',
    };
  }

  const [{ data: participants }, { data: assignments }, { data: existingNotifications }] =
    await Promise.all([
      admin.from('participants').select('*').eq('event_id', eventId),
      admin.from('assignments').select('*').eq('event_id', eventId),
      admin
        .from('notifications')
        .select('*')
        .eq('event_id', eventId)
        .eq('notification_type', 'draw_result'),
    ]);

  const participantMap = new Map((participants ?? []).map((p) => [p.id, p]));
  const participantIds = (participants ?? []).map((p) => p.id);

  const wishes: WishRow[] =
    participantIds.length > 0
      ? ((await admin.from('wishes').select('*').in('participant_id', participantIds)).data ?? [])
      : [];

  const wishesByParticipant = new Map<string, WishRow[]>();
  for (const wish of wishes) {
    const list = wishesByParticipant.get(wish.participant_id) ?? [];
    list.push(wish);
    wishesByParticipant.set(wish.participant_id, list);
  }

  const existingByKey = new Map<string, NotificationRow>();
  for (const notif of existingNotifications ?? []) {
    existingByKey.set(`${notif.participant_id}:${notif.channel}`, notif);
  }

  const summary: NotificationDispatchSummary = {
    emailsSent: 0,
    emailsFailed: 0,
    emailsSkipped: 0,
    whatsappSent: 0,
    whatsappFailed: 0,
    emailConfigured,
    whatsappConfigured,
  };

  const baseUrl = getAppBaseUrl();
  const privateUrl = `${baseUrl}/mis-regalos/${event.id}`;

  for (const assignment of assignments ?? []) {
    const giver = participantMap.get(assignment.giver_id);
    const receiver = participantMap.get(assignment.receiver_id);
    if (!giver || !receiver) continue;

    // 1. Canal Correo Electrónico (obligatorio)
    const existingEmail = existingByKey.get(`${giver.id}:email`);
    if (existingEmail?.status === 'sent') {
      summary.emailsSkipped++;
    } else {
      const receiverWishes = [...(wishesByParticipant.get(receiver.id) ?? [])].sort(
        (a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]
      );

      const emailPayload = {
        toEmail: giver.email,
        giverName: giver.name,
        eventName: event.name,
        deliveryDate: event.delivery_date,
        currency: event.currency,
        receiverName: receiver.name,
        receiverWishes: receiverWishes.map((w) => ({
          category: w.category,
          gift_name: w.gift_name,
          description: w.description,
          estimated_price: w.estimated_price,
          product_url: w.product_url,
        })),
        receiverPreferences: receiver.preferences ?? {},
        privateUrl,
      };

      const emailResult = await sendEmailWithResend({
        to: giver.email,
        subject: `🎁 ¡Ya tienes a tu Amigo Secreto en ${event.name}!`,
        html: buildDrawResultEmailHtml(emailPayload),
        text: buildDrawResultEmailText(emailPayload),
      });

      await upsertNotificationStatus(existingEmail?.id, {
        participant_id: giver.id,
        event_id: event.id,
        channel: 'email',
        notification_type: 'draw_result',
        status: emailResult.ok ? 'sent' : 'failed',
        error_message: emailResult.ok
          ? null
          : (emailResult.error ?? 'Fallo al enviar correo').slice(0, 250),
      });

      if (emailResult.ok) summary.emailsSent++;
      else summary.emailsFailed++;
    }

    // 2. Canal WhatsApp (opcional, solo con consentimiento y credenciales activas)
    if (whatsappConfigured && giver.whatsapp_consent && giver.phone) {
      const existingWa = existingByKey.get(`${giver.id}:whatsapp`);
      if (existingWa?.status !== 'sent') {
        const waResult = await sendWhatsAppDrawTemplate({
          phone: giver.phone,
          eventName: event.name,
          receiverName: receiver.name,
          privateUrl,
        });

        await upsertNotificationStatus(existingWa?.id, {
          participant_id: giver.id,
          event_id: event.id,
          channel: 'whatsapp',
          notification_type: 'draw_result',
          status: waResult.ok ? 'sent' : 'failed',
          error_message: waResult.ok
            ? null
            : (waResult.error ?? 'Fallo al enviar WhatsApp').slice(0, 250),
        });

        if (waResult.ok) summary.whatsappSent++;
        else summary.whatsappFailed++;
      }
    }
  }

  return { data: summary, error: null };
}

/**
 * Envía recordatorio de fecha de entrega por correo a los participantes del evento.
 */
export async function sendDeliveryRemindersForEvent(
  eventId: string,
  organizerUserId: string
): Promise<{
  data: { emailsSent: number; emailsFailed: number; emailConfigured: boolean } | null;
  error: string | null;
}> {
  const admin = createAdminClient();
  const emailConfigured = isResendConfigured();

  const { data: event, error: eventError } = await admin
    .from('events')
    .select('id, name, delivery_date, status, created_by')
    .eq('id', eventId)
    .maybeSingle();

  if (eventError || !event) {
    return { data: null, error: eventError?.message ?? 'Evento no encontrado.' };
  }

  if (event.created_by !== organizerUserId) {
    return { data: null, error: 'Solo el organizador puede enviar recordatorios.' };
  }

  if (event.status !== 'drawn') {
    return {
      data: null,
      error: 'Los recordatorios de entrega se envían una vez realizado el sorteo.',
    };
  }

  const { data: participants } = await admin
    .from('participants')
    .select('id, name, email')
    .eq('event_id', eventId);

  const privateUrl = `${getAppBaseUrl()}/mis-regalos/${event.id}`;
  let emailsSent = 0;
  let emailsFailed = 0;

  for (const participant of participants ?? []) {
    const html = buildDeliveryReminderEmailHtml({
      toEmail: participant.email,
      participantName: participant.name,
      eventName: event.name,
      deliveryDate: event.delivery_date,
      privateUrl,
    });

    const result = await sendEmailWithResend({
      to: participant.email,
      subject: `📅 Recordatorio de entrega · ${event.name}`,
      html,
    });

    await upsertNotificationStatus(undefined, {
      participant_id: participant.id,
      event_id: event.id,
      channel: 'email',
      notification_type: 'delivery_reminder',
      status: result.ok ? 'sent' : 'failed',
      error_message: result.ok ? null : (result.error ?? 'Error al enviar').slice(0, 250),
    });

    if (result.ok) emailsSent++;
    else emailsFailed++;
  }

  return { data: { emailsSent, emailsFailed, emailConfigured }, error: null };
}
