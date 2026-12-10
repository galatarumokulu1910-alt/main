import { supabase } from '../supabaseClient';
import {
    createDevSandboxSeed,
    DEFAULT_EMAIL_TEMPLATES,
    DEFAULT_RATES,
    DEFAULT_SHARED_DOCUMENTS,
    DEFAULT_SPACES,
    type DevSandboxState,
} from './defaults';
import {
    calculateEurQuote,
    computeNextIstanbulBusinessDay,
    DEFAULT_WEB_INQUIRY_NEXT_ACTION,
    extractUnmappedPreferredLevels,
    findCalendarHardConflicts,
    normalizePreferredLevelsToSpaceCodes,
    validateAndHashBinaryPdf,
    type QuoteCalculationInput,
} from './domain';
import { buildQuotePdfFileName } from './corporateBrandConfig';
import {
    buildCorporateQuoteHtml,
    createQuotePdfSnapshot,
    resolveQuoteSnapshot,
} from './quoteDocument';
import type {
    EmailTemplateCode,
    VenueActivityLog,
    VenueCalendarBlock,
    VenueCorrespondence,
    VenueEmailTemplate,
    VenueFile,
    VenueFileCategory,
    VenueLocale,
    VenuePayment,
    VenueQuote,
    VenueRequest,
    VenueServiceItem,
    VenueSharedDocument,
    VenueSpace,
    VenueSpaceCode,
    VenueSpaceRate,
    WebVenueInquiryRecord,
} from './types';

const SANDBOX_STORAGE_KEY = 'galata_vm_dev_sandbox_v1';

/**
 * Isolated DEV-only sandbox guard.
 * STRICTLY FALSE in production builds and on any non-localhost host.
 */
export function isLocalDevSandboxActive(): boolean {
    if (!import.meta.env.DEV) return false;
    if (typeof window === 'undefined') return false;
    const host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return false;
    return new URLSearchParams(window.location.search).get('vm_sandbox') === '1';
}

function loadSandbox(): DevSandboxState {
    if (!import.meta.env.DEV) {
        throw new Error('DEV sandbox is disabled in production.');
    }
    if (typeof window === 'undefined') return createDevSandboxSeed();
    try {
        const raw = window.sessionStorage.getItem(SANDBOX_STORAGE_KEY);
        if (raw) return JSON.parse(raw) as DevSandboxState;
    } catch {
        // ignore storage errors
    }
    const seed = createDevSandboxSeed();
    saveSandbox(seed);
    return seed;
}

function saveSandbox(state: DevSandboxState): void {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(state));
    } catch {
        // ignore
    }
}

export function resetDevSandbox(): void {
    if (!import.meta.env.DEV || !isLocalDevSandboxActive()) return;
    saveSandbox(createDevSandboxSeed());
}

function genId(prefix: string): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function getCurrentActor(): Promise<{ id: string | null; email: string | null }> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        return { id: 'sandbox-admin', email: 'sandbox@localhost' };
    }
    const { data } = await supabase.auth.getUser();
    return { id: data.user?.id ?? null, email: data.user?.email ?? null };
}

export interface VenueManagementBundle {
    mode: 'supabase' | 'dev_sandbox';
    schemaReady: boolean;
    schemaWarning?: string;
    spaces: VenueSpace[];
    rates: VenueSpaceRate[];
    services: VenueServiceItem[];
    templates: VenueEmailTemplate[];
    sharedDocuments: VenueSharedDocument[];
    requests: VenueRequest[];
    correspondences: VenueCorrespondence[];
    quotes: VenueQuote[];
    payments: VenuePayment[];
    calendarBlocks: VenueCalendarBlock[];
    files: VenueFile[];
    activityLogs: VenueActivityLog[];
    unimportedWebInquiries: WebVenueInquiryRecord[];
}

export async function fetchVenueManagementBundle(): Promise<VenueManagementBundle> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        return {
            mode: 'dev_sandbox',
            schemaReady: true,
            spaces: sb.spaces,
            rates: sb.rates,
            services: sb.services,
            templates: sb.templates,
            sharedDocuments: sb.sharedDocuments,
            requests: sb.requests,
            correspondences: sb.correspondences,
            quotes: sb.quotes,
            payments: sb.payments,
            calendarBlocks: sb.calendarBlocks,
            files: sb.files,
            activityLogs: sb.activityLogs,
            unimportedWebInquiries: [],
        };
    }

    const [
        spacesRes,
        ratesRes,
        servicesRes,
        templatesRes,
        sharedRes,
        requestsRes,
        corrRes,
        quotesRes,
        quoteItemsRes,
        paymentsRes,
        blocksRes,
        filesRes,
        logsRes,
        webInqRes,
    ] = await Promise.all([
        supabase.from('venue_spaces').select('*').order('display_order', { ascending: true }),
        supabase.from('venue_space_rates').select('*'),
        supabase.from('venue_service_catalog').select('*').order('display_order', { ascending: true }),
        supabase.from('venue_email_templates').select('*').order('display_order', { ascending: true }),
        supabase.from('venue_shared_documents').select('*'),
        supabase.from('venue_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('venue_correspondences').select('*').order('confirmed_sent_at', { ascending: false }),
        supabase.from('venue_quotes').select('*').order('version_no', { ascending: false }),
        supabase.from('venue_quote_items').select('*').order('display_order', { ascending: true }),
        supabase.from('venue_payments').select('*').order('installment_no', { ascending: true }),
        supabase.from('venue_calendar_blocks').select('*').order('start_date', { ascending: true }),
        supabase.from('venue_files').select('*').order('created_at', { ascending: false }),
        supabase.from('venue_activity_logs').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('venue_inquiries').select('*').order('created_at', { ascending: false }),
    ]);

    const missingTable =
        requestsRes.error?.code === 'PGRST205' ||
        requestsRes.error?.code === '42P01' ||
        Boolean(requestsRes.error?.message?.includes('venue_requests'));

    if (missingTable) {
        return {
            mode: 'supabase',
            schemaReady: false,
            schemaWarning:
                'Mekân Yönetimi veritabanı tabloları henüz canlı Supabase projesine (tvloakrlqazcadokliaf) uygulanmamıştır. Onay sonrası 20261209000000_venue_management_mvp.sql migration dosyası çalıştırılmalıdır.',
            spaces: DEFAULT_SPACES,
            rates: DEFAULT_RATES,
            services: [],
            templates: DEFAULT_EMAIL_TEMPLATES,
            sharedDocuments: DEFAULT_SHARED_DOCUMENTS,
            requests: [],
            correspondences: [],
            quotes: [],
            payments: [],
            calendarBlocks: [],
            files: [],
            activityLogs: [],
            unimportedWebInquiries: ((webInqRes.data || []) as WebVenueInquiryRecord[]).filter(
                (inq) => inq.status !== 'archived'
            ),
        };
    }

    const itemsByQuote = new Map<string, VenueQuote['items']>();
    for (const item of (quoteItemsRes.data || []) as VenueQuote['items']) {
        const list = itemsByQuote.get(item.quote_id) || [];
        list.push(item);
        itemsByQuote.set(item.quote_id, list);
    }

    const quotes: VenueQuote[] = ((quotesRes.data || []) as Omit<VenueQuote, 'items'>[]).map((q) => ({
        ...q,
        items: itemsByQuote.get(q.id) || [],
    }));

    const requests = (requestsRes.data || []) as VenueRequest[];
    const importedIds = new Set(requests.map((r) => r.source_inquiry_id).filter(Boolean));
    const unimportedWebInquiries = ((webInqRes.data || []) as WebVenueInquiryRecord[]).filter(
        (inq) => !importedIds.has(inq.id) && inq.status !== 'archived'
    );

    return {
        mode: 'supabase',
        schemaReady: true,
        spaces: (spacesRes.data?.length ? spacesRes.data : DEFAULT_SPACES) as VenueSpace[],
        rates: (ratesRes.data?.length ? ratesRes.data : DEFAULT_RATES) as VenueSpaceRate[],
        services: (servicesRes.data || []) as VenueServiceItem[],
        templates: (templatesRes.data?.length ? templatesRes.data : DEFAULT_EMAIL_TEMPLATES) as VenueEmailTemplate[],
        sharedDocuments: (sharedRes.data?.length ? sharedRes.data : DEFAULT_SHARED_DOCUMENTS) as VenueSharedDocument[],
        requests,
        correspondences: (corrRes.data || []) as VenueCorrespondence[],
        quotes,
        payments: (paymentsRes.data || []) as VenuePayment[],
        calendarBlocks: (blocksRes.data || []) as VenueCalendarBlock[],
        files: (filesRes.data || []) as VenueFile[],
        activityLogs: (logsRes.data || []) as VenueActivityLog[],
        unimportedWebInquiries,
    };
}

