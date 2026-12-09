export type VenueSpaceCode = 'L1' | 'L2' | 'L3' | 'ALL' | 'MEZZ';

export type VenueLocale = 'tr' | 'en' | 'el';

export type VenueRequestChannel = 'web_form' | 'email' | 'phone' | 'in_person' | 'historical_import';

export type VenueRequestStatus =
    | 'new'
    | 'waiting_info'
    | 'in_review'
    | 'concept_approved'
    | 'quote_preparing'
    | 'quote_sent'
    | 'awaiting_deposit'
    | 'confirmed'
    | 'completed'
    | 'rejected'
    | 'cancelled'
    | 'archived';

export type ConceptDecision = 'pending' | 'approved' | 'needs_info' | 'rejected';

export type ContractStatus = 'not_started' | 'draft_sent' | 'signed';

export type ServiceGroupKey = 'energy_tech' | 'extra_security' | 'cleaning' | 'other';

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'superseded';

export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'waived';

export type CalendarBlockCategory = 'setup' | 'event' | 'teardown' | 'foundation_event' | 'maintenance';

export type CalendarHoldStatus = 'option' | 'confirmed' | 'internal';

export type VenueFileCategory = 'concept' | 'quote' | 'contract' | 'technical' | 'payment_receipt' | 'other';

export type EmailTemplateCode =
    | 'E01' | 'E02' | 'E03' | 'E04' | 'E05'
    | 'E06' | 'E07' | 'E08' | 'E09' | 'E10';

export interface VenueSpace {
    id: string;
    code: VenueSpaceCode;
    name_tr: string;
    name_en: string;
    name_el: string;
    is_optional_addon: boolean;
    is_active: boolean;
    net_area_m2: number | null;
    gross_area_m2: number | null;
    area_verification_status: 'verified_cad' | 'partial_missing_pdf' | 'unverified';
    capacity_verification_status: 'verified_official' | 'unverified';
    support_areas_note: string | null;
    support_areas_confirmed: boolean;
    acoustic_warning_note: string | null;
    display_order: number;
    updated_at: string;
}

export interface VenueSpaceRate {
    id: string;
    space_code: VenueSpaceCode;
    daily_rate_eur: number | null;
    included_setup_days: number;
    included_teardown_days: number;
    extra_day_rate_pct: number;
    is_active: boolean;
    notes: string | null;
    updated_at: string;
}

export interface VenueServiceItem {
    id: string;
    service_group: ServiceGroupKey;
    name_tr: string;
    description_tr: string | null;
    unit_label: string;
    default_price_eur: number | null;
    is_active: boolean;
    display_order: number;
}

export interface ConceptChecklist {
    heritage_non_invasive?: boolean;
    spatial_logistics_ok?: boolean;
    cultural_mission_aligned?: boolean;
    noise_neighbor_ok?: boolean;
    program_no_conflict?: boolean;
}

export interface VenueRequest {
    id: string;
    reference_code: string;
    source_inquiry_id: string | null;
    is_historical_record: boolean;
    channel: VenueRequestChannel;
    locale: VenueLocale;
    status: VenueRequestStatus;

    customer_name: string;
    company_name: string | null;
    customer_email: string | null;
    customer_phone: string | null;
    raw_inquiry_text: string | null;

    next_action: string | null;
    follow_up_date: string | null;

    event_title: string | null;
    event_type: string | null;
    organizer_name: string | null;
    end_client_name: string | null;
    event_purpose: string | null;
    participant_profile: string | null;
    estimated_guests: number | null;
    guest_count_label: string | null;
    selected_space_codes: VenueSpaceCode[];
    setup_start_date: string | null;
    setup_end_date: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
    teardown_start_date: string | null;
    teardown_end_date: string | null;
    alternative_dates_note: string | null;
    technical_needs: string | null;
    catering_preference: string | null;

    concept_decision: ConceptDecision;
    concept_checklist: ConceptChecklist;
    concept_notes: string | null;
    concept_decided_at: string | null;
    concept_decided_by: string | null;

    contract_status: ContractStatus;
    contract_signed_at: string | null;
    option_expires_at: string | null;
    concurrent_use_checked: boolean;

    created_by: string | null;
    created_at: string;
    updated_at: string;
}

export interface VenueEmailTemplate {
    id: string;
    code: EmailTemplateCode;
    name_tr: string;
    is_draft_content: boolean;
    subject_tr: string;
    body_tr: string;
    subject_en: string;
    body_en: string;
    subject_el: string;
    body_el: string;
    required_attachments: string[];
    display_order: number;
    updated_at: string;
}

export interface VenueCorrespondence {
    id: string;
    request_id: string;
    direction: 'outbound' | 'inbound' | 'note';
    delivery_method: 'manual_gmail_copy_paste' | 'inbound_manual' | 'phone_note' | 'future_gmail_api';
    template_code: EmailTemplateCode | null;
    locale: VenueLocale;
    subject: string;
    body: string;
    attachments_note: string | null;
    external_message_id: string | null;
    confirmed_sent_at: string;
    quote_id?: string | null;
    attachment_file_id?: string | null;
    attachment_file_name?: string | null;
    attachment_sha256?: string | null;
    recorded_by: string | null;
    created_at: string;
}

