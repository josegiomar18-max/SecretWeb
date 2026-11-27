// ============================================================================
// app/auth/login/login-form.tsx — Formulario de login (Client Component)
// ============================================================================
// Soporta Magic Link (principal, sin contraseña) y acceso opcional con
// contraseña para recuperación o pruebas locales sin depender del límite de
// 2 correos/hora del SMTP gratuito de Supabase.
// ============================================================================

'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Gift,
  Mail,
  ArrowLeft,
  Loader2,
  CheckCircle,
  Lock,
  KeyRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

function formatAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('rate limit')) {
    return (
      'Supabase alcanzó el límite temporal de envío de correos (2 por hora en el plan gratuito sin SMTP). ' +
      'Puedes esperar unos minutos, configurar Resend en Supabase Auth → SMTP Settings, o ingresar usando la pestaña "Con contraseña".'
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

export default function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<'magic' | 'password'>('magic');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirectTo') ?? '/dashboard';
  const redirectTo =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard';

  const handleMagicLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();

      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });

      if (authError) {
        setError(formatAuthError(authError.message));
      } else {
        setSent(true);
      }
    } catch {
      setError('Ocurrió un error inesperado. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const normalizedEmail = email.trim().toLowerCase();

      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
          },
        });

        if (signUpError) {
          setError(formatAuthError(signUpError.message));
        } else if (data.session) {
          router.push(redirectTo);
          router.refresh();
        } else {
          setSent(true);
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (signInError) {
          setError(formatAuthError(signInError.message));
        } else {
          router.push(redirectTo);
          router.refresh();
        }
      }
    } catch {
      setError('Ocurrió un error inesperado. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 sg-pattern-bg">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al inicio
        </Link>

        <div className="sg-card p-8">
          <div className="flex items-center justify-center gap-2 mb-6">
            <Gift className="w-8 h-8 text-[var(--sg-emerald)]" />
            <span className="text-2xl font-bold text-[var(--sg-text-primary)]">
              Secret<span className="text-[var(--sg-gold)]"> Gift</span>
            </span>
          </div>

          {sent ? (
            <div className="text-center py-4">
              <CheckCircle className="w-16 h-16 text-[var(--sg-emerald)] mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-[var(--sg-text-primary)] mb-2">
                ¡Revisa tu correo!
              </h2>
              <p className="text-[var(--sg-text-secondary)] mb-6 text-sm">
                Hemos enviado un enlace de verificación a{' '}
                <strong className="text-[var(--sg-text-primary)]">{email}</strong>.
                <br />
                Haz clic en el enlace para continuar.
              </p>
              <div className="bg-emerald-50 rounded-xl p-4 text-xs text-[var(--sg-text-secondary)] space-y-1">
                <p>💡 Si no ves el correo, revisa tu carpeta de spam.</p>
                <p>
                  💡 Si estás en ventana de incógnito, copia el enlace del correo y pégalo
                  en esta misma ventana.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setEmail('');
                }}
                className="mt-6 text-sm text-[var(--sg-emerald)] hover:underline cursor-pointer"
              >
                Intentar con otro correo
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-semibold text-[var(--sg-text-primary)] text-center mb-2">
                Iniciar sesión
              </h2>
              <p className="text-sm text-[var(--sg-text-secondary)] text-center mb-5">
                Elige cómo deseas acceder a Secret Gift.
              </p>

              {/* Selector de método */}
              <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('magic');
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'magic'
                      ? 'bg-white text-[var(--sg-emerald-dark)] shadow-sm'
                      : 'text-[var(--sg-text-secondary)] hover:text-[var(--sg-text-primary)]'
                  }`}
                >
                  Enlace mágico
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('password');
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'password'
                      ? 'bg-white text-[var(--sg-emerald-dark)] shadow-sm'
                      : 'text-[var(--sg-text-secondary)] hover:text-[var(--sg-text-primary)]'
                  }`}
                >
                  Con contraseña
                </button>
              </div>

              {mode === 'magic' ? (
                <form onSubmit={handleMagicLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="email"
                      className="block text-sm font-medium text-[var(--sg-text-primary)] mb-1.5"
                    >
                      Correo electrónico
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tu@correo.com"
                        required
                        className="sg-input pl-11"
                        disabled={loading}
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs sm:text-sm text-red-700">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !email}
                    className="sg-btn-primary w-full py-3 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Enviando enlace...
                      </>
                    ) : (
                      <>
                        <Mail className="w-5 h-5" />
                        Enviar enlace de acceso
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePasswordAuth} className="space-y-4">
                  <div>
                    <label
                      htmlFor="pw-email"
                      className="block text-sm font-medium text-[var(--sg-text-primary)] mb-1.5"
                    >
                      Correo electrónico
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="pw-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tu@correo.com"
                        required
                        className="sg-input pl-11"
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pw-password"
                      className="block text-sm font-medium text-[var(--sg-text-primary)] mb-1.5"
                    >
                      Contraseña
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="pw-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        minLength={6}
                        required
                        className="sg-input pl-11"
                        disabled={loading}
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs sm:text-sm text-red-700">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !email || password.length < 6}
                    className="sg-btn-primary w-full py-3 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Procesando...
                      </>
                    ) : (
                      <>
                        <Lock className="w-5 h-5" />
                        {isSignUp ? 'Crear cuenta' : 'Ingresar con contraseña'}
                      </>
                    )}
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSignUp((prev) => !prev);
                        setError(null);
                      }}
                      className="text-xs font-medium text-[var(--sg-emerald)] hover:underline cursor-pointer"
                    >
                      {isSignUp
                        ? '¿Ya tienes cuenta? Inicia sesión'
                        : '¿Primera vez? Crear cuenta con contraseña'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>

        <p className="text-xs text-center text-[var(--sg-text-muted)] mt-6">
          🔒 Autenticación segura gestionada por Supabase Auth.
        </p>
      </div>
    </div>
  );
}
