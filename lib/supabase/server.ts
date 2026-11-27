// ============================================================================
// lib/supabase/server.ts — Cliente Supabase para el SERVIDOR
// ============================================================================
// Este cliente se usa en Server Components, Server Actions y Route Handlers.
// Utiliza la clave ANON (pública) + las cookies del request para identificar
// al usuario autenticado. Respeta las políticas RLS.
//
// ¿Por qué createServerClient?
// En el servidor, no hay `document.cookie`. Necesitamos leer y escribir
// cookies usando el API de Next.js (cookies()). `createServerClient`
// acepta un objeto `cookies` con métodos getAll/setAll.
// ============================================================================

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // setAll puede fallar en Server Components (read-only).
            // Esto es normal — las cookies se actualizarán en el middleware.
          }
        },
      },
    }
  );
}