export interface VenueQuoteItem {
    id: string;
    quote_id: string;
    item_type: 'space_event_days' | 'space_extra_days' | 'service';
    service_group: ServiceGroupKey | null;
    space_code: VenueSpaceCode | null;
    label: string;
    description: string | null;
    quantity: number;
    unit_price_eur: number;
    line_total_eur: number;
    display_order: number;
}

export interface QuotePdfSnapshot {
    document_standard_version: string;
    captured_at: string;
    locale: VenueLocale;
    file_name: string;
    is_draft: boolean;
    is_synthetic_test?: boolean;
    reference_code: string;
    version_no: number;
    quote_date: string;
    valid_until: string | null;
    customer_name: string;
    company_name: string | null;
    organizer_name: string | null;
    end_client_name: string | null;
    customer_email: string | null;
    customer_phone: string | null;
    event_title: string | null;
    event_type: string | null;
    event_purpose: string | null;
    selected_space_codes: VenueSpaceCode[];
    setup_start_date: string | null;
    setup_end_date: string | null;
    event_start_date: string | null;
    event_end_date: string | null;
    teardown_start_date: string | null;
    teardown_end_date: string | null;
    event_days: number;
    setup_days: number;
    teardown_days: number;
    included_setup_days: number;
    included_teardown_days: number;
    extra_day_rate_pct: number;
    uses_custom_rate: boolean;
    custom_rate_reason: string | null;
    space_subtotal_eur: number;
    extra_days_subtotal_eur: number;
    services_subtotal_eur: number;
    total_eur: number;
    commercial_terms_note: string | null;
    photo_public_path: string;
    items: Array<{
        item_type: VenueQuoteItem['item_type'];
        service_group: ServiceGroupKey | null;
        space_code: VenueSpaceCode | null;
        label: string;
        description: string | null;
        quantity: number;
        unit_price_eur: number;
        line_total_eur: number;
    }>;
}

export interface VenueQuote {
    id: string;
    request_id: string;
    version_no: number;
    status: QuoteStatus;
    is_draft_commercial_pdf: boolean;
    internal_currency: 'EUR';
    selected_space_codes: VenueSpaceCode[];
    event_days: number;
    setup_days: number;
    teardown_days: number;
    included_setup_days: number;
    included_teardown_days: number;
    extra_day_rate_pct: number;
    uses_custom_rate: boolean;
    custom_rate_reason: string | null;
    space_subtotal_eur: number;
    extra_days_subtotal_eur: number;
    services_subtotal_eur: number;
    total_eur: number;
    commercial_terms_note: string | null;
    valid_until?: string | null;
    pdf_locale?: VenueLocale | null;
    pdf_file_id?: string | null;
    pdf_file_name?: string | null;
    pdf_storage_path?: string | null;
    pdf_sha256?: string | null;
    html_snapshot_file_id?: string | null;
    html_snapshot_storage_path?: string | null;
    pdf_snapshot?: QuotePdfSnapshot | null;
    sent_at: string | null;
    accepted_at: string | null;
    locked_at: string | null;
    created_by: string | null;
    created_at: string;
    items: VenueQuoteItem[];
}

export interface VenuePayment {
    id: string;
    request_id: string;
    quote_id: string | null;
    installment_no: 1 | 2;
    label: string;
    percentage: number;
    planned_eur_amount: number | null;
    due_date: string | null;
    status: PaymentStatus;
    paid_amount_try: number | null;
    applied_fx_rate: number | null;
    paid_at: string | null;
    payment_note: string | null;
    receipt_file_id: string | null;
    recorded_by: string | null;
    created_at: string;
    updated_at: string;
}

export interface VenueCalendarBlock {
    id: string;
    request_id: string | null;
    space_code: VenueSpaceCode;
    block_category: CalendarBlockCategory;
    hold_status: CalendarHoldStatus;
    title: string;
    start_date: string;
    end_date: string;
    option_expires_at: string | null;
    notes: string | null;
    created_by: string | null;
    created_at: string;
}

export interface VenueFile {
    id: string;
    request_id: string;
    quote_id?: string | null;
    category: VenueFileCategory;
    doc_kind?: 'general' | 'quote_binary_pdf' | 'quote_html_snapshot';
    file_name: string;
    storage_bucket: 'venue-documents';
    storage_path: string;
    mime_type: string | null;
    size_bytes: number | null;
    file_sha256?: string | null;
    uploaded_by: string | null;
    created_at: string;
}

export interface VenueSharedDocument {
    id: string;
    doc_key: string;
    title_tr: string;
    description_tr: string | null;
    file_name: string | null;
    storage_bucket: 'venue-documents';
    storage_path: string | null;
    external_url: string | null;
    version_label: string;
    updated_by: string | null;
    updated_at: string;
}

export interface VenueActivityLog {
    id: string;
    request_id: string | null;
    action_type: string;
    summary_tr: string;
    metadata: Record<string, unknown>;
    actor_id: string | null;
    actor_email: string | null;
    created_at: string;
}

export interface WebVenueInquiryRecord {
    id: string;
    created_at: string;
    status: string;
    full_name: string;
    email: string;
    phone: string;
    company: string | null;
    event_type: string | null;
    guest_count: string | null;
    preferred_levels: string[];
    proposed_date: string | null;
    alternative_dates: string | null;
    tech_requirements: string[];
    message: string | null;
    locale: string;
}
