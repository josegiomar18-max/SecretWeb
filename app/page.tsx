// ============================================================================
// app/page.tsx — Landing Page de Secret Gift
// ============================================================================

import {
  Gift,
  Users,
  Lock,
  Shuffle,
  Mail,
  MessageCircle,
  Star,
  ArrowRight,
  Heart,
  Sparkles,
  ShieldCheck,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import JoinByCodeForm from '@/components/events/JoinByCodeForm';

export default function HomePage() {
  return (
    <div>
      {/* ════════════════════════════════════════════════════════════════════
          HERO SECTION
          ════════════════════════════════════════════════════════════════════ */}
      <section className="sg-gradient relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="sg-pattern-bg w-full h-full" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 py-20 md:py-28 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-emerald-100 text-xs sm:text-sm font-medium px-4 py-1.5 rounded-full mb-8">
            <ShieldCheck className="w-4 h-4 text-[var(--sg-gold)]" />
            <span>Ni el organizador puede ver las asignaciones</span>
          </div>

          <div className="flex items-center justify-center gap-3 mb-5">
            <Gift className="w-12 h-12 text-[var(--sg-gold)]" strokeWidth={1.5} />
            <h1 className="text-4xl md:text-6xl font-bold text-white tracking-tight">
              Secret<span className="text-[var(--sg-gold)]"> Gift</span>
            </h1>
          </div>

          <p className="text-xl md:text-2xl text-emerald-100 max-w-2xl mx-auto mb-4 font-medium">
            Tu amigo secreto, tu regalo y una sorpresa.
          </p>
          <p className="text-base md:text-lg text-emerald-100/80 max-w-xl mx-auto mb-10">
            Organiza intercambios de Amigo Secreto entre amigos, compañeros de universidad
            o equipos de trabajo de forma automática, segura y anónima.
          </p>

          {/* Botones principales requeridos */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/crear-evento" className="sg-btn-gold text-base sm:text-lg px-8 py-4 w-full sm:w-auto">
              <Sparkles className="w-5 h-5" />
              Crear intercambio
            </Link>
            <Link
              href="#unirme"
              className="sg-btn-secondary border-white/40 text-white hover:bg-white/15 hover:text-white text-base sm:text-lg px-8 py-4 w-full sm:w-auto"
            >
              <Users className="w-5 h-5" />
              Unirme a un intercambio
            </Link>
          </div>

          {/* Indicador de scroll */}
          <div className="mt-14 flex justify-center">
            <a
              href="#como-funciona"
              aria-label="Ver cómo funciona"
              className="w-8 h-12 border-2 border-white/30 rounded-full flex justify-center pt-2 hover:border-white/60 transition-colors"
            >
              <div className="w-1.5 h-3 bg-white/70 rounded-full animate-bounce" />
            </a>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          UNIRME A UN INTERCAMBIO
          ════════════════════════════════════════════════════════════════════ */}
      <section id="unirme" className="py-14 bg-white border-b border-emerald-900/5">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-[var(--sg-text-primary)] mb-2">
            ¿Te invitaron a un intercambio?
          </h2>
          <p className="text-[var(--sg-text-secondary)] mb-6">
            Pega el enlace o el código que te compartieron por WhatsApp o correo para registrarte.
          </p>
          <JoinByCodeForm />
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          CÓMO FUNCIONA
          ════════════════════════════════════════════════════════════════════ */}
      <section id="como-funciona" className="py-20 md:py-24">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-[var(--sg-text-primary)] mb-4">
              ¿Cómo funciona?
            </h2>
            <p className="text-lg text-[var(--sg-text-secondary)] max-w-2xl mx-auto">
              En solo cuatro pasos, organiza un intercambio de regalos sin enredos ni papelitos.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <StepCard
              number={1}
              icon={<Gift className="w-8 h-8" />}
              title="Crea tu evento"
              description="Configura el nombre, fecha límite de registro, fecha de entrega y presupuesto opcional."
            />
            <StepCard
              number={2}
              icon={<Users className="w-8 h-8" />}
              title="Comparte el enlace"
              description="Envía el enlace único por WhatsApp o correo. Cada persona se registra en segundos."
            />
            <StepCard
              number={3}
              icon={<Star className="w-8 h-8" />}
              title="Lista de deseos"
              description="Cada participante registra 3 opciones de regalo: económico, intermedio y costoso."
            />
            <StepCard
              number={4}
              icon={<Heart className="w-8 h-8" />}
              title="Sorteo secreto"
              description="El sistema asigna aleatoriamente y notifica en privado a quién le toca regalar."
            />
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          BENEFICIOS DEL ANONIMATO
          ════════════════════════════════════════════════════════════════════ */}
      <section className="py-20 bg-emerald-950 text-white">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--sg-gold)] mb-4">
                <EyeOff className="w-4 h-4" />
                Privacidad por diseño
              </span>
              <h2 className="text-3xl md:text-4xl font-bold mb-5">
                El misterio se mantiene intacto para todos, incluso el organizador
              </h2>
              <p className="text-emerald-100/85 mb-8 leading-relaxed">
                En muchos sorteos hechos a mano o en hojas de cálculo, quien organiza termina
                sabiendo quién regala a quién. Secret Gift elimina ese problema desde la base de datos.
              </p>

              <ul className="space-y-4">
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[var(--sg-gold)] shrink-0 mt-0.5" />
                  <span className="text-sm sm:text-base text-emerald-50">
                    <strong>Panel ciego a resultados:</strong> el organizador solo ve quién se
                    inscribió y si completó sus deseos, nunca las parejas.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[var(--sg-gold)] shrink-0 mt-0.5" />
                  <span className="text-sm sm:text-base text-emerald-50">
                    <strong>Seguridad real en PostgreSQL (RLS):</strong> cada participante solo
                    puede consultar su propia asignación tras verificar su identidad.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[var(--sg-gold)] shrink-0 mt-0.5" />
                  <span className="text-sm sm:text-base text-emerald-50">
                    <strong>Mensajes anónimos protegidos:</strong> envía pistas a tu amigo secreto
                    sin exponer tu nombre ni correo en las consultas.
                  </span>
                </li>
              </ul>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-8 space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="text-sm font-medium text-emerald-200">Panel del Organizador</span>
                <span className="sg-badge bg-emerald-500/20 text-[var(--sg-gold)] border border-[var(--sg-gold)]/30">
                  Asignaciones ocultas
                </span>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-3 text-sm">
                  <span>Camila R.</span>
                  <span className="text-emerald-300 text-xs font-medium">✓ Lista de deseos completa</span>
                </div>
                <div className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-3 text-sm">
                  <span>Mateo V.</span>
                  <span className="text-emerald-300 text-xs font-medium">✓ Lista de deseos completa</span>
                </div>
                <div className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-3 text-sm">
                  <span>Lucía P.</span>
                  <span className="text-amber-300 text-xs font-medium">⏳ Pendiente de deseos</span>
                </div>
              </div>
              <div className="bg-emerald-900/60 border border-emerald-700/60 rounded-xl p-4 flex items-center gap-3 text-xs text-emerald-100">
                <Lock className="w-5 h-5 text-[var(--sg-gold)] shrink-0" />
                <span>
                  Resultado del sorteo: cifrado en el flujo de acceso privado. Solo cada
                  participante ve a su destinatario.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          CARACTERÍSTICAS
          ════════════════════════════════════════════════════════════════════ */}
      <section className="py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-[var(--sg-text-primary)] mb-4">
              Todo lo que necesitas
            </h2>
            <p className="text-lg text-[var(--sg-text-secondary)] max-w-2xl mx-auto">
              Pensado para grupos de 10 a 20 personas en Perú y Latinoamérica, desde el celular o PC.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <FeatureCard
              icon={<Lock className="w-6 h-6" />}
              title="Privacidad total"
              description="Ni siquiera el organizador puede ver las asignaciones. Tu amigo secreto es realmente secreto."
            />
            <FeatureCard
              icon={<Star className="w-6 h-6" />}
              title="Tres alternativas de regalo"
              description="Regalo económico, intermedio y costoso en soles (PEN), más gustos y cosas que no deseas."
            />
            <FeatureCard
              icon={<Mail className="w-6 h-6" />}
              title="Correo y WhatsApp"
              description="Notificación privada garantizada por correo electrónico y soporte opcional para WhatsApp."
            />
            <FeatureCard
              icon={<MessageCircle className="w-6 h-6" />}
              title="Mensajes anónimos"
              description="Envía pistas o mensajes divertidos a tu destinatario sin revelar jamás tu identidad."
            />
            <FeatureCard
              icon={<Shuffle className="w-6 h-6" />}
              title="Sorteo justo (Sattolo)"
              description="Permutación criptográficamente aleatoria que impide autoasignaciones y duplicados."
            />
            <FeatureCard
              icon={<Users className="w-6 h-6" />}
              title="100% adaptable a móviles"
              description="Abre el enlace directo desde WhatsApp en tu teléfono y regístrate en minutos."
            />
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          CTA FINAL
          ════════════════════════════════════════════════════════════════════ */}
      <section className="sg-gradient py-20">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <Gift className="w-16 h-16 text-[var(--sg-gold)] mx-auto mb-6" strokeWidth={1.5} />
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            ¿Listo para organizar tu intercambio?
          </h2>
          <p className="text-lg text-emerald-100 mb-8 max-w-xl mx-auto">
            Crea tu evento en menos de un minuto y comparte el enlace con tu grupo.
          </p>
          <Link href="/crear-evento" className="sg-btn-gold text-lg px-10 py-4">
            Comenzar ahora
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function StepCard({
  number,
  icon,
  title,
  description,
}: {
  number: number;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="sg-card p-8 text-center relative">
      <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[var(--sg-gold)] text-[var(--sg-emerald-dark)] font-bold flex items-center justify-center text-sm shadow-md">
        {number}
      </div>
      <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[var(--sg-emerald)] flex items-center justify-center mx-auto mb-4 mt-2">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-[var(--sg-text-primary)] mb-2">{title}</h3>
      <p className="text-sm text-[var(--sg-text-secondary)]">{description}</p>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="sg-card p-6 flex gap-4">
      <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[var(--sg-emerald)] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <h3 className="font-semibold text-[var(--sg-text-primary)] mb-1">{title}</h3>
        <p className="text-sm text-[var(--sg-text-secondary)]">{description}</p>
      </div>
    </div>
  );
}
