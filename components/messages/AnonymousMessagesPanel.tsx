// ============================================================================
// components/messages/AnonymousMessagesPanel.tsx — Chat anónimo unidireccional
// ============================================================================
// Dos secciones claras:
//  1. Mensajes que recibiste de tu amigo secreto (NUNCA muestra remitente).
//  2. Enviar mensaje anónimo a tu destinatario asignado.
// ============================================================================

'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  Inbox,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  Sparkles,
} from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import type { PublicMessageItem } from '@/services/message.service';

interface AnonymousMessagesPanelProps {
  eventId: string;
  eventStatus: string;
  receiverName: string | null;
  initialReceived: PublicMessageItem[];
  initialSent: PublicMessageItem[];
}

const QUICK_SUGGESTIONS = [
  'Espero que estés preparando tu lista de deseos. ¡Se viene una sorpresa!',
  '¡Hola! Estoy revisando tus gustos para elegir el mejor regalo.',
  '¿Tienes algún color o detalle extra que te gustaría añadir a tus preferencias?',
];

export default function AnonymousMessagesPanel({
  eventId,
  eventStatus,
  receiverName,
  initialReceived,
  initialSent,
}: AnonymousMessagesPanelProps) {
  const [received] = useState<PublicMessageItem[]>(initialReceived);
  const [sent, setSent] = useState<PublicMessageItem[]>(initialSent);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentFeedback, setSentFeedback] = useState(false);

  const canSend = eventStatus === 'drawn' && Boolean(receiverName);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend || !text.trim()) return;

    setSending(true);
    setError(null);
    setSentFeedback(false);

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: eventId,
          message: text.trim(),
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? 'No se pudo enviar tu mensaje anónimo.');
        setSending(false);
        return;
      }

      setSent((prev) => [result.message, ...prev]);
      setText('');
      setSentFeedback(true);
    } catch {
      setError('Error de conexión al enviar el mensaje.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner de privacidad */}
      <div className="bg-emerald-950 text-white rounded-2xl p-5 flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
          <EyeOff className="w-5 h-5 text-[var(--sg-gold)]" />
        </div>
        <div className="text-xs sm:text-sm space-y-1">
          <p className="font-bold text-[var(--sg-gold)]">
            Identidad protegida en ambos sentidos
          </p>
          <p className="text-emerald-100/90">
            Cuando envías un mensaje, tu destinatario nunca recibe tu nombre ni correo.
            Los mensajes que recibas tampoco permiten consultar quién te los envió.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Columna 1: Mensajes recibidos de tu amigo secreto */}
        <div className="sg-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <Inbox className="w-5 h-5 text-[var(--sg-emerald)]" />
              <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
                Mensajes para ti ({received.length})
              </h2>
            </div>
            <span className="sg-badge bg-emerald-50 text-emerald-700">
              Remitente oculto
            </span>
          </div>

          {received.length === 0 ? (
            <div className="text-center py-10 space-y-2 text-sm text-[var(--sg-text-secondary)]">
              <MessageCircle className="w-10 h-10 text-emerald-200 mx-auto" />
              <p>Aún no recibes mensajes de quien te regalará.</p>
              <p className="text-xs text-[var(--sg-text-muted)]">
                Cuando te envíen una pista anónima aparecerá aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {received.map((item) => (
                <div
                  key={item.id}
                  className="bg-emerald-50/60 border border-emerald-200/70 rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-[var(--sg-text-muted)]">
                    <span className="font-semibold text-[var(--sg-emerald-dark)] flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      Tu Amigo Secreto
                    </span>
                    <span>{formatDateTime(item.created_at)}</span>
                  </div>
                  <p className="text-sm text-[var(--sg-text-primary)] whitespace-pre-wrap break-words">
                    {item.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Columna 2: Enviar mensaje anónimo a tu destinatario */}
        <div className="sg-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--sg-gold-dark)]" />
              <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
                Enviar pista anónima
              </h2>
            </div>
            {receiverName && (
              <span className="text-xs font-semibold text-[var(--sg-emerald)]">
                Para: {receiverName}
              </span>
            )}
          </div>

          {!canSend ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
              {eventStatus === 'completed'
                ? 'Este intercambio ya finalizó y no admite nuevos mensajes.'
                : 'Los mensajes anónimos se habilitarán cuando el organizador realice el sorteo.'}
            </div>
          ) : (
            <form onSubmit={handleSend} className="space-y-3">
              <div>
                <label
                  htmlFor="anon-message"
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--sg-text-muted)] mb-1.5"
                >
                  Mensaje para {receiverName} (solo texto plano)
                </label>
                <textarea
                  id="anon-message"
                  rows={3}
                  maxLength={500}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (sentFeedback) setSentFeedback(false);
                    if (error) setError(null);
                  }}
                  placeholder="Escribe una pista divertida o pregunta sobre sus gustos sin revelar quién eres..."
                  className="sg-input resize-none text-sm"
                  disabled={sending}
                />
                <div className="flex items-center justify-between text-xs text-[var(--sg-text-muted)] mt-1">
                  <span>Máximo 10 mensajes cada 24 h</span>
                  <span>{text.length}/500</span>
                </div>
              </div>

              {/* Sugerencias rápidas */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--sg-text-muted)]">
                  Ideas rápidas:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_SUGGESTIONS.map((sugg, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setText(sugg)}
                      className="text-left text-xs bg-gray-50 hover:bg-emerald-50 text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald-dark)] border border-gray-200 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
                    >
                      “{sugg}”
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs sm:text-sm text-red-700">
                  {error}
                </div>
              )}

              {sentFeedback && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--sg-emerald)] shrink-0" />
                  <span>¡Mensaje anónimo enviado!</span>
                </div>
              )}

              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="sg-btn-gold w-full py-3 text-sm disabled:opacity-50 cursor-pointer"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Enviar mensaje anónimo
                  </>
                )}
              </button>
            </form>
          )}

          {/* Historial de mensajes enviados por el usuario */}
          {sent.length > 0 && (
            <div className="pt-4 border-t border-gray-100 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--sg-text-muted)]">
                Tus mensajes enviados ({sent.length})
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {sent.map((item) => (
                  <div
                    key={item.id}
                    className="bg-gray-50 border border-gray-200/70 rounded-xl p-3 text-xs space-y-1"
                  >
                    <p className="text-[var(--sg-text-primary)] whitespace-pre-wrap break-words">
                      {item.message}
                    </p>
                    <p className="text-[11px] text-[var(--sg-text-muted)]">
                      Enviado el {formatDateTime(item.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