export async function logVenueActivity(
    requestId: string | null,
    actionType: string,
    summaryTr: string,
    metadata: Record<string, unknown> = {}
): Promise<void> {
    const actor = await getCurrentActor();
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        sb.activityLogs.unshift({
            id: genId('act'),
            request_id: requestId,
            action_type: actionType,
            summary_tr: summaryTr,
            metadata,
            actor_id: actor.id,
            actor_email: actor.email,
            created_at: new Date().toISOString(),
        });
        saveSandbox(sb);
        return;
    }
    await supabase.from('venue_activity_logs').insert([
        {
            request_id: requestId,
            action_type: actionType,
            summary_tr: summaryTr,
            metadata,
            actor_id: actor.id,
            actor_email: actor.email,
        },
    ]);
}

/**
 * Marks an unimported web `venue_inquiries` row as `archived` (e.g. test or verified duplicate)
 * so it leaves the active import banner without deleting any original inquiry data.
 */
export async function archiveWebInquiry(inquiryId: string): Promise<void> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        return;
    }
    const { error } = await supabase
        .from('venue_inquiries')
        .update({ status: 'archived' })
        .eq('id', inquiryId);
    if (error) {
        throw new Error(`Web başvurusu arşivlenemedi: ${error.message}`);
    }
}

/**
 * Idempotently imports web `venue_inquiries` into `venue_requests` (prevents duplicates via source_inquiry_id).
 */
export async function importWebInquiryToCaseFile(inq: WebVenueInquiryRecord): Promise<VenueRequest> {
    const actor = await getCurrentActor();
    const spaceCodes = normalizePreferredLevelsToSpaceCodes(inq.preferred_levels);
    const unmappedSpaces = extractUnmappedPreferredLevels(inq.preferred_levels);
    const locale: VenueLocale = inq.locale === 'en' || inq.locale === 'el' ? inq.locale : 'tr';

    const trimmedMessage = inq.message?.trim() || null;
    const rawTextParts = [trimmedMessage];
    if (unmappedSpaces.length > 0) {
        rawTextParts.push(`[Eşleştirilemeyen web formu alan tercihi: ${unmappedSpaces.join(', ')}]`);
    }
    const rawInquiryText = rawTextParts.filter(Boolean).join('\n\n').slice(0, 20000) || null;
    const derivedTitle = inq.event_type?.trim()
        ? `${inq.event_type.trim()} — ${inq.company?.trim() || inq.full_name.trim()}`.slice(0, 250)
        : null;

    const newRow = {
        source_inquiry_id: inq.id,
        is_historical_record: false,
        channel: 'web_form' as const,
        locale,
        status: 'new' as const,
        customer_name: inq.full_name.trim(),
        company_name: inq.company?.trim() || null,
        customer_email: inq.email.trim().toLowerCase(),
        customer_phone: inq.phone.trim(),
        raw_inquiry_text: rawInquiryText,
        next_action: DEFAULT_WEB_INQUIRY_NEXT_ACTION,
        follow_up_date: computeNextIstanbulBusinessDay(inq.created_at),
        event_title: derivedTitle,
        event_type: inq.event_type?.trim() || null,
        organizer_name: inq.company?.trim() || null,
        end_client_name: null,
        event_purpose: trimmedMessage ? trimmedMessage.slice(0, 4000) : null,
        participant_profile: null,
        estimated_guests: null,
        guest_count_label: inq.guest_count ? inq.guest_count.trim().slice(0, 120) : null,
        selected_space_codes: spaceCodes,
        setup_start_date: null,
        setup_end_date: null,
        event_start_date: inq.proposed_date || null,
        event_end_date: inq.proposed_date || null,
        teardown_start_date: null,
        teardown_end_date: null,
        alternative_dates_note: inq.alternative_dates ? inq.alternative_dates.trim().slice(0, 1000) : null,
        technical_needs: (inq.tech_requirements || []).join(', ').slice(0, 4000) || null,
        catering_preference: null,
        concept_decision: 'pending' as const,
        concept_checklist: {},
        concept_notes: null,
        concept_decided_at: null,
        concept_decided_by: null,
        contract_status: 'not_started' as const,
        contract_signed_at: null,
        option_expires_at: null,
        concurrent_use_checked: false,
        created_by: actor.id,
    };

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const existing = sb.requests.find((r) => r.source_inquiry_id === inq.id);
        if (existing) {
            throw new Error('MÜKERRER ENGEL: Bu web başvurusu için işlem dosyası zaten oluşturulmuş.');
        }
        const yr = new Date().getFullYear();
        const ref = `GRO-${yr}-${String(sb.seqCounter++).padStart(4, '0')}`;
        const created: VenueRequest = {
            id: genId('req'),
            reference_code: ref,
            ...newRow,
            created_at: inq.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
        };
        sb.requests.unshift(created);
        saveSandbox(sb);
        await logVenueActivity(created.id, 'web_inquiry_imported', `Web başvurusu işlem dosyasına aktarıldı (${ref}).`);
        return created;
    }

    const { data, error } = await supabase
        .from('venue_requests')
        .insert([{ ...newRow, reference_code: '' }])
        .select('*')
        .single();

    if (error) {
        if (error.code === '23505') {
            throw new Error('MÜKERRER ENGEL: Bu web başvurusu için işlem dosyası zaten oluşturulmuş.');
        }
        throw new Error(error.message);
    }

    const created = data as VenueRequest;
    await logVenueActivity(created.id, 'web_inquiry_imported', `Web başvurusu işlem dosyasına aktarıldı (${created.reference_code}).`);
    return created;
}

