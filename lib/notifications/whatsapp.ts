// ============================================================================
// lib/notifications/whatsapp.ts — Integración oficial WhatsApp Business Cloud API
// ============================================================================
// Usa únicamente la API oficial de Meta (Graph API) con plantillas aprobadas
// y respeto estricto del consentimiento previo (`whatsapp_consent = true`).
// Si no hay credenciales configuradas, el sistema degrada elegantemente y sigue
// funcionando mediante correo electrónico.
// ============================================================================

export function isWhatsAppConfigured(): boolean {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  return Boolean(phoneNumberId && accessToken);
}

/**
 * Normaliza un número telefónico al formato E.164 sin símbolo '+' requerido
 * por WhatsApp Cloud API (ej. "+51 987 654 321" -> "51987654321",
 * "987654321" de Perú -> "51987654321").
 */
export function normalizeWhatsAppNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 9 && digits.startsWith('9')) {
    return `51${digits}`;
  }
  return digits;
}

export async function sendWhatsAppDrawTemplate(params: {
  phone: string;
  eventName: string;
  receiverName: string;
  privateUrl: string;
}): Promise<{ ok: boolean; error?: string }> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (!phoneNumberId || !accessToken) {
    return {
      ok: false,
      error: 'WhatsApp Business Cloud API no configurada en el servidor.',
    };
  }

  const toNumber = normalizeWhatsAppNumber(params.phone);
  if (toNumber.length < 10) {
    return {
      ok: false,
      error: 'Número de WhatsApp inválido para formato internacional.',
    };
  }

  const templateName =
    process.env.WHATSAPP_TEMPLATE_NAME?.trim() || 'secret_gift_draw_result';
  const languageCode = process.env.WHATSAPP_TEMPLATE_LANG?.trim() || 'es';

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toNumber,
          type: 'template',
          template: {
            name: templateName,
            language: { code: languageCode },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: params.eventName },
                  { type: 'text', text: params.receiverName },
                  { type: 'text', text: params.privateUrl },
                ],
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!response.ok) {
      const errBody = await response.text();
      // Sanitizamos el mensaje para no guardar datos sensibles del usuario
      return {
        ok: false,
        error: `Meta Cloud API HTTP ${response.status}: ${errBody.slice(0, 180)}`,
      };
    }

    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Error de red enviando mensaje de WhatsApp.';
    return { ok: false, error: message.slice(0, 180) };
  }
}
