// ============================================================================
// lib/validations/event.ts — Schemas de validación para Eventos
// ============================================================================
// Zod es una librería de validación que funciona igual en cliente y servidor.
// Definimos las reglas una vez y las usamos en:
//   - Formularios del frontend (antes de enviar)
//   - API Routes del backend (antes de guardar en DB)
//
// Esto evita datos inválidos desde cualquier punto de entrada.
// ============================================================================

import { z } from 'zod';

// Schema para crear un nuevo evento
export const createEventSchema = z.object({
  name: z
    .string()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(100, 'El nombre no puede exceder 100 caracteres')
    .trim(),

  description: z
    .string()
    .max(500, 'La descripción no puede exceder 500 caracteres')
    .trim()
    .optional()
    .nullable(),

  delivery_date: z
    .string()
    .datetime({ message: 'La fecha de entrega debe ser una fecha válida' }),

  registration_deadline: z
    .string()
    .datetime({ message: 'La fecha límite debe ser una fecha válida' }),

  min_participants: z
    .number()
    .int('Debe ser un número entero')
    .min(3, 'Se requieren al menos 3 participantes')
    .max(50, 'Máximo 50 participantes')
    .default(3),

  max_participants: z
    .number()
    .int('Debe ser un número entero')
    .min(3, 'Se requieren al menos 3 participantes')
    .max(50, 'Máximo 50 participantes')
    .default(20),

  budget: z
    .number()
    .positive('El presupuesto debe ser positivo')
    .max(100000, 'El presupuesto parece demasiado alto')
    .optional()
    .nullable(),

  currency: z
    .string()
    .default('PEN'),

  status: z
    .enum(['draft', 'open'])
    .default('open'),
}).refine(
  // La fecha de entrega debe ser posterior a la fecha límite de inscripción
  (data) => new Date(data.delivery_date) > new Date(data.registration_deadline),
  {
    message: 'La fecha de entrega debe ser posterior a la fecha límite de inscripción',
    path: ['delivery_date'],
  }
).refine(
  // min_participants no puede ser mayor que max_participants
  (data) => data.min_participants <= data.max_participants,
  {
    message: 'El mínimo de participantes no puede superar el máximo',
    path: ['min_participants'],
  }
);

// Schema para actualizar un evento
export const updateEventSchema = z.object({
  name: z
    .string()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(100, 'El nombre no puede exceder 100 caracteres')
    .trim()
    .optional(),

  description: z
    .string()
    .max(500, 'La descripción no puede exceder 500 caracteres')
    .trim()
    .optional()
    .nullable(),

  delivery_date: z
    .string()
    .datetime()
    .optional(),

  registration_deadline: z
    .string()
    .datetime()
    .optional(),

  status: z
    .enum(['draft', 'open', 'closed', 'drawn', 'completed'])
    .optional(),
});

// Tipos TypeScript derivados de los schemas
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
