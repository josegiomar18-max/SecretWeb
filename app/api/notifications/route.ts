// ============================================================================
// app/api/notifications/route.ts — Reintentos y recordatorios para organizador
// ============================================================================

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getEventForOrganizer } from '@/services/event.service';
import {
  sendDeliveryRemindersForEvent,
  sendDrawNotificationsForEvent,
} from '@/services/notification.service';

const notificationActionSchema = z.object({
  event_id: z.string().uuid('ID de evento inválido'),
  action: z.enum(['retry_draw_notifications', 'send_delivery_reminder']),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = notificationActionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Solicitud inválida.' },
        { status: 400 }
      );
    }

    // Verificar que quien llama es el organizador del evento
    const { data: event, error: orgError } = await getEventForOrganizer(
      supabase,
      parsed.data.event_id,
      user.id
    );

    if (orgError || !event) {
      return NextResponse.json(
        { error: 'Evento no encontrado o sin permisos de organizador.' },
        { status: 403 }
      );
    }

    if (parsed.data.action === 'retry_draw_notifications') {
      const { data, error } = await sendDrawNotificationsForEvent(event.id);
      if (error || !data) {
        return NextResponse.json(
          { error: error ?? 'No se pudieron procesar las notificaciones.' },
          { status: 400 }
        );
      }

      return NextResponse.json({ summary: data });
    }

    const { data, error } = await sendDeliveryRemindersForEvent(event.id, user.id);
    if (error || !data) {
      return NextResponse.json(
        { error: error ?? 'No se pudieron enviar los recordatorios.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ summary: data });
  } catch {
    return NextResponse.json(
      { error: 'Error interno al gestionar notificaciones.' },
      { status: 500 }
    );
  }
}
