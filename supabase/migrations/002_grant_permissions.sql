-- ============================================================================
-- SECRET GIFT — 002: Permisos GRANT completos (tablas + funciones RLS/RPC)
-- ============================================================================
-- Ejecutar en Supabase → SQL Editor → New Query → Run.
-- Seguro para ejecutar múltiples veces (idempotente).
-- ============================================================================

-- 1. Esquema, tablas y secuencias
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.participants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wishes TO authenticated;
GRANT SELECT ON public.assignments TO authenticated;
GRANT SELECT, INSERT ON public.anonymous_messages TO authenticated;
GRANT SELECT ON public.notifications TO authenticated;

-- 2. Endurecer funciones auxiliares RLS para que solo respondan sobre auth.uid()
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

-- 3. Permisos EXECUTE para las funciones usadas por RLS y RPC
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