export interface CreateManualRequestInput {
    customer_name: string;
    company_name?: string;
    customer_email?: string;
    customer_phone?: string;
    channel: VenueRequest['channel'];
    locale: VenueRequest['locale'];
    raw_inquiry_text?: string;
    event_title?: string;
    is_historical_record?: boolean;
    event_start_date?: string;
    selected_space_codes?: VenueSpaceCode[];
    next_action?: string;
    follow_up_date?: string;
}

export async function createManualVenueRequest(input: CreateManualRequestInput): Promise<VenueRequest> {
    if (!input.customer_name || input.customer_name.trim().length < 2) {
        throw new Error('Müşteri adı en az 2 karakter olmalıdır.');
    }
    const actor = await getCurrentActor();
    const isHist = Boolean(input.is_historical_record);

    const row = {
        source_inquiry_id: null,
        is_historical_record: isHist,
        channel: isHist ? ('historical_import' as const) : input.channel,
        locale: input.locale,
        status: isHist ? ('completed' as const) : ('new' as const),
        customer_name: input.customer_name.trim(),
        company_name: input.company_name?.trim() || null,
        customer_email: input.customer_email?.trim().toLowerCase() || null,
        customer_phone: input.customer_phone?.trim() || null,
        raw_inquiry_text: input.raw_inquiry_text?.trim() || null,
        next_action: isHist ? null : input.next_action?.trim() || 'İlk yanıtı hazırla',
        follow_up_date: isHist ? null : input.follow_up_date || new Date().toISOString().slice(0, 10),
        event_title: input.event_title?.trim() || null,
        event_type: null,
        organizer_name: input.company_name?.trim() || null,
        end_client_name: null,
        event_purpose: null,
        participant_profile: null,
        estimated_guests: null,
        guest_count_label: null,
        selected_space_codes: input.selected_space_codes || [],
        setup_start_date: null,
        setup_end_date: null,
        event_start_date: input.event_start_date || null,
        event_end_date: input.event_start_date || null,
        teardown_start_date: null,
        teardown_end_date: null,
        alternative_dates_note: null,
        technical_needs: null,
        catering_preference: null,
        concept_decision: isHist ? ('approved' as const) : ('pending' as const),
        concept_checklist: {},
        concept_notes: null,
        concept_decided_at: isHist ? new Date().toISOString() : null,
        concept_decided_by: isHist ? actor.id : null,
        contract_status: isHist ? ('signed' as const) : ('not_started' as const),
        contract_signed_at: null,
        option_expires_at: null,
        concurrent_use_checked: false,
        created_by: actor.id,
    };

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const yr = isHist && input.event_start_date ? input.event_start_date.slice(0, 4) : String(new Date().getFullYear());
        const ref = `GRO-${yr}-${String(sb.seqCounter++).padStart(4, '0')}`;
        const created: VenueRequest = {
            id: genId('req'),
            reference_code: ref,
            ...row,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        };
        sb.requests.unshift(created);
        saveSandbox(sb);
        await logVenueActivity(
            created.id,
            isHist ? 'historical_created' : 'request_created',
            isHist ? `Geçmiş kiralama/teklif kaydı oluşturuldu (${ref}).` : `Yeni manuel talep oluşturuldu (${ref}).`
        );
        return created;
    }

    const { data, error } = await supabase
        .from('venue_requests')
        .insert([{ ...row, reference_code: '' }])
        .select('*')
        .single();
    if (error) throw new Error(error.message);

    const created = data as VenueRequest;
    await logVenueActivity(
        created.id,
        isHist ? 'historical_created' : 'request_created',
        isHist ? `Geçmiş kiralama kaydı oluşturuldu (${created.reference_code}).` : `Yeni manuel talep oluşturuldu (${created.reference_code}).`
    );
    return created;
}

export async function updateVenueRequest(
    id: string,
    patch: Partial<VenueRequest>,
    activitySummary?: string
): Promise<VenueRequest> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const idx = sb.requests.findIndex((r) => r.id === id);
        if (idx === -1) throw new Error('Talep bulunamadı.');
        sb.requests[idx] = { ...sb.requests[idx], ...patch, updated_at: new Date().toISOString() };
        saveSandbox(sb);
        if (activitySummary) {
            await logVenueActivity(id, 'request_updated', activitySummary);
        }
        return sb.requests[idx];
    }

    const { data, error } = await supabase
        .from('venue_requests')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();
    if (error) throw new Error(error.message);
    if (activitySummary) {
        await logVenueActivity(id, 'request_updated', activitySummary);
    }
    return data as VenueRequest;
}

