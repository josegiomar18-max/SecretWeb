// ============================================================================
// tests/secret-santa.test.ts — Pruebas unitarias del algoritmo de sorteo
// ============================================================================
// Verifica el algoritmo de Sattolo con 2, 5, 10, 15 y 20 participantes
// (múltiples ejecuciones por tamaño) y casos borde / fallos.
//
// Ejecutar: node --test tests/secret-santa.test.ts
// ============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSattoloDraw,
  validateDrawAssignments,
} from '../lib/secret-santa.ts';

function makeParticipants(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => `participant-${idx + 1}`);
}

for (const count of [2, 5, 10, 15, 20]) {
  test(`Sattolo genera asignaciones válidas y sin autoasignación para ${count} participantes (100 corridas)`, () => {
    const participants = makeParticipants(count);

    for (let run = 0; run < 100; run++) {
      const pairs = generateSattoloDraw(participants);

      assert.equal(pairs.length, count);

      const givers = new Set<string>();
      const receivers = new Set<string>();

      for (const pair of pairs) {
        assert.notEqual(
          pair.giver_id,
          pair.receiver_id,
          `Autoasignación detectada para ${pair.giver_id}`
        );
        givers.add(pair.giver_id);
        receivers.add(pair.receiver_id);
      }

      assert.equal(givers.size, count, 'Debe haber exactamente N dadores únicos');
      assert.equal(receivers.size, count, 'Debe haber exactamente N destinatarios únicos');
    }
  });
}

test('Rechaza grupos con menos de 2 participantes', () => {
  assert.throws(() => generateSattoloDraw([]), /al menos 2 participantes/);
  assert.throws(() => generateSattoloDraw(['solo-uno']), /al menos 2 participantes/);
});

test('Rechaza listas con participantes duplicados', () => {
  assert.throws(
    () => generateSattoloDraw(['a', 'b', 'a']),
    /identificadores duplicados/
  );
});

test('validateDrawAssignments detecta autoasignación y destinatarios duplicados', () => {
  assert.throws(
    () =>
      validateDrawAssignments(['a', 'b', 'c'], [
        { giver_id: 'a', receiver_id: 'a' },
        { giver_id: 'b', receiver_id: 'c' },
        { giver_id: 'c', receiver_id: 'b' },
      ]),
    /Autoasignación/
  );

  assert.throws(
    () =>
      validateDrawAssignments(['a', 'b', 'c'], [
        { giver_id: 'a', receiver_id: 'b' },
        { giver_id: 'b', receiver_id: 'c' },
        { giver_id: 'c', receiver_id: 'b' },
      ]),
    /Destinatario duplicado/
  );
});
