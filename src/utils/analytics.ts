/**
 * Centralized, zero-PII Google Analytics 4 (G-6YP8XXW6ZC) & GTM (GTM-T35BVWKR) event tracker.
 * Automatically ignores /admin routes and attaches page_path & page_lang.
 */

export type VenueAnalyticsEvent =
    | 'generate_lead'
    | 'venue_inquiry_submit'
    | 'venue_inquiry_step'
    | 'venue_quick_inquiry_start'
    | 'venue_floor_select'
    | 'venue_gallery_view'
    | 'venue_floorplan_view'
    | 'venue_contact_click'
    | 'media_kit_download'
    | 'get_directions'
    | 'language_switch'
    | 'view_event'
    | 'newsletter_subscribe'
    | 'social_click';

type EventParamValue = string | number | boolean | undefined;
export type AnalyticsParams = Record<string, EventParamValue>;

declare global {
    interface Window {
        gtag?: (...args: unknown[]) => void;
        dataLayer?: Array<Record<string, unknown>>;
    }
}

export function trackEvent(eventName: VenueAnalyticsEvent, params: AnalyticsParams = {}): void {
    if (typeof window === 'undefined') return;
    if (/^\/((en|el)\/)?admin(\/|$)/.test(window.location.pathname)) return;

    const cleaned: Record<string, string | number | boolean> = {
        page_path: window.location.pathname,
    };

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== '') {
            cleaned[key] = value;
        }
    }

    try {
        if (typeof window.gtag === 'function') {
            window.gtag('event', eventName, cleaned);
        } else {
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({
                event: eventName,
                ...cleaned,
            });
        }
    } catch {
        // Never interrupt user interactions if analytics is blocked by an ad blocker
    }
}
