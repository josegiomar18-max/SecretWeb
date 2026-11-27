// ============================================================================
// components/reveal/GiftReveal.tsx — Experiencia visual de revelación
// ============================================================================

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ban,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Palette,
  Sparkles,
} from 'lucide-react';
import { formatPrice, getCategoryLabel } from '@/lib/utils';
import type { ParticipantPreferences, WishCategory } from '@/types/database';

export interface ReceiverWishItem {
  wish_id: string;
  category: WishCategory;
  gift_name: string;
  description: string | null;
  estimated_price: number | null;
  product_url: string | null;
}

interface GiftRevealProps {
  eventId: string;
  currency: string;
  receiverName: string;
  receiverWishes: ReceiverWishItem[];
  receiverPreferences: ParticipantPreferences;
}

export default function GiftReveal({
  eventId,
  currency,
  receiverName,
  receiverWishes,
  receiverPreferences,
}: GiftRevealProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="sg-card overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-[var(--sg-emerald)]" />
          <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
            Tu Amigo Secreto
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="sg-badge bg-emerald-100 text-emerald-800">
            Privado · Solo visible para ti
          </span>
          {revealed && (
            <button
              type="button"
              onClick={() => setRevealed(false)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sg-text-secondary)] hover:text-[var(--sg-emerald)] px-2.5 py-1 rounded-lg hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              Ocultar
            </button>
          )}
        </div>
      </div>

      <div className="p-6">
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.div
              key="mystery-box"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              className="sg-gradient rounded-2xl p-8 text-center text-white relative overflow-hidden"
            >
              <div className="sg-shimmer absolute inset-0 pointer-events-none" />
              <div className="relative z-10 max-w-md mx-auto space-y-4">
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                  className="w-16 h-16 rounded-2xl bg-white/15 border border-[var(--sg-gold)]/50 flex items-center justify-center mx-auto"
                >
                  <Gift className="w-9 h-9 text-[var(--sg-gold)]" strokeWidth={1.6} />
                </motion.div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[var(--sg-gold)]">
                    ¡El sorteo ya está listo!
                  </p>
                  <h3 className="text-2xl font-bold">¿Listo para descubrir a quién regalas?</h3>
                  <p className="text-sm text-emerald-100/90">
                    Asegúrate de que nadie más esté mirando tu pantalla antes de abrir el
                    sobre secreto.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="sg-btn-gold px-8 py-3.5 text-base cursor-pointer"
                >
                  <Eye className="w-5 h-5" />
                  Descubrir mi Amigo Secreto
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="revealed-content"
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="space-y-6"
            >
              {/* Tarjeta principal con el destinatario */}
              <div className="bg-emerald-950 text-white rounded-2xl p-6 sm:p-8 text-center relative overflow-hidden">
                <div className="sg-shimmer absolute inset-0 pointer-events-none opacity-40" />
                <div className="relative z-10 space-y-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[var(--sg-gold)]">
                    <Sparkles className="w-4 h-4" />
                    ¡Ya tienes a tu amigo secreto!
                  </span>
                  <p className="text-sm text-emerald-100">
                    La persona que te tocó es:
                  </p>
                  <motion.p
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.12, type: 'spring', stiffness: 220 }}
                    className="text-3xl sm:text-4xl font-bold text-white tracking-tight"
                  >
                    {receiverName}
                  </motion.p>
                  <div className="pt-3">
                    <Link
                      href={`/mis-regalos/${eventId}/mensajes`}
                      className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-[var(--sg-gold-light)] border border-[var(--sg-gold)]/30 px-4 py-2 rounded-xl transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Enviar mensaje anónimo a {receiverName}
                    </Link>
                  </div>
                </div>
              </div>

              {/* Lista de deseos del destinatario */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[var(--sg-text-primary)] flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[var(--sg-emerald)]" />
                  Opciones de regalo de {receiverName}
                </h3>

                {receiverWishes.length === 0 ? (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm text-[var(--sg-text-secondary)]">
                    {receiverName} aún no ha completado su lista de deseos. Puedes enviarle un
                    recordatorio amigable mediante un mensaje anónimo.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {receiverWishes.map((wish, idx) => (
                      <motion.div
                        key={wish.wish_id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08 * (idx + 1) }}
                        className="bg-emerald-50/40 border border-emerald-200/70 rounded-xl p-4 space-y-1.5"
                      >
                        <span className="text-xs font-bold text-[var(--sg-emerald)]">
                          {getCategoryLabel(wish.category)}
                        </span>
                        <p className="font-semibold text-sm text-[var(--sg-text-primary)]">
                          {wish.gift_name}
                        </p>
                        {wish.estimated_price !== null && (
                          <p className="text-xs font-medium text-[var(--sg-gold-dark)]">
                            Aprox. {formatPrice(wish.estimated_price, currency)}
                          </p>
                        )}
                        {wish.description && (
                          <p className="text-xs text-[var(--sg-text-secondary)]">
                            {wish.description}
                          </p>
                        )}
                        {wish.product_url &&
                          (wish.product_url.startsWith('http://') ||
                            wish.product_url.startsWith('https://')) && (
                            <a
                              href={wish.product_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sg-emerald)] hover:underline pt-1"
                            >
                              Ver producto
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                      </motion.div>
                    ))}
                  </div>
                )}

                {(receiverPreferences.favorite_colors?.length ||
                  receiverPreferences.interests?.length ||
                  receiverPreferences.personal_tastes ||
                  receiverPreferences.do_not_want ||
                  receiverPreferences.additional_info) && (
                  <div className="bg-amber-50/60 border border-amber-200/70 rounded-xl p-4 text-xs text-[var(--sg-text-secondary)] space-y-1.5">
                    {receiverPreferences.favorite_colors &&
                      receiverPreferences.favorite_colors.length > 0 && (
                        <p className="flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-[var(--sg-emerald)] shrink-0" />
                          <span>
                            <strong>Colores favoritos:</strong>{' '}
                            {receiverPreferences.favorite_colors.join(', ')}
                          </span>
                        </p>
                      )}
                    {receiverPreferences.interests &&
                      receiverPreferences.interests.length > 0 && (
                        <p className="flex items-center gap-1.5">
                          <Heart className="w-3.5 h-3.5 text-[var(--sg-emerald)] shrink-0" />
                          <span>
                            <strong>Intereses:</strong>{' '}
                            {receiverPreferences.interests.join(', ')}
                          </span>
                        </p>
                      )}
                    {receiverPreferences.personal_tastes && (
                      <p>
                        <strong>Gustos personales:</strong>{' '}
                        {receiverPreferences.personal_tastes}
                      </p>
                    )}
                    {receiverPreferences.do_not_want && (
                      <p className="flex items-center gap-1.5 text-red-700">
                        <Ban className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          <strong>No desea recibir:</strong>{' '}
                          {receiverPreferences.do_not_want}
                        </span>
                      </p>
                    )}
                    {receiverPreferences.additional_info && (
                      <p>
                        <strong>Info adicional:</strong>{' '}
                        {receiverPreferences.additional_info}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
