// ============================================================================
// components/participants/ParticipantForm.tsx — Registro de participante
// ============================================================================
// Maneja el flujo completo en 2 pasos integrados:
//   Paso 1 (si no hay sesión): verificación de correo por Magic Link regresando
//           exactamente a este intercambio.
//   Paso 2 (si ya hay sesión): formulario de nombre, teléfono opcional y
//           consentimiento de WhatsApp → POST /api/participants.
// ============================================================================

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { registerParticipantSchema } from '@/lib/validations/participant';

interface ParticipantFormProps {
  eventId: string;
  eventName: string;
  inviteCode: string;
  authenticatedEmail: string | null;
}

function formatParticipantAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('rate limit')) {
    return (
      'Supabase alcanzó el límite de correos por hora del plan gratuito (2/h sin SMTP propio). ' +
      'Puedes usar la pestaña "Con contraseña" para probar con usuarios confirmados desde Supabase Dashboard o configurar Resend SMTP.'
    );
  }
  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Correo aún no confirmado. Confírmalo desde tu bandeja o en Supabase Dashboard → Authentication → Users.';
  }
  return message;
}

export default function ParticipantForm({
  eventId,
  eventName,
  inviteCode,
  authenticatedEmail,
}: ParticipantFormProps) {
  const router = useRouter();

  // Estado Paso 1: Verificación de correo
  const [authMode, setAuthMode] = useState<'magic' | 'password'>('magic');
  const [otpEmail, setOtpEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  // Estado Paso 2: Datos del participante
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const handleSendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpLoading(true);
    setOtpError(null);

    try {
      const supabase = createClient();
      const nextUrl = `/evento/${encodeURIComponent(inviteCode)}/registro`;

      const { error: authError } = await supabase.auth.signInWithOtp({
        email: otpEmail.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`,
        },
      });

      if (authError) {
        setOtpError(formatParticipantAuthError(authError.message));
      } else {
        setOtpSent(true);
      }
    } catch {
      setOtpError('No pudimos enviar el correo. Intenta de nuevo.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpLoading(true);
    setOtpError(null);

    try {
      const supabase = createClient();
      const normalizedEmail = otpEmail.trim().toLowerCase();
      const nextUrl = `/evento/${encodeURIComponent(inviteCode)}/registro`;

      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`,
          },
        });

        if (signUpError) {
          setOtpError(formatParticipantAuthError(signUpError.message));
        } else if (data.session) {
          router.refresh();
        } else {
          setOtpSent(true);
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (signInError) {
          setOtpError(formatParticipantAuthError(signInError.message));
        } else {
          router.refresh();
        }
      }
    } catch {
      setOtpError('Ocurrió un error al autenticar. Intenta de nuevo.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticatedEmail) return;

    setLoading(true);
    setError(null);

    try {
      const cleanedPhone = phone.trim();
      const payload = {
        event_id: eventId,
        name: name.trim(),
        email: authenticatedEmail,
        phone: cleanedPhone ? cleanedPhone : null,
        whatsapp_consent: Boolean(cleanedPhone && whatsappConsent),
      };

      const parsed = registerParticipantSchema.safeParse(payload);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Verifica los datos ingresados.');
        setLoading(false);
        return;
      }

      const response = await fetch('/api/participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? 'No se pudo completar tu registro.');
        setLoading(false);
        return;
      }

      setRegistered(true);
    } catch {
      setError('Ocurrió un error de conexión. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  // ── Estado final: Participante registrado ─────────────────────────────────
  if (registered) {
    return (
      <div className="sg-card p-8 text-center space-y-5">
        <CheckCircle2 className="w-16 h-16 text-[var(--sg-emerald)] mx-auto" />
        <div>
          <h2 className="text-2xl font-bold text-[var(--sg-text-primary)] mb-2">
            ¡Registro confirmado en {eventName}!
          </h2>
          <p className="text-sm text-[var(--sg-text-secondary)] max-w-md mx-auto">
            Ya eres parte del intercambio. El siguiente paso es registrar tus{' '}
            <strong>3 opciones de regalo</strong> (económico, intermedio y costoso) para ayudar
            a tu amigo secreto.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link href={`/mis-regalos/${eventId}/deseos`} className="sg-btn-gold px-6 py-3.5">
            <Gift className="w-5 h-5" />
            Completar mi lista de deseos
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href={`/mis-regalos/${eventId}`} className="sg-btn-secondary px-6 py-3.5">
            Ir a mi espacio
          </Link>
        </div>
      </div>
    );
  }

  // ── Paso 1: Si aún no ha verificado su correo ─────────────────────────────
  if (!authenticatedEmail) {
    return (
      <div className="sg-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--sg-emerald)]">
          <span>Paso 1 de 2 · Verificación de correo</span>
        </div>

        {otpSent ? (
          <div className="text-center py-4 space-y-4">
            <CheckCircle2 className="w-14 h-14 text-[var(--sg-emerald)] mx-auto" />
            <h2 className="text-xl font-bold text-[var(--sg-text-primary)]">
              ¡Revisa tu bandeja de entrada!
            </h2>
            <p className="text-sm text-[var(--sg-text-secondary)]">
              Enviamos un enlace de verificación a <strong>{otpEmail}</strong>. Al abrirlo,
              regresarás automáticamente aquí para completar tus datos en{' '}
              <strong>{eventName}</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setOtpEmail('');
              }}
              className="text-sm font-medium text-[var(--sg-emerald)] hover:underline cursor-pointer"
            >
              Usar otro correo
            </button>
          </div>
        ) : (
          <>
            <div>
              <h2 className="text-xl font-bold text-[var(--sg-text-primary)] mb-1">
                Confirma tu correo electrónico
              </h2>
              <p className="text-sm text-[var(--sg-text-secondary)]">
                Para proteger el sorteo y enviarte en privado a tu amigo secreto, primero
                verificamos tu correo.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('magic');
                  setOtpError(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  authMode === 'magic'
                    ? 'bg-white text-[var(--sg-emerald-dark)] shadow-sm'
                    : 'text-[var(--sg-text-secondary)]'
                }`}
              >
                Enlace mágico
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('password');
                  setOtpError(null);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  authMode === 'password'
                    ? 'bg-white text-[var(--sg-emerald-dark)] shadow-sm'
                    : 'text-[var(--sg-text-secondary)]'
                }`}
              >
                Con contraseña
              </button>
            </div>

            {authMode === 'magic' ? (
              <form onSubmit={handleSendMagicLink} className="space-y-4">
                <div>
                  <label
                    htmlFor="verify-email"
                    className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
                  >
                    Correo electrónico *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
                    <input
                      id="verify-email"
                      type="email"
                      value={otpEmail}
                      onChange={(e) => setOtpEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      required
                      className="sg-input pl-11"
                      disabled={otpLoading}
                    />
                  </div>
                </div>

                {otpError && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs sm:text-sm text-red-700">
                    {otpError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={otpLoading || !otpEmail}
                  className="sg-btn-primary w-full py-3.5 disabled:opacity-50 cursor-pointer"
                >
                  {otpLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Enviando enlace...
                    </>
                  ) : (
                    <>
                      <Mail className="w-5 h-5" />
                      Verificar mi correo y continuar
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handlePasswordAuth} className="space-y-4">
                <div>
                  <label
                    htmlFor="pw-verify-email"
                    className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
                  >
                    Correo electrónico *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
                    <input
                      id="pw-verify-email"
                      type="email"
                      value={otpEmail}
                      onChange={(e) => setOtpEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      required
                      className="sg-input pl-11"
                      disabled={otpLoading}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pw-verify-password"
                    className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
                  >
                    Contraseña *
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
                    <input
                      id="pw-verify-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      minLength={6}
                      required
                      className="sg-input pl-11"
                      disabled={otpLoading}
                    />
                  </div>
                </div>

                {otpError && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs sm:text-sm text-red-700">
                    {otpError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={otpLoading || !otpEmail || password.length < 6}
                  className="sg-btn-primary w-full py-3.5 disabled:opacity-50 cursor-pointer"
                >
                  {otpLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Verificando...
                    </>
                  ) : (
                    <>
                      <Lock className="w-5 h-5" />
                      {isSignUp ? 'Crear cuenta y continuar' : 'Ingresar y continuar'}
                    </>
                  )}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSignUp((prev) => !prev);
                      setOtpError(null);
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
    );
  }

  // ── Paso 2: Usuario verificado → formulario de datos personales ───────────
  return (
    <form onSubmit={handleRegister} className="sg-card p-6 sm:p-8 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--sg-emerald)]">
          Paso 2 de 2 · Tus datos de participante
        </span>
        <span className="sg-badge bg-emerald-100 text-emerald-700">Correo verificado</span>
      </div>

      {/* Nombre completo */}
      <div>
        <label
          htmlFor="participant-name"
          className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
        >
          Nombre completo *
        </label>
        <div className="relative">
          <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
          <input
            id="participant-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Valeria Mendoza"
            required
            minLength={2}
            maxLength={100}
            className="sg-input pl-11"
            disabled={loading}
          />
        </div>
        <p className="text-xs text-[var(--sg-text-muted)] mt-1">
          Usa un nombre reconocible para que quien te regale sepa quién eres.
        </p>
      </div>

      {/* Correo verificado (solo lectura) */}
      <div>
        <label
          htmlFor="participant-email"
          className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
        >
          Correo electrónico verificado
        </label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-emerald)]" />
          <input
            id="participant-email"
            type="email"
            value={authenticatedEmail}
            readOnly
            className="sg-input pl-11 bg-gray-50 text-[var(--sg-text-secondary)] cursor-not-allowed"
          />
        </div>
      </div>

      {/* WhatsApp opcional */}
      <div>
        <label
          htmlFor="participant-phone"
          className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
        >
          Número de WhatsApp (opcional)
        </label>
        <div className="relative">
          <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--sg-text-muted)]" />
          <input
            id="participant-phone"
            type="tel"
            value={phone}
            onChange={(e) => {
              const val = e.target.value;
              setPhone(val);
              if (!val.trim()) setWhatsappConsent(false);
            }}
            placeholder="Ej. +51 987 654 321"
            className="sg-input pl-11"
            disabled={loading}
          />
        </div>
        <p className="text-xs text-[var(--sg-text-muted)] mt-1">
          Si estás en Perú puedes incluir +51 delante de tu número de 9 dígitos.
        </p>
      </div>

      {/* Consentimiento WhatsApp */}
      <div
        className={`rounded-xl border p-4 transition-colors ${
          phone.trim()
            ? 'bg-emerald-50/60 border-emerald-200'
            : 'bg-gray-50 border-gray-200 opacity-70'
        }`}
      >
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={whatsappConsent}
            onChange={(e) => setWhatsappConsent(e.target.checked)}
            disabled={!phone.trim() || loading}
            className="mt-1 w-4 h-4 accent-[var(--sg-emerald)]"
          />
          <span className="text-xs sm:text-sm text-[var(--sg-text-secondary)]">
            <strong className="inline-flex items-center gap-1 text-[var(--sg-text-primary)]">
              <MessageCircle className="w-4 h-4 text-[var(--sg-emerald)]" />
              Consentimiento de WhatsApp:
            </strong>{' '}
            Acepto recibir por WhatsApp notificaciones privadas del sorteo y recordatorios de
            este evento (siempre recibirás aviso por correo aunque no marques esta opción).
          </span>
        </label>
      </div>

      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[var(--sg-text-secondary)]">
        <ShieldCheck className="w-4 h-4 text-[var(--sg-gold-dark)] shrink-0 mt-0.5" />
        <span>
          Tu correo y teléfono nunca se comparten con otros participantes; solo se usan para
          notificarte en privado.
        </span>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="sg-btn-gold w-full py-3.5 text-base disabled:opacity-50 cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            Completando registro...
          </>
        ) : (
          <>
            Confirmar mi participación
            <ArrowRight className="w-5 h-5" />
          </>
        )}
      </button>
    </form>
  );
}
