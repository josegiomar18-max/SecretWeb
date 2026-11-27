// ============================================================================
// lib/utils.ts — Funciones auxiliares generales
// ============================================================================

import { nanoid } from 'nanoid';
import { clsx, type ClassValue } from 'clsx';

/**
 * Genera un código de invitación único de 8 caracteres.
 * Usa nanoid que genera IDs con caracteres URL-safe (A-Za-z0-9_-).
 *
 * Ejemplo: "Xk9mP2nQ"
 *
 * ¿Por qué 8 caracteres?
 * - 64^8 = ~281 billones de combinaciones posibles
 * - Corto para compartir por WhatsApp
 * - Suficientemente largo para ser único en la práctica
 */
export function generateInviteCode(): string {
  return nanoid(8);
}

/**
 * Combina clases CSS condicionalmente.
 * Útil para combinar clases de Tailwind con condiciones.
 *
 * Ejemplo:
 * cn('text-white', isActive && 'bg-green-600', !isActive && 'bg-gray-400')
 * → 'text-white bg-green-600' (si isActive es true)
 */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/**
 * Formatea una fecha ISO a formato legible en español (Perú).
 *
 * Ejemplo: "2024-12-25T00:00:00Z" → "25 de diciembre de 2024"
 */
export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('es-PE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Formatea una fecha ISO con hora.
 *
 * Ejemplo: "2024-12-25T18:00:00Z" → "25 de diciembre de 2024, 6:00 p. m."
 */
export function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('es-PE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Formatea un precio en soles peruanos.
 *
 * Ejemplo: 49.90 → "S/ 49.90"
 */
export function formatPrice(amount: number, currency: string = 'PEN'): string {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency,
  }).format(amount);
}

/**
 * Calcula el texto del estado del evento en español.
 */
export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Borrador',
    open: 'Abierto',
    closed: 'Inscripciones cerradas',
    drawn: 'Sorteo realizado',
    completed: 'Finalizado',
  };
  return labels[status] ?? status;
}

/**
 * Calcula el color de badge para cada estado.
 */
export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-700',
    open: 'bg-emerald-100 text-emerald-700',
    closed: 'bg-amber-100 text-amber-700',
    drawn: 'bg-blue-100 text-blue-700',
    completed: 'bg-purple-100 text-purple-700',
  };
  return colors[status] ?? 'bg-gray-100 text-gray-700';
}

/**
 * Traduce la categoría de deseo al español.
 */
export function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    economic: '💰 Económico',
    intermediate: '🎁 Intermedio',
    expensive: '✨ Costoso',
  };
  return labels[category] ?? category;
}

/**
 * Sanitiza texto para prevenir XSS básico.
 * Se usa como capa adicional — React ya escapa HTML por defecto.
 */
export function sanitizeText(text: string): string {
  return text
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Obtiene la URL base de la aplicación para enlaces en correos y WhatsApp.
 * En Vercel usa automáticamente VERCEL_PROJECT_PRODUCTION_URL o VERCEL_URL si
 * NEXT_PUBLIC_APP_URL no fue sobrescrita para producción.
 */
export function getAppBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const isVercelProd = Boolean(process.env.VERCEL);

  if (configured && (!isVercelProd || !configured.includes('localhost'))) {
    return configured.replace(/\/+$/, '');
  }

  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdUrl) {
    return `https://${vercelProdUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  return configured ? configured.replace(/\/+$/, '') : 'http://localhost:3000';
}

/**
 * Traduce los errores frecuentes de Supabase Auth a mensajes claros en español.
 */
export function formatSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('rate limit')) {
    return (
      'Supabase alcanzó el límite temporal de envío de correos (2 por hora en el plan gratuito sin SMTP). ' +
      'Puedes esperar unos minutos, configurar Resend en Supabase Auth → SMTP Settings, o ingresar usando la pestaña "Con contraseña".'
    );
  }
  if (
    lower.includes('error sending confirmation email') ||
    lower.includes('error sending magic link') ||
    lower.includes('error sending email')
  ) {
    return (
      'Supabase no pudo enviar el correo de verificación (el SMTP configurado o `onboarding@resend.dev` no permite enviar a este destinatario sin un dominio verificado). ' +
      'Si estás probando sin dominio propio, desactiva "Confirm email" en Supabase → Authentication → Providers → Email y usa la pestaña "Con contraseña".'
    );
  }
  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Tu correo aún no ha sido confirmado. Revisa tu bandeja o confírmalo en Supabase Auth → Users.';
  }
  return message;
}
