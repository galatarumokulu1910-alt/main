-- ============================================================================
-- ROLLBACK SCRIPT: 20261209000000_venue_management_mvp.sql
-- WARNING — DESTRUCTIVE IF CUSTOMER DATA EXISTS POST-LAUNCH!
-- This script DROPS the 13 Venue Management tables and deletes all data stored
-- inside them (requests, quotes, payments, correspondences, calendar blocks).
-- Safe Recovery Protocol AFTER Production Traffic Begins:
--   1. DO NOT run DROP TABLE directly on a live database with customer records.
--   2. Instead, first disable the Venue Management sidebar tab in the frontend
--      (instant zero-data-loss rollback) AND take a full logical export/snapshot
--      of `public.venue_*` tables + `venue-documents` storage objects.
--   3. Only run this full schema DROP rollback on a clean pre-launch install
--      or an isolated test database.
-- Preserves 100% of existing CMS tables (`venue_inquiries`, `venue_events`,
-- `past_events`, `artifacts`, `admin_users`, etc.) and public `media` bucket.
-- ============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.accept_venue_quote_atomic(uuid, jsonb, text);
DROP FUNCTION IF EXISTS public.create_venue_quote_atomic(jsonb, jsonb);

DROP POLICY IF EXISTS "admin_read_venue_documents" ON storage.objects;
DROP POLICY IF EXISTS "admin_write_venue_documents" ON storage.objects;
DROP POLICY IF EXISTS "admin_delete_venue_documents" ON storage.objects;
-- Note: Remove objects in `venue-documents` manually before deleting bucket if non-empty.
DELETE FROM storage.buckets WHERE id = 'venue-documents';

DROP TABLE IF EXISTS public.venue_activity_logs CASCADE;
DROP TABLE IF EXISTS public.venue_shared_documents CASCADE;
DROP TABLE IF EXISTS public.venue_files CASCADE;
DROP TABLE IF EXISTS public.venue_calendar_blocks CASCADE;
DROP TABLE IF EXISTS public.venue_payments CASCADE;
DROP TABLE IF EXISTS public.venue_quote_items CASCADE;
DROP TABLE IF EXISTS public.venue_quotes CASCADE;
DROP TABLE IF EXISTS public.venue_correspondences CASCADE;
DROP TABLE IF EXISTS public.venue_email_templates CASCADE;
DROP TABLE IF EXISTS public.venue_requests CASCADE;
DROP TABLE IF EXISTS public.venue_service_catalog CASCADE;
DROP TABLE IF EXISTS public.venue_space_rates CASCADE;
DROP TABLE IF EXISTS public.venue_spaces CASCADE;

DROP FUNCTION IF EXISTS public.enforce_venue_calendar_no_overlap();
DROP FUNCTION IF EXISTS public.guard_venue_files_immutability();
DROP FUNCTION IF EXISTS public.guard_venue_confirmed_readiness();
DROP FUNCTION IF EXISTS public.guard_venue_quote_items_immutability();
DROP FUNCTION IF EXISTS public.guard_venue_quote_rules();
DROP FUNCTION IF EXISTS public.assign_venue_request_ref();
DROP SEQUENCE IF EXISTS public.venue_request_ref_seq;

COMMIT;
