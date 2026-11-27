// ============================================================================
// lib/notifications/email.ts — Plantillas y envío de correos con Resend
// ============================================================================
// ⚠️  SOLO PARA USO EN EL SERVIDOR.
// Escapa todos los textos de usuario antes de insertarlos en HTML para
// prevenir inyección HTML/XSS en clientes de correo.
// ============================================================================

import { Resend } from 'resend';
import { formatDateTime, formatPrice } from '../utils.ts';
import type { ParticipantPreferences, WishCategory } from '../../types/database.ts';

export interface EmailWishItem {
  category: WishCategory;
  gift_name: string;
  description: string | null;
  estimated_price: number | null;
  product_url: string | null;
}

export interface DrawResultEmailPayload {
  toEmail: string;
  giverName: string;
  eventName: string;
  deliveryDate: string;
  currency: string;
  receiverName: string;
  receiverWishes: EmailWishItem[];
  receiverPreferences: ParticipantPreferences;
  privateUrl: string;
}

export interface ReminderEmailPayload {
  toEmail: string;
  participantName: string;
  eventName: string;
  deliveryDate: string;
  privateUrl: string;
}

export interface AnonymousMessageEmailPayload {
  toEmail: string;
  receiverName: string;
  eventName: string;
  messagePreview: string;
  messagesUrl: string;
}

const CATEGORY_TITLES: Record<WishCategory, string> = {
  economic: 'Regalo Económico',
  intermediate: 'Regalo Intermedio',
  expensive: 'Regalo Costoso',
};

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSafeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return null;
}

export function isResendConfigured(): boolean {
  const key = process.env.RESEND_API_KEY;
  return Boolean(key && !key.includes('xxxxxxxx') && key.startsWith('re_'));
}

