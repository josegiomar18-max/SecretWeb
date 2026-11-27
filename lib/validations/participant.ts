// ============================================================================
// lib/validations/participant.ts — Schemas de validación para Participantes
// ============================================================================

import { z } from 'zod';

// Limpia espacios y guiones en teléfonos (ej. "+51 987-654-321" -> "+51987654321")
const normalizedPhoneSchema = z
  .string()
  .transform((val) => val.replace(/[\s()-]/g, '').trim())
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .refine(
    (val) => val === null || /^\+?[0-9]{7,15}$/.test(val),
    'El número de teléfono debe tener entre 7 y 15 dígitos (ej. +51987654321 o 987654321)'
  );

// Schema para registrar un participante en un evento
export const registerParticipantSchema = z
  .object({
    name: z
      .string()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(100, 'El nombre no puede exceder 100 caracteres')
      .trim(),

    email: z
      .string()
      .email('El correo electrónico no es válido')
      .max(254, 'El correo es demasiado largo')
      .trim()
      .toLowerCase(),

    phone: normalizedPhoneSchema.optional().default(null),

    whatsapp_consent: z.boolean().default(false),

    event_id: z.string().uuid('ID de evento inválido'),
  })
  .refine(
    (data) => !data.whatsapp_consent || Boolean(data.phone),
    {
      message: 'Debes ingresar un número de WhatsApp para aceptar notificaciones por este canal',
      path: ['phone'],
    }
  );

// Schema para actualizar datos del participante
export const updateParticipantSchema = z.object({
  name: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(100, 'El nombre no puede exceder 100 caracteres')
    .trim()
    .optional(),

  phone: normalizedPhoneSchema.optional(),

  whatsapp_consent: z.boolean().optional(),

  preferences: z
    .object({
      favorite_colors: z.array(z.string().max(50)).max(10).optional(),
      interests: z.array(z.string().max(100)).max(20).optional(),
      personal_tastes: z.string().max(500).optional(),
      do_not_want: z.string().max(500).optional(),
      additional_info: z.string().max(500).optional(),
    })
    .optional(),
});

// Tipos TypeScript derivados
export type RegisterParticipantInput = z.infer<typeof registerParticipantSchema>;
export type UpdateParticipantInput = z.infer<typeof updateParticipantSchema>;
