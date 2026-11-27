// ============================================================================
// app/registro/[code]/page.tsx — Alias de ruta /registro/[code]
// ============================================================================
// Redirige limpiamente a /evento/[code]/registro para soportar ambos enlaces.
// ============================================================================

import { Suspense } from 'react';
import { redirect } from 'next/navigation';

async function RedirectToRegistration({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<never> {
  const { code } = await params;
  return redirect(`/evento/${encodeURIComponent(code)}/registro`);
}

export default function RegistroRedirectPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-center">Redirigiendo...</div>}>
      <RedirectToRegistration params={params} />
    </Suspense>
  );
}
