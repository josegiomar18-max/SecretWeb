// ============================================================================
// app/api/messages/route.ts — API Route para mensajes anónimos
// ============================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { anonymousMessageSchema } from '@/lib/validations/message';
import {
  getAnonymousMessagesFeed,
  sendAnonymousMessage,
} from '@/services/message.service';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get('eventId');

    if (!eventId) {
      return NextResponse.json({ error: 'Falta eventId.' }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { data, error } = await getAnonymousMessagesFeed(supabase, eventId, user.id);
    if (error || !data) {
      return NextResponse.json(
        { error: error ?? 'No se pudieron cargar los mensajes.' },
        { status: 400 }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error('[GET /api/messages]', err);
    const details =
      process.env.NODE_ENV === 'development' && err instanceof Error
        ? ` (${err.message})`
        : '';
    return NextResponse.json(
      { error: `Error interno al consultar mensajes anónimos.${details}` },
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
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = anonymousMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Mensaje inválido.' },
        { status: 400 }
      );
    }

    const result = await sendAnonymousMessage(
      supabase,
      user.id,
      parsed.data.event_id,
      parsed.data.message
    );

    if (result.error || !result.data) {
      return NextResponse.json(
        { error: result.error ?? 'No se pudo enviar el mensaje.' },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({ message: result.data }, { status: result.statusCode });
  } catch (err) {
    console.error('[POST /api/messages]', err);
    const details =
      process.env.NODE_ENV === 'development' && err instanceof Error
        ? ` (${err.message})`
        : '';
    return NextResponse.json(
      { error: `Error interno al enviar el mensaje anónimo.${details}` },
      { status: 500 }
    );
  }
}
