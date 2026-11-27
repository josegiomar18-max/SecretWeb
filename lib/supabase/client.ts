// ============================================================================
// lib/supabase/client.ts — Cliente Supabase para el NAVEGADOR
// ============================================================================
// Este cliente se usa en componentes del lado del cliente (archivos con
// "use client"). Utiliza la clave ANON (pública) que respeta las políticas
// RLS. Nunca tiene acceso administrativo.
//
// ¿Por qué createBrowserClient?
// En el navegador, necesitamos que Supabase maneje las cookies de sesión
// automáticamente. `createBrowserClient` de @supabase/ssr hace esto.
// ============================================================================

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database';

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
