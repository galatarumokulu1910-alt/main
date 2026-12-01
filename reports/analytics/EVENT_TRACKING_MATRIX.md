# Galata Rum Okulu — GA4 Event Tracking Matrix

All events route through `trackEvent()` in `src/utils/analytics.ts`, automatically strip empty values, attach `page_path`, exclude `/admin` routes across TR/EN/EL, and send **zero PII**.

| Event Name | Category | Key Event? | Source File | Trigger Condition | Parameters (Non-PII) |
|---|---|---|---|---|---|
| `generate_lead` | Confirmed Conversion | **Yes** | `src/pages/ConciergePage/ConciergePage.tsx` | Confirmed inquiry form submit (`res.ok`) | `event_type`, `floor_level`, `page_lang`, `page_path` |
| `venue_inquiry_submit` | Confirmed Conversion | No (paired w/ `generate_lead`) | `src/pages/ConciergePage/ConciergePage.tsx` | Confirmed inquiry form submit (`res.ok`) | `event_type`, `floor_level`, `page_lang`, `page_path` |
| `venue_inquiry_step` | Funnel Step | No | `src/pages/ConciergePage/ConciergePage.tsx` | Multi-step inquiry wizard progression | `step_number`, `event_type`, `page_lang` |
| `venue_quick_inquiry_start` | High-Intent CTA | **Yes** | `src/pages/VenueHirePage/VenueHirePage.tsx` | Quick inquiry CTA submit to `/bize-ulasin` | `event_type`, `floor_level`, `page_lang` |
| `media_kit_download` | High-Intent MICE/Press | **Yes** | `src/pages/VenueHirePage/VenueHirePage.tsx` | Click on `/medya-kiti` Google Drive CTA | `link_url`, `placement`, `page_lang` |
| `venue_contact_click` | Direct Contact Intent | **Yes** | `VenueHirePage.tsx`, `ConciergePage.tsx`, `Footer.tsx` | Click on phone, email, Simone catering, or closing CTA | `contact_method`, `placement`, `page_lang` |
| `venue_floor_select` | Space Engagement | No | `VenueHirePage.tsx`, `FloorPlan.tsx` | Floor tab selection (Kat 1–3 / Tam Bina) | `floor_level`, `floor_name`, `source`, `page_lang` |
| `venue_gallery_view` | Space Engagement | No | `src/components/FloorPlan/FloorPlan.tsx` | Venue floor photo carousel navigation | `floor_level`, `photo_index`, `page_lang` |
| `venue_floorplan_view` | Space Engagement | No | `src/components/FloorPlan/FloorPlan.tsx` | Floor plan SVG inspection | `floor_level`, `floor_plan_url`, `page_lang` |
| `get_directions` | Visit Intent | **Yes** | `Footer.tsx`, `ConciergePage.tsx` | Click on Google Maps directions link | `placement`, `page_lang` |
| `newsletter_subscribe` | Confirmed Outcome | **Yes** | `src/components/Footer/Footer.tsx` | Confirmed new newsletter subscription (`res.ok && res.persisted`, excludes already-subscribed & errors) | `placement`, `page_lang` |
| `view_event` | Cultural Engagement | No | `src/pages/EventDetailPage/EventDetailPage.tsx` | Once per resolved event detail page load | `event_slug`, `event_category`, `page_lang` |
| `language_switch` | Multilingual UX | No | `src/components/Header/Header.tsx` | Switching between TR / EN / EL (desktop & mobile) | `from_lang`, `to_lang`, `placement`, `page_lang` |
| `social_click` | Outbound Social | No | `src/components/Footer/Footer.tsx` | Click on Facebook, X, Instagram, or YouTube icon | `social_network`, `placement`, `page_lang` |
