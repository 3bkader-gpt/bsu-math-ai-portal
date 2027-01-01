-- Issue Reports v2: persistent tracking + anonymous follow-up via claim_token_hash
-- Security: RLS enabled with NO anon/authenticated policies or grants.
-- All access goes through FastAPI backend (service_role / table owner).

BEGIN;

CREATE TABLE IF NOT EXISTS public.issue_reports (
    id serial PRIMARY KEY,
    report_code varchar(24) NOT NULL UNIQUE,
    claim_token_hash varchar(64) NOT NULL,
    category varchar(32) NOT NULL,
    description text,
    contact varchar(120),
    page_type varchar(32) NOT NULL DEFAULT 'other',
    subject_id integer,
    lecture_id integer,
    question_number integer,
    asset_id integer,
    device_summary varchar(80),
    app_revision varchar(32),
    status varchar(24) NOT NULL DEFAULT 'new',
    admin_reply text,
    replied_at timestamp,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now(),
    CONSTRAINT issue_reports_status_check
        CHECK (status IN ('new', 'reviewing', 'resolved', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS ix_issue_reports_status_created
    ON public.issue_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_issue_reports_subject_id
    ON public.issue_reports (subject_id);
CREATE INDEX IF NOT EXISTS ix_issue_reports_lecture_id
    ON public.issue_reports (lecture_id);

ALTER TABLE public.issue_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.issue_reports FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.issue_reports FROM service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.issue_reports TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.issue_reports_id_seq TO service_role;

COMMIT;
