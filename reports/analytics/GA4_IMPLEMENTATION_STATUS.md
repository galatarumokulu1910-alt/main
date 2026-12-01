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
| **Site Custom Events (14)** | Implemented & Live | 9 Venue Hire/MICE events + 5 engagement events (`get_directions`, `language_switch`, `view_event`, `newsletter_subscribe`, `social_click`) live on production (`c05feb8`). |
| **GA4 Key Events (6 Custom + `purchase`)** | Verified Live | 6 custom Key Events confirmed via MCP `list_key_events` (`7/7` total): `generate_lead`, `venue_quick_inquiry_start`, `media_kit_download`, `venue_contact_click`, `newsletter_subscribe`, `get_directions`. |
| **Custom Dimensions (10)** | Verified Live | 10 Event-scoped Custom Dimensions confirmed via MCP `get_custom_dimensions_and_metrics`: `floor_level`, `event_type`, `contact_method`, `placement`, `page_lang`, `event_slug`, `event_category`, `from_lang`, `to_lang`, `social_network`. |
| **Agent Skills** | Installed & Updated | `.agents/skills/ga4-venue-analytics` (permanent MCP operational playbook), `google-analytics-admin-api-basics`, `google-analytics-data-api-basics`. |
| **Funnel Definitions & Runner (6 Active)** | Verified Live | `analytics/ga4-funnels.json` (**6 active funnels** using `pageLocation` + 1 conditional archive template) and `scripts/run-ga4-funnels.mjs` verified across 7/28/90-day windows. |
| **Native GA4 Explore Funnels (6)** | Created, Audited & Shared | All **6** visual Funnel Explorations created, audited, and shared in GA4 Explore (`galatarumokulu`) and saved to Report Library: `GRO — MICE & Venue Hire Lead Funnel`, `GRO — Simplified Venue Lead Funnel`, `GRO — Press & Media Kit Funnel`, `GRO — Direct Contact & Visit Intent`, `GRO — Cultural Heritage & Past Events Journey`, `GRO — Multilingual Engagement (TR / EN / EL)`. |
| **Native GA4 Reports Collection** | Published Live | `Galata Rum Okulu` (ID `16457628911`, 3 topics, 10 reports) published to all in GA4 Reports navigation. |
| **Google Analytics MCP / Data API Auth** | Verified Live (Read-Only) | Official `analytics-mcp 1.1.0` permanently registered as `google-analytics` in `C:\Users\Alexi\.gemini\config\mcp_config.json` (read-only Viewer on `properties/566542670`). All verification calls (`get_property_details`, `list_key_events`, `get_custom_dimensions_and_metrics`, `run_realtime_report`, `run_report`, `run_funnel_report` ×6) passed live. See `reports/analytics/GA4_FINAL_CLOSURE.md`. |
| **Event Data Retention** | Updated & Verified | Updated from `2 months` to **`14 months`** (explicitly approved; User retention preserved at `14 months`, Reset on new user activity preserved as `ON`; verified persistent after reopen & reload). |
| **Consent Governance** | Documented Separately | **Analytics consent:** Direct `gtag.js` active without a separate CMP / Consent Mode banner yet (privacy settings unchanged). **Newsletter consent:** Separate explicit KVKK/Privacy checkbox enforced before persistence and `newsletter_subscribe`. |
| **Historical Data Maturity** | Newly Tagged | Property began receiving live data on Dec 1, 2026; standard batch reports & funnel tables populate after 24–48 hours. |
| **Digital Archive Funnel** | Conditional | `/arsiv` is currently admin-gated (`ARCHIVE_PUBLIC_ENABLED = false`). Template stored in `analytics/ga4-funnels.json` for future activation. |