export function buildDrawResultEmailHtml(payload: DrawResultEmailPayload): string {
  const safeGiver = escapeHtml(payload.giverName);
  const safeEvent = escapeHtml(payload.eventName);
  const safeReceiver = escapeHtml(payload.receiverName);
  const safeDelivery = escapeHtml(formatDateTime(payload.deliveryDate));
  const safeLink = escapeHtml(payload.privateUrl);

  const wishesHtml =
    payload.receiverWishes.length === 0
      ? `<p style="color:#4a4a6a;font-size:14px;margin:0;">${safeReceiver} aún no completó su lista de deseos. Revisa el enlace privado más adelante o envíale un mensaje anónimo.</p>`
      : payload.receiverWishes
          .map((w) => {
            const safeCat = escapeHtml(CATEGORY_TITLES[w.category]);
            const safeGift = escapeHtml(w.gift_name);
            const safeDesc = w.description ? escapeHtml(w.description) : '';
            const priceText =
              w.estimated_price !== null
                ? `<p style="margin:4px 0 0;color:#b8922e;font-size:13px;font-weight:600;">Precio aprox.: ${escapeHtml(
                    formatPrice(w.estimated_price, payload.currency)
                  )}</p>`
                : '';
            const safeUrl = getSafeExternalUrl(w.product_url);
            const linkHtml = safeUrl
              ? `<p style="margin:6px 0 0;"><a href="${escapeHtml(
                  safeUrl
                )}" style="color:#047857;font-size:13px;font-weight:600;text-decoration:underline;">Ver referencia del producto</a></p>`
              : '';

            return `
              <div style="background:#fafaf5;border:1px solid #d1fae5;border-radius:10px;padding:12px 14px;margin-bottom:10px;">
                <span style="display:inline-block;font-size:11px;font-weight:700;color:#047857;text-transform:uppercase;letter-spacing:0.5px;">${safeCat}</span>
                <p style="margin:4px 0 0;font-size:15px;font-weight:700;color:#1a1a2e;">${safeGift}</p>
                ${priceText}
                ${safeDesc ? `<p style="margin:4px 0 0;font-size:13px;color:#4a4a6a;">${safeDesc}</p>` : ''}
                ${linkHtml}
              </div>
            `;
          })
          .join('');

  const prefs = payload.receiverPreferences ?? {};
  const prefLines: string[] = [];
  if (prefs.favorite_colors?.length) {
    prefLines.push(
      `<strong>Colores favoritos:</strong> ${escapeHtml(prefs.favorite_colors.join(', '))}`
    );
  }
  if (prefs.interests?.length) {
    prefLines.push(
      `<strong>Intereses:</strong> ${escapeHtml(prefs.interests.join(', '))}`
    );
  }
  if (prefs.personal_tastes) {
    prefLines.push(`<strong>Gustos:</strong> ${escapeHtml(prefs.personal_tastes)}`);
  }
  if (prefs.do_not_want) {
    prefLines.push(
      `<strong style="color:#b91c1c;">Prefiere no recibir:</strong> ${escapeHtml(prefs.do_not_want)}`
    );
  }
  if (prefs.additional_info) {
    prefLines.push(
      `<strong>Info adicional:</strong> ${escapeHtml(prefs.additional_info)}`
    );
  }

  const prefsHtml =
    prefLines.length > 0
      ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;margin-top:12px;font-size:13px;color:#4a4a6a;line-height:1.5;">
          ${prefLines.map((line) => `<p style="margin:3px 0;">${line}</p>`).join('')}
         </div>`
      : '';

  return `
    <!DOCTYPE html>
    <html lang="es">
    <body style="margin:0;padding:0;background:#fafaf5;font-family:Arial,Helvetica,sans-serif;color:#1a1a2e;">
      <div style="max-width:600px;margin:24px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
        <div style="background:linear-gradient(135deg,#064e3b,#047857);padding:28px 24px;text-align:center;color:#ffffff;">
          <p style="margin:0;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#e5c07b;font-weight:700;">Secret Gift</p>
          <h1 style="margin:8px 0 4px;font-size:24px;">¡Ya tienes a tu Amigo Secreto!</h1>
          <p style="margin:0;font-size:14px;color:#d1fae5;">${safeEvent}</p>
        </div>

        <div style="padding:24px;">
          <p style="font-size:15px;margin:0 0 16px;">Hola <strong>${safeGiver}</strong>,</p>
          <p style="font-size:14px;color:#4a4a6a;margin:0 0 18px;">
            El sorteo se realizó con éxito de forma secreta. Esta información es estrictamente confidencial y ni el organizador puede verla.
          </p>

          <div style="background:#064e3b;border-radius:12px;padding:20px;text-align:center;color:#ffffff;margin-bottom:20px;">
            <p style="margin:0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#e5c07b;">La persona que te tocó es</p>
            <p style="margin:8px 0 0;font-size:24px;font-weight:700;">${safeReceiver}</p>
          </div>

          <p style="font-size:13px;color:#4a4a6a;margin:0 0 16px;">
            <strong>📅 Fecha de entrega:</strong> ${safeDelivery}
          </p>

          <h2 style="font-size:16px;margin:0 0 10px;color:#064e3b;">🎁 Su lista de deseos</h2>
          ${wishesHtml}
          ${prefsHtml}

          <div style="text-align:center;margin-top:24px;">
            <a href="${safeLink}" style="display:inline-block;background:#d4a853;color:#064e3b;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:14px;">
              Abrir mi espacio privado en Secret Gift
            </a>
          </div>
        </div>

        <div style="background:#f9fafb;padding:16px 24px;text-align:center;font-size:12px;color:#6b7280;">
          Secret Gift · Tu amigo secreto, tu regalo y una sorpresa.
        </div>
      </div>
    </body>
    </html>
  `;
}

export function buildDrawResultEmailText(payload: DrawResultEmailPayload): string {
  const wishesLines =
    payload.receiverWishes.length === 0
      ? '- Aún no registró deseos.'
      : payload.receiverWishes
          .map((w) => {
            const price =
              w.estimated_price !== null
                ? ` (${formatPrice(w.estimated_price, payload.currency)})`
                : '';
            return `- ${CATEGORY_TITLES[w.category]}: ${w.gift_name}${price}`;
          })
          .join('\n');

  return [
    `Hola ${payload.giverName},`,
    ``,
    `¡Ya se realizó el sorteo de "${payload.eventName}" en Secret Gift!`,
    `La persona que te tocó es: ${payload.receiverName}`,
    `Fecha de entrega: ${formatDateTime(payload.deliveryDate)}`,
    ``,
    `Lista de deseos de ${payload.receiverName}:`,
    wishesLines,
    ``,
    `Consulta los detalles completos o envía mensajes anónimos aquí:`,
    payload.privateUrl,
  ].join('\n');
}

export function buildDeliveryReminderEmailHtml(payload: ReminderEmailPayload): string {
  const safeName = escapeHtml(payload.participantName);
  const safeEvent = escapeHtml(payload.eventName);
  const safeDelivery = escapeHtml(formatDateTime(payload.deliveryDate));
  const safeLink = escapeHtml(payload.privateUrl);

  return `
    <!DOCTYPE html>
    <html lang="es">
    <body style="margin:0;padding:0;background:#fafaf5;font-family:Arial,Helvetica,sans-serif;color:#1a1a2e;">
      <div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
        <div style="background:linear-gradient(135deg,#064e3b,#047857);padding:24px;text-align:center;color:#ffffff;">
          <p style="margin:0;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#e5c07b;font-weight:700;">Recordatorio · Secret Gift</p>
          <h1 style="margin:8px 0 0;font-size:22px;">${safeEvent}</h1>
        </div>
        <div style="padding:24px;">
          <p style="font-size:15px;margin:0 0 12px;">Hola <strong>${safeName}</strong>,</p>
          <p style="font-size:14px;color:#4a4a6a;margin:0 0 16px;">
            Te recordamos que la entrega de regalos de <strong>${safeEvent}</strong> está programada para:
          </p>
          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:14px;text-align:center;font-weight:700;color:#064e3b;margin-bottom:20px;">
            📅 ${safeDelivery}
          </div>
          <p style="font-size:13px;color:#4a4a6a;margin:0 0 20px;">
            Ingresa a tu espacio privado si necesitas volver a revisar la lista de deseos de tu amigo secreto o enviarle una pista anónima.
          </p>
          <div style="text-align:center;">
            <a href="${safeLink}" style="display:inline-block;background:#047857;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px;">
              Ir a mi espacio privado
            </a>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

export function buildAnonymousMessageEmailHtml(
  payload: AnonymousMessageEmailPayload
): string {
  const safeName = escapeHtml(payload.receiverName);
  const safeEvent = escapeHtml(payload.eventName);
  const safeMessage = escapeHtml(payload.messagePreview);
  const safeUrl = escapeHtml(payload.messagesUrl);

  return `
    <!DOCTYPE html>
    <html lang="es">
    <body style="margin:0;padding:0;background:#fafaf5;font-family:Arial,Helvetica,sans-serif;color:#1a1a2e;">
      <div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
        <div style="background:linear-gradient(135deg,#064e3b,#047857);padding:24px;text-align:center;color:#ffffff;">
          <p style="margin:0;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#e5c07b;font-weight:700;">Mensaje Anónimo · Secret Gift</p>
          <h1 style="margin:8px 0 0;font-size:22px;">${safeEvent}</h1>
        </div>
        <div style="padding:24px;">
          <p style="font-size:15px;margin:0 0 12px;">Hola <strong>${safeName}</strong>,</p>
          <p style="font-size:14px;color:#4a4a6a;margin:0 0 16px;">
            Tu amigo secreto te envió un mensaje anónimo:
          </p>
          <div style="background:#ecfdf5;border-left:4px solid #047857;border-radius:8px;padding:14px 16px;font-size:14px;color:#1a1a2e;margin-bottom:20px;line-height:1.5;">
            "${safeMessage}"
          </div>
          <div style="text-align:center;">
            <a href="${safeUrl}" style="display:inline-block;background:#d4a853;color:#064e3b;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px;">
              Ver mis mensajes anónimos
            </a>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

export async function sendEmailWithResend(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.includes('xxxxxxxx')) {
    return {
      ok: false,
      error: 'RESEND_API_KEY no está configurada en las variables de entorno.',
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || 'Secret Gift <onboarding@resend.dev>';

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });

    if (error) {
      return { ok: false, error: error.message || 'Error al enviar correo con Resend.' };
    }

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error inesperado de Resend.';
    return { ok: false, error: message };
  }
}
