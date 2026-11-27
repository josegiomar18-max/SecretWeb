// ============================================================================
// components/ui/SupabaseSetupBanner.tsx — Guía visual si falta configurar .env.local
// ============================================================================

import { AlertTriangle, Terminal, Database } from 'lucide-react';

export default function SupabaseSetupBanner() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="sg-card p-8 border-amber-200 bg-amber-50/40">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-[var(--sg-text-primary)]">
              Configuración de Supabase pendiente
            </h2>
            <p className="text-sm text-[var(--sg-text-secondary)]">
              La aplicación está compilada correctamente, pero aún falta conectar tu
              proyecto de Supabase mediante el archivo <code className="bg-white px-1.5 py-0.5 rounded border text-xs">.env.local</code>.
            </p>
            <ol className="text-sm text-[var(--sg-text-secondary)] space-y-2 list-decimal list-inside">
              <li>
                Crea un proyecto gratuito en{' '}
                <a
                  href="https://supabase.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--sg-emerald)] font-medium underline"
                >
                  supabase.com
                </a>
                .
              </li>
              <li>
                Ejecuta el SQL de{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border text-xs">
                  supabase/migrations/001_initial_schema.sql
                </code>{' '}
                en el <strong>SQL Editor</strong>.
              </li>
              <li>
                Copia <code className="bg-white px-1.5 py-0.5 rounded border text-xs">.env.local.example</code> como{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border text-xs">.env.local</code> y coloca tus claves.
              </li>
            </ol>
            <div className="flex flex-wrap gap-3 pt-2 text-xs text-[var(--sg-text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Database className="w-3.5 h-3.5" />
                PostgreSQL + RLS listos
              </span>
              <span className="inline-flex items-center gap-1">
                <Terminal className="w-3.5 h-3.5" />
                Reinicia npm run dev después de crear .env.local
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
