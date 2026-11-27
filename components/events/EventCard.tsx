// ============================================================================
// components/events/EventCard.tsx — Tarjeta reutilizable de evento
// ============================================================================

import Link from 'next/link';
import { Calendar, Coins, ArrowRight, ShieldCheck, Gift } from 'lucide-react';
import { formatDate, formatPrice, getStatusColor, getStatusLabel } from '@/lib/utils';
import type { EventRow } from '@/types/database';

interface EventCardProps {
  event: EventRow;
  role: 'organizer' | 'participant';
  href: string;
  subtitle?: string;
}

export default function EventCard({ event, role, href, subtitle }: EventCardProps) {
  return (
    <Link href={href} className="sg-card p-6 flex flex-col justify-between gap-4 group">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[var(--sg-emerald)] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-medium text-[var(--sg-text-muted)] uppercase tracking-wider">
                {role === 'organizer' ? 'Organizador' : 'Participante'}
              </span>
              <h3 className="text-lg font-bold text-[var(--sg-text-primary)] group-hover:text-[var(--sg-emerald)] transition-colors">
                {event.name}
              </h3>
            </div>
          </div>

          <span className={`sg-badge shrink-0 ${getStatusColor(event.status)}`}>
            {getStatusLabel(event.status)}
          </span>
        </div>

        {event.description && (
          <p className="text-sm text-[var(--sg-text-secondary)] line-clamp-2 mb-4">
            {event.description}
          </p>
        )}

        <div className="space-y-2 text-xs text-[var(--sg-text-secondary)]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--sg-emerald)] shrink-0" />
            <span>Entrega: {formatDate(event.delivery_date)}</span>
          </div>
          {event.budget && (
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-[var(--sg-gold-dark)] shrink-0" />
              <span>Presupuesto ref.: {formatPrice(event.budget, event.currency)}</span>
            </div>
          )}
          {subtitle && (
            <div className="flex items-center gap-2 text-[var(--sg-emerald-dark)] font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{subtitle}</span>
            </div>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-sm font-semibold text-[var(--sg-emerald)]">
        <span>{role === 'organizer' ? 'Administrar intercambio' : 'Ver mi espacio'}</span>
        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </div>
    </Link>
  );
}
