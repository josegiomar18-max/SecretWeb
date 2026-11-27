// ============================================================================
// app/api/wishes/route.ts — API Route para Lista de Deseos
// ============================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { wishlistSchema } from '@/lib/validations/wish';
import { getMyWishes, saveMyWishlist } from '@/services/wish.service';
import { getMyParticipantInEvent } from '@/services/participant.service';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get('eventId');

    if (!eventId) {
      return NextResponse.json({ error: 'Falta eventId' }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { data: participant, error: partError } = await getMyParticipantInEvent(
      supabase,
      eventId,
      user.id
    );

    if (partError || !participant) {
      return NextResponse.json(
        { error: 'No participas en este intercambio' },
        { status: 404 }
      );
    }

    const { data: wishes, error: wishesError } = await getMyWishes(supabase, participant.id);

    if (wishesError) {
      return NextResponse.json({ error: wishesError }, { status: 400 });
    }

    return NextResponse.json({
      wishes,
      preferences: participant.preferences,
      wishes_completed: participant.wishes_completed,
    });
  } catch {
    return NextResponse.json(
      { error: 'Error interno al consultar la lista de deseos' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Debes iniciar sesión para guardar tu lista de deseos' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = wishlistSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message ?? 'Revisa los datos de tus tres opciones de regalo',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { data, error } = await saveMyWishlist(supabase, user.id, parsed.data);

    if (error || !data) {
      return NextResponse.json(
        { error: error ?? 'No se pudo guardar la lista de deseos' },
        { status: 400 }
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Error interno al guardar la lista de deseos' },
      { status: 500 }
    );
  }
}
