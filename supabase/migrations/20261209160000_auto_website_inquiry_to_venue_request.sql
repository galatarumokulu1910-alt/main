-- ============================================================================
-- GALATA RUM OKULU — GATE 7: AUTOMATIC WEBSITE INQUIRY INTEGRATION
-- Migration: 20261209160000_auto_website_inquiry_to_venue_request.sql
-- Target Supabase Project: tvloakrlqazcadokliaf (GalataRum)
-- ============================================================================
-- Purpose:
--   Automatically creates a private `public.venue_requests` case file whenever
--   a public website venue inquiry is successfully inserted into
--   `public.venue_inquiries`.
--
-- Security & Data Integrity Invariants:
--   1. `anon` receives ZERO direct privileges (no INSERT/SELECT/UPDATE/DELETE)
--      on `public.venue_requests` or `public.venue_activity_logs`.
--   2. Existing FORCE RLS policies on `venue_inquiries`, `venue_requests`, and
--      `venue_activity_logs` are completely untouched.
--   3. `public.sync_venue_inquiry_to_request()` is a narrowly-scoped
--      SECURITY DEFINER trigger function with fixed `SET search_path = ''` and
--      `REVOKE ALL FROM PUBLIC, anon, authenticated`.
--   4. Idempotency: `ON CONFLICT (source_inquiry_id) DO NOTHING` paired with
--      existing UNIQUE constraint on `venue_requests(source_inquiry_id)` makes
--      duplicate case file creation impossible at the database layer.
--   5. Concurrency: `GRO-YYYY-NNNN` numbering relies on `public.venue_request_ref_seq`
--      via `trg_venue_requests_ref` (inherently atomic across concurrent inserts).
--   6. Failure safety: Runs in the same transaction as `venue_inquiries` INSERT.
--      If case creation fails, the transaction rolls back atomically so the
--      applicant never receives a false success confirmation and no silent data
--      divergence occurs.
--   7. Historical data safety: Existing `venue_inquiries` rows are NOT bulk-
--      imported by this migration.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Next Business Day Helper (Europe/Istanbul, Mon-Fri; no external calendar)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.next_istanbul_business_day(p_ts timestamptz)
RETURNS date
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
    v_local_date date;
    v_isodow     integer;
