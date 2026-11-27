// ============================================================================
// app/api/participants/route.ts — API Route para registro de participantes
// ============================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { registerParticipantSchema } from '@/lib/validations/participant';
import { registerParticipant } from '@/services/participant.service';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json(
        { error: 'Debes verificar tu correo antes de completar el registro' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = registerParticipantSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message ?? 'Datos de registro inválidos',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { data, error } = await registerParticipant(
      supabase,
      user.id,
      user.email,
      parsed.data
    );

    if (error || !data) {
      return NextResponse.json(
        { error: error ?? 'No se pudo completar el registro' },
        { status: 400 }
      );
    }

    return NextResponse.json({ participant: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Error interno al registrar el participante' },
      { status: 500 }
    );
  }
}
