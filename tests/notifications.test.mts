// ============================================================================
// tests/notifications.test.mts — Pruebas para templates y utilidades Etapa 5
// ============================================================================

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDrawResultEmailHtml,
  buildDrawResultEmailText,
  escapeHtml,
} from '../lib/notifications/email.ts';
import { normalizeWhatsAppNumber } from '../lib/notifications/whatsapp.ts';

test('escapeHtml neutraliza etiquetas HTML maliciosas (prevención XSS)', () => {
  const dirty = '<script>alert("xss")</script>';
  const clean = escapeHtml(dirty);
  assert.equal(clean.includes('<script>'), false);
  assert.equal(clean, '&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;'.replace('&#x2F;', '/'));
});

test('buildDrawResultEmailHtml escapa textos y bloquea URLs javascript:', () => {
  const html = buildDrawResultEmailHtml({
    toEmail: 'dador@test.com',
    giverName: '<b>Carlos</b>',
    eventName: 'Amigo Secreto <2026>',
    deliveryDate: '2026-12-24T19:00:00Z',
    currency: 'PEN',
    receiverName: 'Ana <script>evil()</script>',
    receiverWishes: [
      {
        category: 'economic',
        gift_name: 'Taza térmica',
        description: 'Color verde',
        estimated_price: 35,
        product_url: 'javascript:alert(1)',
      },
      {
        category: 'intermediate',
        gift_name: 'Libro',
        description: null,
        estimated_price: 70,
        product_url: 'https://ejemplo.com/libro',
      },
    ],
    receiverPreferences: {
      favorite_colors: ['Verde'],
      do_not_want: 'Dulces',
    },
    privateUrl: 'http://localhost:3000/mis-regalos/123',
  });

  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('javascript:alert'), false);
  assert.equal(html.includes('https://ejemplo.com/libro'), true);
  assert.equal(html.includes('Taza térmica'), true);
});

test('buildDrawResultEmailText incluye destinatario, evento y enlace privado', () => {
  const text = buildDrawResultEmailText({
    toEmail: 'dador@test.com',
    giverName: 'Carlos',
    eventName: 'Navidad Oficina',
    deliveryDate: '2026-12-24T19:00:00Z',
    currency: 'PEN',
    receiverName: 'Lucía',
    receiverWishes: [],
    receiverPreferences: {},
    privateUrl: 'https://secretgift.app/mis-regalos/abc',
  });

  assert.match(text, /Carlos/);
  assert.match(text, /Navidad Oficina/);
  assert.match(text, /Lucía/);
  assert.match(text, /https:\/\/secretgift\.app\/mis-regalos\/abc/);
});

test('normalizeWhatsAppNumber formatea números peruanos e internacionales', () => {
  assert.equal(normalizeWhatsAppNumber('987 654 321'), '51987654321');
  assert.equal(normalizeWhatsAppNumber('+51 987-654-321'), '51987654321');
  assert.equal(normalizeWhatsAppNumber('+1 415 555 2671'), '14155552671');
});
