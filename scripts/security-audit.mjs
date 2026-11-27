// ============================================================================
// scripts/security-audit.mjs — Auditoría integral de seguridad y RLS
// ============================================================================
// Crea usuarios y un evento temporal aislado para verificar en tiempo real
// todas las reglas de privacidad, RLS, algoritmo, concurrencia/doble sorteo y
// aislamiento entre eventos en Supabase, limpiando todo al terminar.
//
// Ejecutar: npm run audit:security
// ============================================================================

import fs from 'node:fs';
import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function loadEnvLocal() {
  const raw = fs.readFileSync('.env.local', 'utf8');
  return Object.fromEntries(
    raw
      .split(/\r?\n/)
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => {
        const idx = line.indexOf('=');
        return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
      })
  );
}

function sattoloPairs(ids) {
  const shuffled = [...ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return ids.map((giver_id, idx) => ({ giver_id, receiver_id: shuffled[idx] }));
}

async function createAuthedClient(url, anonKey, admin, email) {
  const { data: userCreated, error: createErr } = await admin.auth.admin.createUser({
    email,
    password: `Audit-${randomUUID()}!`,
    email_confirm: true,
  });
  assert.ifError(createErr);

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });
  assert.ifError(linkErr);

  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error: verifyErr } = await client.auth.verifyOtp({
    token_hash: linkData.properties.hashed_token,
    type: 'magiclink',
  });
  assert.ifError(verifyErr);

  return { userId: userCreated.user.id, client, email };
}

