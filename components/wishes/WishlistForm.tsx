// ============================================================================
// components/wishes/WishlistForm.tsx — Formulario de 3 regalos y preferencias
// ============================================================================

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Coins,
  ExternalLink,
  Gift,
  Heart,
  Info,
  Link as LinkIcon,
  Loader2,
  Palette,
  Save,
  Sparkles,
} from 'lucide-react';
import { wishlistSchema } from '@/lib/validations/wish';
import { formatPrice } from '@/lib/utils';
import type {
  ParticipantPreferences,
  WishCategory,
  WishRow,
} from '@/types/database';

interface WishlistFormProps {
  eventId: string;
  eventName: string;
  eventBudget: number | null;
  currency: string;
  initialWishes: WishRow[];
  initialPreferences: ParticipantPreferences;
}

type WishFormItem = {
  gift_name: string;
  description: string;
  estimated_price: string;
  product_url: string;
};

type WishTierConfig = {
  category: WishCategory;
  title: string;
  subtitle: string;
  badgeClass: string;
  placeholderName: string;
  placeholderPrice: string;
};

const WISH_TIERS: WishTierConfig[] = [
  {
    category: 'economic',
    title: 'Regalo 1 · Económico',
    subtitle: 'Un detalle accesible o simbólico',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    placeholderName: 'Ej. Taza térmica o libreta de tapa dura',
    placeholderPrice: '25.00',
  },
  {
    category: 'intermediate',
    title: 'Regalo 2 · Intermedio',
    subtitle: 'Una opción equilibrada y práctica',
    badgeClass: 'bg-blue-100 text-blue-800',
    placeholderName: 'Ej. Audífonos inalámbricos o libro de ciencia ficción',
    placeholderPrice: '60.00',
  },
  {
    category: 'expensive',
    title: 'Regalo 3 · Costoso',
    subtitle: 'Una alternativa especial o de mayor valor',
    badgeClass: 'bg-amber-100 text-amber-800',
    placeholderName: 'Ej. Mochila urbana o cafetera de prensa francesa',
    placeholderPrice: '140.00',
  },
];

const SUGGESTED_COLORS = ['Verde', 'Azul', 'Negro', 'Blanco', 'Dorado', 'Rojo', 'Beige'];
const SUGGESTED_INTERESTS = [
  'Lectura',
  'Tecnología',
  'Café / Té',
  'Música',
  'Deportes',
  'Videojuegos',
  'Cocina',
  'Arte',
];

function parseCommaList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item, idx, arr) => item.length > 0 && arr.indexOf(item) === idx);
}

function toggleChipInText(currentText: string, chip: string): string {
  const list = parseCommaList(currentText);
  const exists = list.some((item) => item.toLowerCase() === chip.toLowerCase());
  const next = exists
    ? list.filter((item) => item.toLowerCase() !== chip.toLowerCase())
    : [...list, chip];
  return next.join(', ');
}

function buildInitialItems(initialWishes: WishRow[]): Record<WishCategory, WishFormItem> {
  const byCategory = new Map(initialWishes.map((w) => [w.category, w]));

  const pick = (cat: WishCategory): WishFormItem => {
    const found = byCategory.get(cat);
    return {
      gift_name: found?.gift_name ?? '',
      description: found?.description ?? '',
      estimated_price:
        found?.estimated_price !== null && found?.estimated_price !== undefined
          ? String(found.estimated_price)
          : '',
      product_url: found?.product_url ?? '',
    };
  };

  return {
    economic: pick('economic'),
    intermediate: pick('intermediate'),
    expensive: pick('expensive'),
  };
}

