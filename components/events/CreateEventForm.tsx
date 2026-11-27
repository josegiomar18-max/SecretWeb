// ============================================================================
// components/events/CreateEventForm.tsx — Formulario para crear intercambio
// ============================================================================

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Coins,
  FileText,
  Gift,
  Loader2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { createEventSchema } from '@/lib/validations/event';

interface CreateEventFormProps {
  defaultRegistrationDeadline: string;
  defaultDeliveryDate: string;
}

export default function CreateEventForm({
  defaultRegistrationDeadline,
  defaultDeliveryDate,
}: CreateEventFormProps) {
  const router = useRouter();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState(defaultRegistrationDeadline);
  const [deliveryDate, setDeliveryDate] = useState(defaultDeliveryDate);
  const [minParticipants, setMinParticipants] = useState(3);
  const [maxParticipants, setMaxParticipants] = useState(20);
  const [budget, setBudget] = useState('');
  const [status, setStatus] = useState<'open' | 'draft'>('open');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (!registrationDeadline || !deliveryDate) {
        setError('Debes indicar tanto la fecha límite de inscripción como la fecha de entrega.');
        setLoading(false);
        return;
      }

      const payload = {
        name: name.trim(),
        description: description.trim() ? description.trim() : null,
        registration_deadline: new Date(registrationDeadline).toISOString(),
        delivery_date: new Date(deliveryDate).toISOString(),
        min_participants: Number(minParticipants),
        max_participants: Number(maxParticipants),
        budget: budget.trim() ? Number(budget) : null,
        currency: 'PEN',
        status,
      };

      const parsed = createEventSchema.safeParse(payload);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Revisa los datos del formulario.');
        setLoading(false);
        return;
      }

      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? 'No se pudo crear el intercambio.');
        setLoading(false);
        return;
      }

      router.push(`/admin/${result.event.id}`);
      router.refresh();
    } catch {
      setError('Ocurrió un error de conexión. Intenta nuevamente.');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="sg-card p-6 sm:p-8 space-y-6">
      {/* Nombre */}
      <div>
        <label
          htmlFor="event-name"
          className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
        >
          Nombre del intercambio *
        </label>
        <div className="relative">
          <Gift className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
          <input
            id="event-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Amigo Secreto Ingeniería 2026"
            required
            minLength={3}
            maxLength={100}
            className="sg-input pl-11"
            disabled={loading}
          />
        </div>
      </div>

      {/* Descripción */}
      <div>
        <label
          htmlFor="event-description"
          className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
        >
          Descripción o indicaciones (opcional)
        </label>
        <div className="relative">
          <FileText className="absolute left-3.5 top-3.5 w-5 h-5 text-[var(--sg-text-muted)]" />
          <textarea
            id="event-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Lugar de encuentro, temática o reglas especiales del grupo..."
            maxLength={500}
            className="sg-input pl-11 resize-none"
            disabled={loading}
          />
        </div>
        <p className="text-xs text-[var(--sg-text-muted)] mt-1 text-right">
          {description.length}/500 caracteres
        </p>
      </div>

      {/* Fechas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label
            htmlFor="registration-deadline"
            className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            Fecha límite de inscripción *
          </label>
          <div className="relative">
            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)] pointer-events-none" />
            <input
              id="registration-deadline"
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
              required
              className="sg-input pl-11"
              disabled={loading}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="delivery-date"
            className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            Fecha de entrega de regalos *
          </label>
          <div className="relative">
            <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)] pointer-events-none" />
            <input
              id="delivery-date"
              type="datetime-local"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              required
              className="sg-input pl-11"
              disabled={loading}
            />
          </div>
        </div>
      </div>

      {/* Participantes y presupuesto */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div>
          <label
            htmlFor="min-participants"
            className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            Mínimo de personas *
          </label>
          <div className="relative">
            <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
            <input
              id="min-participants"
              type="number"
              min={3}
              max={50}
              value={minParticipants}
              onChange={(e) => setMinParticipants(Number(e.target.value))}
              required
              className="sg-input pl-11"
              disabled={loading}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="max-participants"
            className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            Máximo de personas *
          </label>
          <div className="relative">
            <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
            <input
              id="max-participants"
              type="number"
              min={3}
              max={50}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              required
              className="sg-input pl-11"
              disabled={loading}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="budget"
            className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            Presupuesto ref. (PEN)
          </label>
          <div className="relative">
            <Coins className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
            <input
              id="budget"
              type="number"
              min={1}
              step="0.50"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Ej. 50.00"
              className="sg-input pl-11"
              disabled={loading}
            />
          </div>
        </div>
      </div>

      {/* Estado inicial */}
      <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2">
        <span className="block text-sm font-semibold text-[var(--sg-text-primary)]">
          Disponibilidad del enlace de invitación
        </span>
        <div className="flex flex-col sm:flex-row gap-3">
          <label className="flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] cursor-pointer">
            <input
              type="radio"
              name="status"
              checked={status === 'open'}
              onChange={() => setStatus('open')}
              className="accent-[var(--sg-emerald)]"
            />
            Abrir inscripciones inmediatamente (recomendado)
          </label>
          <label className="flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] cursor-pointer">
            <input
              type="radio"
              name="status"
              checked={status === 'draft'}
              onChange={() => setStatus('draft')}
              className="accent-[var(--sg-emerald)]"
            />
            Guardar como borrador primero
          </label>
        </div>
      </div>

      {/* Garantía de privacidad */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[var(--sg-gold-dark)] shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-[var(--sg-text-secondary)]">
          <strong>Modo Ciego para el Organizador:</strong> Una vez que inicies el sorteo,
          el sistema protegerá todas las asignaciones. Como organizador podrás ver quiénes
          completaron su lista de deseos, pero nunca a quién le toca regalar a quién.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={loading}
          className="sg-btn-primary w-full sm:w-auto px-8 py-3.5 text-base disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Creando intercambio...
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              Crear intercambio y obtener enlace
            </>
          )}
        </button>
      </div>
    </form>
  );
}
