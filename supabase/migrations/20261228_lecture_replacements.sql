-- Rollout order for the API and both lecture workers
-- 1. Drain active jobs and pause registrations, home_worker and media_transfer_worker.
-- 2. Run this migration as the table owner before starting the new application.
--    For an ORM-created table, verify its owner and retain any existing drafts.
-- 3. Check RLS, absence of client policies and anon/authenticated privilege denial.
--    Verify the actual backend connections can SELECT, INSERT and UPDATE as the
--    owner or a trusted BYPASSRLS role with the required grants.
-- 4. Upgrade the API and both workers together. Smoke-test a replacement on
--    staging before resuming traffic. Keep the table and drafts on rollback.

BEGIN;

CREATE TABLE IF NOT EXISTS public.lecture_replacements (
    lecture_id integer PRIMARY KEY REFERENCES public.lectures(id) ON DELETE CASCADE,
    payload json NOT NULL
);

ALTER TABLE public.lecture_replacements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lecture_replacements FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.lecture_replacements FROM service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.lecture_replacements TO service_role;

-- No client policies. Stop on unexpected pre-existing grants or policies.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'lecture_replacements'
    ) OR EXISTS (
        SELECT 1 FROM (VALUES ('anon'), ('authenticated')) AS clients(role_name)
        WHERE has_any_column_privilege(role_name::name, 'public.lecture_replacements',
                                       'SELECT, INSERT, UPDATE, REFERENCES')
           OR has_table_privilege(role_name::name, 'public.lecture_replacements',
                                  'DELETE, TRUNCATE, TRIGGER')
    ) THEN
        RAISE EXCEPTION 'Review unexpected policies or client privileges on lecture_replacements';
    END IF;
END;
$$;

COMMIT;

