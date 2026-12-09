-- ============================================================================
-- GALATA RUM OKULU — GATE 7 ROLLBACK (100% NON-DESTRUCTIVE / DATA-PRESERVING)
-- Rollback for: 20261209160000_auto_website_inquiry_to_venue_request.sql
-- ============================================================================
-- Safety Guarantee:
--   Drops ONLY the automatic website-inquiry trigger and its three helper
--   functions. NEVER drops tables, NEVER deletes `venue_inquiries`,
--   `venue_requests`, `venue_activity_logs`, quotes, payments, or files.
--   After rollback, new web inquiries simply wait in `venue_inquiries` for
--   manual import via Admin -> Kiralama Talepleri -> İşlem Dosyasına Aktar.
-- ============================================================================

BEGIN;

DROP TRIGGER IF EXISTS trg_venue_inquiries_auto_create_request ON public.venue_inquiries;
DROP FUNCTION IF EXISTS public.sync_venue_inquiry_to_request();
DROP FUNCTION IF EXISTS public.extract_unmapped_preferred_levels(text[]);
DROP FUNCTION IF EXISTS public.normalize_venue_preferred_levels(text[]);
DROP FUNCTION IF EXISTS public.next_istanbul_business_day(timestamptz);

COMMIT;
