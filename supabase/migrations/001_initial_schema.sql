-- ============================================================================
-- SECRET GIFT — Esquema inicial de base de datos
-- ============================================================================
-- Este archivo crea todas las tablas, restricciones, funciones RPC y
-- políticas de Row Level Security (RLS) para la aplicación Secret Gift.
--
-- Ejecutar en Supabase: Dashboard → SQL Editor → Pegar y ejecutar.
-- O usar Supabase CLI: supabase db push
-- ============================================================================

-- ============================================================================
-- 0. EXTENSIONES
-- ============================================================================
-- uuid-ossp: genera UUIDs v4 (identificadores únicos universales).
-- Ya viene habilitada por defecto en Supabase, pero la declaramos por seguridad.
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. TABLA: events (Eventos / Intercambios)
-- ============================================================================
-- Almacena cada intercambio de regalos creado por un organizador.
-- El campo `invite_code` es el código único que se comparte para invitar.
-- El campo `status` controla en qué fase está el evento:
--   draft  → recién creado, no visible para participantes
--   open   → aceptando participantes
--   closed → inscripciones cerradas, pendiente de sorteo
--   drawn  → sorteo realizado
--   completed → evento finalizado
CREATE TABLE public.events (
    id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                  TEXT NOT NULL CHECK (length(name) BETWEEN 3 AND 100),
    description           TEXT CHECK (length(description) <= 500),
    delivery_date         TIMESTAMPTZ NOT NULL,
    registration_deadline TIMESTAMPTZ NOT NULL,
    min_participants      INTEGER NOT NULL DEFAULT 3 CHECK (min_participants >= 3),
    max_participants      INTEGER NOT NULL DEFAULT 20 CHECK (max_participants <= 50),
    budget                DECIMAL(10, 2),
    currency              TEXT NOT NULL DEFAULT 'PEN',
    status                TEXT NOT NULL DEFAULT 'draft'
                          CHECK (status IN ('draft', 'open', 'closed', 'drawn', 'completed')),
    invite_code           TEXT NOT NULL UNIQUE CHECK (length(invite_code) BETWEEN 6 AND 20),
    created_by            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- La fecha de entrega debe ser futura respecto a la fecha límite de inscripción
    CONSTRAINT delivery_after_deadline CHECK (delivery_date > registration_deadline),
    -- min no puede ser mayor que max
    CONSTRAINT valid_participant_range CHECK (min_participants <= max_participants)
);

-- Índice para buscar eventos por código de invitación (usado en la URL)
CREATE INDEX idx_events_invite_code ON public.events(invite_code);

-- Índice para buscar eventos por organizador
CREATE INDEX idx_events_created_by ON public.events(created_by);

-- ============================================================================
-- 2. TABLA: participants (Participantes)
-- ============================================================================
-- Cada persona inscrita en un evento. Un usuario puede participar en
-- múltiples eventos, pero solo una vez por evento.
CREATE TABLE public.participants (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id          UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name              TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 100),
    email             TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    phone             TEXT CHECK (phone IS NULL OR phone ~* '^\+?[0-9]{7,15}$'),
    whatsapp_consent  BOOLEAN NOT NULL DEFAULT FALSE,
    preferences       JSONB NOT NULL DEFAULT '{}'::jsonb,
    wishes_completed  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Un email solo puede registrarse una vez por evento
    CONSTRAINT unique_email_per_event UNIQUE (event_id, email),
    -- Un usuario solo puede registrarse una vez por evento
    CONSTRAINT unique_user_per_event UNIQUE (event_id, user_id)
);

-- Índice para buscar participantes de un evento
CREATE INDEX idx_participants_event_id ON public.participants(event_id);

-- Índice para buscar eventos de un usuario
CREATE INDEX idx_participants_user_id ON public.participants(user_id);

-- ============================================================================
-- 3. TABLA: wishes (Lista de deseos)
-- ============================================================================
-- Cada participante registra tres opciones de regalo en tres categorías:
-- economic (económico), intermediate (intermedio), expensive (costoso).
CREATE TABLE public.wishes (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    participant_id  UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    category        TEXT NOT NULL CHECK (category IN ('economic', 'intermediate', 'expensive')),
    gift_name       TEXT NOT NULL CHECK (length(gift_name) BETWEEN 2 AND 150),
    description     TEXT CHECK (length(description) <= 500),
    estimated_price DECIMAL(10, 2) CHECK (estimated_price IS NULL OR estimated_price >= 0),
    product_url     TEXT CHECK (product_url IS NULL OR length(product_url) <= 2000),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Solo un deseo por categoría por participante
    CONSTRAINT unique_wish_per_category UNIQUE (participant_id, category)
);

