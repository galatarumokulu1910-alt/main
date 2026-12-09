-- ============================================================================
-- GALATA RUM OKULU — MEKÂN YÖNETİMİ MVP (GATE 2B MIGRATION)
-- Target Supabase Project: tvloakrlqazcadokliaf (DO NOT RUN ON WRONG ORG!)
-- ============================================================================
-- Security & Governance Invariants:
--   1. Single authorized admin model via existing `public.is_admin()` (NO new RBAC).
--   2. Every table uses ENABLE + FORCE ROW LEVEL SECURITY and `(SELECT public.is_admin())`.
--   3. ZERO hard-coded commercial prices (`daily_rate_eur` starts NULL).
--   4. ZERO political opinion / KVKK Art. 6 special-category profiling columns.
--   5. ZERO unverified capacity guarantees (`capacity_verified = false`).
--   6. Simone Restaurant & Level 4 Archive strictly excluded from `venue_spaces`.
--   7. Private storage bucket `venue-documents` (`public = false`) for client docs.
--   8. Atomic DB-level calendar overlap lock via `pg_advisory_xact_lock`.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. SEQUENCE FOR GRO-YYYY-NNNN REFERENCE CODES
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.venue_request_ref_seq START 1;

-- ----------------------------------------------------------------------------
-- 1. RENTABLE SPACES INVENTORY (NO SIMONE RESTAURANT, NO LEVEL 4 ARCHIVE)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_spaces (
    id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code                        text NOT NULL UNIQUE CHECK (code IN ('L1', 'L2', 'L3', 'ALL', 'MEZZ')),
    name_tr                     text NOT NULL,
    name_en                     text NOT NULL,
    name_el                     text NOT NULL,
    is_optional_addon           boolean NOT NULL DEFAULT false,
    is_active                   boolean NOT NULL DEFAULT true,
    net_area_m2                 numeric(8,2),
    gross_area_m2               numeric(8,2),
    area_verification_status    text NOT NULL DEFAULT 'unverified'
                                CHECK (area_verification_status IN ('verified_cad', 'partial_missing_pdf', 'unverified')),
    capacity_verification_status text NOT NULL DEFAULT 'unverified'
                                CHECK (capacity_verification_status IN ('verified_official', 'unverified')),
    support_areas_note          text,
    support_areas_confirmed     boolean NOT NULL DEFAULT false,
    acoustic_warning_note       text,
    display_order               integer NOT NULL DEFAULT 0,
    updated_at                  timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. DYNAMIC DAILY EUR SPACE RATES (ZERO HARD-CODED PRICES; STARTS NULL)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_space_rates (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    space_code              text NOT NULL REFERENCES public.venue_spaces(code) ON DELETE CASCADE,
    daily_rate_eur          numeric(12,2) CHECK (daily_rate_eur IS NULL OR daily_rate_eur > 0),
    included_setup_days     integer NOT NULL DEFAULT 1 CHECK (included_setup_days >= 0),
    included_teardown_days  integer NOT NULL DEFAULT 1 CHECK (included_teardown_days >= 0),
    extra_day_rate_pct      numeric(5,2) NOT NULL DEFAULT 50.00 CHECK (extra_day_rate_pct >= 0 AND extra_day_rate_pct <= 200),
    is_active               boolean NOT NULL DEFAULT true,
    notes                   text,
    updated_at              timestamptz NOT NULL DEFAULT now(),
    UNIQUE (space_code)
);

-- ----------------------------------------------------------------------------
-- 3. EXTRA SERVICE CATALOG (4 FIXED GROUPS; ZERO HARD-CODED PRICES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_service_catalog (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    service_group       text NOT NULL CHECK (service_group IN ('energy_tech', 'extra_security', 'cleaning', 'other')),
    name_tr             text NOT NULL,
    description_tr      text,
    unit_label          text NOT NULL DEFAULT 'Sabit',
    default_price_eur   numeric(12,2) CHECK (default_price_eur IS NULL OR default_price_eur >= 0),
    is_active           boolean NOT NULL DEFAULT true,
    display_order       integer NOT NULL DEFAULT 0,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. VENUE REQUESTS (SINGLE CASE FILE; REUSES `venue_inquiries` WITHOUT DUPES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_requests (
    id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_code              text NOT NULL UNIQUE,
    source_inquiry_id           uuid UNIQUE REFERENCES public.venue_inquiries(id) ON DELETE SET NULL,
    is_historical_record        boolean NOT NULL DEFAULT false,
    channel                     text NOT NULL DEFAULT 'email'
                                CHECK (channel IN ('web_form', 'email', 'phone', 'in_person', 'historical_import')),
    locale                      text NOT NULL DEFAULT 'tr' CHECK (locale IN ('tr', 'en', 'el')),
    status                      text NOT NULL DEFAULT 'new'
                                CHECK (status IN (
                                    'new',
                                    'waiting_info',
                                    'in_review',
                                    'concept_approved',
                                    'quote_preparing',
                                    'quote_sent',
                                    'awaiting_deposit',
                                    'confirmed',
                                    'completed',
                                    'rejected',
                                    'cancelled',
                                    'archived'
                                )),

    -- Minimum customer info (flexible initial intake)
    customer_name               text NOT NULL CHECK (char_length(btrim(customer_name)) BETWEEN 2 AND 200),
    company_name                text CHECK (company_name IS NULL OR char_length(company_name) <= 200),
    customer_email              text CHECK (customer_email IS NULL OR char_length(btrim(customer_email)) <= 320),
    customer_phone              text CHECK (customer_phone IS NULL OR char_length(btrim(customer_phone)) <= 50),
    raw_inquiry_text            text CHECK (raw_inquiry_text IS NULL OR char_length(raw_inquiry_text) <= 20000),

    -- Next action & follow-up (always visible at top of case file)
    next_action                 text CHECK (next_action IS NULL OR char_length(next_action) <= 500),
    follow_up_date              date,

    -- Event & space details (all optional on initial creation)
    event_title                 text CHECK (event_title IS NULL OR char_length(event_title) <= 250),
    event_type                  text CHECK (event_type IS NULL OR char_length(event_type) <= 200),
    organizer_name              text CHECK (organizer_name IS NULL OR char_length(organizer_name) <= 200),
    end_client_name             text CHECK (end_client_name IS NULL OR char_length(end_client_name) <= 200),
    event_purpose               text CHECK (event_purpose IS NULL OR char_length(event_purpose) <= 4000),
    participant_profile         text CHECK (participant_profile IS NULL OR char_length(participant_profile) <= 2000),
    estimated_guests            integer CHECK (estimated_guests IS NULL OR estimated_guests >= 0),
    guest_count_label           text CHECK (guest_count_label IS NULL OR char_length(guest_count_label) <= 120),
    selected_space_codes        text[] NOT NULL DEFAULT '{}',
    setup_start_date            date,
    setup_end_date              date,
    event_start_date            date,
    event_end_date              date,
    teardown_start_date         date,
    teardown_end_date           date,
    alternative_dates_note      text CHECK (alternative_dates_note IS NULL OR char_length(alternative_dates_note) <= 1000),
    technical_needs             text CHECK (technical_needs IS NULL OR char_length(technical_needs) <= 4000),
    catering_preference         text CHECK (catering_preference IS NULL OR char_length(catering_preference) <= 500),

    -- Objective, lawful, human-only concept assessment (ZERO political opinion / KVKK Art. 6 fields)
    concept_decision            text NOT NULL DEFAULT 'pending'
                                CHECK (concept_decision IN ('pending', 'approved', 'needs_info', 'rejected')),
    concept_checklist           jsonb NOT NULL DEFAULT '{}'::jsonb,
    concept_notes               text CHECK (concept_notes IS NULL OR char_length(concept_notes) <= 4000),
    concept_decided_at          timestamptz,
    concept_decided_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,

    -- Contract tracking & provisional hold expiry
    contract_status             text NOT NULL DEFAULT 'not_started'
                                CHECK (contract_status IN ('not_started', 'draft_sent', 'signed')),
    contract_signed_at          date,
    option_expires_at           date,
    concurrent_use_checked      boolean NOT NULL DEFAULT false,

    created_by                  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at                  timestamptz NOT NULL DEFAULT now(),
    updated_at                  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venue_requests_status ON public.venue_requests (status);
CREATE INDEX IF NOT EXISTS idx_venue_requests_follow_up ON public.venue_requests (follow_up_date) WHERE is_historical_record = false;
CREATE INDEX IF NOT EXISTS idx_venue_requests_email_lower ON public.venue_requests (lower(btrim(customer_email)));
CREATE INDEX IF NOT EXISTS idx_venue_requests_event_start ON public.venue_requests (event_start_date);
CREATE INDEX IF NOT EXISTS idx_venue_requests_historical ON public.venue_requests (is_historical_record, status);

-- Reference code trigger: GRO-YYYY-NNNN
CREATE OR REPLACE FUNCTION public.assign_venue_request_ref()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    seq_val bigint;
    yr      text;
BEGIN
    IF NEW.reference_code IS NULL OR btrim(NEW.reference_code) = '' THEN
        seq_val := nextval('public.venue_request_ref_seq');
        yr := to_char(COALESCE(NEW.created_at, now()) AT TIME ZONE 'Europe/Istanbul', 'YYYY');
        NEW.reference_code := 'GRO-' || yr || '-' || lpad(seq_val::text, 4, '0');
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_venue_requests_ref ON public.venue_requests;
CREATE TRIGGER trg_venue_requests_ref
    BEFORE INSERT OR UPDATE ON public.venue_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.assign_venue_request_ref();

-- ----------------------------------------------------------------------------
-- 5. TRILINGUAL EMAIL TEMPLATES (E01..E10, COPY & PASTE ONLY)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_email_templates (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code                text NOT NULL UNIQUE CHECK (code ~ '^E(0[1-9]|10)$'),
    name_tr             text NOT NULL,
    is_draft_content    boolean NOT NULL DEFAULT true,
    subject_tr          text NOT NULL,
    body_tr             text NOT NULL,
    subject_en          text NOT NULL,
    body_en             text NOT NULL,
    subject_el          text NOT NULL,
    body_el             text NOT NULL,
    required_attachments text[] NOT NULL DEFAULT '{}',
    display_order       integer NOT NULL DEFAULT 0,
    updated_at          timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. CORRESPONDENCES (COPY != SENT; MANUAL SENT CONFIRMATION LOG)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_correspondences (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id          uuid NOT NULL REFERENCES public.venue_requests(id) ON DELETE CASCADE,
    direction           text NOT NULL CHECK (direction IN ('outbound', 'inbound', 'note')),
    delivery_method     text NOT NULL DEFAULT 'manual_gmail_copy_paste'
                        CHECK (delivery_method IN ('manual_gmail_copy_paste', 'inbound_manual', 'phone_note', 'future_gmail_api')),
    template_code       text REFERENCES public.venue_email_templates(code) ON DELETE SET NULL,
    locale              text NOT NULL DEFAULT 'tr' CHECK (locale IN ('tr', 'en', 'el')),
    subject             text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 1 AND 500),
    body                text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 25000),
    attachments_note    text,
    quote_id            uuid,
    attachment_file_id  uuid,
    attachment_file_name text,
    attachment_sha256   text CHECK (attachment_sha256 IS NULL OR attachment_sha256 ~ '^[a-f0-9]{64}$'),
    external_message_id text,
    confirmed_sent_at   timestamptz NOT NULL DEFAULT now(),
    recorded_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venue_correspondences_req ON public.venue_correspondences (request_id, confirmed_sent_at DESC);

-- ----------------------------------------------------------------------------
-- 7. QUOTES & IMMUTABLE SNAPSHOT ITEMS (EUR BASE, VERSIONED, NO ZERO QUOTES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_quotes (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id              uuid NOT NULL REFERENCES public.venue_requests(id) ON DELETE CASCADE,
    version_no              integer NOT NULL CHECK (version_no >= 1),
    status                  text NOT NULL DEFAULT 'draft'
                            CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'superseded')),
    is_draft_commercial_pdf boolean NOT NULL DEFAULT true,
    internal_currency       text NOT NULL DEFAULT 'EUR' CHECK (internal_currency = 'EUR'),

    -- Frozen commercial parameters snapshot
    selected_space_codes    text[] NOT NULL DEFAULT '{}',
    event_days              integer NOT NULL CHECK (event_days >= 1),
    setup_days              integer NOT NULL DEFAULT 1 CHECK (setup_days >= 0),
    teardown_days           integer NOT NULL DEFAULT 1 CHECK (teardown_days >= 0),
    included_setup_days     integer NOT NULL DEFAULT 1,
    included_teardown_days  integer NOT NULL DEFAULT 1,
    extra_day_rate_pct      numeric(5,2) NOT NULL DEFAULT 50.00,

    -- Manual custom rate override (when standard tariff not yet defined)
    uses_custom_rate        boolean NOT NULL DEFAULT false,
    custom_rate_reason      text,

    -- Frozen EUR totals (strictly > 0; zero-price quote forbidden)
    space_subtotal_eur      numeric(12,2) NOT NULL CHECK (space_subtotal_eur > 0),
    extra_days_subtotal_eur numeric(12,2) NOT NULL DEFAULT 0 CHECK (extra_days_subtotal_eur >= 0),
    services_subtotal_eur   numeric(12,2) NOT NULL DEFAULT 0 CHECK (services_subtotal_eur >= 0),
    total_eur               numeric(12,2) NOT NULL CHECK (total_eur > 0),

    commercial_terms_note   text,
    valid_until             date,
    pdf_locale              text CHECK (pdf_locale IS NULL OR pdf_locale IN ('tr', 'en', 'el')),
    pdf_file_id             uuid,
    pdf_file_name           text,
    pdf_storage_path        text,
    pdf_sha256              text CHECK (pdf_sha256 IS NULL OR pdf_sha256 ~ '^[a-f0-9]{64}$'),
    html_snapshot_file_id   uuid,
    html_snapshot_storage_path text,
    pdf_snapshot            jsonb,
    sent_at                 timestamptz,
    accepted_at             date,
    locked_at               timestamptz,
    created_by              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at              timestamptz NOT NULL DEFAULT now(),
    UNIQUE (request_id, version_no)
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_venue_correspondences_quote'
    ) THEN
        ALTER TABLE public.venue_correspondences
            ADD CONSTRAINT fk_venue_correspondences_quote
            FOREIGN KEY (quote_id) REFERENCES public.venue_quotes(id) ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_venue_quotes_req ON public.venue_quotes (request_id, version_no DESC);

CREATE TABLE IF NOT EXISTS public.venue_quote_items (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_id                uuid NOT NULL REFERENCES public.venue_quotes(id) ON DELETE CASCADE,
    item_type               text NOT NULL CHECK (item_type IN ('space_event_days', 'space_extra_days', 'service')),
    service_group           text CHECK (service_group IS NULL OR service_group IN ('energy_tech', 'extra_security', 'cleaning', 'other')),
    space_code              text,
    label                   text NOT NULL,
    description             text,
    quantity                numeric(10,2) NOT NULL CHECK (quantity > 0),
    unit_price_eur          numeric(12,2) NOT NULL CHECK (unit_price_eur >= 0),
    line_total_eur          numeric(12,2) NOT NULL CHECK (line_total_eur >= 0),
    display_order           integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_venue_quote_items_quote ON public.venue_quote_items (quote_id, display_order);

-- Enforce quote immutability once locked/sent/accepted & concept approval before marking sent
CREATE OR REPLACE FUNCTION public.guard_venue_quote_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    req_concept text;
    req_hist    boolean;
    f_req_id    uuid;
    f_quote_id  uuid;
    f_kind      text;
    f_mime      text;
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.locked_at IS NOT NULL OR OLD.status <> 'draft' THEN
            RAISE EXCEPTION 'IMMUTABLE_QUOTE_SNAPSHOT: Kilitlenmis veya gonderilmis teklif silinemez.'
                USING ERRCODE = '42501';
        END IF;
        RETURN OLD;
    END IF;

    -- Validate binary PDF attachment belongs strictly to this request + quote and is application/pdf
    IF NEW.pdf_file_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.pdf_file_id IS DISTINCT FROM OLD.pdf_file_id) THEN
        SELECT request_id, quote_id, doc_kind, mime_type
          INTO f_req_id, f_quote_id, f_kind, f_mime
          FROM public.venue_files
         WHERE id = NEW.pdf_file_id;

        IF NOT FOUND
           OR f_req_id IS DISTINCT FROM NEW.request_id
           OR f_quote_id IS DISTINCT FROM NEW.id
           OR f_kind IS DISTINCT FROM 'quote_binary_pdf'
           OR f_mime IS DISTINCT FROM 'application/pdf' THEN
            RAISE EXCEPTION 'INVALID_QUOTE_PDF_LINK: Teklif PDF dosyasi bu talep ve teklif versiyonuna ait gecerli bir application/pdf olmalidir.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF TG_OP = 'UPDATE' AND (OLD.locked_at IS NOT NULL OR OLD.status <> 'draft') THEN
        -- Once a binary PDF is archived on a locked/sent quote, never allow overwriting or replacing it!
        IF (OLD.pdf_file_id IS NOT NULL AND NEW.pdf_file_id IS DISTINCT FROM OLD.pdf_file_id)
           OR (OLD.pdf_sha256 IS NOT NULL AND NEW.pdf_sha256 IS DISTINCT FROM OLD.pdf_sha256)
           OR (OLD.pdf_storage_path IS NOT NULL AND NEW.pdf_storage_path IS DISTINCT FROM OLD.pdf_storage_path) THEN
            RAISE EXCEPTION 'IMMUTABLE_QUOTE_PDF: Gonderilmis/kilitli teklifin arsivli binary PDF dosyasi degistirilemez veya uzerine yazilamaz.'
                USING ERRCODE = '42501';
        END IF;

        -- Allow ONLY status transitions (sent -> accepted/rejected/superseded) and one-time PDF link attachment.
        -- Never permit price, day, scope, currency, terms, or already-frozen snapshot mutation via direct API!
        IF NEW.request_id IS DISTINCT FROM OLD.request_id
           OR NEW.version_no IS DISTINCT FROM OLD.version_no
           OR NEW.internal_currency IS DISTINCT FROM OLD.internal_currency
           OR NEW.selected_space_codes IS DISTINCT FROM OLD.selected_space_codes
           OR NEW.event_days IS DISTINCT FROM OLD.event_days
           OR NEW.setup_days IS DISTINCT FROM OLD.setup_days
           OR NEW.teardown_days IS DISTINCT FROM OLD.teardown_days
           OR NEW.included_setup_days IS DISTINCT FROM OLD.included_setup_days
           OR NEW.included_teardown_days IS DISTINCT FROM OLD.included_teardown_days
           OR NEW.extra_day_rate_pct IS DISTINCT FROM OLD.extra_day_rate_pct
           OR NEW.uses_custom_rate IS DISTINCT FROM OLD.uses_custom_rate
           OR NEW.custom_rate_reason IS DISTINCT FROM OLD.custom_rate_reason
           OR NEW.space_subtotal_eur IS DISTINCT FROM OLD.space_subtotal_eur
           OR NEW.extra_days_subtotal_eur IS DISTINCT FROM OLD.extra_days_subtotal_eur
           OR NEW.services_subtotal_eur IS DISTINCT FROM OLD.services_subtotal_eur
           OR NEW.total_eur IS DISTINCT FROM OLD.total_eur
           OR NEW.commercial_terms_note IS DISTINCT FROM OLD.commercial_terms_note
           OR NEW.valid_until IS DISTINCT FROM OLD.valid_until
           OR (OLD.pdf_snapshot IS NOT NULL AND NEW.pdf_snapshot IS DISTINCT FROM OLD.pdf_snapshot) THEN
            RAISE EXCEPTION 'IMMUTABLE_QUOTE_SNAPSHOT: Kilitlenmis veya gonderilmis teklif tutarlari/snapshot degistirilemez; yeni versiyon olusturun.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF NEW.status IN ('sent', 'accepted') AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
        SELECT concept_decision, is_historical_record
          INTO req_concept, req_hist
          FROM public.venue_requests
         WHERE id = NEW.request_id;

        IF COALESCE(req_hist, false) = false AND req_concept IS DISTINCT FROM 'approved' THEN
            RAISE EXCEPTION 'CONCEPT_APPROVAL_REQUIRED: Konsept uygunlugu onaylanmadan nihai teklif gonderildi/kabul isaretlenemez.'
                USING ERRCODE = 'P0001';
        END IF;

        IF NEW.locked_at IS NULL THEN
            NEW.locked_at := now();
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_venue_quote_rules ON public.venue_quotes;
CREATE TRIGGER trg_guard_venue_quote_rules
    BEFORE INSERT OR UPDATE OR DELETE ON public.venue_quotes
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_venue_quote_rules();

-- Enforce quote item immutability once parent quote is locked/sent/accepted
CREATE OR REPLACE FUNCTION public.guard_venue_quote_items_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    target_quote_id uuid;
    q_locked        timestamptz;
    q_status        text;
BEGIN
    target_quote_id := COALESCE(NEW.quote_id, OLD.quote_id);
    SELECT locked_at, status INTO q_locked, q_status
      FROM public.venue_quotes
     WHERE id = target_quote_id;

    IF q_locked IS NOT NULL OR (q_status IS NOT NULL AND q_status <> 'draft') THEN
        RAISE EXCEPTION 'IMMUTABLE_QUOTE_ITEMS: Kilitlenmis veya gonderilmis teklif satirlari degistirilemez/eklenemez/silinemez.'
            USING ERRCODE = '42501';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_venue_quote_items_immutability ON public.venue_quote_items;
CREATE TRIGGER trg_guard_venue_quote_items_immutability
    BEFORE INSERT OR UPDATE OR DELETE ON public.venue_quote_items
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_venue_quote_items_immutability();

-- ----------------------------------------------------------------------------
-- 8. MANUAL TL PAYMENTS (50% ACCEPTANCE + 50% EVENT DAY; NO AUTO FX CLOSE)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_payments (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id              uuid NOT NULL REFERENCES public.venue_requests(id) ON DELETE CASCADE,
    quote_id                uuid REFERENCES public.venue_quotes(id) ON DELETE SET NULL,
    installment_no          integer NOT NULL CHECK (installment_no IN (1, 2)),
    label                   text NOT NULL,
    percentage              numeric(5,2) NOT NULL DEFAULT 50.00,
    planned_eur_amount      numeric(12,2) CHECK (planned_eur_amount IS NULL OR planned_eur_amount >= 0),
    due_date                date,
    status                  text NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending', 'partial', 'paid', 'waived')),
    paid_amount_try         numeric(14,2) CHECK (paid_amount_try IS NULL OR paid_amount_try >= 0),
    applied_fx_rate         numeric(10,4) CHECK (applied_fx_rate IS NULL OR applied_fx_rate > 0),
    paid_at                 date,
    payment_note            text,
    receipt_file_id         uuid,
    recorded_by             uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),
    UNIQUE (quote_id, installment_no)
);

CREATE INDEX IF NOT EXISTS idx_venue_payments_req ON public.venue_payments (request_id, installment_no);
CREATE INDEX IF NOT EXISTS idx_venue_payments_status_due ON public.venue_payments (status, due_date);
-- Prevent duplicate active payment plans for the same request even on retried/concurrent actions
CREATE UNIQUE INDEX IF NOT EXISTS idx_venue_payments_active_request_installment
    ON public.venue_payments (request_id, installment_no)
    WHERE status <> 'waived';

-- DB-level enforcement: confirmed status CANNOT bypass signed contract + first 50% TRY payment
CREATE OR REPLACE FUNCTION public.guard_venue_confirmed_readiness()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    has_first_paid boolean;
BEGIN
    IF NEW.status = 'confirmed' AND COALESCE(NEW.is_historical_record, false) = false THEN
        IF NEW.contract_status IS DISTINCT FROM 'signed' THEN
            RAISE EXCEPTION 'CONFIRMED_READINESS_REQUIRED: Sozlesme imzali olarak isaretlenmeden kesin rezervasyon yapilamaz.'
                USING ERRCODE = '23514';
        END IF;

        SELECT EXISTS (
            SELECT 1
              FROM public.venue_payments p
             WHERE p.request_id = NEW.id
               AND p.installment_no = 1
               AND p.status = 'paid'
               AND p.paid_amount_try IS NOT NULL
               AND p.paid_amount_try > 0
        ) INTO has_first_paid;

        IF NOT has_first_paid THEN
            RAISE EXCEPTION 'CONFIRMED_READINESS_REQUIRED: Ilk %%50 TL odeme tahsil edilmeden kesin rezervasyon yapilamaz.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_venue_confirmed_readiness ON public.venue_requests;
CREATE TRIGGER trg_guard_venue_confirmed_readiness
    BEFORE INSERT OR UPDATE ON public.venue_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_venue_confirmed_readiness();

-- ----------------------------------------------------------------------------
-- 9. CALENDAR BLOCKS WITH ATOMIC MULTI-FLOOR CONFLICT PREVENTION
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_calendar_blocks (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id          uuid REFERENCES public.venue_requests(id) ON DELETE CASCADE,
    space_code          text NOT NULL REFERENCES public.venue_spaces(code) ON DELETE RESTRICT,
    block_category      text NOT NULL CHECK (block_category IN ('setup', 'event', 'teardown', 'foundation_event', 'maintenance')),
    hold_status         text NOT NULL DEFAULT 'option' CHECK (hold_status IN ('option', 'confirmed', 'internal')),
    title               text NOT NULL,
    start_date          date NOT NULL,
    end_date            date NOT NULL,
    option_expires_at   date,
    notes               text,
    created_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_venue_calendar_dates ON public.venue_calendar_blocks (start_date, end_date, space_code);
CREATE INDEX IF NOT EXISTS idx_venue_calendar_req ON public.venue_calendar_blocks (request_id);

-- Atomic overlap prevention for confirmed & internal blocks (handles ALL <-> L1/L2/L3 hierarchy!)
CREATE OR REPLACE FUNCTION public.enforce_venue_calendar_no_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    conflict_title  text;
    conflict_space  text;
    req_hist        boolean;
    req_contract    text;
    has_first_paid  boolean;
BEGIN
    -- Only hard-block confirmed commercial reservations and internal foundation/maintenance blocks
    IF NEW.hold_status NOT IN ('confirmed', 'internal') THEN
        RETURN NEW;
    END IF;

    -- DB-level readiness check for confirmed commercial calendar blocks
    IF NEW.hold_status = 'confirmed' AND NEW.request_id IS NOT NULL THEN
        SELECT is_historical_record, contract_status
          INTO req_hist, req_contract
          FROM public.venue_requests
         WHERE id = NEW.request_id;

        IF COALESCE(req_hist, false) = false THEN
            IF req_contract IS DISTINCT FROM 'signed' THEN
                RAISE EXCEPTION 'CONFIRMED_READINESS_REQUIRED: Imzali sozlesme olmadan kesin takvim blogu olusturulamaz.'
                    USING ERRCODE = '23514';
            END IF;

            SELECT EXISTS (
                SELECT 1
                  FROM public.venue_payments p
                 WHERE p.request_id = NEW.request_id
                   AND p.installment_no = 1
                   AND p.status = 'paid'
                   AND p.paid_amount_try IS NOT NULL
                   AND p.paid_amount_try > 0
            ) INTO has_first_paid;

            IF NOT has_first_paid THEN
                RAISE EXCEPTION 'CONFIRMED_READINESS_REQUIRED: Ilk %%50 TL odeme kaydedilmeden kesin takvim blogu olusturulamaz.'
                    USING ERRCODE = '23514';
            END IF;
        END IF;
    END IF;

    -- Serialize concurrent calendar commits atomically
    PERFORM pg_advisory_xact_lock(hashtext('public.venue_calendar_blocks'));

    SELECT b.title, b.space_code
      INTO conflict_title, conflict_space
      FROM public.venue_calendar_blocks b
     WHERE b.id IS DISTINCT FROM NEW.id
       AND b.hold_status IN ('confirmed', 'internal')
       AND (NEW.request_id IS NULL OR b.request_id IS DISTINCT FROM NEW.request_id)
       AND daterange(b.start_date, b.end_date, '[]') && daterange(NEW.start_date, NEW.end_date, '[]')
       AND (
           b.space_code = NEW.space_code
           OR (NEW.space_code = 'ALL' AND b.space_code IN ('L1', 'L2', 'L3'))
           OR (b.space_code = 'ALL' AND NEW.space_code IN ('L1', 'L2', 'L3'))
       )
     LIMIT 1;

    IF conflict_title IS NOT NULL THEN
        RAISE EXCEPTION 'CALENDAR_CONFLICT: % (% alani) ile tarih cakismasi tespit edildi.', conflict_title, conflict_space
            USING ERRCODE = '23P01';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_venue_calendar_no_overlap ON public.venue_calendar_blocks;
CREATE TRIGGER trg_venue_calendar_no_overlap
    BEFORE INSERT OR UPDATE ON public.venue_calendar_blocks
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_venue_calendar_no_overlap();

-- ----------------------------------------------------------------------------
-- 10. PRIVATE CLIENT DOCUMENTS & SHARED DOCUMENTS (CORPORATE MARKETING DECK)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_files (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id          uuid NOT NULL REFERENCES public.venue_requests(id) ON DELETE CASCADE,
    quote_id            uuid REFERENCES public.venue_quotes(id) ON DELETE SET NULL,
    category            text NOT NULL CHECK (category IN ('concept', 'quote', 'contract', 'technical', 'payment_receipt', 'other')),
    doc_kind            text NOT NULL DEFAULT 'general' CHECK (doc_kind IN ('general', 'quote_binary_pdf', 'quote_html_snapshot')),
    file_name           text NOT NULL,
    storage_bucket      text NOT NULL DEFAULT 'venue-documents' CHECK (storage_bucket = 'venue-documents'),
    storage_path        text NOT NULL UNIQUE,
    mime_type           text,
    size_bytes          bigint CHECK (size_bytes IS NULL OR size_bytes >= 0),
    file_sha256         text CHECK (file_sha256 IS NULL OR file_sha256 ~ '^[a-f0-9]{64}$'),
    uploaded_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CHECK (
        doc_kind <> 'quote_binary_pdf'
        OR (mime_type = 'application/pdf' AND quote_id IS NOT NULL AND file_sha256 IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_venue_files_req ON public.venue_files (request_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_venue_files_quote ON public.venue_files (quote_id) WHERE quote_id IS NOT NULL;

-- Prevent updating or deleting an archived binary PDF once its parent quote is locked/sent
CREATE OR REPLACE FUNCTION public.guard_venue_files_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    q_locked timestamptz;
    q_status text;
BEGIN
    IF OLD.doc_kind = 'quote_binary_pdf' AND OLD.quote_id IS NOT NULL THEN
        SELECT locked_at, status INTO q_locked, q_status
          FROM public.venue_quotes
         WHERE id = OLD.quote_id;

        IF q_locked IS NOT NULL OR (q_status IS NOT NULL AND q_status <> 'draft') THEN
            RAISE EXCEPTION 'IMMUTABLE_QUOTE_PDF: Kilitlenmis/gonderilmis teklife bagli binary PDF kaydi degistirilemez veya silinemez.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_venue_files_immutability ON public.venue_files;
CREATE TRIGGER trg_guard_venue_files_immutability
    BEFORE UPDATE OR DELETE ON public.venue_files
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_venue_files_immutability();

CREATE TABLE IF NOT EXISTS public.venue_shared_documents (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_key             text NOT NULL UNIQUE,
    title_tr            text NOT NULL,
    description_tr      text,
    file_name           text,
    storage_bucket      text NOT NULL DEFAULT 'venue-documents' CHECK (storage_bucket = 'venue-documents'),
    storage_path        text,
    external_url        text,
    version_label       text NOT NULL DEFAULT 'v1',
    updated_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at          timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 11. APPEND-ONLY ACTIVITY LOG (TEMEL İŞLEM GEÇMİŞİ)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_activity_logs (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id          uuid REFERENCES public.venue_requests(id) ON DELETE CASCADE,
    action_type         text NOT NULL,
    summary_tr          text NOT NULL,
    metadata            jsonb NOT NULL DEFAULT '{}'::jsonb,
    actor_id            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_email         text,
    created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venue_activity_req ON public.venue_activity_logs (request_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 12. STRICT FORCE RLS & LEAST-PRIVILEGE GRANTS (SINGLE ADMIN `is_admin()`)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    tbl text;
    tables text[] := ARRAY[
        'venue_spaces',
        'venue_space_rates',
        'venue_service_catalog',
        'venue_requests',
        'venue_email_templates',
        'venue_correspondences',
        'venue_quotes',
        'venue_quote_items',
        'venue_payments',
        'venue_calendar_blocks',
        'venue_files',
        'venue_shared_documents',
        'venue_activity_logs'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated;', tbl);
        EXECUTE format('GRANT ALL ON public.%I TO service_role;', tbl);

        EXECUTE format('DROP POLICY IF EXISTS "admin_all_%s" ON public.%I;', tbl, tbl);
        EXECUTE format('DROP POLICY IF EXISTS "admin_select_%s" ON public.%I;', tbl, tbl);
        EXECUTE format('DROP POLICY IF EXISTS "admin_insert_%s" ON public.%I;', tbl, tbl);

        IF tbl = 'venue_activity_logs' THEN
            -- Append-only: SELECT & INSERT only for verified admin (NO UPDATE/DELETE!)
            EXECUTE format('GRANT SELECT, INSERT ON public.%I TO authenticated;', tbl);
            EXECUTE format(
                'CREATE POLICY "admin_select_%s" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.is_admin()));',
                tbl, tbl
            );
            EXECUTE format(
                'CREATE POLICY "admin_insert_%s" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin()));',
                tbl, tbl
            );
        ELSE
            EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', tbl);
            EXECUTE format(
                'CREATE POLICY "admin_all_%s" ON public.%I FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));',
                tbl, tbl
            );
        END IF;
    END LOOP;
END $$;

GRANT USAGE, SELECT ON SEQUENCE public.venue_request_ref_seq TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 12B. ATOMIC SECURITY INVOKER RPCs (ZERO PARTIAL QUOTES / ZERO DUPE PAYMENTS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_venue_quote_atomic(
    p_quote jsonb,
    p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_quote_id uuid;
    v_req_id   uuid;
    v_item     jsonb;
BEGIN
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'EMPTY_QUOTE_ITEMS: En az bir teklif kalemi zorunludur.' USING ERRCODE = '23514';
    END IF;

    v_req_id := (p_quote->>'request_id')::uuid;
    PERFORM pg_advisory_xact_lock(hashtext('venue_quote_' || v_req_id::text));

    -- Supersede any open draft quotes for the same request
    UPDATE public.venue_quotes
       SET status = 'superseded'
     WHERE request_id = v_req_id
       AND status = 'draft';

    INSERT INTO public.venue_quotes (
        request_id,
        version_no,
        status,
        is_draft_commercial_pdf,
        internal_currency,
        selected_space_codes,
        event_days,
        setup_days,
        teardown_days,
        included_setup_days,
        included_teardown_days,
        extra_day_rate_pct,
        uses_custom_rate,
        custom_rate_reason,
        space_subtotal_eur,
        extra_days_subtotal_eur,
        services_subtotal_eur,
        total_eur,
        commercial_terms_note,
        valid_until,
        pdf_locale,
        created_by
    )
    VALUES (
        v_req_id,
        (p_quote->>'version_no')::integer,
        'draft',
        COALESCE((p_quote->>'is_draft_commercial_pdf')::boolean, true),
        'EUR',
        COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_quote->'selected_space_codes')), '{}'),
        (p_quote->>'event_days')::integer,
        COALESCE((p_quote->>'setup_days')::integer, 1),
        COALESCE((p_quote->>'teardown_days')::integer, 1),
        COALESCE((p_quote->>'included_setup_days')::integer, 1),
        COALESCE((p_quote->>'included_teardown_days')::integer, 1),
        COALESCE((p_quote->>'extra_day_rate_pct')::numeric, 50.00),
        COALESCE((p_quote->>'uses_custom_rate')::boolean, false),
        NULLIF(p_quote->>'custom_rate_reason', ''),
        (p_quote->>'space_subtotal_eur')::numeric,
        COALESCE((p_quote->>'extra_days_subtotal_eur')::numeric, 0),
        COALESCE((p_quote->>'services_subtotal_eur')::numeric, 0),
        (p_quote->>'total_eur')::numeric,
        NULLIF(p_quote->>'commercial_terms_note', ''),
        NULLIF(p_quote->>'valid_until', '')::date,
        COALESCE(NULLIF(p_quote->>'pdf_locale', ''), 'tr'),
        auth.uid()
    )
    RETURNING id INTO v_quote_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        INSERT INTO public.venue_quote_items (
            quote_id,
            item_type,
            service_group,
            space_code,
            label,
            description,
            quantity,
            unit_price_eur,
            line_total_eur,
            display_order
        )
        VALUES (
            v_quote_id,
            v_item->>'item_type',
            NULLIF(v_item->>'service_group', ''),
            NULLIF(v_item->>'space_code', ''),
            v_item->>'label',
            NULLIF(v_item->>'description', ''),
            (v_item->>'quantity')::numeric,
            (v_item->>'unit_price_eur')::numeric,
            (v_item->>'line_total_eur')::numeric,
            COALESCE((v_item->>'display_order')::integer, 0)
        );
    END LOOP;

    RETURN v_quote_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_venue_quote_atomic(
    p_quote_id uuid,
    p_pdf_snapshot jsonb DEFAULT NULL,
    p_pdf_file_name text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_quote      public.venue_quotes%ROWTYPE;
    v_req        public.venue_requests%ROWTYPE;
    v_half       numeric(12,2);
    v_remainder  numeric(12,2);
    v_today      date := current_date;
BEGIN
    SELECT * INTO v_quote FROM public.venue_quotes WHERE id = p_quote_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'QUOTE_NOT_FOUND: Teklif bulunamadi.' USING ERRCODE = 'P0002';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('venue_accept_' || v_quote.request_id::text));

    SELECT * INTO v_req FROM public.venue_requests WHERE id = v_quote.request_id FOR UPDATE;

    -- Lock and mark quote accepted (triggers concept_decision check automatically!)
    UPDATE public.venue_quotes
       SET status = 'accepted',
           accepted_at = COALESCE(accepted_at, v_today),
           locked_at = COALESCE(locked_at, now()),
           pdf_snapshot = COALESCE(pdf_snapshot, p_pdf_snapshot),
           pdf_file_name = COALESCE(pdf_file_name, p_pdf_file_name)
     WHERE id = p_quote_id;

    -- Move active request to awaiting_deposit
    IF NOT v_req.is_historical_record AND v_req.status NOT IN ('confirmed', 'completed') THEN
        UPDATE public.venue_requests
           SET status = 'awaiting_deposit',
               updated_at = now()
         WHERE id = v_quote.request_id;
    END IF;

    -- Idempotent 50% + 50% payment plan generation (ZERO duplicates on repeated execution!)
    v_half := round((v_quote.total_eur / 2.0)::numeric, 2);
    v_remainder := v_quote.total_eur - v_half;

    INSERT INTO public.venue_payments (
        request_id, quote_id, installment_no, label, percentage, planned_eur_amount, due_date, status
    )
    VALUES (
        v_quote.request_id, v_quote.id, 1, '1. Ödeme (%50 — Teklif Kabul Günü)', 50.00, v_half, v_today, 'pending'
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.venue_payments (
        request_id, quote_id, installment_no, label, percentage, planned_eur_amount, due_date, status
    )
    VALUES (
        v_quote.request_id, v_quote.id, 2, '2. Ödeme (%50 — Etkinlik Günü)', 50.00, v_remainder, v_req.event_start_date, 'pending'
    )
    ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.create_venue_quote_atomic(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_venue_quote_atomic(jsonb, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.accept_venue_quote_atomic(uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_venue_quote_atomic(uuid, jsonb, text) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 13. PRIVATE STORAGE BUCKET (`venue-documents`, public = false)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('venue-documents', 'venue-documents', false, 26214400)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "admin_read_venue_documents" ON storage.objects;
DROP POLICY IF EXISTS "admin_write_venue_documents" ON storage.objects;
DROP POLICY IF EXISTS "admin_delete_venue_documents" ON storage.objects;

CREATE POLICY "admin_read_venue_documents"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (bucket_id = 'venue-documents' AND (SELECT public.is_admin()));

CREATE POLICY "admin_write_venue_documents"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'venue-documents' AND (SELECT public.is_admin()));

CREATE POLICY "admin_delete_venue_documents"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'venue-documents'
        AND (SELECT public.is_admin())
        AND NOT EXISTS (
            SELECT 1
              FROM public.venue_quotes q
             WHERE q.pdf_storage_path = storage.objects.name
               AND (q.locked_at IS NOT NULL OR q.status <> 'draft')
        )
    );

-- ----------------------------------------------------------------------------
-- 14. INITIAL REFERENCE SEEDS (ZERO HARD-CODED PRICES, ZERO FAKE CAPACITIES)
-- ----------------------------------------------------------------------------
INSERT INTO public.venue_spaces (
    code, name_tr, name_en, name_el, is_optional_addon,
    net_area_m2, gross_area_m2, area_verification_status, capacity_verification_status,
    support_areas_note, support_areas_confirmed, acoustic_warning_note, display_order
)
VALUES
    ('L1', 'Kat 1 — Çok Amaçlı Büyük Salon & Fuaye', 'Level 1 — Grand Multipurpose Hall & Foyer', '1ος Όροφος — Μεγάλη Αίθουσα & Φουαγιέ', false,
     326.98, 740.00, 'verified_cad', 'unverified',
     'Destek alanları (nihai kapsam onay bekliyor): 1K-01 Kulis/VIP (66,80 m²), 1K-03 Ön Oda (55,67 m²), 1K-04 Servis Mutfağı (11,13 m²), Batı Avlu (28,31 m²), Doğu Avlu (27,26 m²).', false,
     'Kat 1 Büyük Salon ile Kat 2 Üst Balkonu akustik olarak ortaktır; eşzamanlı kullanım için manuel operasyonel kontrol gerekir.', 1),
    ('L2', 'Kat 2 — 3 Sergi/Toplantı Salonu, Fuaye & Üst Balkon', 'Level 2 — 3 Exhibition Halls, Foyer & Balcony', '2ος Όροφος — 3 Αίθουσες, Φουαγιέ & Εξώστης', false,
     275.00, 727.00, 'partial_missing_pdf', 'unverified',
     '3 ön cephe odası + merkez fuaye + Büyük Salon üst balkonu. Tekil oda m² kaynak PDF doğrulaması bekleniyor.', false,
     'Kat 2 balkonu Büyük Salon ile akustik ilişkilidir; Kat 1 etkinliği varsa eşzamanlı kullanım manuel onaylanmalıdır.', 2),
    ('L3', 'Kat 3 — 9 Sergi Salonu & Merkez Fuaye', 'Level 3 — 9 Exhibition Galleries & Central Foyer', '3ος Όροφος — 9 Αίθουσες Εκθέσεων & Φουαγιέ', false,
     458.00, 727.00, 'partial_missing_pdf', 'unverified',
     '9 bağımsız oda + merkez fuaye. Tekil oda m² kaynak PDF doğrulaması bekleniyor.', false,
     NULL, 3),
    ('ALL', 'Tüm Etkinlik Katları (Kat 1 + Kat 2 + Kat 3)', 'All Event Floors (Levels 1 + 2 + 3)', 'Όλοι οι Όροφοι Εκδηλώσεων (1 + 2 + 3)', false,
     1060.00, 2194.00, 'partial_missing_pdf', 'unverified',
     'Kat 1, Kat 2 ve Kat 3 bütüncül kullanımı. Kat 4 (Vakıf Arşivi) ve Teras (Simone Restaurant) kiralama kapsamı dışındadır.', false,
     NULL, 4),
    ('MEZZ', 'Asma Kat — Opsiyonel Ek Galeri Alanı', 'Mezzanine — Optional Gallery Extension', 'Ημιώροφος — Προαιρετικός Χώρος Γκαλερί', true,
     96.02, 639.00, 'verified_cad', 'unverified',
     'CAD doğrulamalı ön kanatlar: AK-01 (50,65 m²) + AK-04 (45,37 m²). Varsayılan olarak opsiyonel ek alandır.', false,
     NULL, 5)
ON CONFLICT (code) DO NOTHING;

-- Rates start NULL (zero hard-coded prices!)
INSERT INTO public.venue_space_rates (space_code, daily_rate_eur, included_setup_days, included_teardown_days, extra_day_rate_pct, notes)
VALUES
    ('L1',   NULL, 1, 1, 50.00, 'Nihai EUR tarife henüz belirlenmedi.'),
    ('L2',   NULL, 1, 1, 50.00, 'Nihai EUR tarife henüz belirlenmedi.'),
    ('L3',   NULL, 1, 1, 50.00, 'Nihai EUR tarife henüz belirlenmedi.'),
    ('ALL',  NULL, 1, 1, 50.00, 'Nihai EUR tarife henüz belirlenmedi.'),
    ('MEZZ', NULL, 1, 1, 50.00, 'Opsiyonel ek alan — nihai EUR tarife henüz belirlenmedi.')
ON CONFLICT (space_code) DO NOTHING;

-- Shared document placeholder for Corporate Marketing Deck
INSERT INTO public.venue_shared_documents (doc_key, title_tr, description_tr, version_label)
VALUES (
    'corporate_marketing_deck',
    'Kurumsal Tanıtım Sunumu (Marketing Deck)',
    'Müşterilere E02 Mekân Tanıtımı e-postasıyla birlikte iletilecek güncel kurumsal tanıtım sunumu (PDF).',
    'Taslak — Dosya Bekleniyor'
)
ON CONFLICT (doc_key) DO NOTHING;

-- 10 TR/EN/EL Email Templates (Explicitly marked TASLAK until owner supplies final copy)
INSERT INTO public.venue_email_templates (
    code, name_tr, is_draft_content,
    subject_tr, body_tr, subject_en, body_en, subject_el, body_el,
    required_attachments, display_order
)
VALUES
('E01', 'İlk yanıt ve konsept bilgi talebi', true,
 '[TASLAK] Galata Rum Okulu — Mekân Talebiniz Hakkında ({{talep_no}})',
 '[TASLAK İÇERİK — GÖNDERMEDEN ÖNCE KONTROL EDİNİZ]\n\nSayın {{musteri_adi}},\n\nGalata Rum Okulu Vakfı - Kültür Merkezi''ne ilettiğiniz mekân kiralama talebiniz için teşekkür ederiz (Ref: {{talep_no}}).\n\nTalebinizi değerlendirebilmemiz için etkinliğinizin amacı, konsept özeti, organizatör/kurum bilgisi, öngörülen kurulum-etkinlik-söküm tarihleri ve teknik ihtiyaçlarınızı paylaşmanızı rica ederiz.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Regarding Your Venue Inquiry ({{talep_no}})',
 '[DRAFT CONTENT — REVIEW BEFORE SENDING]\n\nDear {{musteri_adi}},\n\nThank you for your venue inquiry to Galata Greek School Foundation - Cultural Center (Ref: {{talep_no}}).\n\nTo review your request, please share your event purpose, concept overview, organizer/client details, proposed setup-event-teardown dates, and technical requirements.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Σχετικά με το Αίτημά σας ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ — ΕΛΕΓΞΤΕ ΠΡΙΝ ΤΗΝ ΑΠΟΣΤΟΛΗ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΕυχαριστούμε για το αίτημά σας προς την Αστική Σχολή Γαλατά – Πολιτιστικό Κέντρο (Κωδ.: {{talep_no}}).\n\nΓια την αξιολόγηση του αιτήματός σας, παρακαλούμε μοιραστείτε τον σκοπό και το περιεχόμενο της εκδήλωσης, τον διοργανωτή, τις επιθυμητές ημερομηνίες και τις τεχνικές ανάγκες.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY[]::text[], 1),

('E02', 'Mekân tanıtımı', true,
 '[TASLAK] Galata Rum Okulu — Kurumsal Mekân Tanıtımı ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\n1910 tarihli 2. derece tescilli tarihi eser statüsündeki Galata Rum Okulu Kültür Merkezi mekân tanıtım sunumumuzu ekte bilginize sunarız.\n\nİlgilendiğiniz alanlar ({{secilen_katlar}}) hakkında sorularınız veya yerinde keşif talebiniz için bize her zaman dönüş yapabilirsiniz.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Venue Presentation ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nPlease find attached our venue presentation for the 1910 2nd-degree registered heritage building of Galata Greek School Cultural Center.\n\nPlease let us know if you have any questions regarding {{secilen_katlar}} or would like to arrange a site visit.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Παρουσίαση Χώρων ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΣας αποστέλλουμε συνημμένα την παρουσίαση των χώρων της Αστικής Σχολής Γαλατά – Πολιτιστικού Κέντρου.\n\nΠαραμένουμε στη διάθεσή σας για διευκρινίσεις σχετικά με {{secilen_katlar}} ή προγραμματισμό επίσκεψης.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY['corporate_marketing_deck'], 2),

('E03', 'Eksik bilgi talebi', true,
 '[TASLAK] Galata Rum Okulu — Ek Bilgi Talebi ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\n{{talep_no}} numaralı talebinizin değerlendirmesini tamamlayabilmemiz için aşağıdaki ek bilgilere ihtiyaç duymaktayız:\n- Kurulum, etkinlik ve söküm tarihleri\n- Öngörülen katılımcı sayısı ve akış\n- Ses/ışık, sahne ve catering planı\n\nDönüşünüzü bekler, iyi çalışmalar dileriz.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Additional Information Request ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nTo complete our review of inquiry {{talep_no}}, could you kindly share:\n- Setup, event, and teardown dates\n- Expected attendance and program flow\n- AV, staging, and catering requirements\n\nWe look forward to your reply.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Αίτημα Συμπληρωματικών Στοιχείων ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΓια να ολοκληρώσουμε την αξιολόγηση του αιτήματος {{talep_no}}, παρακαλούμε αποστείλετε:\n- Ημερομηνίες προετοιμασίας, εκδήλωσης και αποξήλωσης\n- Εκτιμώμενο αριθμό συμμετεχόντων\n- Τεχνικές απαιτήσεις και catering\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY[]::text[], 3),

('E04', 'Mekân ziyareti daveti', true,
 '[TASLAK] Galata Rum Okulu — Mekân Keşif Ziyareti Daveti ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\n{{etkinlik_adi}} etkinliğiniz kapsamında Kemeraltı Caddesi No:25, Karaköy adresindeki binamızda yerinde keşif ziyareti gerçekleştirmek üzere sizi ağırlamaktan memnuniyet duyarız.\n\nUygun olduğunuz gün ve saat aralığını paylaşmanızı rica ederiz.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Site Visit Invitation ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nWe would be pleased to welcome you for a site visit at Kemeraltı Caddesi No:25, Karaköy regarding {{etkinlik_adi}}.\n\nPlease share your preferred date and time slots.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Πρόσκληση Επίσκεψης Χώρου ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΘα χαρούμε να σας υποδεχθούμε για επίσκεψη χώρου στην οδό Kemeraltı αρ. 25, Καράκιοϊ, σχετικά με την εκδήλωση {{etkinlik_adi}}.\n\nΠαρακαλούμε ενημερώστε μας για τις διαθέσιμες ημέρες και ώρες σας.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY[]::text[], 4),

('E05', 'Fiyat teklifi', true,
 '[TASLAK] Galata Rum Okulu — Mekân Kiralama Fiyat Teklifi ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\n{{etkinlik_adi}} ({{tarih_araligi}}) etkinliğiniz için {{secilen_katlar}} alanlarına yönelik hazırlanan {{teklif_toplam_eur}} tutarındaki fiyat teklifimizi ekte bilginize sunarız.\n\nKiralama modelimize 1 gün kurulum ve 1 gün söküm dahildir; ilave kurulum/söküm günleri günlük bedelin %50''si olarak hesaplanır. Ödeme planı teklif kabulünde %50 ve etkinlik günü %50 şeklindedir.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Venue Hire Proposal ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nPlease find attached our venue hire proposal totaling {{teklif_toplam_eur}} for {{etkinlik_adi}} ({{tarih_araligi}}) covering {{secilen_katlar}}.\n\nOne setup day and one teardown day are included; additional setup/teardown days are priced at 50% of the daily space fee. Payment terms are 50% upon acceptance and 50% on the event day.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Οικονομική Προσφορά Χώρου ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΣας αποστέλλουμε συνημμένα την οικονομική προσφορά ύψους {{teklif_toplam_eur}} για την εκδήλωση {{etkinlik_adi}} ({{tarih_araligi}}) στους χώρους {{secilen_katlar}}.\n\nΣυμπεριλαμβάνεται 1 ημέρα προετοιμασίας και 1 ημέρα αποξήλωσης.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY['quote_pdf'], 5),

('E06', 'Teklif takip hatırlatması', true,
 '[TASLAK] Galata Rum Okulu — Teklifimiz Hakkında Hatırlatma ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\n{{etkinlik_adi}} ({{tarih_araligi}}) etkinliğiniz için ilettiğimiz teklifimiz hakkında güncel durumunuzu öğrenmek isteriz. Ek bir sorunuz veya revizyon talebiniz olursa memnuniyetle yardımcı oluruz.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Proposal Follow-Up ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nWe are following up regarding our venue proposal for {{etkinlik_adi}} ({{tarih_araligi}}). Please let us know if you have any questions or require adjustments.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Υπενθύμιση Προσφοράς ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΕπανερχόμαστε σχετικά με την προσφορά μας για την εκδήλωση {{etkinlik_adi}} ({{tarih_araligi}}). Παραμένουμε στη διάθεσή σας για οποιαδήποτε διευκρίνιση.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY[]::text[], 6),

('E07', 'Rezervasyon ve ödeme bilgisi', true,
 '[TASLAK] Galata Rum Okulu — Rezervasyon Teyidi ve Ödeme Bilgileri ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\n{{etkinlik_adi}} ({{tarih_araligi}}) etkinliğiniz için teklif onayınız tarafımıza ulaşmıştır. Kesin rezervasyonun tamamlanması için sözleşmenin imzalanması ve ilk %50 ödemenin gerçekleştirilmesi gerekmektedir.\n\nÖdeme ve sözleşme detayları ekte paylaşılmıştır.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Booking Confirmation & Payment Details ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nThank you for confirming your proposal for {{etkinlik_adi}} ({{tarih_araligi}}). To finalize your confirmed booking, please complete the contract signature and the initial 50% payment.\n\nPayment and contract details are enclosed.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Επιβεβαίωση Κράτησης & Πληρωμή ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΕυχαριστούμε για την αποδοχή της προσφοράς για {{etkinlik_adi}} ({{tarih_araligi}}). Για την οριστική επιβεβαίωση απαιτείται η υπογραφή της σύμβασης και η καταβολή της προκαταβολής 50%.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY['contract_draft'], 7),

('E08', 'Alternatif tarih önerisi', true,
 '[TASLAK] Galata Rum Okulu — Alternatif Tarih Önerisi ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\nTalep ettiğiniz tarihlerde binamızın takvimi dolu olduğu için {{etkinlik_adi}} etkinliğiniz adına aşağıdaki alternatif tarihleri önerebiliriz:\n- [Alternatif Tarih 1]\n- [Alternatif Tarih 2]\n\nUygunluğunuzu bildirmenizi rica ederiz.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Alternative Dates Suggestion ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nAs our calendar is unavailable on your initially requested dates, we would be happy to offer the following alternative dates for {{etkinlik_adi}}:\n- [Alternative Date 1]\n- [Alternative Date 2]\n\nPlease let us know which option suits you best.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Πρόταση Εναλλακτικών Ημερομηνιών ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΛόγω διαθεσιμότητας στις αρχικές ημερομηνίες, σας προτείνουμε τις εξής εναλλακτικές για {{etkinlik_adi}}:\n- [Εναλλακτική Ημερομηνία 1]\n- [Εναλλακτική Ημερομηνία 2]\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY[]::text[], 8),

('E09', 'Olumsuz yanıt', true,
 '[TASLAK] Galata Rum Okulu — Mekân Talebiniz Hakkında ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\nGalata Rum Okulu Vakfı - Kültür Merkezi''ne gösterdiğiniz ilgi ve {{talep_no}} numaralı başvurunuz için teşekkür ederiz.\n\nYapılan değerlendirme sonucunda, mevcut programımız ve mekân kullanım koşullarımız doğrultusunda bu talebinize olumlu yanıt veremediğimizi üzülerek bildirir, çalışmalarınızda başarılar dileriz.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Update on Your Venue Inquiry ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nThank you for your interest in Galata Greek School Foundation - Cultural Center and for your inquiry ({{talep_no}}).\n\nFollowing our review, we regret to inform you that we are unable to accommodate this request within our current program and venue usage guidelines. We wish you every success with your event.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Ενημέρωση για το Αίτημά σας ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΕυχαριστούμε για το ενδιαφέρον σας και το αίτημα {{talep_no}} προς την Αστική Σχολή Γαλατά.\n\nΔυστυχώς, δεν είναι δυνατή η φιλοξενία της συγκεκριμένης εκδήλωσης στο παρόν πρόγραμμα. Σας ευχόμαστε κάθε επιτυχία.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY[]::text[], 9),

('E10', 'Etkinlik öncesi bilgilendirme', true,
 '[TASLAK] Galata Rum Okulu — Etkinlik Öncesi Teknik ve Operasyonel Bilgilendirme ({{talep_no}})',
 '[TASLAK İÇERİK]\n\nSayın {{musteri_adi}},\n\n{{etkinlik_adi}} ({{tarih_araligi}}) etkinliğiniz öncesinde kurulum ve bina kurallarını hatırlatmak isteriz:\n- Yapımız 2. derece tescilli tarihi eserdir; duvar/zemin/tavan yüzeylerine çivi, vida veya yapıştırıcı uygulanamaz.\n- Kurulum ve söküm saatleri ile ekip listesinin önceden paylaşılmasını rica ederiz.\n- Kalan %50 bakiye ödemesi etkinlik günü gerçekleştirilmektedir.\n\nSaygılarımızla,\nGalata Rum Okulu Vakfı - Kültür Merkezi',
 '[DRAFT] Galata Greek School — Pre-Event Operational Briefing ({{talep_no}})',
 '[DRAFT CONTENT]\n\nDear {{musteri_adi}},\n\nAhead of {{etkinlik_adi}} ({{tarih_araligi}}), please note our heritage setup and operational reminders:\n- As a 2nd-degree registered historic monument, freestanding systems only; no nails, screws, or adhesives.\n- Please share crew lists and load-in schedules in advance.\n- The remaining 50% balance is due on the event day.\n\nKind regards,\nGalata Greek School Foundation - Cultural Center',
 '[ΠΡΟΣΧΕΔΙΟ] Αστική Σχολή Γαλατά — Ενημέρωση πριν την Εκδήλωση ({{talep_no}})',
 '[ΠΡΟΣΧΕΔΙΟ]\n\nΑξιότιμε/η {{musteri_adi}},\n\nΕνόψει της εκδήλωσης {{etkinlik_adi}} ({{tarih_araligi}}), υπενθυμίζουμε τους κανόνες προστασίας του ιστορικού κτιρίου Β΄ κατηγορίας (μόνο αυτοφερόμενες κατασκευές, χωρίς καρφιά/βίδες/κόλλες) και την αποστολή λίστας συνεργείων.\n\nΜε εκτίμηση,\nΑστική Σχολή Γαλατά – Πολιτιστικό Κέντρο',
 ARRAY[]::text[], 10)
ON CONFLICT (code) DO NOTHING;

COMMIT;
