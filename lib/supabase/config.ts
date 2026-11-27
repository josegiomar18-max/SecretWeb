// ============================================================================
// lib/supabase/config.ts — Verificación de configuración de Supabase
// ============================================================================
// Permite comprobar si las variables de entorno de Supabase están configuradas
// antes de intentar crear un cliente, evitando errores poco claros.
// ============================================================================

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return Boolean(
    url &&
      anonKey &&
      !url.includes('tu-proyecto') &&
      url.startsWith('https://')
  );
}
