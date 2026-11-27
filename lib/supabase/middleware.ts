// ============================================================================
// lib/supabase/middleware.ts — Helper para el middleware de Next.js
// ============================================================================
// Este módulo crea un cliente Supabase especial para el middleware de Next.js.
// El middleware se ejecuta ANTES de que la página se renderice, y su trabajo
// principal es refrescar el token de autenticación si ha expirado.
//
// ¿Por qué necesitamos esto?
// Los tokens JWT de Supabase expiran cada hora. Sin este middleware,
// un usuario que deje la pestaña abierta más de una hora perdería su sesión.
// El middleware refresca el token automáticamente en cada request.
// ============================================================================

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  // Creamos una respuesta que podemos modificar (agregar cookies actualizadas)
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Rutas que requieren autenticación
  const protectedRoutes = ['/dashboard', '/admin', '/crear-evento', '/mis-regalos'];
  const isProtectedRoute = protectedRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  // Si aún no se configuró .env.local, evitar crash en rutas públicas
  if (!supabaseUrl || !supabaseAnonKey) {
    if (isProtectedRoute) {
      const url = request.nextUrl.clone();
      url.pathname = '/auth/login';
      url.searchParams.set('redirectTo', `${request.nextUrl.pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Primero, establecer cookies en el request (para que Server Components las lean)
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          // Crear nueva respuesta con las cookies del request actualizado
          supabaseResponse = NextResponse.next({
            request,
          });
          // Establecer cookies en la respuesta (para que el navegador las guarde)
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANTE: NO remover esta línea.
  // getUser() refresca el token si ha expirado y actualiza las cookies.
  // Sin esto, la sesión expiraría después de 1 hora.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Si el usuario no está autenticado y la ruta es protegida, redirigir al login
  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/login';
    // Guardar la URL original (con query params) para redirigir después del login
    url.searchParams.set('redirectTo', `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
