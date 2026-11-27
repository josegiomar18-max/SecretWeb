// ============================================================================
// services/draw.service.ts — Servicio del servidor para ejecutar el sorteo
// ============================================================================
// Utiliza `createAdminClient()` (service_role) únicamente en el servidor para:
//  1. Verificar condiciones del evento y participantes
//  2. Generar las parejas con el algoritmo de Sattolo
//  3. Persistir todo atómicamente vía RPC `execute_event_draw`
//
// ⚠️  NUNCA devuelve las parejas generadas al llamador ni al organizador.
// ============================================================================

import { createAdminClient } from '@/lib/supabase/admin';
import { generateSattoloDraw } from '@/lib/secret-santa';

export interface ExecuteDrawInput {
  eventId: string;
  organizerUserId: string;
  allowIncompleteWishes?: boolean;
}

export interface ExecuteDrawResult {
  totalAssignments: number;
  drawnAt: string;
}

export async function executeEventDraw(
  input: ExecuteDrawInput
): Promise<{ data: ExecuteDrawResult | null; error: string | null; statusCode: number }> {
  const admin = createAdminClient();

  // 1. Obtener el evento y validar propiedad del organizador
  const { data: event, error: eventError } = await admin
    .from('events')
    .select('id, created_by, status, min_participants')
    .eq('id', input.eventId)
    .maybeSingle();

  if (eventError) {
    return { data: null, error: eventError.message, statusCode: 500 };
  }

  if (!event) {
    return { data: null, error: 'El intercambio no existe.', statusCode: 404 };
  }

  if (event.created_by !== input.organizerUserId) {
    return {
      data: null,
      error: 'Solo el organizador de este evento puede iniciar el sorteo.',
      statusCode: 403,
    };
  }

  if (event.status === 'drawn' || event.status === 'completed') {
    return {
      data: null,
      error: 'El sorteo ya fue realizado anteriormente y no puede repetirse.',
      statusCode: 409,
    };
  }

  if (event.status !== 'open' && event.status !== 'closed') {
    return {
      data: null,
      error: 'Debes abrir las inscripciones antes de poder realizar el sorteo.',
      statusCode: 400,
    };
  }

  // 2. Obtener participantes actuales
  const { data: participants, error: partError } = await admin
    .from('participants')
    .select('id, wishes_completed')
    .eq('event_id', input.eventId);

  if (partError) {
    return { data: null, error: partError.message, statusCode: 500 };
  }

  const participantList = participants ?? [];

  if (participantList.length < event.min_participants) {
    return {
      data: null,
      error: `Se requieren al menos ${event.min_participants} participantes para iniciar el sorteo (actualmente hay ${participantList.length}).`,
      statusCode: 400,
    };
  }

  const pendingWishesCount = participantList.filter((p) => !p.wishes_completed).length;
  if (pendingWishesCount > 0 && !input.allowIncompleteWishes) {
    return {
      data: null,
      error: `Aún hay ${pendingWishesCount} participante(s) que no completaron su lista de deseos.`,
      statusCode: 400,
    };
  }

  // 3. Generar permutación Sattolo en el servidor
  const pairs = generateSattoloDraw(participantList.map((p) => p.id));

  // 4. Persistir en una transacción atómica con SELECT ... FOR UPDATE en PostgreSQL
  const { data: rpcData, error: rpcError } = await admin.rpc('execute_event_draw', {
    p_event_id: input.eventId,
    p_organizer_id: input.organizerUserId,
    p_assignments: pairs,
  });

  if (rpcError) {
    const msg = rpcError.message ?? 'Error al ejecutar el sorteo.';
    const isConflict =
      msg.includes('ya tiene asignaciones') || msg.includes('ya fue realizado');
    return {
      data: null,
      error: msg,
      statusCode: isConflict ? 409 : 400,
    };
  }

  const summary = Array.isArray(rpcData) && rpcData.length > 0 ? rpcData[0] : null;

  return {
    data: {
      totalAssignments: summary?.total_assignments ?? pairs.length,
      drawnAt: summary?.drawn_at ?? new Date().toISOString(),
    },
    error: null,
    statusCode: 200,
  };
}
