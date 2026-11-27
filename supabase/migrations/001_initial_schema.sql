-- ============================================================================
-- SECRET GIFT — Esquema inicial de base de datos (verificado y endurecido)
-- ============================================================================
-- Este archivo crea todas las tablas, restricciones, triggers, funciones RPC y
-- políticas de Row Level Security (RLS) para la aplicación Secret Gift.
--
-- Ejecutar en Supabase: Dashboard → SQL Editor → Pegar y ejecutar.
-- O usar Supabase CLI: supabase db push
-- ============================================================================

-- ============================================================================
-- 0. EXTENSIONES
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. TABLA: events (Eventos / Intercambios)
-- ============================================================================
CREATE TABLE public.events (
    id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                  TEXT NOT NULL CHECK (length(name) BETWEEN 3 AND 100),
    description           TEXT CHECK (description IS NULL OR length(description) <= 500),
    delivery_date         TIMESTAMPTZ NOT NULL,
    registration_deadline TIMESTAMPTZ NOT NULL,
    min_participants      INTEGER NOT NULL DEFAULT 3 CHECK (min_participants >= 3),
    max_participants      INTEGER NOT NULL DEFAULT 20 CHECK (max_participants <= 50),
    budget                DECIMAL(10, 2) CHECK (budget IS NULL OR budget > 0),
    currency              TEXT NOT NULL DEFAULT 'PEN',
    status                TEXT NOT NULL DEFAULT 'open'
                          CHECK (status IN ('draft', 'open', 'closed', 'drawn', 'completed')),
    invite_code           TEXT NOT NULL UNIQUE CHECK (length(invite_code) BETWEEN 6 AND 20),
    created_by            UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT delivery_after_deadline CHECK (delivery_date > registration_deadline),
    CONSTRAINT valid_participant_range CHECK (min_participants <= max_participants)
);

CREATE INDEX idx_events_invite_code ON public.events(invite_code);
CREATE INDEX idx_events_created_by ON public.events(created_by);

-- ============================================================================
-- 2. TABLA: participants (Participantes)
-- ============================================================================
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

    CONSTRAINT unique_email_per_event UNIQUE (event_id, email),
    CONSTRAINT unique_user_per_event UNIQUE (event_id, user_id)
);

CREATE INDEX idx_participants_event_id ON public.participants(event_id);
CREATE INDEX idx_participants_user_id ON public.participants(user_id);

-- ============================================================================
-- 3. TABLA: wishes (Lista de deseos)
-- ============================================================================
CREATE TABLE public.wishes (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    participant_id  UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    category        TEXT NOT NULL CHECK (category IN ('economic', 'intermediate', 'expensive')),
    gift_name       TEXT NOT NULL CHECK (length(gift_name) BETWEEN 2 AND 150),
    description     TEXT CHECK (description IS NULL OR length(description) <= 500),
    estimated_price DECIMAL(10, 2) CHECK (estimated_price IS NULL OR estimated_price >= 0),
    product_url     TEXT CHECK (product_url IS NULL OR length(product_url) <= 2000),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT unique_wish_per_category UNIQUE (participant_id, category)
);

CREATE INDEX idx_wishes_participant_id ON public.wishes(participant_id);

-- ============================================================================
-- 4. TABLA: assignments (Asignaciones del sorteo)
-- ============================================================================
-- ⚠️  ACCESO RESTRINGIDO: Solo el participante-dador puede ver SU fila.
--     El organizador NO tiene acceso.
CREATE TABLE public.assignments (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id    UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    giver_id    UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT unique_giver_per_event UNIQUE (event_id, giver_id),
    CONSTRAINT unique_receiver_per_event UNIQUE (event_id, receiver_id),
    CONSTRAINT no_self_assignment CHECK (giver_id != receiver_id)
);

CREATE INDEX idx_assignments_event_id ON public.assignments(event_id);