export async function recordCorrespondence(input: {
    request_id: string;
    direction: VenueCorrespondence['direction'];
    delivery_method: VenueCorrespondence['delivery_method'];
    template_code: EmailTemplateCode | null;
    locale: VenueCorrespondence['locale'];
    subject: string;
    body: string;
    attachments_note?: string | null;
    quote_id?: string | null;
    attachment_file_id?: string | null;
    attachment_file_name?: string | null;
    attachment_sha256?: string | null;
}): Promise<VenueCorrespondence> {
    const actor = await getCurrentActor();
    const now = new Date().toISOString();
    const shaShort = input.attachment_sha256 ? ` (SHA-256: ${input.attachment_sha256.slice(0, 12)}…)` : '';
    const attachSummary = input.attachment_file_name ? ` · Ek: ${input.attachment_file_name}${shaShort}` : '';

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const row: VenueCorrespondence = {
            id: genId('cor'),
            request_id: input.request_id,
            direction: input.direction,
            delivery_method: input.delivery_method,
            template_code: input.template_code,
            locale: input.locale,
            subject: input.subject.trim(),
            body: input.body.trim(),
            attachments_note: input.attachments_note || null,
            quote_id: input.quote_id || null,
            attachment_file_id: input.attachment_file_id || null,
            attachment_file_name: input.attachment_file_name || null,
            attachment_sha256: input.attachment_sha256 || null,
            external_message_id: null,
            confirmed_sent_at: now,
            recorded_by: actor.id,
            created_at: now,
        };
        sb.correspondences.unshift(row);
        saveSandbox(sb);
        await logVenueActivity(
            input.request_id,
            input.direction === 'outbound' ? 'email_confirmed_sent' : 'inbound_logged',
            input.direction === 'outbound'
                ? `Gmail üzerinden manuel gönderildi olarak işaretlendi (${input.template_code || 'Serbest'} · ${input.locale.toUpperCase()}${attachSummary}): ${input.subject}`
                : `Gelen müşteri yazışması/notu kaydedildi: ${input.subject}`,
            {
                template_code: input.template_code,
                locale: input.locale,
                quote_id: input.quote_id || null,
                attachment_file_id: input.attachment_file_id || null,
                attachment_file_name: input.attachment_file_name || null,
                attachment_sha256: input.attachment_sha256 || null,
            }
        );
        return row;
    }

    const { data, error } = await supabase
        .from('venue_correspondences')
        .insert([
            {
                request_id: input.request_id,
                direction: input.direction,
                delivery_method: input.delivery_method,
                template_code: input.template_code,
                locale: input.locale,
                subject: input.subject.trim(),
                body: input.body.trim(),
                attachments_note: input.attachments_note || null,
                quote_id: input.quote_id || null,
                attachment_file_id: input.attachment_file_id || null,
                attachment_file_name: input.attachment_file_name || null,
                attachment_sha256: input.attachment_sha256 || null,
                confirmed_sent_at: now,
                recorded_by: actor.id,
            },
        ])
        .select('*')
        .single();
    if (error) throw new Error(error.message);

    await logVenueActivity(
        input.request_id,
        input.direction === 'outbound' ? 'email_confirmed_sent' : 'inbound_logged',
        input.direction === 'outbound'
            ? `Gmail üzerinden manuel gönderildi olarak işaretlendi (${input.template_code || 'Serbest'} · ${input.locale.toUpperCase()}${attachSummary}): ${input.subject}`
            : `Gelen müşteri yazışması/notu kaydedildi: ${input.subject}`,
        {
            template_code: input.template_code,
            locale: input.locale,
            quote_id: input.quote_id || null,
            attachment_file_id: input.attachment_file_id || null,
            attachment_file_name: input.attachment_file_name || null,
            attachment_sha256: input.attachment_sha256 || null,
        }
    );
    return data as VenueCorrespondence;
}

export async function createQuoteVersion(
    request: VenueRequest,
    calcInput: QuoteCalculationInput,
    commercialTermsNote: string | null,
    existingQuotesForRequest: VenueQuote[],
    options?: { validUntil?: string | null; pdfLocale?: VenueLocale }
): Promise<VenueQuote> {
    const calc = calculateEurQuote(calcInput);
    if (!calc.ok) throw new Error(calc.error || 'Teklif hesaplanamadı.');

    const actor = await getCurrentActor();
    const nextVersion = existingQuotesForRequest.reduce((max, q) => Math.max(max, q.version_no), 0) + 1;
    const pdfLocale: VenueLocale = options?.pdfLocale || request.locale || 'tr';
    const validUntil = options?.validUntil?.trim() || null;

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        for (const q of sb.quotes) {
            if (q.request_id === request.id && q.status === 'draft') {
                q.status = 'superseded';
            }
        }
        const qId = genId('q');
        const created: VenueQuote = {
            id: qId,
            request_id: request.id,
            version_no: nextVersion,
            status: 'draft',
            is_draft_commercial_pdf: true,
            internal_currency: 'EUR',
            selected_space_codes: calcInput.selectedSpaceCodes,
            event_days: calcInput.eventDays,
            setup_days: calcInput.setupDays,
            teardown_days: calcInput.teardownDays,
            included_setup_days: calc.includedSetupDays,
            included_teardown_days: calc.includedTeardownDays,
            extra_day_rate_pct: calc.extraDayRatePct,
            uses_custom_rate: calc.usesCustomRate,
            custom_rate_reason: calcInput.customRateReason?.trim() || null,
            space_subtotal_eur: calc.spaceSubtotalEur,
            extra_days_subtotal_eur: calc.extraDaysSubtotalEur,
            services_subtotal_eur: calc.servicesSubtotalEur,
            total_eur: calc.totalEur,
            commercial_terms_note: commercialTermsNote?.trim() || null,
            valid_until: validUntil,
            pdf_locale: pdfLocale,
            pdf_file_id: null,
            pdf_file_name: null,
            pdf_storage_path: null,
            pdf_snapshot: null,
            sent_at: null,
            accepted_at: null,
            locked_at: null,
            created_by: actor.id,
            created_at: new Date().toISOString(),
            items: calc.items.map((it) => ({ ...it, id: genId('qi'), quote_id: qId })),
        };
        sb.quotes.unshift(created);
        saveSandbox(sb);
        await logVenueActivity(
            request.id,
            'quote_created',
            `V${String(nextVersion).padStart(2, '0')} EUR teklif taslağı oluşturuldu (${calc.totalEur.toFixed(2)} EUR${calc.usesCustomRate ? ' — Özel Günlük Fiyat' : ''}).`
        );
        return created;
    }

    // Atomic single-transaction RPC (prevents half-written quotes if any line fails)
    const quotePayload = {
        request_id: request.id,
        version_no: nextVersion,
        is_draft_commercial_pdf: true,
        selected_space_codes: calcInput.selectedSpaceCodes,
        event_days: calcInput.eventDays,
        setup_days: calcInput.setupDays,
        teardown_days: calcInput.teardownDays,
        included_setup_days: calc.includedSetupDays,
        included_teardown_days: calc.includedTeardownDays,
        extra_day_rate_pct: calc.extraDayRatePct,
        uses_custom_rate: calc.usesCustomRate,
        custom_rate_reason: calcInput.customRateReason?.trim() || null,
        space_subtotal_eur: calc.spaceSubtotalEur,
        extra_days_subtotal_eur: calc.extraDaysSubtotalEur,
        services_subtotal_eur: calc.servicesSubtotalEur,
        total_eur: calc.totalEur,
        commercial_terms_note: commercialTermsNote?.trim() || null,
        valid_until: validUntil,
        pdf_locale: pdfLocale,
    };

    const { data: createdId, error: rpcErr } = await supabase.rpc('create_venue_quote_atomic', {
        p_quote: quotePayload,
        p_items: calc.items,
    });
    if (rpcErr) throw new Error(rpcErr.message);

    const [{ data: quoteRow, error: qErr }, { data: savedItems, error: iErr }] = await Promise.all([
        supabase.from('venue_quotes').select('*').eq('id', createdId).single(),
        supabase.from('venue_quote_items').select('*').eq('quote_id', createdId).order('display_order', { ascending: true }),
    ]);
    if (qErr) throw new Error(qErr.message);
    if (iErr) throw new Error(iErr.message);

    await logVenueActivity(
        request.id,
        'quote_created',
        `V${String(nextVersion).padStart(2, '0')} EUR teklif taslağı oluşturuldu (${calc.totalEur.toFixed(2)} EUR).`
    );

    return { ...(quoteRow as Omit<VenueQuote, 'items'>), items: (savedItems || []) as VenueQuote['items'] };
}

