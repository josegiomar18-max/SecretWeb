// ============================================================================
// app/api/events/route.ts — API Route para crear y listar eventos
// ============================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createEventSchema } from '@/lib/validations/event';
import { createEvent, getOrganizerEvents } from '@/services/event.service';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Debes iniciar sesión para ver tus eventos' },
        { status: 401 }
      );
    }

    const { data, error } = await getOrganizerEvents(supabase, user.id);

    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }

    return NextResponse.json({ events: data });
  } catch {
    return NextResponse.json(
      { error: 'Error interno al consultar los eventos' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Debes iniciar sesión para crear un intercambio' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = createEventSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message ?? 'Datos del evento inválidos',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { data, error } = await createEvent(supabase, user.id, parsed.data);

    if (error || !data) {
      return NextResponse.json(
        { error: error ?? 'No se pudo crear el evento' },
        { status: 400 }
      );
    }

    return NextResponse.json({ event: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Error interno al crear el evento' },
      { status: 500 }
    );
  }
}
