// ============================================================================
// components/reveal/DeliveryCountdown.tsx — Recordatorio y cuenta regresiva
// ============================================================================

'use client';

import { useSyncExternalStore } from 'react';
import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';

interface DeliveryCountdownProps {
  deliveryDate: string;
  eventCompleted: boolean;
}

function subscribeMinuteClock(callback: () => void) {
  const id = setInterval(callback, 60_000);
  return () => clearInterval(id);
}

function getMinuteSnapshot(): number {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

function getServerSnapshot(): null {
  return null;
}

export default function DeliveryCountdown({
  deliveryDate,
  eventCompleted,
}: DeliveryCountdownProps) {
  const nowMs = useSyncExternalStore(
    subscribeMinuteClock,
    getMinuteSnapshot,
    getServerSnapshot
  );

  if (eventCompleted) {
    return (
      <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 flex items-center gap-3 text-sm text-purple-900">
        <CheckCircle2 className="w-5 h-5 text-purple-600 shrink-0" />
        <div>
          <p className="font-semibold">Intercambio finalizado</p>
          <p className="text-xs text-purple-700">
            Fecha de entrega: {formatDateTime(deliveryDate)}
          </p>
        </div>
      </div>
    );
  }

  const targetMs = new Date(deliveryDate).getTime();
  const diffMs = nowMs !== null ? targetMs - nowMs : null;
  const totalHours = diffMs !== null ? Math.max(0, Math.floor(diffMs / (1000 * 60 * 60))) : 0;
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  return (
    <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-100 text-[var(--sg-gold-dark)] flex items-center justify-center shrink-0">
          <CalendarClock className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--sg-gold-dark)]">
            Recordatorio de entrega
          </p>
          <p className="text-sm font-bold text-[var(--sg-text-primary)]">
            {formatDateTime(deliveryDate)}
          </p>
        </div>
      </div>

      {diffMs !== null && (
        <div className="bg-white border border-amber-200 rounded-xl px-4 py-2 text-center shrink-0">
          {diffMs <= 0 ? (
            <span className="text-xs sm:text-sm font-bold text-[var(--sg-emerald)]">
              ¡Llegó el día del intercambio!
            </span>
          ) : (
            <span className="text-xs sm:text-sm font-bold text-[var(--sg-emerald-dark)]">
              Faltan {days} día{days === 1 ? '' : 's'} y {hours} h
            </span>
          )}
        </div>
      )}
    </div>
  );
}