export async function updateQuoteStatus(
    request: VenueRequest,
    quote: VenueQuote,
    newStatus: 'sent' | 'accepted' | 'rejected'
): Promise<void> {
    if ((newStatus === 'sent' || newStatus === 'accepted') && !request.is_historical_record && request.concept_decision !== 'approved') {
        throw new Error('Konsept uygunluğu onaylanmadan nihai teklif gönderildi veya kabul edildi olarak işaretlenemez.');
    }

    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const frozenSnapshot =
        newStatus === 'sent' || newStatus === 'accepted'
            ? quote.pdf_snapshot ||
              createQuotePdfSnapshot(request, quote, quote.pdf_locale || request.locale || 'tr', {
                  isSyntheticTest: isLocalDevSandboxActive(),
              })
            : quote.pdf_snapshot || null;

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const target = sb.quotes.find((q) => q.id === quote.id);
        if (!target) throw new Error('Teklif bulunamadı.');
        target.status = newStatus;
        if (newStatus === 'sent') {
            target.sent_at = nowIso;
            target.locked_at = target.locked_at || nowIso;
            target.pdf_snapshot = frozenSnapshot;
            target.pdf_file_name = target.pdf_file_name || frozenSnapshot?.file_name || null;
        }
        if (newStatus === 'accepted') {
            target.accepted_at = todayIso;
            target.locked_at = target.locked_at || nowIso;
            target.pdf_snapshot = frozenSnapshot;
            target.pdf_file_name = target.pdf_file_name || frozenSnapshot?.file_name || null;
            // Idempotent 50% + 50% payment plan generation (prevents duplicates on repeat calls)
            const hasPayments = sb.payments.some((p) => p.request_id === request.id && p.status !== 'waived');
            if (!hasPayments) {
                const half = Number((quote.total_eur / 2).toFixed(2));
                sb.payments.push(
                    {
                        id: genId('pay'),
                        request_id: request.id,
                        quote_id: quote.id,
                        installment_no: 1,
                        label: '1. Ödeme (%50 — Teklif Kabul Günü)',
                        percentage: 50,
                        planned_eur_amount: half,
                        due_date: todayIso,
                        status: 'pending',
                        paid_amount_try: null,
                        applied_fx_rate: null,
                        paid_at: null,
                        payment_note: null,
                        receipt_file_id: null,
                        recorded_by: null,
                        created_at: nowIso,
                        updated_at: nowIso,
                    },
                    {
                        id: genId('pay'),
                        request_id: request.id,
                        quote_id: quote.id,
                        installment_no: 2,
                        label: '2. Ödeme (%50 — Etkinlik Günü)',
                        percentage: 50,
                        planned_eur_amount: Number((quote.total_eur - half).toFixed(2)),
                        due_date: request.event_start_date || null,
                        status: 'pending',
                        paid_amount_try: null,
                        applied_fx_rate: null,
                        paid_at: null,
                        payment_note: null,
                        receipt_file_id: null,
                        recorded_by: null,
                        created_at: nowIso,
                        updated_at: nowIso,
                    }
                );
            }
        }
        saveSandbox(sb);
        await logVenueActivity(
            request.id,
            `quote_${newStatus}`,
            `V${String(quote.version_no).padStart(2, '0')} teklif durumu "${newStatus === 'sent' ? 'Gönderildi (Snapshot Donduruldu)' : newStatus === 'accepted' ? 'Kabul Edildi (%50+%50 ödeme planı oluşturuldu)' : 'Reddedildi'}" olarak güncellendi.`
        );
        return;
    }

    if (newStatus === 'accepted') {
        // Atomic + idempotent DB RPC: locks quote, freezes snapshot, updates request, creates 50%+50% payments once
        const { error: rpcErr } = await supabase.rpc('accept_venue_quote_atomic', {
            p_quote_id: quote.id,
            p_pdf_snapshot: frozenSnapshot,
            p_pdf_file_name: quote.pdf_file_name || frozenSnapshot?.file_name || null,
        });
        if (rpcErr) throw new Error(rpcErr.message);
        await logVenueActivity(
            request.id,
            'quote_accepted',
            `V${String(quote.version_no).padStart(2, '0')} teklif kabul edildi (%50+%50 ödeme planı atomik olarak oluşturuldu).`
        );
        return;
    }

    const patch: Record<string, unknown> = { status: newStatus };
    if (newStatus === 'sent') {
        patch.sent_at = nowIso;
        patch.locked_at = quote.locked_at || nowIso;
        patch.pdf_snapshot = frozenSnapshot;
        patch.pdf_file_name = quote.pdf_file_name || frozenSnapshot?.file_name || null;
    }

    const { error } = await supabase.from('venue_quotes').update(patch).eq('id', quote.id);
    if (error) throw new Error(error.message);

    await logVenueActivity(
        request.id,
        `quote_${newStatus}`,
        `V${String(quote.version_no).padStart(2, '0')} teklif durumu güncellendi (${newStatus}).`
    );
}

/**
 * Uploads a genuine binary PDF (`application/pdf` + `%PDF-` header validated + SHA-256 hashed)
 * into private `venue-documents` storage and immutably binds it to a specific quote version.
 * Strictly blocks overwriting an existing binary PDF on locked/sent quotes.
 */
