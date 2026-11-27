// ============================================================================
// app/auth/callback/route.ts — Callback de autenticación
// ============================================================================
// Cuando un usuario hace clic en un Magic Link, Supabase Auth redirige
// al navegador a esta URL con un parámetro `code`.
//
// Este Route Handler intercambia el `code` por una sesión real (tokens JWT)
// y luego redirige al usuario a la página correspondiente.
//
// Flujo:
// 1. Usuario recibe email con Magic Link
// 2. Clic → llega a /auth/callback?code=xxx&next=/mis-regalos/evento-id
// 3. Este handler intercambia el code por una sesión
// 4. Redirige a /mis-regalos/evento-id (o / si no hay next)
// ============================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);

  // El `code` es un token temporal que Supabase envía en el Magic Link
  const code = searchParams.get('code');

  // `next` es la URL a la que redirigir después de autenticar
  // Validamos que sea una ruta interna relativa (previene Open Redirect)
  const rawNext = searchParams.get('next') ?? '/';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  if (code) {
    const supabase = await createClient();

    // exchangeCodeForSession convierte el code temporal en tokens JWT
    // y establece las cookies de sesión automáticamente
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Autenticación exitosa → redirigir al destino
      const forwardedHost = request.headers.get('x-forwarded-host');
      const isLocalEnv = process.env.NODE_ENV === 'development';

      if (isLocalEnv) {
        // En desarrollo, usar origin directamente
        return NextResponse.redirect(`${origin}${next}`);
      } else if (forwardedHost) {
        // En producción con proxy (Vercel), usar el host reenviado
        return NextResponse.redirect(`https://${forwardedHost}${next}`);
      } else {
        return NextResponse.redirect(`${origin}${next}`);
      }
    }
  }

  // Si no hay code o hubo error, redirigir a una página de error
  return NextResponse.redirect(`${origin}/auth/error`);
}
