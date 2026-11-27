// ============================================================================
// proxy.ts — Proxy de Next.js 16 (raíz del proyecto)
// ============================================================================
// En Next.js 16, el concepto de "middleware" se renombró a "proxy".
// Este archivo intercepta TODAS las solicitudes HTTP antes de que lleguen
// a las páginas. Su función principal es refrescar la sesión de Supabase.
//
// El `matcher` define qué rutas pasan por el proxy.
// Excluimos archivos estáticos, imágenes y el favicon para no procesarlos.
// ============================================================================

import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Ejecutar en todas las rutas EXCEPTO:
    // - _next/static (archivos estáticos de Next.js)
    // - _next/image (optimización de imágenes)
    // - favicon.ico (icono del sitio)
    // - Archivos con extensiones de imagen comunes
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