export async function uploadQuoteBinaryPdf(
    request: VenueRequest,
    quote: VenueQuote,
    file: File,
    locale: VenueLocale
): Promise<{ file: VenueFile; fileName: string; sha256: string }> {
    if (quote.request_id !== request.id) {
        throw new Error('GÜVENLİK ENGELİ: Seçilen teklif bu talep dosyasına ait değildir.');
    }
    if ((quote.locked_at || quote.status !== 'draft') && (quote.pdf_file_id || quote.pdf_sha256)) {
        throw new Error(
            'DEĞİŞMEZ PDF ENGELİ: Gönderilmiş/kilitli bu teklif versiyonuna ait binary PDF zaten arşivlenmiştir; üzerine yazılamaz. Revizyon için yeni versiyon (V02/V03) oluşturun.'
        );
    }

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const validation = await validateAndHashBinaryPdf(bytes, file.type, file.name);
    if (!validation.ok || !validation.sha256) {
        throw new Error(validation.error || 'PDF doğrulaması başarısız oldu.');
    }

    const standardFileName = buildQuotePdfFileName(
        request.reference_code,
        request.company_name || request.customer_name,
        quote.version_no,
        locale
    );
    const snapshot = resolveQuoteSnapshot(request, quote, locale, {
        isSyntheticTest: import.meta.env.DEV && isLocalDevSandboxActive(),
    });
    const actor = await getCurrentActor();
    const verFolder = `V${String(quote.version_no).padStart(2, '0')}`;
    const storagePath = `requests/${request.id}/quote/${verFolder}/${Date.now()}_${standardFileName}`;

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const fileId = genId('file');
        const createdFile: VenueFile = {
            id: fileId,
            request_id: request.id,
            quote_id: quote.id,
            category: 'quote',
            doc_kind: 'quote_binary_pdf',
            file_name: standardFileName,
            storage_bucket: 'venue-documents',
            storage_path: storagePath,
            mime_type: 'application/pdf',
            size_bytes: bytes.byteLength,
            file_sha256: validation.sha256,
            uploaded_by: actor.id,
            created_at: new Date().toISOString(),
        };
        sb.files.unshift(createdFile);
        const q = sb.quotes.find((item) => item.id === quote.id);
        if (q) {
            q.pdf_file_id = fileId;
            q.pdf_file_name = standardFileName;
            q.pdf_storage_path = storagePath;
            q.pdf_sha256 = validation.sha256;
            q.pdf_locale = locale;
            q.pdf_snapshot = q.pdf_snapshot || snapshot;
        }
        saveSandbox(sb);
        await logVenueActivity(
            request.id,
            'quote_binary_pdf_uploaded',
            `Gerçek binary PDF (${standardFileName}, ${verFolder}, SHA-256: ${validation.sha256.slice(0, 12)}…) arşive yüklendi.`,
            { quote_id: quote.id, file_id: fileId, sha256: validation.sha256, mime_type: 'application/pdf' }
        );
        return { file: createdFile, fileName: standardFileName, sha256: validation.sha256 };
    }

    const { error: upErr } = await supabase.storage
        .from('venue-documents')
        .upload(storagePath, file, { upsert: false, contentType: 'application/pdf' });
    if (upErr) throw new Error(upErr.message);

    const { data: fileRow, error: metaErr } = await supabase
        .from('venue_files')
        .insert([
            {
                request_id: request.id,
                quote_id: quote.id,
                category: 'quote',
                doc_kind: 'quote_binary_pdf',
                file_name: standardFileName,
                storage_bucket: 'venue-documents',
                storage_path: storagePath,
                mime_type: 'application/pdf',
                size_bytes: bytes.byteLength,
                file_sha256: validation.sha256,
                uploaded_by: actor.id,
            },
        ])
        .select('*')
        .single();
    if (metaErr) throw new Error(metaErr.message);

    const { error: qUpdErr } = await supabase
        .from('venue_quotes')
        .update({
            pdf_file_id: fileRow.id,
            pdf_file_name: standardFileName,
            pdf_storage_path: storagePath,
            pdf_sha256: validation.sha256,
            pdf_locale: locale,
            pdf_snapshot: quote.pdf_snapshot || snapshot,
        })
        .eq('id', quote.id);
    if (qUpdErr) throw new Error(qUpdErr.message);

    await logVenueActivity(
        request.id,
        'quote_binary_pdf_uploaded',
        `Gerçek binary PDF (${standardFileName}, ${verFolder}, SHA-256: ${validation.sha256.slice(0, 12)}…) özel depolama alanına yüklendi.`,
        { quote_id: quote.id, file_id: fileRow.id, sha256: validation.sha256, mime_type: 'application/pdf' }
    );

    return { file: fileRow as VenueFile, fileName: standardFileName, sha256: validation.sha256 };
}

/**
 * Saves an auxiliary `.html` preview snapshot (explicitly separated from true binary `.pdf` archive).
 */
export async function saveQuoteHtmlSnapshotToCaseFile(
    request: VenueRequest,
    quote: VenueQuote,
    locale: VenueLocale
): Promise<{ file: VenueFile; fileName: string; snapshotHtml: string }> {
    const snapshot = resolveQuoteSnapshot(request, quote, locale, {
        isSyntheticTest: import.meta.env.DEV && isLocalDevSandboxActive(),
    });
    const snapshotHtml = buildCorporateQuoteHtml(snapshot, {
        hideScreenToolbar: false,
    });
    const htmlFileName = snapshot.file_name.replace(/\.pdf$/i, '_Onizleme.html');
    const actor = await getCurrentActor();
    const storagePath = `requests/${request.id}/quote/html/${Date.now()}_${htmlFileName}`;

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const fileId = genId('file');
        const createdFile: VenueFile = {
            id: fileId,
            request_id: request.id,
            quote_id: quote.id,
            category: 'quote',
            doc_kind: 'quote_html_snapshot',
            file_name: htmlFileName,
            storage_bucket: 'venue-documents',
            storage_path: storagePath,
            mime_type: 'text/html;charset=utf-8',
            size_bytes: new Blob([snapshotHtml]).size,
            file_sha256: null,
            uploaded_by: actor.id,
            created_at: new Date().toISOString(),
        };
        sb.files.unshift(createdFile);
        const q = sb.quotes.find((item) => item.id === quote.id);
        if (q) {
            q.html_snapshot_file_id = fileId;
            q.html_snapshot_storage_path = storagePath;
            q.pdf_locale = snapshot.locale;
            q.pdf_snapshot = q.pdf_snapshot || snapshot;
        }
        saveSandbox(sb);
        await logVenueActivity(
            request.id,
            'quote_html_snapshot_saved',
            `HTML önizleme kopyası kaydedildi (${htmlFileName} — V${String(quote.version_no).padStart(2, '0')}).`
        );
        return { file: createdFile, fileName: htmlFileName, snapshotHtml };
    }

    const blob = new Blob([snapshotHtml], { type: 'text/html;charset=utf-8' });
    const { error: upErr } = await supabase.storage
        .from('venue-documents')
        .upload(storagePath, blob, { upsert: false, contentType: 'text/html;charset=utf-8' });
    if (upErr) throw new Error(upErr.message);

    const { data: fileRow, error: metaErr } = await supabase
        .from('venue_files')
        .insert([
            {
                request_id: request.id,
                quote_id: quote.id,
                category: 'quote',
                doc_kind: 'quote_html_snapshot',
                file_name: htmlFileName,
                storage_bucket: 'venue-documents',
                storage_path: storagePath,
                mime_type: 'text/html;charset=utf-8',
                size_bytes: blob.size,
                uploaded_by: actor.id,
            },
        ])
        .select('*')
        .single();
    if (metaErr) throw new Error(metaErr.message);

    const { error: qUpdErr } = await supabase
        .from('venue_quotes')
        .update({
            html_snapshot_file_id: fileRow.id,
            html_snapshot_storage_path: storagePath,
            pdf_locale: snapshot.locale,
            pdf_snapshot: quote.pdf_snapshot || snapshot,
        })
        .eq('id', quote.id);
    if (qUpdErr) throw new Error(qUpdErr.message);

    await logVenueActivity(
        request.id,
        'quote_html_snapshot_saved',
        `HTML önizleme kopyası kaydedildi (${htmlFileName} — V${String(quote.version_no).padStart(2, '0')}).`
    );

    return { file: fileRow as VenueFile, fileName: htmlFileName, snapshotHtml };
}

