// ============================================================================
// app/api/events/[eventId]/route.ts — API Route para actualizar un evento
// ============================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { updateEventSchema } from '@/lib/validations/event';
import { updateEventForOrganizer } from '@/services/event.service';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'No autorizado' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = updateEventSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { error: firstIssue?.message ?? 'Datos inválidos' },
        { status: 400 }
      );
    }

    const { data, error } = await updateEventForOrganizer(
      supabase,
      eventId,
      user.id,
      parsed.data
    );

    if (error || !data) {
      return NextResponse.json(
        { error: error ?? 'No se pudo actualizar el evento' },
        { status: 400 }
      );
    }

    return NextResponse.json({ event: data });
  } catch {
    return NextResponse.json(
      { error: 'Error interno al actualizar el evento' },
      { status: 500 }
    );
  }
}
