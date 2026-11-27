// ============================================================================
// lib/supabase/admin.ts — Cliente Supabase con permisos ADMINISTRATIVOS
// ============================================================================
// ⚠️  SOLO PARA USO EN EL SERVIDOR (API Routes, Server Actions).
// ⚠️  NUNCA importar este archivo en componentes del cliente.
//
// Este cliente usa la clave SERVICE_ROLE que bypassa completamente las
// políticas RLS. Se necesita para:
//   - Ejecutar el sorteo (insertar en assignments)
//   - Crear notificaciones
//   - Operaciones administrativas que RLS bloquearía
//
// ¿Por qué es seguro?
// Porque este archivo solo se ejecuta en el servidor de Next.js (Vercel).
// La variable SUPABASE_SERVICE_ROLE_KEY NO tiene el prefijo NEXT_PUBLIC_,
// por lo tanto Next.js nunca la incluye en el bundle del navegador.
// ============================================================================

import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Faltan variables de entorno: NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. ' +
      'Asegúrate de configurarlas en .env.local'
    );
  }

  return createSupabaseClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      // No necesitamos persistir sesiones en el servidor
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
