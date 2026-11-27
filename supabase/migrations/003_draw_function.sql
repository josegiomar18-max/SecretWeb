-- ============================================================================
-- SECRET GIFT — 003: Función transaccional para ejecutar el sorteo
-- ============================================================================
-- Ejecutar en Supabase → SQL Editor → New Query → Run.
-- Esta función SOLO puede ser invocada por `service_role` desde el backend.
-- Garantiza atomicidad (todo o nada) y bloqueo contra sorteos simultáneos
-- mediante SELECT ... FOR UPDATE.
-- ============================================================================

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
    -- 1. Bloquear la fila del evento para impedir ejecuciones simultáneas
    SELECT * INTO v_event
    FROM public.events
    WHERE id = p_event_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El evento no existe';
    END IF;

    -- 2. Verificar que quien solicita el sorteo es el organizador
    IF v_event.created_by != p_organizer_id THEN
        RAISE EXCEPTION 'Solo el organizador puede ejecutar el sorteo';
    END IF;

    -- 3. Impedir repetir un sorteo ya ejecutado o cerrado
    IF v_event.status NOT IN ('open', 'closed') THEN
        RAISE EXCEPTION 'El sorteo no puede ejecutarse en el estado actual: %', v_event.status;
    END IF;

    SELECT COUNT(*) INTO v_existing_count
    FROM public.assignments
    WHERE event_id = p_event_id;

    IF v_existing_count > 0 THEN
        RAISE EXCEPTION 'Este evento ya tiene asignaciones registradas';
    END IF;

    -- 4. Verificar participantes actuales en el evento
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

    -- 5. Verificar que todos los pares pertenezcan a este evento y no haya autoasignación
    SELECT COUNT(*) INTO v_valid_pairs
    FROM jsonb_to_recordset(p_assignments) AS x(giver_id UUID, receiver_id UUID)
    JOIN public.participants g ON g.id = x.giver_id AND g.event_id = p_event_id
    JOIN public.participants r ON r.id = x.receiver_id AND r.event_id = p_event_id
    WHERE x.giver_id != x.receiver_id;

    IF v_valid_pairs != v_participant_count THEN
        RAISE EXCEPTION 'Las asignaciones contienen participantes inválidos o autoasignaciones';
    END IF;

    -- 6. Insertar todas las asignaciones en una sola operación atómica
    INSERT INTO public.assignments (event_id, giver_id, receiver_id)
    SELECT p_event_id, x.giver_id, x.receiver_id
    FROM jsonb_to_recordset(p_assignments) AS x(giver_id UUID, receiver_id UUID);

    -- 7. Marcar evento como sorteado (si algo falló arriba, todo se revierte)
    UPDATE public.events
    SET status = 'drawn'
    WHERE id = p_event_id;

    -- 8. Devolver únicamente resumen numérico (NUNCA las parejas)
    RETURN QUERY SELECT v_assignment_count, v_now;
END;
$$;

-- ⚠️ Seguridad máxima: SOLO service_role (servidor Next.js) puede invocar esta función.
REVOKE ALL ON FUNCTION public.execute_event_draw(UUID, UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_event_draw(UUID, UUID, JSONB) TO service_role;
