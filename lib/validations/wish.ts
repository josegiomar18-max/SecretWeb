// ============================================================================
// lib/validations/wish.ts — Schemas de validación para Lista de Deseos
// ============================================================================

import { z } from 'zod';

// Limpia URLs vacías y bloquea esquemas peligrosos como javascript: o data:
const safeProductUrlSchema = z
  .string()
  .trim()
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    'El enlace debe ser una URL válida que comience con http:// o https://'
  )
  .refine(
    (val) => !val || val.length <= 2000,
    'La URL es demasiado larga'
  );

// Schema para un deseo individual
export const wishSchema = z.object({
  category: z.enum(['economic', 'intermediate', 'expensive'], {
    error: 'La categoría debe ser: económico, intermedio o costoso',
  }),

  gift_name: z
    .string()
    .min(2, 'El nombre del regalo debe tener al menos 2 caracteres')
    .max(150, 'El nombre no puede exceder 150 caracteres')
    .trim(),

  description: z
    .string()
    .max(500, 'La descripción no puede exceder 500 caracteres')
    .trim()
    .transform((val) => (val === '' ? null : val))
    .optional()
    .nullable(),

  estimated_price: z
    .number()
    .nonnegative('El precio no puede ser negativo')
    .max(100000, 'El precio estimado es demasiado alto')
    .optional()
    .nullable(),

  product_url: safeProductUrlSchema.optional().default(null),
});

export const participantPreferencesSchema = z.object({
  favorite_colors: z.array(z.string().trim().min(1).max(50)).max(10).optional().default([]),
  interests: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]),
  personal_tastes: z.string().trim().max(500).optional().default(''),
  do_not_want: z.string().trim().max(500).optional().default(''),
  additional_info: z.string().trim().max(500).optional().default(''),
});

// Schema para enviar los tres deseos juntos + preferencias
export const wishlistSchema = z.object({
  event_id: z.string().uuid('ID de evento inválido'),
  economic: wishSchema.extend({
    category: z.literal('economic'),
  }),
  intermediate: wishSchema.extend({
    category: z.literal('intermediate'),
  }),
  expensive: wishSchema.extend({
    category: z.literal('expensive'),
  }),
  preferences: participantPreferencesSchema.optional(),
});

export {
  sanitizeAnonymousMessageText,
  anonymousMessageSchema,
  type AnonymousMessageInput,
} from './message.ts';

export type WishInput = z.infer<typeof wishSchema>;
export type WishlistInput = z.infer<typeof wishlistSchema>;