BEGIN
    v_local_date := (COALESCE(p_ts, now()) AT TIME ZONE 'Europe/Istanbul')::date;
    v_isodow := EXTRACT(ISODOW FROM v_local_date)::integer;

    IF v_isodow = 5 THEN
        -- Friday -> Monday (+3 days)
        RETURN v_local_date + 3;
    ELSIF v_isodow = 6 THEN
        -- Saturday -> Monday (+2 days)
        RETURN v_local_date + 2;
    ELSE
        -- Mon-Thu -> next day (+1); Sunday -> Monday (+1)
        RETURN v_local_date + 1;
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.next_istanbul_business_day(timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.next_istanbul_business_day(timestamptz) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Canonical & Legacy Space Normalizer + Unmapped Label Extractor (TR/EN/EL)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_venue_preferred_levels(p_levels text[])
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
    raw_item text;
    s        text;
    res      text[] := ARRAY[]::text[];
    mapped   text;
BEGIN
    IF p_levels IS NULL OR cardinality(p_levels) = 0 THEN
        RETURN res;
    END IF;

    FOREACH raw_item IN ARRAY p_levels LOOP
        -- Normalize whitespace, lowercase, and strip combining dot from Turkish uppercase 'İ'
        s := replace(lower(btrim(COALESCE(raw_item, ''))), 'i' || chr(775), 'i');
        IF s = '' THEN
            CONTINUE;
        END IF;

        mapped := NULL;

        IF s = 'all'
           OR s = 'level4'
           OR strpos(s, '1+2+3') > 0
           OR strpos(s, '1, 2 ve 3') > 0
           OR strpos(s, '1, 2 & 3') > 0
           OR strpos(s, 'tüm etkinlik') > 0
           OR strpos(s, 'tum etkinlik') > 0
           OR strpos(s, 'tüm bina') > 0
           OR strpos(s, 'tum bina') > 0
           OR strpos(s, 'all event') > 0
           OR strpos(s, 'buyout') > 0
           OR strpos(s, 'όλοι οι όροφοι') > 0
           OR strpos(s, 'ολόκληρο') > 0
           OR strpos(s, '1.060') > 0
           OR strpos(s, '1,060') > 0
        THEN
            mapped := 'ALL';
        ELSIF s = 'mezz'
           OR strpos(s, 'asma kat') > 0
           OR strpos(s, 'mezzanine') > 0
           OR strpos(s, 'ημιώροφος') > 0
        THEN
            mapped := 'MEZZ';
        ELSIF s = 'l1'
           OR s = 'level1'
           OR s LIKE 'kat 1%'
           OR s LIKE 'level 1%'
           OR s LIKE 'όροφος 1%'
           OR strpos(s, '1ος όροφος') > 0
           OR strpos(s, 'büyük salon') > 0
           OR strpos(s, 'buyuk salon') > 0
           OR strpos(s, 'grand hall') > 0
           OR strpos(s, 'grand multipurpose') > 0
           OR strpos(s, 'μεγάλη αίθουσα') > 0
           OR strpos(s, '227') > 0
        THEN
            mapped := 'L1';
        ELSIF s = 'l2'
           OR s = 'level2'
           OR s LIKE 'kat 2%'
           OR s LIKE 'level 2%'
           OR s LIKE 'όροφος 2%'
           OR strpos(s, '2ος όροφος') > 0
           OR strpos(s, '275') > 0
        THEN
            mapped := 'L2';
        ELSIF s = 'l3'
           OR s = 'level3'
           OR s LIKE 'kat 3%'
           OR s LIKE 'level 3%'
           OR s LIKE 'όροφος 3%'
           OR strpos(s, '3ος όροφος') > 0
           OR strpos(s, '458') > 0
        THEN
            mapped := 'L3';
        END IF;

        IF mapped IS NOT NULL AND NOT (mapped = ANY(res)) THEN
            res := array_append(res, mapped);
        END IF;
    END LOOP;

    RETURN res;
END;
$$;

REVOKE ALL ON FUNCTION public.normalize_venue_preferred_levels(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.normalize_venue_preferred_levels(text[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.extract_unmapped_preferred_levels(p_levels text[])
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
    raw_item text;
    cleaned  text;
    unmapped text[] := ARRAY[]::text[];
BEGIN
    IF p_levels IS NULL OR cardinality(p_levels) = 0 THEN
        RETURN unmapped;
    END IF;

    FOREACH raw_item IN ARRAY p_levels LOOP
        cleaned := btrim(COALESCE(raw_item, ''));
        IF cleaned = '' THEN
            CONTINUE;
        END IF;

        IF cardinality(public.normalize_venue_preferred_levels(ARRAY[cleaned])) = 0 THEN
            IF NOT (cleaned = ANY(unmapped)) THEN
                unmapped := array_append(unmapped, cleaned);
            END IF;
        END IF;
    END LOOP;

    RETURN unmapped;
END;
$$;

REVOKE ALL ON FUNCTION public.extract_unmapped_preferred_levels(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.extract_unmapped_preferred_levels(text[]) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. Automatic Trigger: public.venue_inquiries -> public.venue_requests
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_venue_inquiry_to_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_locale          text;
    v_space_codes     text[];
    v_unmapped_spaces text[];
    v_raw_text        text;
    v_event_title     text;
    v_tech_needs      text;
    v_follow_up_date  date;
    v_req_id          uuid;
    v_ref_code        text;
BEGIN
    -- Strict TR / EN / EL language preservation
    v_locale := CASE
        WHEN NEW.locale IN ('tr', 'en', 'el') THEN NEW.locale
        ELSE 'tr'
    END;

    -- Canonical + legacy space mapping, preserving any unmapped customer text
    v_space_codes := public.normalize_venue_preferred_levels(NEW.preferred_levels);
    v_unmapped_spaces := public.extract_unmapped_preferred_levels(NEW.preferred_levels);

    v_raw_text := NULLIF(btrim(COALESCE(NEW.message, '')), '');
    IF cardinality(v_unmapped_spaces) > 0 THEN
        v_raw_text := COALESCE(v_raw_text || E'\n\n', '')
            || '[Eşleştirilemeyen web formu alan tercihi: '
            || array_to_string(v_unmapped_spaces, ', ')
            || ']';
    END IF;
    IF v_raw_text IS NOT NULL THEN
        v_raw_text := left(v_raw_text, 20000);
    END IF;

    -- Event title derived only from provided fields (never guessed)
    IF NULLIF(btrim(COALESCE(NEW.event_type, '')), '') IS NOT NULL THEN
        v_event_title := left(
            btrim(NEW.event_type)
            || ' — '
            || COALESCE(NULLIF(btrim(COALESCE(NEW.company, '')), ''), btrim(NEW.full_name)),
            250
        );
    ELSE
        v_event_title := NULL;
    END IF;

    v_tech_needs := NULLIF(
        left(array_to_string(COALESCE(NEW.tech_requirements, ARRAY[]::text[]), ', '), 4000),
        ''
    );

    -- Next business day in Europe/Istanbul (Mon-Fri)
    v_follow_up_date := public.next_istanbul_business_day(COALESCE(NEW.created_at, now()));

    -- Idempotent insert into private commercial case file table
    INSERT INTO public.venue_requests (
        reference_code,
        source_inquiry_id,
        is_historical_record,
        channel,
        locale,
        status,
        customer_name,
        company_name,
        customer_email,
        customer_phone,
        raw_inquiry_text,
        next_action,
        follow_up_date,
        event_title,
        event_type,
        organizer_name,
        end_client_name,
        event_purpose,
        participant_profile,
        estimated_guests,
        guest_count_label,
        selected_space_codes,
        setup_start_date,
        setup_end_date,
        event_start_date,
        event_end_date,
        teardown_start_date,
        teardown_end_date,
        alternative_dates_note,
        technical_needs,
        catering_preference,
        concept_decision,
        concept_checklist,
        concept_notes,
        contract_status,
        concurrent_use_checked,
        created_by,
        created_at
    )
    VALUES (
        '',
        NEW.id,
        false,
        'web_form',
        v_locale,
        'new',
        btrim(NEW.full_name),
        NULLIF(btrim(COALESCE(NEW.company, '')), ''),
        lower(btrim(NEW.email)),
        btrim(NEW.phone),
        v_raw_text,
        'Talebi incele ve ilk yanıtı hazırla.',
        v_follow_up_date,
        v_event_title,
        NULLIF(btrim(COALESCE(NEW.event_type, '')), ''),
        NULLIF(btrim(COALESCE(NEW.company, '')), ''),
        NULL,
        CASE
            WHEN NULLIF(btrim(COALESCE(NEW.message, '')), '') IS NOT NULL
            THEN left(btrim(NEW.message), 4000)
            ELSE NULL
        END,
        NULL,
        NULL, -- Never treat applicant guest count range as verified capacity
        NULLIF(left(btrim(COALESCE(NEW.guest_count, '')), 120), ''),
        v_space_codes,
        NULL,
        NULL,
        NEW.proposed_date,
        NEW.proposed_date,
        NULL,
        NULL,
        NULLIF(left(btrim(COALESCE(NEW.alternative_dates, '')), 1000), ''),
        v_tech_needs,
        NULL,
        'pending',
        '{}'::jsonb,
        NULL,
        'not_started',
        false,
        NULL,
        COALESCE(NEW.created_at, now())
    )
    ON CONFLICT (source_inquiry_id) DO NOTHING
    RETURNING id, reference_code INTO v_req_id, v_ref_code;

    -- Append-only audit log entry when a new case file was created
    IF v_req_id IS NOT NULL THEN
        INSERT INTO public.venue_activity_logs (
            request_id,
            action_type,
            summary_tr,
            metadata,
            actor_id,
            actor_email,
            created_at
        )
        VALUES (
            v_req_id,
            'web_inquiry_auto_created',
            'Web sitesi kiralama formundan otomatik işlem dosyası oluşturuldu (' || v_ref_code || ').',
            jsonb_build_object(
                'source_inquiry_id', NEW.id,
                'locale', v_locale,
                'channel', 'web_form',
                'follow_up_date', v_follow_up_date,
                'mapped_spaces', to_jsonb(v_space_codes),
                'unmapped_spaces', to_jsonb(v_unmapped_spaces)
            ),
            NULL,
            'web_form_system',
            COALESCE(NEW.created_at, now())
        );
    END IF;

    RETURN NEW;
END;
$$;

-- Hardened privileges: not directly callable by PUBLIC, anon, or authenticated
REVOKE ALL ON FUNCTION public.sync_venue_inquiry_to_request() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_venue_inquiries_auto_create_request ON public.venue_inquiries;
CREATE TRIGGER trg_venue_inquiries_auto_create_request
    AFTER INSERT ON public.venue_inquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_venue_inquiry_to_request();

COMMIT;
