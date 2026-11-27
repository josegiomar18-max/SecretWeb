// ============================================================================
// tests/messages.test.mts — Pruebas de sanitización XSS y validación de mensajes
// ============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  anonymousMessageSchema,
  sanitizeAnonymousMessageText,
} from '../lib/validations/wish.ts';
import { buildAnonymousMessageEmailHtml } from '../lib/notifications/email.ts';

test('sanitizeAnonymousMessageText elimina etiquetas HTML y caracteres de control', () => {
  const dirty = '<script>alert(1)</script>Hola <b>amigo</b>\u0000!';
  const clean = sanitizeAnonymousMessageText(dirty);
  assert.equal(clean, 'alert(1)Hola amigo!');
  assert.equal(clean.includes('<'), false);
  assert.equal(clean.includes('>'), false);
});

test('anonymousMessageSchema rechaza mensajes vacíos o compuestos solo por HTML', () => {
  const res = anonymousMessageSchema.safeParse({
    event_id: '550e8400-e29b-41d4-a716-446655440000',
    message: '   <img src=x onerror=alert(1)>   ',
  });
  assert.equal(res.success, false);
});

test('anonymousMessageSchema rechaza mensajes mayores a 500 caracteres', () => {
  const res = anonymousMessageSchema.safeParse({
    event_id: '550e8400-e29b-41d4-a716-446655440000',
    message: 'a'.repeat(501),
  });
  assert.equal(res.success, false);
});

test('buildAnonymousMessageEmailHtml escapa el mensaje y nunca incluye remitente', () => {
  const html = buildAnonymousMessageEmailHtml({
    toEmail: 'destino@test.com',
    receiverName: 'Valeria',
    eventName: 'Intercambio 2026',
    messagePreview: '¡Prepara tu lista! <script>x</script>',
    messagesUrl: 'http://localhost:3000/mis-regalos/1/mensajes',
  });

  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('¡Prepara tu lista!'), true);
});
