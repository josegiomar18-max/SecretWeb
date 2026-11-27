// ============================================================================
// app/api/health/route.ts — Healthcheck de despliegue (sin datos sensibles)
// ============================================================================

import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { isResendConfigured } from '@/lib/notifications/email';
import { isWhatsAppConfigured } from '@/lib/notifications/whatsapp';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'secret-gift',
    supabaseConfigured: isSupabaseConfigured(),
    emailConfigured: isResendConfigured(),
    whatsappConfigured: isWhatsAppConfigured(),
  });
}