async function main() {
  const env = loadEnvLocal();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

  assert.ok(url && anonKey && serviceKey, 'Faltan variables Supabase en .env.local');

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anon = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const tag = randomUUID().slice(0, 8);
  const createdUserIds = [];
  let testEventId = null;

  try {
    console.log('1. Verificando restricciones para usuario no autenticado (anon)...');
    for (const table of [
      'events',
      'participants',
      'wishes',
      'assignments',
      'anonymous_messages',
      'notifications',
    ]) {
      const { error } = await anon.from(table).select('id').limit(1);
      assert.ok(error, `anon no debería poder consultar ${table}`);
    }

    const { error: anonAssignRpcErr } = await anon.rpc('get_my_assignment', {
      p_event_id: randomUUID(),
    });
    assert.ok(anonAssignRpcErr, 'anon no debe poder llamar get_my_assignment');

    const { error: anonDrawRpcErr } = await anon.rpc('execute_event_draw', {
      p_event_id: randomUUID(),
      p_organizer_id: randomUUID(),
      p_assignments: [],
    });
    assert.ok(anonDrawRpcErr, 'anon no debe poder llamar execute_event_draw');

    console.log('2. Creando usuarios temporales y evento aislado...');
    const org = await createAuthedClient(url, anonKey, admin, `audit-org-${tag}@example.com`);
    const p1User = await createAuthedClient(url, anonKey, admin, `audit-p1-${tag}@example.com`);
    const p2User = await createAuthedClient(url, anonKey, admin, `audit-p2-${tag}@example.com`);
    const p3User = await createAuthedClient(url, anonKey, admin, `audit-p3-${tag}@example.com`);
    const outsider = await createAuthedClient(url, anonKey, admin, `audit-out-${tag}@example.com`);
    createdUserIds.push(org.userId, p1User.userId, p2User.userId, p3User.userId, outsider.userId);

    const deadline = new Date(Date.now() + 86_400_000).toISOString();
    const delivery = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const inviteCode = `AUD${tag}`;

    const { data: ev, error: evErr } = await org.client
      .from('events')
      .insert({
        name: `Audit Event ${tag}`,
        delivery_date: delivery,
        registration_deadline: deadline,
        min_participants: 3,
        max_participants: 10,
        status: 'open',
        invite_code: inviteCode,
        created_by: org.userId,
      })
      .select()
      .single();
    assert.ifError(evErr);
    testEventId = ev.id;

    // Verificar consulta pública anónima sin exponer created_by
    const { data: pubEv, error: pubEvErr } = await anon.rpc('get_event_by_invite_code', {
      p_invite_code: inviteCode,
    });
    assert.ifError(pubEvErr);
    assert.equal(pubEv.length, 1);
    assert.equal('created_by' in pubEv[0], false, 'get_event_by_invite_code no debe exponer created_by');

    // Registrar 3 participantes y sus deseos
    const participantRows = [];
    for (const [idx, u] of [p1User, p2User, p3User].entries()) {
      const { data: part, error: pErr } = await u.client
        .from('participants')
        .insert({
          event_id: testEventId,
          user_id: u.userId,
          name: `Participante ${idx + 1}`,
          email: u.email,
        })
        .select()
        .single();
      assert.ifError(pErr);
      participantRows.push(part);

      const { error: wErr } = await u.client.from('wishes').insert({
        participant_id: part.id,
        category: 'economic',
        gift_name: `Regalo secreto de P${idx + 1}`,
      });
      assert.ifError(wErr);
    }

    console.log('3. Ejecutando sorteo atómico y verificando doble ejecución...');
    const pairs = sattoloPairs(participantRows.map((p) => p.id));

    // Un usuario normal (incluso el organizador) NO puede llamar execute_event_draw
    const { error: orgDrawRpcErr } = await org.client.rpc('execute_event_draw', {
      p_event_id: testEventId,
      p_organizer_id: org.userId,
      p_assignments: pairs,
    });
    assert.ok(orgDrawRpcErr, 'Organizador no debe poder invocar execute_event_draw desde cliente');

    // Ejecución válida desde service_role
    const { data: drawRes, error: drawErr } = await admin.rpc('execute_event_draw', {
      p_event_id: testEventId,
      p_organizer_id: org.userId,
      p_assignments: pairs,
    });
    assert.ifError(drawErr);
    assert.equal(drawRes[0].total_assignments, 3);

    // Intento de doble sorteo debe fallar
    const { error: secondDrawErr } = await admin.rpc('execute_event_draw', {
      p_event_id: testEventId,
      p_organizer_id: org.userId,
      p_assignments: pairs,
    });
    assert.ok(secondDrawErr, 'No debe permitirse ejecutar el sorteo dos veces');

    // Organizador intenta revertir status a 'open' -> debe fallar por trigger protect_event_integrity
    const { error: revertErr } = await org.client
      .from('events')
      .update({ status: 'open' })
      .eq('id', testEventId);
    assert.ok(revertErr, 'Organizador no debe poder revertir un evento sorteado');

    console.log('4. Verificando que el organizador NO ve asignaciones ni deseos privados...');
    const { data: orgAssignments } = await org.client
      .from('assignments')
      .select('*')
      .eq('event_id', testEventId);
    assert.equal((orgAssignments ?? []).length, 0, 'Organizador vio asignaciones en tabla');

    const { data: orgRpcAssign } = await org.client.rpc('get_my_assignment', {
      p_event_id: testEventId,
    });
    assert.equal((orgRpcAssign ?? []).length, 0, 'Organizador vio asignaciones vía RPC');

    const { data: orgWishes } = await org.client
      .from('wishes')
      .select('*')
      .in('participant_id', participantRows.map((p) => p.id));
    assert.equal((orgWishes ?? []).length, 0, 'Organizador vio deseos privados de participantes');

    console.log('5. Verificando aislamiento de participante y mensajes anónimos...');
    const p1Part = participantRows[0];
    const { data: p1Assignments } = await p1User.client
      .from('assignments')
      .select('*')
      .eq('event_id', testEventId);
    assert.equal(p1Assignments.length, 1, 'Participante debe ver exactamente 1 asignación');
    assert.equal(p1Assignments[0].giver_id, p1Part.id);

    const p1ReceiverId = p1Assignments[0].receiver_id;
    const p1NonReceiverId = participantRows.find(
      (p) => p.id !== p1Part.id && p.id !== p1ReceiverId
    ).id;

    // Participante NO puede modificar su destinatario
    const { error: updateAssignErr } = await p1User.client
      .from('assignments')
      .update({ receiver_id: p1NonReceiverId })
      .eq('id', p1Assignments[0].id);
    assert.ok(updateAssignErr, 'Participante no debe poder cambiar su destinatario');

    // Participante solo ve deseos propios + los de su destinatario (2 de 3)
    const { data: p1VisibleWishes } = await p1User.client
      .from('wishes')
      .select('participant_id')
      .in('participant_id', participantRows.map((p) => p.id));
    const visibleWishOwners = new Set((p1VisibleWishes ?? []).map((w) => w.participant_id));
    assert.equal(visibleWishOwners.has(p1NonReceiverId), false, 'Participante vio deseos de tercero');

    // Mensajes anónimos: P1 -> su receptor
    const { error: msgOkErr } = await p1User.client.from('anonymous_messages').insert({
      event_id: testEventId,
      sender_id: p1Part.id,
      receiver_id: p1ReceiverId,
      message: 'Pista secreta de prueba',
    });
    assert.ifError(msgOkErr);

    // P1 intenta enviar mensaje a alguien que NO es su destinatario -> debe fallar RLS
    const { error: msgBadErr } = await p1User.client.from('anonymous_messages').insert({
      event_id: testEventId,
      sender_id: p1Part.id,
      receiver_id: p1NonReceiverId,
      message: 'Intento no autorizado',
    });
    assert.ok(msgBadErr, 'Participante no debe poder enviar mensajes a no-asignados');

    // Receptor consulta tabla directa anonymous_messages -> 0 filas recibidas; vía RPC -> 1 fila sin sender_id
    const receiverClient = [p1User, p2User, p3User][
      participantRows.findIndex((p) => p.id === p1ReceiverId)
    ].client;

    const { data: directRecvMsgs } = await receiverClient
      .from('anonymous_messages')
      .select('*')
      .eq('event_id', testEventId)
      .eq('receiver_id', p1ReceiverId);
    assert.equal((directRecvMsgs ?? []).length, 0, 'Receptor no debe leer sender_id directo');

    const { data: rpcRecvMsgs, error: rpcRecvErr } = await receiverClient.rpc(
      'get_anonymous_messages_for_me',
      { p_event_id: testEventId }
    );
    assert.ifError(rpcRecvErr);
    assert.equal(rpcRecvMsgs.length, 1);
    assert.equal('sender_id' in rpcRecvMsgs[0], false, 'RPC no debe incluir sender_id');

    console.log('6. Verificando aislamiento frente a usuario externo (outsider)...');
    const { data: outEvents } = await outsider.client
      .from('events')
      .select('id')
      .eq('id', testEventId);
    assert.equal((outEvents ?? []).length, 0, 'Outsider no debe ver el evento');

    const { data: outSummary } = await outsider.client.rpc('get_event_participants_summary', {
      p_event_id: testEventId,
    });
    assert.equal((outSummary ?? []).length, 0, 'Outsider no debe ver participantes');

    console.log('✅ AUDITORÍA DE SEGURIDAD COMPLETADA: TODAS LAS PRUEBAS PASARON.');
  } finally {
    if (testEventId) {
      await admin.from('events').delete().eq('id', testEventId);
    }
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

main().catch((err) => {
  console.error('❌ Auditoría de seguridad fallida:', err);
  process.exit(1);
});
