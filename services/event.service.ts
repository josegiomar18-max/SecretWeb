// ============================================================================
// services/event.service.ts — Servicios de dominio para Eventos
// ============================================================================
// Encapsula todas las operaciones sobre `events` usando el cliente Supabase
// autenticado (respetando RLS). Así evitamos duplicar queries en páginas y APIs.
// ============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, EventRow, EventStatus, PublicEventInfo } from '@/types/database';
import type { CreateEventInput, UpdateEventInput } from '@/lib/validations/event';
import { generateInviteCode } from '@/lib/utils';

type TypedSupabaseClient = SupabaseClient<Database>;

export interface EventWithCount extends EventRow {
  participant_count: number;
  wishes_completed_count: number;
}

/**
 * Crea un nuevo evento generando un invite_code único.
 * Si por extrema rareza hay colisión de invite_code, reintenta hasta 3 veces.
 */
export async function createEvent(
  supabase: TypedSupabaseClient,
  userId: string,
  input: CreateEventInput
): Promise<{ data: EventRow | null; error: string | null }> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const inviteCode = generateInviteCode();

    const { data, error } = await supabase
      .from('events')
      .insert({
        name: input.name,
        description: input.description ?? null,
        delivery_date: input.delivery_date,
        registration_deadline: input.registration_deadline,
        min_participants: input.min_participants,
        max_participants: input.max_participants,
        budget: input.budget ?? null,
        currency: input.currency ?? 'PEN',
        status: input.status ?? 'open',
        invite_code: inviteCode,
        created_by: userId,
      })
      .select()
      .single();

    if (!error && data) {
      return { data, error: null };
    }

    // Código 23505 = violación de UNIQUE (posible colisión de invite_code)
    if (error?.code === '23505') {
      continue;
    }

    return { data: null, error: error?.message ?? 'No se pudo crear el evento' };
  }

  return { data: null, error: 'No se pudo generar un código único. Intenta de nuevo.' };
}

/**
 * Obtiene información PÚBLICA de un evento mediante su código de invitación.
 * Usa la función RPC `get_event_by_invite_code` (SECURITY DEFINER), que no
 * expone datos del organizador ni de otros participantes.
 */
export async function getPublicEventByCode(
  supabase: TypedSupabaseClient,
  inviteCode: string
): Promise<{ data: PublicEventInfo | null; error: string | null }> {
  const { data, error } = await supabase.rpc('get_event_by_invite_code', {
    p_invite_code: inviteCode.trim(),
  });

  if (error) {
    return { data: null, error: error.message };
  }

  const event = Array.isArray(data) && data.length > 0 ? data[0] : null;
  return { data: event, error: null };
}

/**
 * Obtiene todos los eventos creados por el organizador actual.
 */
export async function getOrganizerEvents(
  supabase: TypedSupabaseClient,
  userId: string
): Promise<{ data: EventRow[]; error: string | null }> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('created_by', userId)
    .order('created_at', { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }

  return { data: data ?? [], error: null };
}

/**
 * Obtiene un evento específico verificando que pertenezca al organizador.
 */
export async function getEventForOrganizer(
  supabase: TypedSupabaseClient,
  eventId: string,
  userId: string
): Promise<{ data: EventRow | null; error: string | null }> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('id', eventId)
    .eq('created_by', userId)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data, error: null };
}

/**
 * Actualiza un evento del organizador (por ejemplo, cambiar estado a open/closed/completed).
 */
export async function updateEventForOrganizer(
  supabase: TypedSupabaseClient,
  eventId: string,
  userId: string,
  input: UpdateEventInput
): Promise<{ data: EventRow | null; error: string | null }> {
  const { data: currentEvent, error: fetchError } = await getEventForOrganizer(
    supabase,
    eventId,
    userId
  );

  if (fetchError) {
    return { data: null, error: fetchError };
  }

  if (!currentEvent) {
    return { data: null, error: 'Evento no encontrado o no tienes permisos de organizador' };
  }

  // Reglas de transición de estado seguras
  if (input.status) {
    const allowedTransitions: Record<EventStatus, EventStatus[]> = {
      draft: ['draft', 'open', 'closed'],
      open: ['open', 'closed'],
      closed: ['open', 'closed'],
      drawn: ['drawn', 'completed'],
      completed: ['completed'],
    };

    const allowed = allowedTransitions[currentEvent.status] ?? [];
    if (!allowed.includes(input.status)) {
      return {
        data: null,
        error: `No se puede cambiar el estado de "${currentEvent.status}" a "${input.status}"`,
      };
    }
  }

  const { data, error } = await supabase
    .from('events')
    .update(input)
    .eq('id', eventId)
    .eq('created_by', userId)
    .select()
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data, error: null };
}