export default function WishlistForm({
  eventId,
  eventName,
  eventBudget,
  currency,
  initialWishes,
  initialPreferences,
}: WishlistFormProps) {
  const router = useRouter();
  const [items, setItems] = useState<Record<WishCategory, WishFormItem>>(() =>
    buildInitialItems(initialWishes)
  );
  const [colorsText, setColorsText] = useState(
    (initialPreferences.favorite_colors ?? []).join(', ')
  );
  const [interestsText, setInterestsText] = useState(
    (initialPreferences.interests ?? []).join(', ')
  );
  const [personalTastes, setPersonalTastes] = useState(
    initialPreferences.personal_tastes ?? ''
  );
  const [doNotWant, setDoNotWant] = useState(initialPreferences.do_not_want ?? '');
  const [additionalInfo, setAdditionalInfo] = useState(
    initialPreferences.additional_info ?? ''
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const updateTierField = (
    category: WishCategory,
    field: keyof WishFormItem,
    value: string
  ) => {
    setItems((prev) => ({
      ...prev,
      [category]: {
        ...prev[category],
        [field]: value,
      },
    }));
    if (savedSuccess) setSavedSuccess(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSavedSuccess(false);

    try {
      const formatWishPayload = (category: WishCategory) => {
        const current = items[category];
        const parsedPrice = current.estimated_price.trim()
          ? Number(current.estimated_price)
          : null;

        return {
          category,
          gift_name: current.gift_name.trim(),
          description: current.description.trim() || null,
          estimated_price:
            parsedPrice !== null && !Number.isNaN(parsedPrice) ? parsedPrice : null,
          product_url: current.product_url.trim() || null,
        };
      };

      const payload = {
        event_id: eventId,
        economic: formatWishPayload('economic'),
        intermediate: formatWishPayload('intermediate'),
        expensive: formatWishPayload('expensive'),
        preferences: {
          favorite_colors: parseCommaList(colorsText),
          interests: parseCommaList(interestsText),
          personal_tastes: personalTastes.trim(),
          do_not_want: doNotWant.trim(),
          additional_info: additionalInfo.trim(),
        },
      };

      const parsed = wishlistSchema.safeParse(payload);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Revisa los datos ingresados.');
        setLoading(false);
        return;
      }

      const response = await fetch('/api/wishes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? 'No se pudo guardar tu lista de deseos.');
        setLoading(false);
        return;
      }

      setSavedSuccess(true);
      router.push(`/mis-regalos/${eventId}?deseosGuardados=1`);
      router.refresh();
    } catch {
      setError('Ocurrió un error de conexión. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const activeColors = parseCommaList(colorsText).map((c) => c.toLowerCase());
  const activeInterests = parseCommaList(interestsText).map((i) => i.toLowerCase());

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Nota sobre presupuesto y libertad de opciones */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
        <Info className="w-5 h-5 text-[var(--sg-emerald)] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[var(--sg-text-secondary)] space-y-1">
          <p>
            Registra tus <strong>3 alternativas de regalo</strong> en{' '}
            <strong>{eventName}</strong> para darle ideas claras a tu amigo secreto.
          </p>
          <p>
            Los tres niveles (económico, intermedio y costoso) son de precio libre para
            orientar a quien te regale; no son un presupuesto rígido.
            {eventBudget !== null && (
              <>
                {' '}
                Presupuesto general sugerido por el organizador:{' '}
                <strong className="text-[var(--sg-emerald-dark)]">
                  {formatPrice(eventBudget, currency)}
                </strong>
                .
              </>
            )}
          </p>
        </div>
      </div>

      {/* Tarjetas de las 3 alternativas de regalo */}
      {WISH_TIERS.map((tier) => {
        const value = items[tier.category];
        return (
          <div key={tier.category} className="sg-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div>
                <span className={`sg-badge mb-1.5 ${tier.badgeClass}`}>{tier.title}</span>
                <p className="text-xs text-[var(--sg-text-muted)]">{tier.subtitle}</p>
              </div>
              <Gift className="w-5 h-5 text-[var(--sg-emerald)] opacity-75" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Nombre del regalo */}
              <div className="md:col-span-2">
                <label
                  htmlFor={`${tier.category}-name`}
                  className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
                >
                  Nombre del regalo *
                </label>
                <input
                  id={`${tier.category}-name`}
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={value.gift_name}
                  onChange={(e) => updateTierField(tier.category, 'gift_name', e.target.value)}
                  placeholder={tier.placeholderName}
                  className="sg-input"
                  disabled={loading}
                />
              </div>

              {/* Precio aproximado */}
              <div>
                <label
                  htmlFor={`${tier.category}-price`}
                  className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
                >
                  Precio aprox. ({currency})
                </label>
                <div className="relative">
                  <Coins className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--sg-text-muted)]" />
                  <input
                    id={`${tier.category}-price`}
                    type="number"
                    min={0}
                    step="0.50"
                    value={value.estimated_price}
                    onChange={(e) =>
                      updateTierField(tier.category, 'estimated_price', e.target.value)
                    }
                    placeholder={tier.placeholderPrice}
                    className="sg-input pl-10"
                    disabled={loading}
                  />
                </div>
              </div>
            </div>

            {/* Descripción */}
            <div>
              <label
                htmlFor={`${tier.category}-desc`}
                className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
              >
                Descripción, talla, color o detalles
              </label>
              <textarea
                id={`${tier.category}-desc`}
                rows={2}
                maxLength={500}
                value={value.description}
                onChange={(e) => updateTierField(tier.category, 'description', e.target.value)}
                placeholder="Ej. Color negro o azul marino, marca sugerida o dónde conseguirlo..."
                className="sg-input resize-none"
                disabled={loading}
              />
            </div>

            {/* Enlace del producto */}
            <div>
              <label
                htmlFor={`${tier.category}-url`}
                className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
              >
                Enlace del producto (opcional)
              </label>
              <div className="relative">
                <LinkIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--sg-text-muted)]" />
                <input
                  id={`${tier.category}-url`}
                  type="url"
                  value={value.product_url}
                  onChange={(e) => updateTierField(tier.category, 'product_url', e.target.value)}
                  placeholder="https://tienda.com/producto"
                  className="sg-input pl-10"
                  disabled={loading}
                />
              </div>
            </div>
          </div>
        );
      })}

      {/* Preferencias y gustos personales */}
      <div className="sg-card p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
          <Sparkles className="w-5 h-5 text-[var(--sg-gold-dark)]" />
          <div>
            <h2 className="text-lg font-bold text-[var(--sg-text-primary)]">
              Gustos, preferencias y notas (opcional)
            </h2>
            <p className="text-xs text-[var(--sg-text-muted)]">
              Ayuda extra por si tu amigo secreto quiere sorprenderte con algo personalizado.
            </p>
          </div>
        </div>

        {/* Colores favoritos */}
        <div className="space-y-2">
          <label
            htmlFor="favorite-colors"
            className="flex items-center gap-1.5 text-sm font-semibold text-[var(--sg-text-primary)]"
          >
            <Palette className="w-4 h-4 text-[var(--sg-emerald)]" />
            Colores favoritos
          </label>
          <input
            id="favorite-colors"
            type="text"
            value={colorsText}
            onChange={(e) => setColorsText(e.target.value)}
            placeholder="Ej. Verde, Negro, Dorado (separados por coma)"
            className="sg-input"
            disabled={loading}
          />
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_COLORS.map((color) => {
              const selected = activeColors.includes(color.toLowerCase());
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setColorsText((prev) => toggleChipInText(prev, color))}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--sg-emerald)] text-white border-[var(--sg-emerald)]'
                      : 'bg-gray-50 text-[var(--sg-text-secondary)] border-gray-200 hover:border-[var(--sg-emerald)]'
                  }`}
                >
                  {selected ? '✓ ' : '+ '}
                  {color}
                </button>
              );
            })}
          </div>
        </div>

        {/* Intereses */}
        <div className="space-y-2">
          <label
            htmlFor="interests"
            className="flex items-center gap-1.5 text-sm font-semibold text-[var(--sg-text-primary)]"
          >
            <Heart className="w-4 h-4 text-[var(--sg-emerald)]" />
            Intereses y pasatiempos
          </label>
          <input
            id="interests"
            type="text"
            value={interestsText}
            onChange={(e) => setInterestsText(e.target.value)}
            placeholder="Ej. Lectura, Café, Tecnología (separados por coma)"
            className="sg-input"
            disabled={loading}
          />
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_INTERESTS.map((interest) => {
              const selected = activeInterests.includes(interest.toLowerCase());
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => setInterestsText((prev) => toggleChipInText(prev, interest))}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--sg-emerald)] text-white border-[var(--sg-emerald)]'
                      : 'bg-gray-50 text-[var(--sg-text-secondary)] border-gray-200 hover:border-[var(--sg-emerald)]'
                  }`}
                >
                  {selected ? '✓ ' : '+ '}
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        {/* Gustos personales */}
        <div>
          <label
            htmlFor="personal-tastes"
            className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            Gustos personales y preferencias
          </label>
          <textarea
            id="personal-tastes"
            rows={2}
            maxLength={500}
            value={personalTastes}
            onChange={(e) => setPersonalTastes(e.target.value)}
            placeholder="Ej. Me encanta el café pasado, novelas de misterio, chocolates oscuros..."
            className="sg-input resize-none"
            disabled={loading}
          />
        </div>

        {/* Cosas que no desea recibir */}
        <div>
          <label
            htmlFor="do-not-want"
            className="flex items-center gap-1.5 text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            <Ban className="w-4 h-4 text-red-500" />
            Cosas que prefieres NO recibir
          </label>
          <textarea
            id="do-not-want"
            rows={2}
            maxLength={500}
            value={doNotWant}
            onChange={(e) => setDoNotWant(e.target.value)}
            placeholder="Ej. Perfumes fuertes, peluches, dulces con maní (alergia)..."
            className="sg-input resize-none"
            disabled={loading}
          />
        </div>

        {/* Información adicional */}
        <div>
          <label
            htmlFor="additional-info"
            className="block text-sm font-semibold text-[var(--sg-text-primary)] mb-1.5"
          >
            Información adicional (tallas u otros datos útiles)
          </label>
          <textarea
            id="additional-info"
            rows={2}
            maxLength={500}
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
            placeholder="Ej. Talla M en polos, talla 41 en zapatillas..."
            className="sg-input resize-none"
            disabled={loading}
          />
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {savedSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="w-5 h-5 text-[var(--sg-emerald)] shrink-0" />
            <span>¡Lista de deseos guardada correctamente!</span>
          </div>
          <Link
            href={`/mis-regalos/${eventId}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--sg-emerald)] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a mi intercambio
          </Link>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
        <Link
          href={`/mis-regalos/${eventId}`}
          className="sg-btn-secondary w-full sm:w-auto text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver sin cambios
        </Link>

        <button
          type="submit"
          disabled={loading}
          className="sg-btn-gold w-full sm:w-auto px-8 py-3.5 text-base disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Guardando deseos...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Guardar mis 3 opciones de regalo
            </>
          )}
        </button>
      </div>
    </form>
  );
}

// Re-export auxiliar para mostrar enlaces externos seguros en otras vistas
export function SafeProductLink({ url }: { url: string | null }) {
  if (!url) return null;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sg-emerald)] hover:underline mt-1"
    >
      Ver producto de referencia
      <ExternalLink className="w-3.5 h-3.5" />
    </a>
  );
}
