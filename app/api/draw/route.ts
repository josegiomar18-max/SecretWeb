// ============================================================================
// app/api/draw/route.ts — API Route protegida para ejecutar el sorteo
// ============================================================================

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { executeEventDraw } from '@/services/draw.service';
import { sendDrawNotificationsForEvent } from '@/services/notification.service';

const executeDrawBodySchema = z.object({
  event_id: z.string().uuid('ID de evento inválido'),
  allow_incomplete_wishes: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Debes iniciar sesión para ejecutar el sorteo.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = executeDrawBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' },
        { status: 400 }
      );
    }

    const result = await executeEventDraw({
      eventId: parsed.data.event_id,
      organizerUserId: user.id,
      allowIncompleteWishes: parsed.data.allow_incomplete_wishes,
    });

    if (result.error || !result.data) {
      return NextResponse.json(
        { error: result.error ?? 'No se pudo completar el sorteo.' },
        { status: result.statusCode }
      );
    }

    // Enviar notificaciones individuales tras confirmar el sorteo
    let notificationSummary = null;
    try {
      const notifRes = await sendDrawNotificationsForEvent(parsed.data.event_id);
      notificationSummary = notifRes.data;
    } catch {
      // El sorteo ya se guardó atómicamente; las notificaciones fallidas pueden reintentarse luego.
    }

    // Nunca se devuelven asignaciones; únicamente confirmación y conteo total.
    return NextResponse.json(
      {
        message: 'Sorteo ejecutado correctamente de forma privada.',
        total_assignments: result.data.totalAssignments,
        drawn_at: result.data.drawnAt,
        notifications: notificationSummary,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Error interno al ejecutar el sorteo.' },
      { status: 500 }
    );
  }
}