-- Índice para buscar deseos de un participante
CREATE INDEX idx_wishes_participant_id ON public.wishes(participant_id);

-- ============================================================================
-- 4. TABLA: assignments (Asignaciones del sorteo)
-- ============================================================================
-- Almacena quién regala a quién. Esta tabla tiene las restricciones de
-- seguridad más estrictas de toda la aplicación.
-- 
-- ⚠️  ACCESO RESTRINGIDO: Solo el participante-dador puede ver SU fila.
--     El organizador NO tiene acceso.
CREATE TABLE public.assignments (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id    UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    giver_id    UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Cada dador solo puede tener un destinatario por evento
    CONSTRAINT unique_giver_per_event UNIQUE (event_id, giver_id),
    -- Cada receptor solo puede tener un dador por evento
    CONSTRAINT unique_receiver_per_event UNIQUE (event_id, receiver_id),
    -- Nadie se regala a sí mismo
    CONSTRAINT no_self_assignment CHECK (giver_id != receiver_id)
);

-- Índice para buscar asignaciones por evento
CREATE INDEX idx_assignments_event_id ON public.assignments(event_id);

-- ============================================================================
-- 5. TABLA: anonymous_messages (Mensajes anónimos)
-- ============================================================================
-- Permite que un dador envíe mensajes a su receptor sin revelar su identidad.
CREATE TABLE public.anonymous_messages (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id    UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    sender_id   UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    message     TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para buscar mensajes por receptor
CREATE INDEX idx_anon_messages_receiver ON public.anonymous_messages(receiver_id);

-- Índice para buscar mensajes por remitente
CREATE INDEX idx_anon_messages_sender ON public.anonymous_messages(sender_id);

-- ============================================================================
-- 6. TABLA: notifications (Registro de notificaciones)
-- ============================================================================
-- Registra el estado de cada notificación enviada. No almacena contenido
-- del mensaje para proteger la privacidad de las asignaciones.
CREATE TABLE public.notifications (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    participant_id    UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    event_id          UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    channel           TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
    notification_type TEXT NOT NULL CHECK (notification_type IN (
        'registration_confirmation',
        'draw_result',
        'anonymous_message',
        'delivery_reminder',
        'event_update'
    )),
    status            TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'sent', 'failed')),
    sent_at           TIMESTAMPTZ,
    error_message     TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para buscar notificaciones por participante
CREATE INDEX idx_notifications_participant ON public.notifications(participant_id);

-- Índice para buscar notificaciones por evento y estado
CREATE INDEX idx_notifications_event_status ON public.notifications(event_id, status);

