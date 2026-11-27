// ============================================================================
// lib/validations/message.ts — Validación y sanitización de mensajes anónimos
// ============================================================================

import { z } from 'zod';

/**
 * Limpia caracteres de control y etiquetas HTML para guardar texto plano seguro
 * en mensajes anónimos (defensa contra XSS y scripts maliciosos).
 */
export function sanitizeAnonymousMessageText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim();
}

export const anonymousMessageSchema = z.object({
  event_id: z.string().uuid('ID de evento inválido'),

  message: z
    .string()
    .transform((val) => sanitizeAnonymousMessageText(val))
    .refine(
      (val) => val.length >= 1,
      'El mensaje no puede estar vacío ni contener solo HTML.'
    )
    .refine(
      (val) => val.length <= 500,
      'El mensaje no puede exceder 500 caracteres.'
    ),
});

export type AnonymousMessageInput = z.infer<typeof anonymousMessageSchema>;
