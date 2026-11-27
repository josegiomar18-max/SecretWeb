// ============================================================================
// lib/secret-santa.ts — Algoritmo de Sattolo para sorteo de Amigo Secreto
// ============================================================================
// Implementa una permutación aleatoria sin puntos fijos (derangement) usando
// `crypto.randomInt` (generador criptográficamente seguro de Node.js).
//
// ¿Por qué Sattolo en vez de Fisher-Yates?
// - Fisher-Yates elige `j` en [0, i], permitiendo que array[i] quede en su
//   misma posición (alguien se regala a sí mismo).
// - Sattolo elige `j` en [0, i - 1], garantizando matemáticamente un ciclo
//   único que visita a todos sin ningún punto fijo (cero autoasignaciones).
//
// ⚠️  Este módulo utiliza `node:crypto` y está diseñado para ejecutarse
//     exclusivamente en el servidor.
// ============================================================================

import { randomInt } from 'node:crypto';

export interface DrawAssignmentPair {
  giver_id: string;
  receiver_id: string;
}

/**
 * Ejecuta el algoritmo de Sattolo sobre una lista de IDs únicos de participantes.
 * Garantiza que para todo participante P:
 *  - P da exactamente 1 regalo
 *  - P recibe exactamente 1 regalo
 *  - P nunca se regala a sí mismo
 */
export function generateSattoloDraw(participantIds: string[]): DrawAssignmentPair[] {
  const uniqueIds = Array.from(new Set(participantIds));

  if (uniqueIds.length !== participantIds.length) {
    throw new Error('La lista de participantes contiene identificadores duplicados.');
  }

  if (uniqueIds.length < 2) {
    throw new Error('Se requieren al menos 2 participantes para ejecutar el sorteo.');
  }

  const shuffled = [...uniqueIds];

  // Algoritmo de Sattolo usando crypto.randomInt(0, i)
  // randomInt(0, i) devuelve un entero criptográficamente aleatorio en [0, i - 1].
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    const temp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = temp;
  }

  // En Sattolo, cada elemento original[k] regala a shuffled[k]
  // (también es equivalente a formar el ciclo shuffled[k] -> shuffled[(k+1)%n]).
  const pairs: DrawAssignmentPair[] = uniqueIds.map((giverId, index) => ({
    giver_id: giverId,
    receiver_id: shuffled[index],
  }));

  // Validación defensiva obligatoria antes de devolver el resultado
  validateDrawAssignments(uniqueIds, pairs);

  return pairs;
}

/**
 * Valida todas las invariantes del sorteo antes de persistir en base de datos.
 */
export function validateDrawAssignments(
  participantIds: string[],
  pairs: DrawAssignmentPair[]
): void {
  const expectedSet = new Set(participantIds);

  if (pairs.length !== expectedSet.size) {
    throw new Error(
      `Cantidad inválida de asignaciones: esperadas ${expectedSet.size}, obtenidas ${pairs.length}.`
    );
  }

  const givers = new Set<string>();
  const receivers = new Set<string>();

  for (const pair of pairs) {
    if (pair.giver_id === pair.receiver_id) {
      throw new Error(`Autoasignación detectada para el participante ${pair.giver_id}.`);
    }

    if (!expectedSet.has(pair.giver_id) || !expectedSet.has(pair.receiver_id)) {
      throw new Error('La asignación contiene un participante que no pertenece al evento.');
    }

    if (givers.has(pair.giver_id)) {
      throw new Error(`Dador duplicado detectado: ${pair.giver_id}.`);
    }

    if (receivers.has(pair.receiver_id)) {
      throw new Error(`Destinatario duplicado detectado: ${pair.receiver_id}.`);
    }

    givers.add(pair.giver_id);
    receivers.add(pair.receiver_id);
  }

  if (givers.size !== expectedSet.size || receivers.size !== expectedSet.size) {
    throw new Error('No todos los participantes quedaron incluidos en el sorteo.');
  }
}
