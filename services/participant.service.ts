// ============================================================================
// services/participant.service.ts — Servicios de dominio para Participantes
// ============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  EventRow,
  ParticipantRow,
  PublicParticipantSummary,
} from '@/types/database';
import type { RegisterParticipantInput } from '@/lib/validations/participant';

type TypedSupabaseClient = SupabaseClient<Database>;

export interface JoinedEventItem {
  participant: ParticipantRow;
  event: EventRow;
}

/**
 * Registra al usuario autenticado como participante en un evento.
 * Además de las validaciones en DB (triggers + constraints), validamos aquí
 * para devolver mensajes amigables en español.
 */
export async function registerParticipant(
  supabase: TypedSupabaseClient,
  userId: string,
  verifiedEmail: string,
  input: RegisterParticipantInput
): Promise<{ data: ParticipantRow | null; error: string | null }> {
  // Por seguridad, el email registrado debe coincidir con el correo autenticado
  const normalizedAuthEmail = verifiedEmail.trim().toLowerCase();
  const normalizedInputEmail = input.email.trim().toLowerCase();

  if (normalizedAuthEmail !== normalizedInputEmail) {
    return {
      data: null,
      error: 'El correo debe coincidir con el correo con el que iniciaste sesión.',
    };
  }

  // Verificar si ya está registrado en este evento
  const { data: existing } = await supabase
    .from('participants')
    .select('id')
    .eq('event_id', input.event_id)
    .eq('user_id', userId)
    .maybeSingle();

  if (existing) {
    return {
      data: null,
      error: 'Ya estás registrado en este intercambio.',
    };
  }

  const { data, error } = await supabase
    .from('participants')
    .insert({
      event_id: input.event_id,
      user_id: userId,
      name: input.name,
      email: normalizedAuthEmail,
      phone: input.phone ?? null,
      whatsapp_consent: Boolean(input.phone && input.whatsapp_consent),
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      return {
        data: null,
        error: 'Este correo o usuario ya se encuentra registrado en el evento.',
      };
    }
    return { data: null, error: error.message };
  }

  return { data, error: null };
}

/**
 * Obtiene la lista de participantes para el panel del organizador.
 * Solo devuelve datos operativos (sin deseos ni asignaciones).
 */
export async function getParticipantsForOrganizer(
  supabase: TypedSupabaseClient,
  eventId: string
): Promise<{ data: ParticipantRow[]; error: string | null }> {
  const { data, error } = await supabase
    .from('participants')
    .select('*')
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });

  if (error) {
    return { data: [], error: error.message };
  }

  return { data: data ?? [], error: null };
}

/**
 * Obtiene la lista pública resumida (solo nombre y estado de deseos)
 * para miembros del mismo evento.
 */
export async function getParticipantsSummary(
  supabase: TypedSupabaseClient,
  eventId: string
): Promise<{ data: PublicParticipantSummary[]; error: string | null }> {
  const { data, error } = await supabase.rpc('get_event_participants_summary', {
    p_event_id: eventId,
  });

  if (error) {
    return { data: [], error: error.message };
  }

  return { data: data ?? [], error: null };
}

/**
 * Obtiene el registro del participante actual en un evento específico.
 */
export async function getMyParticipantInEvent(
  supabase: TypedSupabaseClient,
  eventId: string,
  userId: string
): Promise<{ data: ParticipantRow | null; error: string | null }> {
  const { data, error } = await supabase
    .from('participants')
    .select('*')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data, error: null };
}

/**
 * Obtiene todos los eventos en los que el usuario participa.
 */
export async function getJoinedEventsForUser(
  supabase: TypedSupabaseClient,
  userId: string
): Promise<{ data: JoinedEventItem[]; error: string | null }> {
  const { data: participations, error: partError } = await supabase
    .from('participants')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (partError) {
    return { data: [], error: partError.message };
  }

  if (!participations || participations.length === 0) {
    return { data: [], error: null };
  }

  const eventIds = participations.map((p) => p.event_id);
  const { data: events, error: eventsError } = await supabase
    .from('events')
    .select('*')
    .in('id', eventIds);

  if (eventsError) {
    return { data: [], error: eventsError.message };
  }

  const eventMap = new Map((events ?? []).map((ev) => [ev.id, ev]));
  const items: JoinedEventItem[] = [];

  for (const participant of participations) {
    const event = eventMap.get(participant.event_id);
    if (event) {
      items.push({ participant, event });
    }
  }

  return { data: items, error: null };
}
