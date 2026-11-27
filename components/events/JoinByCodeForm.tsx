// ============================================================================
// components/events/JoinByCodeForm.tsx — Formulario para unirse con código o enlace
// ============================================================================
// Permite al usuario pegar un enlace completo (ej: https://.../evento/Xk9mP2nQ)
// o solo el código (Xk9mP2nQ) y redirigirlo a la página de invitación.
// ============================================================================

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Ticket } from 'lucide-react';

export default function JoinByCodeForm() {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const extractCode = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';

    // Si pegaron una URL completa, extraemos el segmento después de /evento/ o /registro/
    const match = trimmed.match(/\/(?:evento|registro)\/([A-Za-z0-9_-]+)/);
    if (match?.[1]) {
      return match[1];
    }

    // Si solo pegaron el código, limpiamos espacios
    return trimmed.replace(/[^A-Za-z0-9_-]/g, '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const code = extractCode(input);
    if (code.length < 6 || code.length > 20) {
      setError('Ingresa un código válido (entre 6 y 20 caracteres) o pega el enlace de invitación.');
      return;
    }

    router.push(`/evento/${encodeURIComponent(code)}`);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xl mx-auto">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Ticket className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
          <input
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Código (ej. Xk9mP2nQ) o enlace completo"
            aria-label="Código o enlace de invitación"
            className="sg-input pl-11"
          />
        </div>
        <button type="submit" className="sg-btn-primary whitespace-nowrap px-6 py-3">
          Ir al evento
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
      {error && <p className="text-sm text-red-600 mt-2 text-left">{error}</p>}
    </form>
  );
}
