// ============================================================================
// app/dashboard/page.tsx — Panel principal de mis eventos
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Gift, PlusCircle, Sparkles, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getOrganizerEvents } from '@/services/event.service';
import { getJoinedEventsForUser } from '@/services/participant.service';
import EventCard from '@/components/events/EventCard';
import JoinByCodeForm from '@/components/events/JoinByCodeForm';
import SupabaseSetupBanner from '@/components/ui/SupabaseSetupBanner';

export const metadata = {
  title: 'Mis eventos',
};

async function DashboardContent() {
  if (!isSupabaseConfigured()) {
    return <SupabaseSetupBanner />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?redirectTo=/dashboard');
  }

  const [{ data: organizedEvents }, { data: joinedItems }] = await Promise.all([
    getOrganizerEvents(supabase, user.id),
    getJoinedEventsForUser(supabase, user.id),
  ]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-10">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--sg-text-primary)]">
            Mis intercambios
          </h1>
          <p className="text-sm text-[var(--sg-text-secondary)] mt-1">
            Sesión iniciada como <strong>{user.email}</strong>
          </p>
        </div>

        <Link href="/crear-evento" className="sg-btn-primary">
          <PlusCircle className="w-5 h-5" />
          Crear nuevo intercambio
        </Link>
      </div>

      {/* Eventos que organizo */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[var(--sg-gold-dark)]" />
          <h2 className="text-xl font-bold text-[var(--sg-text-primary)]">
            Eventos que organizo ({organizedEvents.length})
          </h2>
        </div>

        {organizedEvents.length === 0 ? (
          <div className="sg-card p-8 text-center space-y-3">
            <Gift className="w-10 h-10 text-[var(--sg-emerald)] mx-auto opacity-80" />
            <h3 className="font-semibold text-[var(--sg-text-primary)]">
              Aún no has creado ningún intercambio
            </h3>
            <p className="text-sm text-[var(--sg-text-secondary)] max-w-md mx-auto">
              Crea un intercambio en segundos, obtén tu enlace de invitación y compártelo
              con tus amigos o equipo.
            </p>
            <div className="pt-2">
              <Link href="/crear-evento" className="sg-btn-primary inline-flex">
                <PlusCircle className="w-4 h-4" />
                Crear mi primer intercambio
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {organizedEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                role="organizer"
                href={`/admin/${event.id}`}
                subtitle={`Código: ${event.invite_code}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Eventos donde participo */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-[var(--sg-emerald)]" />
          <h2 className="text-xl font-bold text-[var(--sg-text-primary)]">
            Eventos donde participo ({joinedItems.length})
          </h2>
        </div>

        {joinedItems.length === 0 ? (
          <div className="sg-card p-8 text-center space-y-4">
            <h3 className="font-semibold text-[var(--sg-text-primary)]">
              Todavía no te has unido a ningún intercambio como participante
            </h3>
            <p className="text-sm text-[var(--sg-text-secondary)] max-w-md mx-auto">
              Si alguien te compartió un enlace o código de invitación, ingrésalo aquí abajo:
            </p>
            <JoinByCodeForm />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {joinedItems.map(({ event, participant }) => (
              <EventCard
                key={event.id}
                event={event}
                role="participant"
                href={`/mis-regalos/${event.id}`}
                subtitle={
                  participant.wishes_completed
                    ? 'Lista de deseos completa'
                    : 'Falta completar tu lista de deseos'
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-[calc(100vh-4rem)] sg-pattern-bg">
      <Suspense
        fallback={
          <div className="max-w-6xl mx-auto px-4 py-10">
            <div className="sg-card p-8 animate-pulse space-y-4">
              <div className="h-8 bg-gray-200 rounded w-1/3" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="h-44 bg-gray-100 rounded-xl" />
                <div className="h-44 bg-gray-100 rounded-xl" />
                <div className="h-44 bg-gray-100 rounded-xl" />
              </div>
            </div>
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </div>
  );
}
