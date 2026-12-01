# Galata Rum Okulu — GA4 Implementation & Verification Status

- **Site:** `https://galatarumokulu.org` (TR `/`, EN `/en/*`, EL `/el/*`)
- **GA4 Account:** `Galata Rum Okulu` (`417940326`)
- **GA4 Property:** `galatarumokulu` (`properties/566542670`)
- **Web Data Stream:** `galatarum` (`16456378498`)
- **Measurement ID:** `G-6YP8XXW6ZC`
- **Tag Architecture:** Direct deferred `gtag.js` via `public/gtm-init.js` (empty `GTM-T35BVWKR` removed to eliminate 180 KiB unused JS & ~200 ms CPU overhead; `/admin`, `/en/admin`, `/el/admin` excluded).

## Status Matrix

| Area | Status | Evidence / Notes |
|---|---|---|
| **GA4 Tag (`G-6YP8XXW6ZC`)** | Live & Verified | `gtag/js?id=G-6YP8XXW6ZC` HTTP `200`, `g/collect` HTTP `204`, 0 console/CSP errors. |
| **Core Web Vitals Protection** | Verified | Desktop Perf `94` (`LCP 0.9–1.2s`, `TBT 0–20ms`), Mobile Perf `88` (`LCP 3.4s`, `TBT 30ms`). |
| **Site Custom Events (14)** | Implemented | 9 Venue Hire/MICE events live + 5 engagement events (`get_directions`, `language_switch`, `view_event`, `newsletter_subscribe`, `social_click`) wired in code. |
| **GA4 Key Events (6)** | Configured | 4 core MICE events verified (`_c=1` on live `g/collect`): `generate_lead`, `venue_quick_inquiry_start`, `media_kit_download`, `venue_contact_click` + 2 added (`newsletter_subscribe`, `get_directions`). |
| **Custom Dimensions (10)** | Configured | 5 core (`floor_level`, `event_type`, `contact_method`, `placement`, `page_lang`) + 5 engagement (`event_slug`, `event_category`, `from_lang`, `to_lang`, `social_network`). |
| **Agent Skills** | Installed | `.agents/skills/ga4-venue-analytics`, `google-analytics-admin-api-basics`, `google-analytics-data-api-basics`. |
| **Funnel Definitions & Runner** | Created | `analytics/ga4-funnels.json` (5 active funnels + 1 conditional archive template) and `scripts/run-ga4-funnels.mjs`. |
| **Native GA4 Explore Funnels (5)** | Created & Shared | All 5 visual Funnel Explorations created, applied, and shared in GA4 Explore (`galatarumokulu`): `GRO — MICE & Venue Hire Lead Funnel`, `GRO — Press & Media Kit Funnel`, `GRO — Direct Contact & Visit Intent`, `GRO — Cultural Heritage & Past Events Journey`, `GRO — Multilingual Engagement (TR / EN / EL)`. |
| **Google Analytics MCP / Data API Auth** | Verified Live | Official `analytics-mcp 1.1.0` permanently registered as `google-analytics` in `C:\Users\Alexi\.gemini\config\mcp_config.json` (read-only Viewer on `properties/566542670`). All 6 verification calls (`get_property_details`, `list_key_events`, `get_custom_dimensions_and_metrics`, `run_realtime_report`, `run_report`, `run_funnel_report` ×6) passed live. See `reports/analytics/GA4_FINAL_CLOSURE.md`. |
| **Historical Data Maturity** | Newly Tagged | Property began receiving live data on Dec 1, 2026; standard batch reports & funnel tables populate after 24–48 hours. |
| **Digital Archive Funnel** | Conditional | `/arsiv` is currently admin-gated (`ARCHIVE_PUBLIC_ENABLED = false`). Template stored in `analytics/ga4-funnels.json` for future activation. |