/**
 * Records manual TL payment WITHOUT automatic FX debt closing.
 */
export async function recordManualTryPayment(
    paymentId: string,
    requestId: string,
    payload: {
        status: VenuePayment['status'];
        paid_amount_try: number | null;
        applied_fx_rate: number | null;
        paid_at: string | null;
        payment_note: string | null;
    }
): Promise<void> {
    const actor = await getCurrentActor();
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const target = sb.payments.find((p) => p.id === paymentId);
        if (!target) throw new Error('Ödeme kaydı bulunamadı.');
        Object.assign(target, payload, { recorded_by: actor.id, updated_at: new Date().toISOString() });
        saveSandbox(sb);
        await logVenueActivity(
            requestId,
            'payment_recorded',
            `Manuel TL tahsilat güncellendi: ${payload.paid_amount_try ? `${payload.paid_amount_try.toLocaleString('tr-TR')} TL` : '—'} (${payload.status}).`
        );
        return;
    }

    const { error } = await supabase
        .from('venue_payments')
        .update({ ...payload, recorded_by: actor.id, updated_at: new Date().toISOString() })
        .eq('id', paymentId);
    if (error) throw new Error(error.message);

    await logVenueActivity(
        requestId,
        'payment_recorded',
        `Manuel TL tahsilat güncellendi: ${payload.paid_amount_try ? `${payload.paid_amount_try.toLocaleString('tr-TR')} TL` : '—'} (${payload.status}).`
    );
}

export async function upsertCalendarBlock(
    block: Omit<VenueCalendarBlock, 'id' | 'created_by' | 'created_at'>,
    existingBlocks: VenueCalendarBlock[]
): Promise<VenueCalendarBlock> {
    if (block.end_date < block.start_date) {
        throw new Error('Bitiş tarihi başlangıç tarihinden önce olamaz.');
    }
    if (block.hold_status === 'confirmed' || block.hold_status === 'internal') {
        const conflicts = findCalendarHardConflicts(block, existingBlocks);
        if (conflicts.length > 0) {
            throw new Error(
                `TAKVİM ÇAKIŞMASI: "${conflicts[0].title}" (${conflicts[0].space_code}, ${conflicts[0].start_date} – ${conflicts[0].end_date}) ile tarih çakışması var.`
            );
        }
    }

    const actor = await getCurrentActor();
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const created: VenueCalendarBlock = {
            ...block,
            id: genId('blk'),
            created_by: actor.id,
            created_at: new Date().toISOString(),
        };
        sb.calendarBlocks.push(created);
        saveSandbox(sb);
        await logVenueActivity(
            block.request_id,
            'calendar_block_added',
            `Takvime blok eklendi: ${block.title} (${block.space_code}, ${block.start_date}–${block.end_date}).`
        );
        return created;
    }

    const { data, error } = await supabase
        .from('venue_calendar_blocks')
        .insert([{ ...block, created_by: actor.id }])
        .select('*')
        .single();
    if (error) throw new Error(error.message);

    await logVenueActivity(
        block.request_id,
        'calendar_block_added',
        `Takvime blok eklendi: ${block.title} (${block.space_code}, ${block.start_date}–${block.end_date}).`
    );
    return data as VenueCalendarBlock;
}

export async function deleteCalendarBlock(blockId: string, requestId: string | null): Promise<void> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        sb.calendarBlocks = sb.calendarBlocks.filter((b) => b.id !== blockId);
        saveSandbox(sb);
        await logVenueActivity(requestId, 'calendar_block_deleted', 'Takvim bloğu kaldırıldı.');
        return;
    }
    const { error } = await supabase.from('venue_calendar_blocks').delete().eq('id', blockId);
    if (error) throw new Error(error.message);
    await logVenueActivity(requestId, 'calendar_block_deleted', 'Takvim bloğu kaldırıldı.');
}

export async function uploadPrivateVenueFile(
    requestId: string,
    category: VenueFileCategory,
    file: File
): Promise<VenueFile> {
    if (file.size > 25 * 1024 * 1024) {
        throw new Error('Dosya boyutu en fazla 25 MB olabilir.');
    }
    const actor = await getCurrentActor();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `requests/${requestId}/${category}/${Date.now()}_${safeName}`;

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const created: VenueFile = {
            id: genId('file'),
            request_id: requestId,
            category,
            file_name: file.name,
            storage_bucket: 'venue-documents',
            storage_path: storagePath,
            mime_type: file.type || 'application/octet-stream',
            size_bytes: file.size,
            uploaded_by: actor.id,
            created_at: new Date().toISOString(),
        };
        sb.files.unshift(created);
        saveSandbox(sb);
        await logVenueActivity(requestId, 'file_uploaded', `Özel belge yüklendi (${category}): ${file.name}`);
        return created;
    }

    const { error: upErr } = await supabase.storage
        .from('venue-documents')
        .upload(storagePath, file, { upsert: false, contentType: file.type || 'application/octet-stream' });
    if (upErr) throw new Error(upErr.message);

    const { data, error: metaErr } = await supabase
        .from('venue_files')
        .insert([
            {
                request_id: requestId,
                category,
                file_name: file.name,
                storage_bucket: 'venue-documents',
                storage_path: storagePath,
                mime_type: file.type || 'application/octet-stream',
                size_bytes: file.size,
                uploaded_by: actor.id,
            },
        ])
        .select('*')
        .single();
    if (metaErr) throw new Error(metaErr.message);

    await logVenueActivity(requestId, 'file_uploaded', `Özel belge yüklendi (${category}): ${file.name}`);
    return data as VenueFile;
}

