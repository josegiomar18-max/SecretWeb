// ============================================================================
// services/wish.service.ts — Servicios de dominio para Lista de Deseos
// ============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, ParticipantRow, WishCategory, WishRow } from '@/types/database';
import type { WishlistInput } from '@/lib/validations/wish';

type TypedSupabaseClient = SupabaseClient<Database>;

const CATEGORY_ORDER: Record<WishCategory, number> = {
  economic: 1,
  intermediate: 2,
  expensive: 3,
};

/**
 * Obtiene los deseos propios del participante ordenados por categoría.
 */
export async function getMyWishes(
  supabase: TypedSupabaseClient,
  participantId: string
): Promise<{ data: WishRow[]; error: string | null }> {
  const { data, error } = await supabase
    .from('wishes')
    .select('*')
    .eq('participant_id', participantId);

  if (error) {
    return { data: [], error: error.message };
  }

  const sorted = [...(data ?? [])].sort(
    (a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]
  );

  return { data: sorted, error: null };
}

/**
 * Guarda o actualiza las 3 opciones de regalo (económico, intermedio, costoso),
 * actualiza las preferencias del participante y marca `wishes_completed = true`.
 */
export async function saveMyWishlist(
  supabase: TypedSupabaseClient,
  userId: string,
  input: WishlistInput
): Promise<{
  data: { wishes: WishRow[]; participant: ParticipantRow } | null;
  error: string | null;
}> {
  // 1. Verificar que el usuario sea participante registrado de este evento
  const { data: participant, error: partError } = await supabase
    .from('participants')
    .select('*')
    .eq('event_id', input.event_id)
    .eq('user_id', userId)
    .maybeSingle();

  if (partError) {
    return { data: null, error: partError.message };
  }

  if (!participant) {
    return {
      data: null,
      error: 'No estás registrado como participante en este intercambio.',
    };
  }

  // 2. Preparar las 3 filas para upsert (una por categoría)
  const items = [input.economic, input.intermediate, input.expensive].map((item) => ({
    participant_id: participant.id,
    category: item.category,
    gift_name: item.gift_name.trim(),
    description: item.description ? item.description.trim() : null,
    estimated_price: item.estimated_price ?? null,
    product_url: item.product_url ? item.product_url.trim() : null,
  }));

  const { data: savedWishes, error: wishError } = await supabase
    .from('wishes')
    .upsert(items, { onConflict: 'participant_id,category' })
    .select('*');

  if (wishError || !savedWishes) {
    return {
      data: null,
      error: wishError?.message ?? 'No se pudieron guardar tus deseos.',
    };
  }

  // 3. Guardar preferencias y marcar lista de deseos como completa
  const { data: updatedParticipant, error: updateError } = await supabase
    .from('participants')
    .update({
      wishes_completed: true,
      preferences: input.preferences ?? {},
    })
    .eq('id', participant.id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (updateError || !updatedParticipant) {
    return {
      data: null,
      error: updateError?.message ?? 'Se guardaron los regalos, pero no las preferencias.',
    };
  }

  const sortedWishes = [...savedWishes].sort(
    (a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]
  );

  return {
    data: {
      wishes: sortedWishes,
      participant: updatedParticipant,
    },
    error: null,
  };
}