-- ============================================================================
-- 7. FUNCIÓN: updated_at automático
-- ============================================================================
-- Trigger que actualiza el campo `updated_at` automáticamente cuando
-- se modifica una fila. Evita que tengamos que hacerlo manualmente.
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Aplicar el trigger a las tablas que tienen `updated_at`
CREATE TRIGGER set_updated_at_events
    BEFORE UPDATE ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_participants
    BEFORE UPDATE ON public.participants
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_wishes
    BEFORE UPDATE ON public.wishes
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 8. FUNCIÓN RPC: get_event_by_invite_code
-- ============================================================================
-- Permite consultar datos PÚBLICOS de un evento usando el código de invitación.
-- Usada en la página de invitación para mostrar info del evento antes de autenticarse.
-- SECURITY DEFINER: se ejecuta con permisos del creador de la función (bypassa RLS).
CREATE OR REPLACE FUNCTION public.get_event_by_invite_code(p_invite_code TEXT)
RETURNS TABLE (
    id                    UUID,
    name                  TEXT,
    description           TEXT,
    delivery_date         TIMESTAMPTZ,
    registration_deadline TIMESTAMPTZ,
    status                TEXT,
    min_participants      INTEGER,
    max_participants      INTEGER,
    budget                DECIMAL,
    currency              TEXT,
    participant_count     BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        e.id,
        e.name,
        e.description,
        e.delivery_date,
        e.registration_deadline,
        e.status,
        e.min_participants,
        e.max_participants,
        e.budget,
        e.currency,
        (SELECT COUNT(*) FROM public.participants p WHERE p.event_id = e.id) AS participant_count
    FROM public.events e
    WHERE e.invite_code = p_invite_code;
END;
$$;

-- ============================================================================
-- 9. FUNCIÓN RPC: get_my_assignment
-- ============================================================================
-- Devuelve SOLO la asignación del usuario autenticado actual.
-- El organizador (si no es participante) no obtiene ningún resultado.
-- SECURITY DEFINER: bypassa RLS para leer assignments, pero filtra por auth.uid().
CREATE OR REPLACE FUNCTION public.get_my_assignment(p_event_id UUID)
RETURNS TABLE (
    assignment_id    UUID,
    receiver_id      UUID,
    receiver_name    TEXT,
    receiver_email   TEXT,
    assigned_at      TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        a.id AS assignment_id,
        p_recv.id AS receiver_id,
        p_recv.name AS receiver_name,
        p_recv.email AS receiver_email,
        a.created_at AS assigned_at
    FROM public.assignments a
    JOIN public.participants p_giver ON p_giver.id = a.giver_id
    JOIN public.participants p_recv ON p_recv.id = a.receiver_id
    WHERE a.event_id = p_event_id
      AND p_giver.user_id = auth.uid();
END;
$$;

-- ============================================================================
-- 10. FUNCIÓN RPC: get_receiver_wishes
-- ============================================================================
-- Devuelve los deseos del destinatario asignado al usuario actual.
-- Solo funciona si el usuario tiene una asignación válida en el evento.
CREATE OR REPLACE FUNCTION public.get_receiver_wishes(p_event_id UUID)
RETURNS TABLE (
    wish_id         UUID,
    category        TEXT,
    gift_name       TEXT,
    description     TEXT,
    estimated_price DECIMAL,
    product_url     TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_receiver_id UUID;
BEGIN
    -- Obtener el receiver_id de la asignación del usuario actual
    SELECT a.receiver_id INTO v_receiver_id
    FROM public.assignments a
    JOIN public.participants p ON p.id = a.giver_id
    WHERE a.event_id = p_event_id
      AND p.user_id = auth.uid();

    -- Si no tiene asignación, retornar vacío
    IF v_receiver_id IS NULL THEN
        RETURN;
    END IF;

    -- Retornar los deseos del receptor
    RETURN QUERY
    SELECT
        w.id AS wish_id,
        w.category,
        w.gift_name,
        w.description,
        w.estimated_price,
        w.product_url
    FROM public.wishes w
    WHERE w.participant_id = v_receiver_id
    ORDER BY
        CASE w.category
            WHEN 'economic' THEN 1
            WHEN 'intermediate' THEN 2
            WHEN 'expensive' THEN 3
        END;
END;
$$;

-- ============================================================================
-- 11. FUNCIÓN RPC: get_anonymous_messages_for_me
-- ============================================================================
-- Devuelve los mensajes anónimos recibidos por el usuario actual.
-- ⚠️  NO incluye sender_id — eso es lo que los hace anónimos.
CREATE OR REPLACE FUNCTION public.get_anonymous_messages_for_me(p_event_id UUID)
RETURNS TABLE (
    message_id   UUID,
    message      TEXT,
    received_at  TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        am.id AS message_id,
        am.message,
        am.created_at AS received_at
    FROM public.anonymous_messages am
    JOIN public.participants p ON p.id = am.receiver_id
    WHERE am.event_id = p_event_id
      AND p.user_id = auth.uid()
    ORDER BY am.created_at DESC;
END;
$$;

-- ============================================================================
-- 12. FUNCIÓN RPC: get_my_participant_id
-- ============================================================================
-- Utilidad: obtiene el participant_id del usuario actual en un evento.
CREATE OR REPLACE FUNCTION public.get_my_participant_id(p_event_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_participant_id UUID;
BEGIN
    SELECT p.id INTO v_participant_id
    FROM public.participants p
    WHERE p.event_id = p_event_id
      AND p.user_id = auth.uid();

    RETURN v_participant_id;
END;
$$;

-- ============================================================================
-- 13. ROW LEVEL SECURITY (RLS) — POLÍTICAS DE ACCESO
-- ============================================================================
-- Habilitamos RLS en TODAS las tablas. Sin políticas = sin acceso.

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anonymous_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ───────────────────────────────────────────────────────────────
-- EVENTS: Políticas
-- ───────────────────────────────────────────────────────────────

-- El organizador puede ver sus propios eventos
CREATE POLICY "organizer_select_own_events"
    ON public.events FOR SELECT
    USING (created_by = auth.uid());

-- Los participantes pueden ver los eventos en los que están inscritos
CREATE POLICY "participant_select_joined_events"
    ON public.events FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.event_id = events.id
              AND p.user_id = auth.uid()
        )
    );

-- Usuarios autenticados pueden crear eventos
CREATE POLICY "authenticated_insert_events"
    ON public.events FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL
        AND created_by = auth.uid()
    );

-- Solo el organizador puede actualizar su evento
CREATE POLICY "organizer_update_own_events"
    ON public.events FOR UPDATE
    USING (created_by = auth.uid())
    WITH CHECK (created_by = auth.uid());

-- ───────────────────────────────────────────────────────────────
-- PARTICIPANTS: Políticas
-- ───────────────────────────────────────────────────────────────

-- Un participante puede ver su propio registro
CREATE POLICY "participant_select_self"
    ON public.participants FOR SELECT
    USING (user_id = auth.uid());

-- El organizador puede ver la lista de participantes de sus eventos
-- (para el panel de administración: nombre, email, si completaron deseos)
CREATE POLICY "organizer_select_event_participants"
    ON public.participants FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = participants.event_id
              AND e.created_by = auth.uid()
        )
    );