export async function getPrivateDocumentSignedUrl(storagePath: string): Promise<string | null> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        return null;
    }
    const { data, error } = await supabase.storage.from('venue-documents').createSignedUrl(storagePath, 300);
    if (error) throw new Error(error.message);
    return data.signedUrl;
}

export async function saveSpaceSettings(space: VenueSpace, rate: VenueSpaceRate): Promise<void> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const sIdx = sb.spaces.findIndex((s) => s.code === space.code);
        if (sIdx >= 0) sb.spaces[sIdx] = { ...space, updated_at: new Date().toISOString() };
        const rIdx = sb.rates.findIndex((r) => r.space_code === rate.space_code);
        if (rIdx >= 0) sb.rates[rIdx] = { ...rate, updated_at: new Date().toISOString() };
        saveSandbox(sb);
        return;
    }

    const { error: sErr } = await supabase
        .from('venue_spaces')
        .update({
            support_areas_note: space.support_areas_note,
            support_areas_confirmed: space.support_areas_confirmed,
            is_optional_addon: space.is_optional_addon,
            is_active: space.is_active,
            updated_at: new Date().toISOString(),
        })
        .eq('code', space.code);
    if (sErr) throw new Error(sErr.message);

    const { error: rErr } = await supabase
        .from('venue_space_rates')
        .upsert(
            [
                {
                    space_code: rate.space_code,
                    daily_rate_eur: rate.daily_rate_eur,
                    included_setup_days: rate.included_setup_days,
                    included_teardown_days: rate.included_teardown_days,
                    extra_day_rate_pct: rate.extra_day_rate_pct,
                    notes: rate.notes,
                    updated_at: new Date().toISOString(),
                },
            ],
            { onConflict: 'space_code' }
        );
    if (rErr) throw new Error(rErr.message);
}

export async function saveEmailTemplate(tpl: VenueEmailTemplate): Promise<void> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const idx = sb.templates.findIndex((t) => t.code === tpl.code);
        if (idx >= 0) sb.templates[idx] = { ...tpl, updated_at: new Date().toISOString() };
        saveSandbox(sb);
        return;
    }

    const { error } = await supabase
        .from('venue_email_templates')
        .update({
            name_tr: tpl.name_tr,
            is_draft_content: tpl.is_draft_content,
            subject_tr: tpl.subject_tr,
            body_tr: tpl.body_tr,
            subject_en: tpl.subject_en,
            body_en: tpl.body_en,
            subject_el: tpl.subject_el,
            body_el: tpl.body_el,
            required_attachments: tpl.required_attachments,
            updated_at: new Date().toISOString(),
        })
        .eq('code', tpl.code);
    if (error) throw new Error(error.message);
}

export async function saveSharedDocument(
    doc: VenueSharedDocument,
    file?: File | null
): Promise<VenueSharedDocument> {
    const actor = await getCurrentActor();
    let storagePath = doc.storage_path;
    let fileName = doc.file_name;

    if (file) {
        if (file.size > 25 * 1024 * 1024) throw new Error('Dosya boyutu en fazla 25 MB olabilir.');
        const isDeckKey = doc.doc_key.startsWith('corporate_marketing_deck');
        if (isDeckKey || file.name.toLowerCase().endsWith('.pdf')) {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const pdfCheck = await validateAndHashBinaryPdf(bytes, file.type, file.name);
            if (!pdfCheck.ok) {
                throw new Error(pdfCheck.error || 'Yalnızca geçerli binary PDF (.pdf) dosyası yüklenebilir.');
            }
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        storagePath = `shared/${doc.doc_key}/${Date.now()}_${safeName}`;
        fileName = file.name;
        if (!import.meta.env.DEV || !isLocalDevSandboxActive()) {
            const { error: upErr } = await supabase.storage
                .from('venue-documents')
                .upload(storagePath, file, { upsert: false, contentType: 'application/pdf' });
            if (upErr) throw new Error(upErr.message);
        }
    }

    const updated: VenueSharedDocument = {
        ...doc,
        file_name: fileName,
        storage_path: storagePath,
        updated_by: actor.id,
        updated_at: new Date().toISOString(),
    };

    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        const idx = sb.sharedDocuments.findIndex((d) => d.doc_key === doc.doc_key);
        if (idx >= 0) sb.sharedDocuments[idx] = updated;
        else sb.sharedDocuments.push(updated);
        saveSandbox(sb);
        return updated;
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(updated.id || '');
    const dbPayload: Record<string, unknown> = {
        doc_key: updated.doc_key,
        title_tr: updated.title_tr,
        description_tr: updated.description_tr,
        file_name: updated.file_name,
        storage_bucket: updated.storage_bucket || 'venue-documents',
        storage_path: updated.storage_path,
        external_url: updated.external_url,
        version_label: updated.version_label,
        updated_by: updated.updated_by,
        updated_at: updated.updated_at,
    };
    if (isUuid) {
        dbPayload.id = updated.id;
    }

    const { data, error } = await supabase
        .from('venue_shared_documents')
        .upsert([dbPayload], { onConflict: 'doc_key' })
        .select('*')
        .single();
    if (error) throw new Error(error.message);
    return (data as VenueSharedDocument) || updated;
}

export async function upsertServiceCatalogItem(item: Omit<VenueServiceItem, 'id'> & { id?: string }): Promise<void> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        if (item.id) {
            const idx = sb.services.findIndex((s) => s.id === item.id);
            if (idx >= 0) sb.services[idx] = { ...item, id: item.id };
        } else {
            sb.services.push({ ...item, id: genId('svc') });
        }
        saveSandbox(sb);
        return;
    }

    if (item.id) {
        const { error } = await supabase.from('venue_service_catalog').update(item).eq('id', item.id);
        if (error) throw new Error(error.message);
    } else {
        const { error } = await supabase.from('venue_service_catalog').insert([item]);
        if (error) throw new Error(error.message);
    }
}

export async function deleteServiceCatalogItem(id: string): Promise<void> {
    if (import.meta.env.DEV && isLocalDevSandboxActive()) {
        const sb = loadSandbox();
        sb.services = sb.services.filter((s) => s.id !== id);
        saveSandbox(sb);
        return;
    }
    const { error } = await supabase.from('venue_service_catalog').delete().eq('id', id);
    if (error) throw new Error(error.message);
}