-- ============================================================================
-- 5. TABLA: anonymous_messages (Mensajes anónimos)
-- ============================================================================
CREATE TABLE public.anonymous_messages (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id    UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    sender_id   UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    message     TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_anon_messages_receiver ON public.anonymous_messages(receiver_id);
CREATE INDEX idx_anon_messages_sender ON public.anonymous_messages(sender_id);

-- ============================================================================
-- 6. TABLA: notifications (Registro de notificaciones)
-- ============================================================================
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

CREATE INDEX idx_notifications_participant ON public.notifications(participant_id);
CREATE INDEX idx_notifications_event_status ON public.notifications(event_id, status);

-- ============================================================================
-- 7. TRIGGERS DE INTEGRIDAD Y AUDITORÍA
-- ============================================================================

-- 7.1 Actualización automática de updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER set_updated_at_events
    BEFORE UPDATE ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_participants
    BEFORE UPDATE ON public.participants
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_wishes
    BEFORE UPDATE ON public.wishes
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 7.2 Proteger integridad de eventos tras el sorteo y campos inmutables
-- Impide que un organizador (usando su sesión normal) revierta un sorteo
-- cambiando status de 'drawn'/'completed' a 'open', o altere created_by/invite_code.
CREATE OR REPLACE FUNCTION public.protect_event_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
        RAISE EXCEPTION 'No se puede cambiar el organizador del evento';
    END IF;

    IF NEW.invite_code IS DISTINCT FROM OLD.invite_code THEN
        RAISE EXCEPTION 'No se puede cambiar el código de invitación';
    END IF;

    -- Si la operación viene de un usuario autenticado normal (no service_role),
    -- impedir revertir el estado después del sorteo.
    IF auth.uid() IS NOT NULL THEN
        IF OLD.status = 'drawn' AND NEW.status NOT IN ('drawn', 'completed') THEN
            RAISE EXCEPTION 'El sorteo ya fue realizado y no puede revertirse';
        END IF;

        IF OLD.status = 'completed' AND NEW.status != 'completed' THEN
            RAISE EXCEPTION 'El evento ya fue cerrado definitivamente';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_event_integrity
    BEFORE UPDATE ON public.events
    FOR EACH ROW EXECUTE FUNCTION public.protect_event_integrity();

-- 7.3 Validar inscripción de participante en la base de datos
-- Impide inscripciones si el evento no está abierto, venció la fecha límite
-- o se alcanzó el límite máximo de participantes.
CREATE OR REPLACE FUNCTION public.validate_participant_registration()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_event public.events%ROWTYPE;
    v_current_count INTEGER;
BEGIN
    SELECT * INTO v_event
    FROM public.events
    WHERE id = NEW.event_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El evento no existe';
    END IF;

    IF v_event.status != 'open' THEN
        RAISE EXCEPTION 'Este evento no está aceptando inscripciones en este momento';
    END IF;

    IF NOW() > v_event.registration_deadline THEN
        RAISE EXCEPTION 'La fecha límite de inscripción ya venció';
    END IF;

    SELECT COUNT(*) INTO v_current_count
    FROM public.participants
    WHERE event_id = NEW.event_id;

    IF v_current_count >= v_event.max_participants THEN
        RAISE EXCEPTION 'El evento alcanzó el número máximo de participantes';
    END IF;

    -- Normalizar email a minúsculas
    NEW.email = lower(trim(NEW.email));

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_participant_registration
    BEFORE INSERT ON public.participants
    FOR EACH ROW EXECUTE FUNCTION public.validate_participant_registration();

-- 7.4 Proteger campos inmutables del participante
CREATE OR REPLACE FUNCTION public.protect_participant_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.event_id IS DISTINCT FROM OLD.event_id THEN
        RAISE EXCEPTION 'No se puede cambiar el evento de un participante';
    END IF;

    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'No se puede cambiar el usuario asociado';
    END IF;

    IF NEW.email IS DISTINCT FROM OLD.email THEN
        RAISE EXCEPTION 'No se puede cambiar el correo electrónico registrado';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_participant_immutable_fields
    BEFORE UPDATE ON public.participants
    FOR EACH ROW EXECUTE FUNCTION public.protect_participant_immutable_fields();

-- ============================================================================
-- 8. FUNCIONES AUXILIARES PARA RLS (EVITAN RECURSIÓN INFINITA)
-- ============================================================================
-- En PostgreSQL, si una política de `events` consulta `participants` y una
-- política de `participants` consulta `events` (o a sí misma), ocurre un error
-- de "infinite recursion detected in policy".
-- Usar funciones SECURITY DEFINER rompe ese ciclo de forma segura.

CREATE OR REPLACE FUNCTION public.is_event_organizer(p_event_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT p_user_id IS NOT NULL
       AND p_user_id = auth.uid()
       AND EXISTS (
           SELECT 1
           FROM public.events e
           WHERE e.id = p_event_id
             AND e.created_by = p_user_id
       );
$$;

CREATE OR REPLACE FUNCTION public.is_event_participant(p_event_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT p_user_id IS NOT NULL
       AND p_user_id = auth.uid()
       AND EXISTS (
           SELECT 1
           FROM public.participants p
           WHERE p.event_id = p_event_id
             AND p.user_id = p_user_id
       );
$$;

-- ============================================================================
-- 9. FUNCIONES RPC DE NEGOCIO Y PRIVACIDAD
-- ============================================================================

-- 9.1 Datos públicos de un evento por código de invitación (accesible sin login)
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

-- 9.2 Lista resumida de participantes para miembros del mismo evento
-- Solo expone nombre y estado de deseos (NO expone email, teléfono ni preferencias)
CREATE OR REPLACE FUNCTION public.get_event_participants_summary(p_event_id UUID)
RETURNS TABLE (
    id               UUID,
    name             TEXT,
    wishes_completed BOOLEAN,
    created_at       TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT (
        public.is_event_organizer(p_event_id, auth.uid())
        OR public.is_event_participant(p_event_id, auth.uid())
    ) THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        p.name,
        p.wishes_completed,
        p.created_at
    FROM public.participants p
    WHERE p.event_id = p_event_id
    ORDER BY p.created_at ASC;
END;
$$;

-- 9.3 Obtener SOLO mi asignación (dador -> receptor)
-- Incluye preferencias del destinatario, pero NO expone su correo ni teléfono.
CREATE OR REPLACE FUNCTION public.get_my_assignment(p_event_id UUID)
RETURNS TABLE (
    assignment_id        UUID,
    receiver_id          UUID,
    receiver_name        TEXT,
    receiver_preferences JSONB,
    assigned_at          TIMESTAMPTZ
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
        p_recv.preferences AS receiver_preferences,
        a.created_at AS assigned_at
    FROM public.assignments a
    JOIN public.participants p_giver ON p_giver.id = a.giver_id
    JOIN public.participants p_recv ON p_recv.id = a.receiver_id
    WHERE a.event_id = p_event_id
      AND p_giver.user_id = auth.uid();
END;
$$;

-- 9.4 Obtener deseos del destinatario asignado al usuario actual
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
    SELECT a.receiver_id INTO v_receiver_id
    FROM public.assignments a
    JOIN public.participants p ON p.id = a.giver_id
    WHERE a.event_id = p_event_id
      AND p.user_id = auth.uid();

    IF v_receiver_id IS NULL THEN
        RETURN;
    END IF;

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

-- 9.5 Obtener mensajes anónimos recibidos (SIN sender_id)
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

-- 9.6 Obtener mi participant_id en un evento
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

-- 9.7 Ejecutar sorteo de forma atómica con bloqueo de concurrencia (solo service_role)
CREATE OR REPLACE FUNCTION public.execute_event_draw(
    p_event_id     UUID,
    p_organizer_id UUID,
    p_assignments  JSONB
)
RETURNS TABLE (
    total_assignments INTEGER,
    drawn_at          TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_event              public.events%ROWTYPE;
    v_participant_count  INTEGER;
    v_assignment_count   INTEGER;
    v_existing_count     INTEGER;
    v_valid_pairs        INTEGER;
    v_now                TIMESTAMPTZ := NOW();
BEGIN
    SELECT * INTO v_event
    FROM public.events
    WHERE id = p_event_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El evento no existe';
    END IF;

    IF v_event.created_by != p_organizer_id THEN
        RAISE EXCEPTION 'Solo el organizador puede ejecutar el sorteo';
    END IF;

    IF v_event.status NOT IN ('open', 'closed') THEN
        RAISE EXCEPTION 'El sorteo no puede ejecutarse en el estado actual: %', v_event.status;
    END IF;

    SELECT COUNT(*) INTO v_existing_count
    FROM public.assignments
    WHERE event_id = p_event_id;

    IF v_existing_count > 0 THEN
        RAISE EXCEPTION 'Este evento ya tiene asignaciones registradas';
    END IF;

    SELECT COUNT(*) INTO v_participant_count
    FROM public.participants
    WHERE event_id = p_event_id;

    IF v_participant_count < v_event.min_participants THEN
        RAISE EXCEPTION 'Se requieren al menos % participantes para iniciar el sorteo (actual: %)',
            v_event.min_participants, v_participant_count;
    END IF;

    IF jsonb_typeof(p_assignments) != 'array' THEN
        RAISE EXCEPTION 'Formato de asignaciones inválido';
    END IF;

    v_assignment_count := jsonb_array_length(p_assignments);
    IF v_assignment_count != v_participant_count THEN
        RAISE EXCEPTION 'La cantidad de asignaciones (%) no coincide con los participantes (%)',
            v_assignment_count, v_participant_count;
    END IF;

    SELECT COUNT(*) INTO v_valid_pairs
    FROM jsonb_to_recordset(p_assignments) AS x(giver_id UUID, receiver_id UUID)
    JOIN public.participants g ON g.id = x.giver_id AND g.event_id = p_event_id
    JOIN public.participants r ON r.id = x.receiver_id AND r.event_id = p_event_id
    WHERE x.giver_id != x.receiver_id;

    IF v_valid_pairs != v_participant_count THEN
        RAISE EXCEPTION 'Las asignaciones contienen participantes inválidos o autoasignaciones';
    END IF;

    INSERT INTO public.assignments (event_id, giver_id, receiver_id)
    SELECT p_event_id, x.giver_id, x.receiver_id
    FROM jsonb_to_recordset(p_assignments) AS x(giver_id UUID, receiver_id UUID);

    UPDATE public.events
    SET status = 'drawn'
    WHERE id = p_event_id;

    RETURN QUERY SELECT v_assignment_count, v_now;
END;
$$;

-- Permisos de acceso a esquema y tablas
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.participants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wishes TO authenticated;
GRANT SELECT ON public.assignments TO authenticated;
GRANT SELECT, INSERT ON public.anonymous_messages TO authenticated;
GRANT SELECT ON public.notifications TO authenticated;

-- Permisos de ejecución explícitos
REVOKE ALL ON FUNCTION public.is_event_organizer(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_event_organizer(UUID, UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.is_event_participant(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_event_participant(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_event_by_invite_code(TEXT) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_event_participants_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_event_participants_summary(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_my_assignment(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_assignment(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_receiver_wishes(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_receiver_wishes(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_anonymous_messages_for_me(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_anonymous_messages_for_me(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_my_participant_id(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_participant_id(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.execute_event_draw(UUID, UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_event_draw(UUID, UUID, JSONB) TO service_role;

-- ============================================================================
-- 10. ROW LEVEL SECURITY (RLS) — POLÍTICAS DE ACCESO
-- ============================================================================

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anonymous_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ───────────────────────────────────────────────────────────────
-- EVENTS: Políticas (sin recursión)
-- ───────────────────────────────────────────────────────────────

CREATE POLICY "organizer_select_own_events"
    ON public.events FOR SELECT
    USING (created_by = auth.uid());

CREATE POLICY "participant_select_joined_events"
    ON public.events FOR SELECT
    USING (public.is_event_participant(events.id, auth.uid()));

CREATE POLICY "authenticated_insert_events"
    ON public.events FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL
        AND created_by = auth.uid()
    );

CREATE POLICY "organizer_update_own_events"
    ON public.events FOR UPDATE
    USING (created_by = auth.uid())
    WITH CHECK (created_by = auth.uid());

-- ───────────────────────────────────────────────────────────────
-- PARTICIPANTS: Políticas (sin recursión y protegiendo datos privados)
-- ───────────────────────────────────────────────────────────────

-- Un participante puede ver su propio registro completo
CREATE POLICY "participant_select_self"
    ON public.participants FOR SELECT
    USING (user_id = auth.uid());

-- El organizador puede ver la lista de participantes de sus eventos
-- (para gestionar inscritos, estado de deseos y notificaciones)
CREATE POLICY "organizer_select_event_participants"
    ON public.participants FOR SELECT
    USING (public.is_event_organizer(participants.event_id, auth.uid()));

-- Nota: Otros participantes NO tienen SELECT directo sobre participants;
-- usan get_event_participants_summary() que solo devuelve nombre y estado.

CREATE POLICY "authenticated_insert_participant"
    ON public.participants FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL
        AND user_id = auth.uid()
    );

CREATE POLICY "participant_update_self"
    ON public.participants FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Permitir que un participante cancele su registro ANTES del sorteo
CREATE POLICY "participant_delete_before_draw"
    ON public.participants FOR DELETE
    USING (
        user_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.events e
            WHERE e.id = participants.event_id
              AND e.status IN ('draft', 'open', 'closed')
        )
    );

-- ───────────────────────────────────────────────────────────────
-- WISHES: Políticas
-- ───────────────────────────────────────────────────────────────

CREATE POLICY "participant_select_own_wishes"
    ON public.wishes FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    );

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

CREATE POLICY "participant_insert_own_wishes"
    ON public.wishes FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    );

CREATE POLICY "participant_update_own_wishes"
    ON public.wishes FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = wishes.participant_id
              AND p.user_id = auth.uid()
        )
    );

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
-- ASSIGNMENTS: Políticas ⚠️ MÁXIMA RESTRICCIÓN
-- ───────────────────────────────────────────────────────────────

-- Solo el dador puede ver SU PROPIA asignación.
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
-- Las asignaciones SOLO se crean desde el servidor usando service_role.

-- ───────────────────────────────────────────────────────────────
-- ANONYMOUS_MESSAGES: Políticas
-- ───────────────────────────────────────────────────────────────

CREATE POLICY "sender_select_own_messages"
    ON public.anonymous_messages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = anonymous_messages.sender_id
              AND p.user_id = auth.uid()
        )
    );

-- ⚠️ El receptor NO tiene SELECT directo; usa get_anonymous_messages_for_me().

CREATE POLICY "giver_insert_message_to_receiver"
    ON public.anonymous_messages FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = anonymous_messages.sender_id
              AND p.user_id = auth.uid()
        )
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

CREATE POLICY "organizer_select_event_notifications"
    ON public.notifications FOR SELECT
    USING (public.is_event_organizer(notifications.event_id, auth.uid()));

CREATE POLICY "participant_select_own_notifications"
    ON public.notifications FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.participants p
            WHERE p.id = notifications.participant_id
              AND p.user_id = auth.uid()
        )
    );

-- ============================================================================
-- FIN DEL ESQUEMA INICIAL
-- ============================================================================