-- Los participantes pueden ver los nombres de otros participantes del mismo evento
-- (para saber quiénes están inscritos)
CREATE POLICY "participant_select_same_event"
    ON public.participants FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.event_id = participants.event_id
              AND p.user_id = auth.uid()
        )
    );

-- Un usuario autenticado puede registrarse como participante
CREATE POLICY "authenticated_insert_participant"
    ON public.participants FOR INSERT
    WITH CHECK (user_id = auth.uid());

-- Un participante puede actualizar su propio registro
CREATE POLICY "participant_update_self"
    ON public.participants FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ───────────────────────────────────────────────────────────────
-- WISHES: Políticas
-- ───────────────────────────────────────────────────────────────

-- Un participante puede ver sus propios deseos
CREATE POLICY "participant_select_own_wishes"
    ON public.wishes FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    );

-- Un dador puede ver los deseos de su receptor (vía assignments)
CREATE POLICY "giver_select_receiver_wishes"
    ON public.wishes FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.assignments a
            JOIN public.participants p_giver ON p_giver.id = a.giver_id
            WHERE a.receiver_id = wishes.participant_id
              AND p_giver.user_id = auth.uid()
        )
    );

-- Un participante puede crear sus propios deseos
CREATE POLICY "participant_insert_own_wishes"
    ON public.wishes FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    );

-- Un participante puede actualizar sus propios deseos
CREATE POLICY "participant_update_own_wishes"
    ON public.wishes FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    );

-- Un participante puede eliminar sus propios deseos
CREATE POLICY "participant_delete_own_wishes"
    ON public.wishes FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    );

-- ───────────────────────────────────────────────────────────────
-- ASSIGNMENTS: Políticas  ⚠️  MÁXIMA RESTRICCIÓN
-- ───────────────────────────────────────────────────────────────

-- Solo el dador puede ver SU PROPIA asignación
-- El organizador NO tiene política SELECT aquí.
CREATE POLICY "giver_select_own_assignment"
    ON public.assignments FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = assignments.giver_id
              AND p.user_id = auth.uid()
        )
    );

-- NO hay políticas INSERT/UPDATE/DELETE para usuarios normales.
-- Las asignaciones SOLO se crean mediante la función del sorteo
-- que usa el service_role (bypassa RLS).

-- ───────────────────────────────────────────────────────────────
-- ANONYMOUS_MESSAGES: Políticas
-- ───────────────────────────────────────────────────────────────

-- El remitente puede ver los mensajes que envió (sabe que los envió él)
CREATE POLICY "sender_select_own_messages"
    ON public.anonymous_messages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = anonymous_messages.sender_id
              AND p.user_id = auth.uid()
        )
    );

-- ⚠️  El receptor NO tiene política SELECT directa.
-- Debe usar la función get_anonymous_messages_for_me() que NO retorna sender_id.

-- Un dador puede enviar mensajes a su receptor asignado
CREATE POLICY "giver_insert_message_to_receiver"
    ON public.anonymous_messages FOR INSERT
    WITH CHECK (
        -- Verificar que el sender es un participante del usuario actual
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = anonymous_messages.sender_id
              AND p.user_id = auth.uid()
        )
        -- Verificar que existe una asignación válida sender → receiver
        AND EXISTS (
            SELECT 1 FROM public.assignments a
            WHERE a.giver_id = anonymous_messages.sender_id
              AND a.receiver_id = anonymous_messages.receiver_id
              AND a.event_id = anonymous_messages.event_id
        )
    );

-- ───────────────────────────────────────────────────────────────
-- NOTIFICATIONS: Políticas
-- ───────────────────────────────────────────────────────────────

-- El organizador puede ver el estado de las notificaciones de sus eventos
CREATE POLICY "organizer_select_event_notifications"
    ON public.notifications FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = notifications.event_id
              AND e.created_by = auth.uid()
        )
    );

-- Un participante puede ver sus propias notificaciones
CREATE POLICY "participant_select_own_notifications"
    ON public.notifications FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = notifications.participant_id
              AND p.user_id = auth.uid()
        )
    );

-- Las notificaciones solo se crean desde el servidor (service_role).
-- No hay INSERT policy para usuarios normales.

-- ============================================================================
-- FIN DEL ESQUEMA INICIAL
-- ============================================================================
