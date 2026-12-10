import { useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle,
    ArrowLeft,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    CreditCard,
    Download,
    Eye,
    FileText,
    History,
    Mail,
    Paperclip,
    Plus,
    Printer,
    Save,
    Send,
    ShieldCheck,
    Upload,
} from 'lucide-react';
import {
    ACTIVITY_ACTION_LABELS_TR,
    buildQuotePdfHtml,
    calculateEurQuote,
    CHANNEL_LABELS_TR,
    doesTemplateRequireMarketingDeck,
    evaluateConfirmedReadiness,
    FILE_CATEGORY_LABELS_TR,
    findAcousticBalconyWarnings,
    findUnresolvedVariables,
    formatAttachmentLabelTr,
    formatDateTimeTr,
    formatDateTr,
    formatSpacesTr,
    getMarketingDeckForLocale,
    inclusiveDaysBetween,
    MARKETING_DECK_META_BY_LOCALE,
    QUOTE_STATUS_LABELS_TR,
    renderEmailTemplate,
    SERVICE_GROUP_LABELS_TR,
    SPACE_CODE_COMPACT_TR,
    SPACE_CODE_SHORT_TR,
    STATUS_LABELS_TR,
} from '../../../../services/venueManagement/domain';
import {
    composeHumanReplyEmail,
    detectSmartEventCategory,
    getSmartQuestionOptions,
    SMART_CATEGORY_LABELS_TR,
    type SmartEventCategory,
} from '../../../../services/venueManagement/smartEmailComposer';
import TrDateInput from './TrDateInput';
import {
    buildQuotePdfFileName,
} from '../../../../services/venueManagement/corporateBrandConfig';
import {
    createQuoteVersion,
    getPrivateDocumentSignedUrl,
    recordCorrespondence,
    recordManualTryPayment,
    saveQuoteHtmlSnapshotToCaseFile,
    updateQuoteStatus,
    updateVenueRequest,
    uploadPrivateVenueFile,
    uploadQuoteBinaryPdf,
    upsertCalendarBlock,
    type VenueManagementBundle,
} from '../../../../services/venueManagement/repository';
import type {
    ConceptChecklist,
    ConceptDecision,
    ContractStatus,
    EmailTemplateCode,
    ServiceGroupKey,
    VenueFileCategory,
    VenueLocale,
    VenuePayment,
    VenueQuote,
    VenueRequest,
    VenueRequestStatus,
    VenueSpaceCode,
} from '../../../../services/venueManagement/types';

interface VenueRequestDetailProps {
    request: VenueRequest;
    bundle: VenueManagementBundle;
    onBack: () => void;
    onOpenRequest: (requestId: string) => void;
    onRefresh: () => Promise<void>;
}

type DetailTab = 'general_concept' | 'correspondence' | 'quote_payments' | 'files' | 'history';

const ALL_SPACES: VenueSpaceCode[] = ['L1', 'L2', 'L3', 'ALL', 'MEZZ'];
const SERVICE_GROUPS: ServiceGroupKey[] = ['energy_tech', 'extra_security', 'cleaning', 'other'];
const FILE_CATEGORIES: VenueFileCategory[] = [
    'concept',
    'quote',
    'contract',
    'technical',
    'payment_receipt',
    'other',
];

const CONCEPT_CHECKLIST_ITEMS: Array<{ key: keyof ConceptChecklist; label: string }> = [
    { key: 'heritage_non_invasive', label: '2. derece tescilli tarihi yapıya fiziksel zarar/müdahale riski yok' },
    { key: 'spatial_logistics_ok', label: 'Mekân kapasitesi, kurulum ve lojistik akışı operasyonel olarak uygun' },
    { key: 'cultural_mission_aligned', label: 'Kültür merkezi kurumsal misyonu ve vakıf tüzüğüyle uyumlu' },
    { key: 'noise_neighbor_ok', label: 'Ses düzeyi, saat aralığı ve çevre/komşu dengesi açısından uygun' },
    { key: 'program_no_conflict', label: 'Vakıf etkinlikleri, sergi veya bakım takvimiyle çakışma yok' },
];

export default function VenueRequestDetail({
    request,
    bundle,
    onBack,
    onOpenRequest,
    onRefresh,
}: VenueRequestDetailProps) {
    const [tab, setTab] = useState<DetailTab>('general_concept');
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Sticky top state
    const [statusVal, setStatusVal] = useState<VenueRequestStatus>(request.status);
    const [nextAction, setNextAction] = useState(request.next_action || '');
    const [followUpDate, setFollowUpDate] = useState(request.follow_up_date || '');

    // Editable General & Concept form state
    const [form, setForm] = useState<VenueRequest>({ ...request });

    // Correspondence Copy & Paste + Smart Context-Aware Composer state
    const [tplCode, setTplCode] = useState<EmailTemplateCode>('E01');
    const [emailLocale, setEmailLocale] = useState<VenueLocale>(request.locale || 'tr');
    const [emailSubject, setEmailSubject] = useState('');
    const [emailBody, setEmailBody] = useState('');
    const [smartMode, setSmartMode] = useState(true);
    const [smartCategory, setSmartCategory] = useState<SmartEventCategory>(() => detectSmartEventCategory(request));
    const [smartSelectedQIds, setSmartSelectedQIds] = useState<string[]>(() =>
        getSmartQuestionOptions(detectSmartEventCategory(request), request)
            .filter((o) => o.defaultChecked)
            .map((o) => o.id)
    );
    const [copiedField, setCopiedField] = useState<'subject' | 'body' | null>(null);
    const [inboundSubject, setInboundSubject] = useState('');
    const [inboundBody, setInboundBody] = useState('');
    const [inboundMethod, setInboundMethod] = useState<'inbound_manual' | 'phone_note'>('inbound_manual');

    // Quote Builder state
    const [qSpaces, setQSpaces] = useState<VenueSpaceCode[]>(
        request.selected_space_codes.length ? request.selected_space_codes : ['L1']
    );
    const [qEventDays, setQEventDays] = useState<number>(
        Math.max(1, inclusiveDaysBetween(request.event_start_date, request.event_end_date) || 1)
    );
    const [qSetupDays, setQSetupDays] = useState<number>(
        inclusiveDaysBetween(request.setup_start_date, request.setup_end_date) || 1
    );
    const [qTeardownDays, setQTeardownDays] = useState<number>(
        inclusiveDaysBetween(request.teardown_start_date, request.teardown_end_date) || 1
    );
    const [qCustomRates, setQCustomRates] = useState<Partial<Record<VenueSpaceCode, string>>>({});
    const [qCustomReason, setQCustomReason] = useState('');
    const [qTermsNote, setQTermsNote] = useState('');
    const [qValidUntil, setQValidUntil] = useState('');
    const [qPdfLocale, setQPdfLocale] = useState<VenueLocale>(request.locale || 'tr');
    const [selectedE05QuoteId, setSelectedE05QuoteId] = useState<string>('');
    const [qServices, setQServices] = useState<
        Record<ServiceGroupKey, { amount: string; description: string }>
    >({
        energy_tech: { amount: '', description: '' },
        extra_security: { amount: '', description: '' },
        cleaning: { amount: '', description: '' },
        other: { amount: '', description: '' },
    });

    // Payment editing drafts keyed by payment id
    const [payDrafts, setPayDrafts] = useState<
        Record<
            string,
            {
                status: VenuePayment['status'];
                paid_amount_try: string;
                applied_fx_rate: string;
                paid_at: string;
                payment_note: string;
            }
        >
    >({});

    // File upload state
    const [uploadCategory, setUploadCategory] = useState<VenueFileCategory>('concept');
    const [uploading, setUploading] = useState(false);

    // Sync local state when switching between requests
    useEffect(() => {
        setForm({ ...request });
        setStatusVal(request.status);
        setNextAction(request.next_action || '');
        setFollowUpDate(request.follow_up_date || '');
        setEmailLocale(request.locale || 'tr');
        const detectedCat = detectSmartEventCategory(request);
        setSmartCategory(detectedCat);
        setSmartSelectedQIds(
            getSmartQuestionOptions(detectedCat, request)
                .filter((o) => o.defaultChecked)
                .map((o) => o.id)
        );
        setSmartMode(true);
        setQPdfLocale(request.locale || 'tr');
        setQValidUntil('');
        setQSpaces(request.selected_space_codes.length ? request.selected_space_codes : ['L1']);
        setQEventDays(Math.max(1, inclusiveDaysBetween(request.event_start_date, request.event_end_date) || 1));
        setQSetupDays(inclusiveDaysBetween(request.setup_start_date, request.setup_end_date) || 1);
        setQTeardownDays(inclusiveDaysBetween(request.teardown_start_date, request.teardown_end_date) || 1);
        setFeedback(null);
        setErrorMsg(null);
    }, [request]);

    const requestQuotes = useMemo(
        () =>
            bundle.quotes
                .filter((q) => q.request_id === request.id)
                .sort((a, b) => b.version_no - a.version_no),
        [bundle.quotes, request.id]
    );
    const latestQuote = requestQuotes[0] || null;
    const validSendableQuotes = useMemo(
        () => requestQuotes.filter((q) => q.status !== 'rejected' && q.status !== 'superseded'),
        [requestQuotes]
    );
    const selectedE05Quote = useMemo(() => {
        if (selectedE05QuoteId) {
            const match = requestQuotes.find((q) => q.id === selectedE05QuoteId && q.request_id === request.id);
            if (match) return match;
        }
        return validSendableQuotes[0] || latestQuote;
    }, [selectedE05QuoteId, requestQuotes, request.id, validSendableQuotes, latestQuote]);

    const requestPayments = useMemo(
        () =>
            bundle.payments
                .filter((p) => p.request_id === request.id)
                .sort((a, b) => a.installment_no - b.installment_no),
        [bundle.payments, request.id]
    );

    useEffect(() => {
        const next: typeof payDrafts = {};
        for (const p of requestPayments) {
            next[p.id] = {
                status: p.status,
                paid_amount_try: p.paid_amount_try != null ? String(p.paid_amount_try) : '',
                applied_fx_rate: p.applied_fx_rate != null ? String(p.applied_fx_rate) : '',
                paid_at: p.paid_at || new Date().toISOString().slice(0, 10),
                payment_note: p.payment_note || '',
            };
        }
        setPayDrafts(next);
    }, [requestPayments]);

    const requestCorrespondences = useMemo(
        () =>
            bundle.correspondences
                .filter((c) => c.request_id === request.id)
                .sort((a, b) => b.confirmed_sent_at.localeCompare(a.confirmed_sent_at)),
        [bundle.correspondences, request.id]
    );

    const requestFiles = useMemo(
        () => bundle.files.filter((f) => f.request_id === request.id),
        [bundle.files, request.id]
    );

    const requestLogs = useMemo(
        () =>
            bundle.activityLogs
                .filter((l) => l.request_id === request.id)
                .sort((a, b) => b.created_at.localeCompare(a.created_at)),
        [bundle.activityLogs, request.id]
    );

    // Same-customer previous requests (match normalized email or phone)
    const previousCustomerRequests = useMemo(() => {
        const normEmail = request.customer_email?.trim().toLowerCase() || '';
        const normPhone = request.customer_phone?.replace(/\D/g, '') || '';
        if (!normEmail && !normPhone) return [];
        return bundle.requests.filter((r) => {
            if (r.id === request.id) return false;
            const eMatch = normEmail && r.customer_email?.trim().toLowerCase() === normEmail;
            const pMatch = normPhone.length >= 7 && r.customer_phone?.replace(/\D/g, '') === normPhone;
            return Boolean(eMatch || pMatch);
        });
    }, [bundle.requests, request.id, request.customer_email, request.customer_phone]);

    // Acoustic balcony warning check for selected L1/L2 dates
    const acousticWarnings = useMemo(() => {
        if (!form.event_start_date) return [];
        const start = form.setup_start_date || form.event_start_date;
        const end = form.teardown_end_date || form.event_end_date || form.event_start_date;
        const found = [];
        for (const code of form.selected_space_codes) {
            if (code === 'L1' || code === 'L2') {
                found.push(
                    ...findAcousticBalconyWarnings(
                        { space_code: code, start_date: start, end_date: end, request_id: request.id },
                        bundle.calendarBlocks
                    )
                );
            }
        }
        return found;
    }, [form.selected_space_codes, form.setup_start_date, form.event_start_date, form.event_end_date, form.teardown_end_date, bundle.calendarBlocks, request.id]);

    const confirmedReadiness = useMemo(
        () => evaluateConfirmedReadiness(form, requestPayments),
        [form, requestPayments]
    );

    // Template rendering for Copy & Paste tab
    const activeTemplate = useMemo(
        () => bundle.templates.find((t) => t.code === tplCode) || bundle.templates[0],
        [bundle.templates, tplCode]
    );

    const smartQuestionOptions = useMemo(
        () => getSmartQuestionOptions(smartCategory, request),
        [smartCategory, request]
    );

    const isSmartSupportedTpl = tplCode === 'E01' || tplCode === 'E03';

    useEffect(() => {
        if (isSmartSupportedTpl && smartMode) {
            const composed = composeHumanReplyEmail({
                request,
                locale: emailLocale,
                templateCode: tplCode,
                category: smartCategory,
                selectedQuestionIds: smartSelectedQIds,
            });
            setEmailSubject(composed.subject);
            setEmailBody(composed.body);
            setCopiedField(null);
            return;
        }
        if (!activeTemplate) return;
        const quoteForTemplate = tplCode === 'E05' ? selectedE05Quote : latestQuote;
        const rendered = renderEmailTemplate(activeTemplate, emailLocale, request, quoteForTemplate, bundle.spaces);
        setEmailSubject(rendered.subject);
        setEmailBody(rendered.body);
        setCopiedField(null);
    }, [
        isSmartSupportedTpl,
        smartMode,
        smartCategory,
        smartSelectedQIds,
        activeTemplate,
        emailLocale,
        request,
        latestQuote,
        selectedE05Quote,
        tplCode,
        bundle.spaces,
    ]);

    const handleSelectSmartCategory = (nextCat: SmartEventCategory) => {
        setSmartCategory(nextCat);
        setSmartMode(true);
        setSmartSelectedQIds(
            getSmartQuestionOptions(nextCat, request)
                .filter((o) => o.defaultChecked)
                .map((o) => o.id)
        );
    };

    const toggleSmartQuestion = (qId: string) => {
        setSmartMode(true);
        setSmartSelectedQIds((prev) =>
            prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
        );
    };

    const unresolvedEmailVars = useMemo(
        () => findUnresolvedVariables(`${emailSubject}\n${emailBody}`),
        [emailSubject, emailBody]
    );

    // Live EUR quote calculation preview
    const quotePreview = useMemo(() => {
        const customDailyRatesBySpace: Partial<Record<VenueSpaceCode, number>> = {};
        for (const code of qSpaces) {
            const raw = qCustomRates[code];
            if (raw && raw.trim() !== '') {
                const parsed = Number(raw.replace(',', '.'));
                if (Number.isFinite(parsed)) customDailyRatesBySpace[code] = parsed;
            }
        }
        return calculateEurQuote({
            selectedSpaceCodes: qSpaces,
            eventDays: qEventDays,
            setupDays: qSetupDays,
            teardownDays: qTeardownDays,
            rates: bundle.rates,
            customDailyRatesBySpace,
            customRateReason: qCustomReason,
            services: SERVICE_GROUPS.map((g) => ({
                service_group: g,
                label: SERVICE_GROUP_LABELS_TR[g],
                description: qServices[g].description,
                amount_eur: qServices[g].amount.trim() === '' ? 0 : Number(qServices[g].amount.replace(',', '.')),
            })),
        });
    }, [qSpaces, qEventDays, qSetupDays, qTeardownDays, bundle.rates, qCustomRates, qCustomReason, qServices]);

    const activeLocaleDeck = useMemo(
        () => getMarketingDeckForLocale(bundle.sharedDocuments, emailLocale),
        [bundle.sharedDocuments, emailLocale]
    );
    const requiresMarketingDeck = doesTemplateRequireMarketingDeck(activeTemplate);
    const missingRequiredDeck = requiresMarketingDeck && !activeLocaleDeck;

    const clearAlerts = () => {
        setFeedback(null);
        setErrorMsg(null);
    };

    const handleSaveSticky = async () => {
        clearAlerts();
        if (statusVal === 'confirmed' && !form.is_historical_record && !confirmedReadiness.ready) {
            setErrorMsg(
                `Kesin Rezervasyon öncesi eksik kontrol: ${confirmedReadiness.missing.join(' · ')}. Önce ilk %50 TL ödemesini ve imzalı sözleşmeyi kaydedin.`
            );
            return;
        }
        setSaving(true);
        try {
            await updateVenueRequest(
                request.id,
                {
                    status: statusVal,
                    next_action: nextAction.trim() || null,
                    follow_up_date: followUpDate || null,
                },
                `Durum (${STATUS_LABELS_TR[statusVal].label}) / sonraki aksiyon güncellendi.`
            );
            await onRefresh();
            setFeedback('Durum ve takip bilgisi kaydedildi.');
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Kaydedilemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveGeneralAndConcept = async () => {
        clearAlerts();
        setSaving(true);
        try {
            const decisionChanged = form.concept_decision !== request.concept_decision;
            // Smart status sync when Concept Decision changes (eliminates double-save friction)
            let syncedStatus: VenueRequestStatus | undefined;
            if (decisionChanged && !form.is_historical_record) {
                if (form.concept_decision === 'needs_info' && ['new', 'in_review'].includes(request.status)) {
                    syncedStatus = 'waiting_info';
                } else if (
                    form.concept_decision === 'approved' &&
                    ['new', 'in_review', 'waiting_info'].includes(request.status)
                ) {
                    syncedStatus = 'concept_approved';
                } else if (form.concept_decision === 'rejected' && !['confirmed', 'completed'].includes(request.status)) {
                    syncedStatus = 'rejected';
                }
            }

            await updateVenueRequest(
                request.id,
                {
                    ...(syncedStatus ? { status: syncedStatus } : {}),
                    customer_name: form.customer_name,
                    company_name: form.company_name,
                    customer_email: form.customer_email,
                    customer_phone: form.customer_phone,
                    locale: form.locale,
                    raw_inquiry_text: form.raw_inquiry_text,
                    event_title: form.event_title,
                    event_type: form.event_type,
                    organizer_name: form.organizer_name,
                    end_client_name: form.end_client_name,
                    event_purpose: form.event_purpose,
                    participant_profile: form.participant_profile,
                    estimated_guests: form.estimated_guests,
                    guest_count_label: form.guest_count_label,
                    selected_space_codes: form.selected_space_codes,
                    setup_start_date: form.setup_start_date || null,
                    setup_end_date: form.setup_end_date || null,
                    event_start_date: form.event_start_date || null,
                    event_end_date: form.event_end_date || null,
                    teardown_start_date: form.teardown_start_date || null,
                    teardown_end_date: form.teardown_end_date || null,
                    alternative_dates_note: form.alternative_dates_note,
                    technical_needs: form.technical_needs,
                    catering_preference: form.catering_preference,
                    option_expires_at: form.option_expires_at || null,
                    concurrent_use_checked: form.concurrent_use_checked,
                    contract_status: form.contract_status,
                    contract_signed_at: form.contract_signed_at || null,
                    concept_decision: form.concept_decision,
                    concept_checklist: form.concept_checklist,
                    concept_notes: form.concept_notes,
                    concept_decided_at: decisionChanged ? new Date().toISOString() : form.concept_decided_at,
                },
                decisionChanged
                    ? `Konsept kararı güncellendi (${form.concept_decision})${syncedStatus ? ` · Durum otomatik "${STATUS_LABELS_TR[syncedStatus].label}" yapıldı` : ''}.`
                    : 'Talep detayları ve konsept bilgileri kaydedildi.'
            );
            if (syncedStatus) {
                setStatusVal(syncedStatus);
            }
            await onRefresh();
            setFeedback(
                syncedStatus
                    ? `Konsept kararı kaydedildi ve dosya durumu otomatik “${STATUS_LABELS_TR[syncedStatus].label}” olarak güncellendi.`
                    : 'Genel bilgiler ve konsept değerlendirmesi kaydedildi.'
            );
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Kaydedilemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handlePushDatesToCalendar = async (holdStatus: 'option' | 'confirmed') => {
        clearAlerts();
        if (!form.selected_space_codes.length || !form.event_start_date) {
            setErrorMsg('Takvime blok eklemek için en az bir alan ve etkinlik başlangıç tarihi girilmelidir.');
            return;
        }
        if (holdStatus === 'confirmed' && !form.is_historical_record && !confirmedReadiness.ready) {
            setErrorMsg(`Kesin takvim bloğu için önce eksikler tamamlanmalıdır: ${confirmedReadiness.missing.join(' · ')}`);
            return;
        }
        if (acousticWarnings.length > 0 && !form.concurrent_use_checked) {
            setErrorMsg('Kat 1 / Kat 2 akustik balkon uyarısı var. Önce "Eşzamanlı kullanım manuel kontrol edildi" kutusunu onaylayın.');
            return;
        }
        setSaving(true);
        try {
            const titleBase = `${request.reference_code} · ${form.event_title || form.customer_name}`;
            for (const code of form.selected_space_codes) {
                if (form.setup_start_date) {
                    await upsertCalendarBlock(
                        {
                            request_id: request.id,
                            space_code: code,
                            block_category: 'setup',
                            hold_status: holdStatus,
                            title: `${titleBase} (Kurulum)`,
                            start_date: form.setup_start_date,
                            end_date: form.setup_end_date || form.setup_start_date,
                            option_expires_at: holdStatus === 'option' ? form.option_expires_at : null,
                            notes: null,
                        },
                        bundle.calendarBlocks
                    );
                }
                await upsertCalendarBlock(
                    {
                        request_id: request.id,
                        space_code: code,
                        block_category: 'event',
                        hold_status: holdStatus,
                        title: titleBase,
                        start_date: form.event_start_date,
                        end_date: form.event_end_date || form.event_start_date,
                        option_expires_at: holdStatus === 'option' ? form.option_expires_at : null,
                        notes: null,
                    },
                    bundle.calendarBlocks
                );
                if (form.teardown_start_date) {
                    await upsertCalendarBlock(
                        {
                            request_id: request.id,
                            space_code: code,
                            block_category: 'teardown',
                            hold_status: holdStatus,
                            title: `${titleBase} (Söküm)`,
                            start_date: form.teardown_start_date,
                            end_date: form.teardown_end_date || form.teardown_start_date,
                            option_expires_at: holdStatus === 'option' ? form.option_expires_at : null,
                            notes: null,
                        },
                        bundle.calendarBlocks
                    );
                }
            }
            await onRefresh();
            setFeedback(
                holdStatus === 'confirmed'
                    ? 'Kesin rezervasyon blokları takvime eklendi.'
                    : 'Geçici opsiyon blokları takvime eklendi.'
            );
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Takvim bloğu eklenemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleCopyText = async (which: 'subject' | 'body') => {
        if (unresolvedEmailVars.length > 0) {
            setErrorMsg(
                `Kopyalama engellendi — metinde doldurulmamış alanlar var: ${unresolvedEmailVars.join(', ')}. Önce bu alanları tamamlayın.`
            );
            return;
        }
        const text = which === 'subject' ? emailSubject : emailBody;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                const ta = document.createElement('textarea');
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            setCopiedField(which);
            setFeedback(
                which === 'subject'
                    ? 'Konu panoya kopyalandı. NOT: Kopyalama işlemi gönderim olarak kaydedilmez; Gmail’den gönderdikten sonra aşağıdaki "Gönderildi Olarak İşaretle" butonunu kullanın.'
                    : 'Mesaj metni panoya kopyalandı. NOT: Kopyalama işlemi gönderim olarak kaydedilmez; Gmail’den gönderdikten sonra "Gönderildi Olarak İşaretle" butonunu kullanın.'
            );
        } catch {
            setErrorMsg('Panoya kopyalama başarısız oldu; metni manuel seçip kopyalayabilirsiniz.');
        }
    };

    const handleMarkEmailSent = async () => {
        clearAlerts();
        if (!emailSubject.trim() || !emailBody.trim()) {
            setErrorMsg('Gönderildi işaretlemek için konu ve mesaj metni boş olamaz.');
            return;
        }
        if (unresolvedEmailVars.length > 0) {
            setErrorMsg(
                `Gönderim engellendi — metinde doldurulmamış alanlar var: ${unresolvedEmailVars.join(', ')}. Lütfen önce bu alanları tamamlayın.`
            );
            return;
        }
        if (missingRequiredDeck) {
            setErrorMsg(
                `Gönderim engellendi — ${MARKETING_DECK_META_BY_LOCALE[emailLocale].languageLabel} Kurumsal Marketing Deck PDF henüz yüklenmemiş. Farklı dildeki katalog otomatik seçilmez; önce Tanımlamalar → Ortak Dokümanlar ekranından ilgili dildeki PDF dosyasını yükleyin.`
            );
            return;
        }
        if (tplCode === 'E05' && !request.is_historical_record && form.concept_decision !== 'approved') {
            setErrorMsg(
                'Konsept uygunluğu "Uygun" olarak onaylanmadan E05 nihai fiyat teklifi gönderildi olarak işaretlenemez.'
            );
            return;
        }
        if (tplCode === 'E05') {
            if (!selectedE05Quote) {
                setErrorMsg('E05 fiyat teklifi göndermek için önce bu talebe ait geçerli bir teklif versiyonu oluşturulmalıdır.');
                return;
            }
            if (selectedE05Quote.request_id !== request.id) {
                setErrorMsg('GÜVENLİK ENGELİ: Seçilen teklif başka bir müşteriye/talebe aittir.');
                return;
            }
            if (selectedE05Quote.status === 'rejected' || selectedE05Quote.status === 'superseded') {
                setErrorMsg(
                    `V${String(selectedE05Quote.version_no).padStart(2, '0')} teklifi geçersiz (${QUOTE_STATUS_LABELS_TR[selectedE05Quote.status].label}) durumundadır ve müşteriye gönderilemez.`
                );
                return;
            }
            if (selectedE05Quote.pdf_file_id) {
                const linkedFile = requestFiles.find((f) => f.id === selectedE05Quote.pdf_file_id);
                if (linkedFile && (linkedFile.request_id !== request.id || linkedFile.quote_id !== selectedE05Quote.id)) {
                    setErrorMsg('GÜVENLİK ENGELİ: Ekli PDF dosyası seçili teklif versiyonuna ait görünmüyor.');
                    return;
                }
            }
        }
        setSaving(true);
        try {
            const attachedFileName =
                tplCode === 'E05' && selectedE05Quote
                    ? selectedE05Quote.pdf_file_name ||
                      buildQuotePdfFileName(
                          request.reference_code,
                          request.company_name || request.customer_name,
                          selectedE05Quote.version_no,
                          selectedE05Quote.pdf_locale || emailLocale
                      )
                    : requiresMarketingDeck && activeLocaleDeck
                      ? activeLocaleDeck.file_name || `${activeLocaleDeck.doc_key}.pdf`
                      : null;

            await recordCorrespondence({
                request_id: request.id,
                direction: 'outbound',
                delivery_method: 'manual_gmail_copy_paste',
                template_code: tplCode,
                locale: emailLocale,
                subject: emailSubject,
                body: emailBody,
                attachments_note: activeTemplate?.required_attachments.map(formatAttachmentLabelTr).join(', ') || null,
                quote_id: tplCode === 'E05' && selectedE05Quote ? selectedE05Quote.id : null,
                attachment_file_id: tplCode === 'E05' && selectedE05Quote ? selectedE05Quote.pdf_file_id || null : null,
                attachment_file_name: attachedFileName,
                attachment_sha256: tplCode === 'E05' && selectedE05Quote ? selectedE05Quote.pdf_sha256 || null : null,
            });
            await onRefresh();
            setFeedback(
                `Gmail üzerinden manuel gönderim talep geçmişine kaydedildi (${tplCode} · ${emailLocale.toUpperCase()}${attachedFileName ? ` · Ek: ${attachedFileName}` : ''}).`
            );
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gönderim kaydedilemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleLogInbound = async (e: React.FormEvent) => {
        e.preventDefault();
        clearAlerts();
        if (!inboundSubject.trim() || !inboundBody.trim()) {
            setErrorMsg('Konu ve içerik zorunludur.');
            return;
        }
        setSaving(true);
        try {
            await recordCorrespondence({
                request_id: request.id,
                direction: inboundMethod === 'inbound_manual' ? 'inbound' : 'note',
                delivery_method: inboundMethod,
                template_code: null,
                locale: emailLocale,
                subject: inboundSubject,
                body: inboundBody,
            });
            setInboundSubject('');
            setInboundBody('');
            await onRefresh();
            setFeedback('Gelen müşteri yazışması / telefon notu kaydedildi.');
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Kayıt eklenemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleCreateQuote = async () => {
        clearAlerts();
        if (!quotePreview.ok) {
            setErrorMsg(quotePreview.error || 'Teklif oluşturulamadı.');
            return;
        }
        const customDailyRatesBySpace: Partial<Record<VenueSpaceCode, number>> = {};
        for (const code of qSpaces) {
            const raw = qCustomRates[code];
            if (raw && raw.trim() !== '') {
                const parsed = Number(raw.replace(',', '.'));
                if (Number.isFinite(parsed)) customDailyRatesBySpace[code] = parsed;
            }
        }
        setSaving(true);
        try {
            await createQuoteVersion(
                request,
                {
                    selectedSpaceCodes: qSpaces,
                    eventDays: qEventDays,
                    setupDays: qSetupDays,
                    teardownDays: qTeardownDays,
                    rates: bundle.rates,
                    customDailyRatesBySpace,
                    customRateReason: qCustomReason,
                    services: SERVICE_GROUPS.map((g) => ({
                        service_group: g,
                        label: SERVICE_GROUP_LABELS_TR[g],
                        description: qServices[g].description,
                        amount_eur: qServices[g].amount.trim() === '' ? 0 : Number(qServices[g].amount.replace(',', '.')),
                    })),
                },
                qTermsNote || null,
                requestQuotes,
                {
                    validUntil: qValidUntil || null,
                    pdfLocale: qPdfLocale,
                }
            );
            await onRefresh();
            setFeedback('Yeni fiyat teklifi (EUR) oluşturuldu.');
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Teklif kaydedilemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleQuoteStatusChange = async (quote: VenueQuote, newStatus: 'sent' | 'accepted' | 'rejected') => {
        clearAlerts();
        setSaving(true);
        try {
            await updateQuoteStatus(request, quote, newStatus);
            if (newStatus === 'sent' && !request.is_historical_record) {
                await updateVenueRequest(request.id, { status: 'quote_sent' });
            } else if (newStatus === 'accepted' && !request.is_historical_record) {
                await updateVenueRequest(request.id, { status: 'awaiting_deposit' });
            }
            await onRefresh();
            setFeedback(`v${quote.version_no} teklif durumu güncellendi.`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Teklif durumu güncellenemedi.');
        } finally {
            setSaving(false);
        }
    };

    const getStandardQuoteFileName = (quote: VenueQuote, locOverride?: VenueLocale) => {
        if (quote.pdf_file_name) return quote.pdf_file_name;
        const loc = locOverride || quote.pdf_locale || form.locale || 'tr';
        return buildQuotePdfFileName(
            request.reference_code,
            request.company_name || request.customer_name,
            quote.version_no,
            loc
        );
    };

    const handleOpenQuotePdf = (quote: VenueQuote, mode: 'preview' | 'print', locOverride?: VenueLocale) => {
        const targetLoc = quote.pdf_snapshot?.locale || locOverride || quote.pdf_locale || form.locale || 'tr';
        const html = buildQuotePdfHtml(form, quote, targetLoc, {
            hideScreenToolbar: false,
            assetOrigin: window.location.origin,
        });
        const printableHtml =
            mode === 'print'
                ? html.replace('</body>', '<script>window.addEventListener("load", () => { setTimeout(() => window.print(), 350); });</script></body>')
                : html;
        const blob = new Blob([printableHtml], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const win = window.open(url, '_blank', 'noopener,noreferrer');
        if (!win) {
            const a = document.createElement('a');
            a.href = url;
            a.download = getStandardQuoteFileName(quote, targetLoc).replace(/\.pdf$/i, '.html');
            a.click();
        }
        window.setTimeout(() => URL.revokeObjectURL(url), 90000);
    };

    const handleUploadQuoteBinaryPdf = async (
        quote: VenueQuote,
        e: React.ChangeEvent<HTMLInputElement>,
        locOverride?: VenueLocale
    ) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        clearAlerts();
        setSaving(true);
        try {
            const targetLoc = quote.pdf_snapshot?.locale || locOverride || quote.pdf_locale || form.locale || 'tr';
            const saved = await uploadQuoteBinaryPdf(form, quote, file, targetLoc);
            await onRefresh();
            setFeedback(`Teklif PDF dosyası (${saved.fileName}) doğrulandı ve güvenli arşive kaydedildi.`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'PDF dosyası yüklenemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveQuoteHtmlSnapshot = async (quote: VenueQuote, locOverride?: VenueLocale) => {
        clearAlerts();
        setSaving(true);
        try {
            const targetLoc = quote.pdf_snapshot?.locale || locOverride || quote.pdf_locale || form.locale || 'tr';
            const saved = await saveQuoteHtmlSnapshotToCaseFile(form, quote, targetLoc);
            await onRefresh();
            setFeedback(
                `Web önizleme kopyası kaydedildi (${saved.fileName}). Resmi PDF arşivi için “PDF Yükle (.pdf)” butonunu kullanabilirsiniz.`
            );
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Web önizleme kaydedilemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleSavePayment = async (payment: VenuePayment) => {
        clearAlerts();
        const draft = payDrafts[payment.id];
        if (!draft) return;
        const paidTry = draft.paid_amount_try.trim() === '' ? null : Number(draft.paid_amount_try.replace(',', '.'));
        const fx = draft.applied_fx_rate.trim() === '' ? null : Number(draft.applied_fx_rate.replace(',', '.'));
        if (paidTry !== null && (!Number.isFinite(paidTry) || paidTry < 0)) {
            setErrorMsg('Geçerli bir TL tahsilat tutarı girin.');
            return;
        }
        if (fx !== null && (!Number.isFinite(fx) || fx <= 0)) {
            setErrorMsg('Geçerli bir kur değeri girin.');
            return;
        }
        setSaving(true);
        try {
            await recordManualTryPayment(payment.id, request.id, {
                status: draft.status,
                paid_amount_try: paidTry,
                applied_fx_rate: fx,
                paid_at: draft.paid_at || null,
                payment_note: draft.payment_note.trim() || null,
            });
            await onRefresh();
            setFeedback(`${payment.label} için manuel TL tahsilat kaydedildi.`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Tahsilat kaydedilemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        clearAlerts();
        setUploading(true);
        try {
            await uploadPrivateVenueFile(request.id, uploadCategory, file);
            await onRefresh();
            setFeedback(`“${file.name}” güvenli vakıf arşivine yüklendi.`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Dosya yüklenemedi.');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const handleDownloadPrivateFile = async (storagePath: string, fileName: string) => {
        clearAlerts();
        try {
            const url = await getPrivateDocumentSignedUrl(storagePath);
            if (!url) {
                setFeedback(`Sandbox modunda gerçek dosya indirimi kapalıdır (${fileName} — path: ${storagePath}).`);
                return;
            }
            window.open(url, '_blank', 'noopener,noreferrer');
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'İmzalı dosya bağlantısı alınamadı.');
        }
    };

    const toggleFormSpace = (code: VenueSpaceCode) => {
        setForm((prev) => {
            const has = prev.selected_space_codes.includes(code);
            return {
                ...prev,
                selected_space_codes: has
                    ? prev.selected_space_codes.filter((c) => c !== code)
                    : [...prev.selected_space_codes, code],
            };
        });
    };

    const toggleQuoteSpace = (code: VenueSpaceCode) => {
        setQSpaces((prev) =>
            prev.includes(code) ? (prev.length > 1 ? prev.filter((c) => c !== code) : prev) : [...prev, code]
        );
    };

    const statusBadge = STATUS_LABELS_TR[request.status] || STATUS_LABELS_TR.new;

    const workflowSteps = [
        { key: 'new', num: 1, label: 'Yeni Talep' },
        { key: 'concept', num: 2, label: 'Konsept & İnceleme' },
        { key: 'quote', num: 3, label: 'Teklif (EUR)' },
        { key: 'deposit', num: 4, label: 'Sözleşme & %50' },
        { key: 'confirmed', num: 5, label: 'Kesin Rezervasyon' },
    ] as const;

    const activeWorkflowIdx = useMemo(() => {
        if (
            request.is_historical_record ||
            request.status === 'cancelled' ||
            request.status === 'archived' ||
            request.status === 'rejected'
        ) {
            return -1;
        }
        switch (request.status) {
            case 'new':
                return 0;
            case 'waiting_info':
            case 'in_review':
                return 1;
            case 'concept_approved':
            case 'quote_preparing':
            case 'quote_sent':
                return 2;
            case 'awaiting_deposit':
                return 3;
            case 'confirmed':
            case 'completed':
                return 4;
            default:
                return 0;
        }
    }, [request.status, request.is_historical_record]);

    const guidedNextStep = useMemo(() => {
        if (
            request.is_historical_record ||
            request.status === 'cancelled' ||
            request.status === 'archived' ||
            request.status === 'rejected'
        ) {
            return {
                stepLabel: 'Arşiv / Kapalı',
                title: 'Bu dosya aktif operasyon kuyruğunda değildir.',
                ctaLabel: null as string | null,
                onCta: null as (() => void) | null,
            };
        }
        if (form.concept_decision === 'pending' || form.concept_decision === 'needs_info') {
            return {
                stepLabel: 'Adım 1–2 · Konsept & İlk Yanıt',
                title:
                    requestCorrespondences.length === 0
                        ? 'Önce gelen talebi inceleyin, konsept kararını verin ve talebe özel ilk yanıtı (E01) gönderin.'
                        : 'Eksik bilgi bekleniyorsa E03 ile ek detay isteyin veya gelen bilgilere göre konsept kararını güncelleyin.',
                ctaLabel: requestCorrespondences.length === 0 ? '2. Yazışmalara Git (E01)' : '2. Ek Bilgi İste (E03)',
                onCta: () => {
                    setTplCode(requestCorrespondences.length === 0 ? 'E01' : 'E03');
                    setTab('correspondence');
                },
            };
        }
        if (form.concept_decision === 'rejected') {
            return {
                stepLabel: 'Olumsuz Sonuçlandırma',
                title: 'Konsept uygun bulunmadı. Müşteriye nazik olumsuz dönüş (E09) yapıp durumu İptal / Arşiv yapabilirsiniz.',
                ctaLabel: '2. Yazışmalara Git',
                onCta: () => setTab('correspondence'),
            };
        }
        if (requestQuotes.length === 0) {
            return {
                stepLabel: 'Adım 3 · EUR Teklif Hazırlama',
                title: 'Konsept uygun onaylandı. Şimdi Teklif & Ödemeler sekmesinden v1 EUR teklifini oluşturun.',
                ctaLabel: '3. Teklif Oluştur',
                onCta: () => setTab('quote_payments'),
            };
        }
        if (request.status === 'quote_preparing' || latestQuote?.status === 'draft') {
            return {
                stepLabel: 'Adım 3 · Teklif Gönderimi',
                title: 'Teklif oluşturuldu. PDF önizlemesini alıp E05 şablonuyla müşteriye iletin ve “Gönderildi” kaydedin.',
                ctaLabel: '2. E05 ile Gönder',
                onCta: () => {
                    setTplCode('E05');
                    setTab('correspondence');
                },
            };
        }
        if (!confirmedReadiness.ready) {
            return {
                stepLabel: 'Adım 4 · Sözleşme & İlk %50 Tahsilat',
                title: `Kesin rezervasyon için eksik adımlar: ${confirmedReadiness.missing.join(' · ')}.`,
                ctaLabel: '3. Teklif & Ödemelere Git',
                onCta: () => setTab('quote_payments'),
            };
        }
        if (request.status !== 'confirmed' && request.status !== 'completed') {
            return {
                stepLabel: 'Adım 5 · Kesin Rezervasyon',
                title: 'Sözleşme ve ilk %50 tahsilat tamam. Durumu “Kesin Rezervasyon” yapıp takvim bloğunu ekleyin.',
                ctaLabel: '1. Takvim Bloğu Ekle',
                onCta: () => {
                    setTab('general_concept');
                    document.getElementById('vm-event-details-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                },
            };
        }
        return {
            stepLabel: 'Kesin Rezervasyon Aktif',
            title: 'Etkinlik takvimde kesinleşti. Kalan %50 tahsilat ve operasyon hazırlığını buradan izleyebilirsiniz.',
            ctaLabel: '3. Ödemeleri Gör',
            onCta: () => setTab('quote_payments'),
        };
    }, [
        request.is_historical_record,
        request.status,
        form.concept_decision,
        requestCorrespondences.length,
        requestQuotes.length,
        latestQuote?.status,
        confirmedReadiness,
    ]);

    const selectTab = (next: DetailTab) => {
        setTab(next);
        const scrollArea = document.querySelector('.admin-content-area');
        if (scrollArea) {
            scrollArea.scrollTo({ top: 0, behavior: 'instant' });
        }
    };

    return (
        <div className="vm-wrap">
            {/* STICKY CASE HEADER & NEXT ACTION BAR */}
            <div className="vm-case-sticky" data-testid="vm-case-sticky-header">
                <div className="vm-case-sticky-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <button type="button" className="vm-btn vm-btn--sm" onClick={onBack}>
                            <ArrowLeft size={14} aria-hidden="true" /> Taleplere Dön
                        </button>
                        <strong className="vm-tabular" translate="no" style={{ fontSize: 16 }}>{request.reference_code}</strong>
                        <span style={{ fontSize: 14, color: '#374151', fontWeight: 600 }}>
                            {request.customer_name}
                            {request.company_name ? ` — ${request.company_name}` : ''}
                        </span>
                        <span className="vm-badge" style={{ background: statusBadge.bg, color: statusBadge.color }}>
                            {statusBadge.label}
                        </span>
                        <span className="vm-badge vm-badge--muted">{request.locale.toUpperCase()}</span>
                        <span className="vm-badge vm-badge--muted vm-tabular">
                            Etkinlik: {request.event_start_date ? formatDateTr(request.event_start_date) : 'Belirsiz'}
                        </span>
                        <span className="vm-badge vm-badge--muted vm-tabular">
                            Talep: {formatDateTr(request.created_at)}
                        </span>
                        {request.is_historical_record && (
                            <span className="vm-badge vm-badge--draft">Arşiv Kaydı (Aktif Listeyi Etkilemez)</span>
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <label htmlFor="vm-sticky-status" style={{ fontSize: 12, fontWeight: 600, color: '#4b5563' }}>
                            Durum:
                        </label>
                        <select
                            id="vm-sticky-status"
                            aria-label="Talep Durumu"
                            value={statusVal}
                            onChange={(e) => setStatusVal(e.target.value as VenueRequestStatus)}
                            style={{ padding: '6px 10px', borderRadius: 7, border: '1px solid #d1d5db', fontSize: 13 }}
                        >
                            {(Object.keys(STATUS_LABELS_TR) as VenueRequestStatus[]).map((st) => (
                                <option key={st} value={st}>
                                    {STATUS_LABELS_TR[st].label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* 5-Stage Visual Workflow Stepper */}
                {activeWorkflowIdx >= 0 && (
                    <ol className="vm-stepper" aria-label="Süreç Aşamaları">
                        {workflowSteps.map((step, idx) => {
                            const state =
                                idx < activeWorkflowIdx
                                    ? 'done'
                                    : idx === activeWorkflowIdx
                                      ? 'current'
                                      : 'upcoming';
                            return (
                                <li key={step.key} className={`vm-stepper-item vm-stepper-item--${state}`}>
                                    <span className="vm-stepper-num" aria-hidden="true">
                                        {state === 'done' ? <Check size={11} /> : step.num}
                                    </span>
                                    <span className="vm-stepper-label">{step.label}</span>
                                </li>
                            );
                        })}
                    </ol>
                )}

                {/* Guided "Benim Sıradaki Adımım" Strip */}
                <div className="vm-next-guide">
                    <div style={{ minWidth: 0 }}>
                        <span className="vm-guide-pill">{guidedNextStep.stepLabel}</span>{' '}
                        <span style={{ fontSize: 12.5, color: '#1f2937' }}>{guidedNextStep.title}</span>
                    </div>
                    {guidedNextStep.ctaLabel && guidedNextStep.onCta && (
                        <button
                            type="button"
                            className="vm-btn vm-btn--sm vm-btn--primary"
                            onClick={guidedNextStep.onCta}
                        >
                            {guidedNextStep.ctaLabel}
                        </button>
                    )}
                </div>

                {/* Persistent Next Action & Follow-up Bar */}
                <div className="vm-next-action-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Clock size={15} color="#b45309" aria-hidden="true" />
                        <label htmlFor="vm-next-action-input" style={{ fontSize: 12, fontWeight: 700, color: '#92400e', whiteSpace: 'nowrap' }}>
                            Takip Notum:
                        </label>
                        <input
                            id="vm-next-action-input"
                            type="text"
                            value={nextAction}
                            onChange={(e) => setNextAction(e.target.value)}
                            placeholder="Ör. E01 ilk yanıtı gönder, ziyaret tarihi teyit et…"
                            style={{
                                width: '100%',
                                padding: '6px 9px',
                                border: '1px solid #e5e7eb',
                                borderRadius: 6,
                                fontSize: 13,
                                background: '#fff',
                            }}
                        />
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <label htmlFor="vm-followup-date" style={{ fontSize: 12, fontWeight: 600, color: '#6b7280', whiteSpace: 'nowrap' }}>
                            Takip:
                        </label>
                        <TrDateInput
                            id="vm-followup-date"
                            ariaLabel="Takip Tarihi"
                            value={followUpDate}
                            onChange={setFollowUpDate}
                            compact
                        />
                    </div>
                    <button
                        type="button"
                        className="vm-btn vm-btn--gold vm-btn--sm"
                        onClick={handleSaveSticky}
                        disabled={saving || !bundle.schemaReady}
                    >
                        <Save size={13} aria-hidden="true" /> Durum / Takip Kaydet
                    </button>
                </div>

                {/* Same-customer previous requests quick strip */}
                {previousCustomerRequests.length > 0 && (
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                            fontSize: 12,
                            color: '#374151',
                            paddingTop: 2,
                        }}
                    >
                        <strong>Aynı Müşterinin Diğer Talepleri ({previousCustomerRequests.length}):</strong>
                        {previousCustomerRequests.map((prev) => (
                            <button
                                key={prev.id}
                                type="button"
                                className="vm-btn vm-btn--sm"
                                onClick={() => onOpenRequest(prev.id)}
                                style={{ padding: '3px 8px', fontSize: 11.5 }}
                            >
                                {prev.reference_code} · {prev.event_title || STATUS_LABELS_TR[prev.status].label}
                                {prev.is_historical_record ? ' (Geçmiş)' : ''}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {feedback && <div className="vm-banner vm-banner--success" role="status" aria-live="polite">{feedback}</div>}
            {errorMsg && <div className="vm-banner vm-banner--danger" role="alert" aria-live="polite">{errorMsg}</div>}

            {/* CASE FILE TABS — Numbered in Operational Sequence */}
            <div className="vm-tabs" role="tablist" aria-label="İşlem Dosyası Bölümleri">
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'general_concept'}
                    className={`vm-tab ${tab === 'general_concept' ? 'active' : ''}`}
                    onClick={() => selectTab('general_concept')}
                >
                    <ShieldCheck size={15} aria-hidden="true" /> 1. Talep &amp; Konsept
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'correspondence'}
                    className={`vm-tab ${tab === 'correspondence' ? 'active' : ''}`}
                    onClick={() => selectTab('correspondence')}
                >
                    <Mail size={15} aria-hidden="true" /> 2. E-posta &amp; Yazışmalar ({requestCorrespondences.length})
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'quote_payments'}
                    className={`vm-tab ${tab === 'quote_payments' ? 'active' : ''}`}
                    onClick={() => selectTab('quote_payments')}
                >
                    <CreditCard size={15} aria-hidden="true" /> 3. Teklif &amp; Ödemeler ({requestQuotes.length})
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'files'}
                    className={`vm-tab ${tab === 'files' ? 'active' : ''}`}
                    onClick={() => selectTab('files')}
                >
                    <Paperclip size={15} aria-hidden="true" /> 4. Belgeler ({requestFiles.length})
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'history'}
                    className={`vm-tab ${tab === 'history' ? 'active' : ''}`}
                    onClick={() => selectTab('history')}
                >
                    <History size={15} aria-hidden="true" /> 5. İşlem Geçmişi ({requestLogs.length})
                </button>
            </div>

            {/* TAB 1: GENEL & KONSEPT — Split clearly into A) Incoming Request Summary, B) My Action: Concept Assessment, C) Editable Case Fields */}
            {tab === 'general_concept' && (
                <div className="vm-wrap">
                    {/* A. INCOMING CUSTOMER REQUEST SUMMARY (READ-ONLY AT-A-GLANCE) */}
                    <div className="vm-card vm-card--incoming">
                        <div className="vm-card-head" style={{ marginBottom: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span className="vm-section-tag vm-section-tag--incoming">MÜŞTERİDEN GELEN TALEP</span>
                                <h3>Gelen Başvuru Özeti</h3>
                            </div>
                            <span className="vm-tabular" style={{ fontSize: 12, color: '#475569' }}>
                                Kanal: <strong>{CHANNEL_LABELS_TR[request.channel] || request.channel}</strong> · Başvuru:{' '}
                                <strong>{formatDateTimeTr(request.created_at)}</strong>
                            </span>
                        </div>

                        <div className="vm-incoming-grid">
                            <div>
                                <span className="vm-summary-label">Başvuru Sahibi / Kurum</span>
                                <div className="vm-summary-value">
                                    {request.customer_name}
                                    {request.company_name ? ` — ${request.company_name}` : ''}
                                </div>
                                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                                    {request.customer_email || 'E-posta yok'}
                                    {request.customer_phone ? ` · ${request.customer_phone}` : ''}
                                </div>
                            </div>
                            <div>
                                <span className="vm-summary-label">İstenen Etkinlik &amp; Katlar</span>
                                <div className="vm-summary-value">
                                    {request.event_title || request.event_type || 'Etkinlik detayı belirtilmedi'}
                                </div>
                                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                                    {request.selected_space_codes.length
                                        ? request.selected_space_codes.map((c) => SPACE_CODE_SHORT_TR[c]).join(', ')
                                        : 'Alan tercihi belirtilmedi'}
                                </div>
                            </div>
                            <div>
                                <span className="vm-summary-label">İstenen Etkinlik Tarihi</span>
                                <div className="vm-summary-value vm-tabular">
                                    {request.event_start_date ? formatDateTr(request.event_start_date) : 'Belirsiz / Esnek'}
                                    {request.event_end_date && request.event_end_date !== request.event_start_date
                                        ? ` – ${formatDateTr(request.event_end_date)}`
                                        : ''}
                                </div>
                                {request.alternative_dates_note && (
                                    <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                                        Alternatif: {request.alternative_dates_note}
                                    </div>
                                )}
                            </div>
                            <div>
                                <span className="vm-summary-label">Katılımcı &amp; Teknik Not</span>
                                <div className="vm-summary-value">
                                    {request.estimated_guests
                                        ? `${request.estimated_guests} kişi`
                                        : request.guest_count_label || request.participant_profile || 'Belirtilmedi'}
                                </div>
                                {request.technical_needs && (
                                    <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                                        {request.technical_needs}
                                    </div>
                                )}
                            </div>
                        </div>

                        {request.raw_inquiry_text && (
                            <div className="vm-incoming-quote">
                                <span className="vm-summary-label" style={{ display: 'block', marginBottom: 4 }}>
                                    Müşterinin Orijinal Mesajı
                                </span>
                                <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: '#1e293b', lineHeight: 1.5 }}>
                                    {request.raw_inquiry_text}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* B. MY ACTION: CONCEPT ASSESSMENT (MOVED UP FOR IMMEDIATE ACTION CLARITY) */}
                    <div id="vm-concept-decision-card" className="vm-card vm-card--action">
                        <div className="vm-card-head">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span className="vm-section-tag vm-section-tag--action">BENİM ADIMIM</span>
                                <h3>Konsept ve Kurumsal Uygunluk Kararı</h3>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span
                                    className={`vm-badge ${
                                        form.concept_decision === 'approved'
                                            ? 'vm-badge--verified'
                                            : form.concept_decision === 'rejected'
                                              ? 'vm-badge--unverified'
                                              : 'vm-badge--draft'
                                    }`}
                                >
                                    Karar:{' '}
                                    {form.concept_decision === 'approved'
                                        ? 'Uygun (Teklif Verilebilir)'
                                        : form.concept_decision === 'needs_info'
                                          ? 'Ek Bilgi Gerekli'
                                          : form.concept_decision === 'rejected'
                                            ? 'Uygun Değil'
                                            : 'Değerlendirme Bekliyor'}
                                </span>
                                <button
                                    type="button"
                                    className="vm-btn vm-btn--primary vm-btn--sm"
                                    onClick={handleSaveGeneralAndConcept}
                                    disabled={saving || !bundle.schemaReady}
                                >
                                    <Save size={13} aria-hidden="true" /> Kararı ve Bilgileri Kaydet
                                </button>
                            </div>
                        </div>

                        <div className="vm-banner vm-banner--info" style={{ marginBottom: 14 }}>
                            <span>
                                <strong>KVKK Md. 6 &amp; Nesnel Değerlendirme İlkesi:</strong> Değerlendirme yalnızca tarihi
                                yapı korunması, mekân lojistiği ve kültürel kullanım kriterlerine dayanır. Kişilerin siyasi
                                görüşlerine veya özel nitelikli kişisel verilerine ilişkin sınıflandırma/profilleme yapılmaz;
                                nihai karar yetkili yönetici tarafından manuel kaydedilir.
                            </span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                            {CONCEPT_CHECKLIST_ITEMS.map((item) => (
                                <label
                                    key={item.key}
                                    style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}
                                >
                                    <input
                                        type="checkbox"
                                        checked={Boolean(form.concept_checklist?.[item.key])}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                concept_checklist: {
                                                    ...form.concept_checklist,
                                                    [item.key]: e.target.checked,
                                                },
                                            })
                                        }
                                    />
                                    {item.label}
                                </label>
                            ))}
                        </div>

                        <div className="vm-form-grid">
                            <div className="vm-field">
                                <label htmlFor="vm-concept-decision">Yetkili Konsept Kararı (Nihai Teklif Ön Koşulu)</label>
                                <select
                                    id="vm-concept-decision"
                                    value={form.concept_decision}
                                    onChange={(e) =>
                                        setForm({ ...form, concept_decision: e.target.value as ConceptDecision })
                                    }
                                >
                                    <option value="pending">Değerlendirme Bekliyor</option>
                                    <option value="needs_info">Müşteriden Ek Bilgi Gerekli</option>
                                    <option value="approved">Uygun — Teklif Hazırlanabilir</option>
                                    <option value="rejected">Uygun Değil — Olumsuz Yanıt</option>
                                </select>
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-concept-notes">Değerlendirme Notu (Nesnel Operasyonel Gerekçe)</label>
                                <input
                                    id="vm-concept-notes"
                                    value={form.concept_notes || ''}
                                    onChange={(e) => setForm({ ...form, concept_notes: e.target.value || null })}
                                    placeholder="Ör. Sergi kurulumu duvara müdahalesiz, 22:00 saat sınırı teyit edildi."
                                />
                            </div>
                        </div>
                    </div>

                    {/* C. EDITABLE CASE FIELDS (CUSTOMER + EVENT + DATES + CALENDAR PUSH) */}
                    <div id="vm-event-details-card" className="vm-card">
                        <div className="vm-card-head">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span className="vm-section-tag">DOSYA DÜZENLEME</span>
                                <h3>Müşteri ve Orijinal Kayıt Bilgilerini Düzenle</h3>
                            </div>
                            <button
                                type="button"
                                className="vm-btn vm-btn--primary"
                                onClick={handleSaveGeneralAndConcept}
                                disabled={saving || !bundle.schemaReady}
                            >
                                <Save size={14} aria-hidden="true" /> Değişiklikleri Kaydet
                            </button>
                        </div>

                        <div className="vm-form-grid">
                            <div className="vm-field">
                                <label>Müşteri Adı Soyadı *</label>
                                <input
                                    value={form.customer_name}
                                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Kurum / Firma</label>
                                <input
                                    value={form.company_name || ''}
                                    onChange={(e) => setForm({ ...form, company_name: e.target.value || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label>E-posta</label>
                                <input
                                    type="email"
                                    spellCheck={false}
                                    value={form.customer_email || ''}
                                    onChange={(e) => setForm({ ...form, customer_email: e.target.value || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Telefon</label>
                                <input
                                    type="tel"
                                    value={form.customer_phone || ''}
                                    onChange={(e) => setForm({ ...form, customer_phone: e.target.value || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label>İletişim Dili</label>
                                <select
                                    value={form.locale}
                                    onChange={(e) => setForm({ ...form, locale: e.target.value as VenueLocale })}
                                >
                                    <option value="tr">Türkçe (TR)</option>
                                    <option value="en">İngilizce (EN)</option>
                                    <option value="el">Yunanca (EL)</option>
                                </select>
                            </div>
                            <div className="vm-field">
                                <label>Talep Kanalı</label>
                                <input
                                    value={CHANNEL_LABELS_TR[form.channel] || form.channel}
                                    disabled
                                    style={{ background: '#f9fafb' }}
                                />
                            </div>
                        </div>

                        <div className="vm-field" style={{ marginTop: 12 }}>
                            <label>Orijinal Müşteri Talebi / Gelen E-posta Metni</label>
                            <textarea
                                rows={3}
                                value={form.raw_inquiry_text || ''}
                                onChange={(e) => setForm({ ...form, raw_inquiry_text: e.target.value || null })}
                                placeholder="Müşteriden gelen orijinal e-posta veya talep notunu buraya yapıştırabilirsiniz…"
                            />
                        </div>
                    </div>

                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>Etkinlik Detayları, Kat Seçimi, Tarihler ve Takvim Bloğu</h3>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    className="vm-btn vm-btn--sm"
                                    onClick={() => handlePushDatesToCalendar('option')}
                                    disabled={saving || !bundle.schemaReady}
                                >
                                    <Calendar size={13} aria-hidden="true" /> Geçici Opsiyon Olarak Takvime Ekle
                                </button>
                                <button
                                    type="button"
                                    className="vm-btn vm-btn--gold vm-btn--sm"
                                    onClick={() => handlePushDatesToCalendar('confirmed')}
                                    disabled={saving || !bundle.schemaReady}
                                >
                                    <CheckCircle2 size={13} aria-hidden="true" /> Kesin Rezervasyon Bloğu Ekle
                                </button>
                            </div>
                        </div>

                        <div className="vm-banner vm-banner--warn" style={{ marginBottom: 14 }}>
                            <span>
                                <strong>Kapasite &amp; Alan Bilgilendirmesi:</strong> Bina ve kat kapasiteleri (ör. 850 kişi)
                                henüz resmi mühendislik/itfaiye onayı ile doğrulanmamıştır. Sistem otomatik uygunluk veya
                                kapasite garantisi vermez. Simone Restaurant ve 4. Kat ticari kiralama kapsamı dışındadır.
                            </span>
                        </div>

                        <div className="vm-form-grid">
                            <div className="vm-field">
                                <label>Etkinlik Başlığı</label>
                                <input
                                    value={form.event_title || ''}
                                    onChange={(e) => setForm({ ...form, event_title: e.target.value || null })}
                                    placeholder="Bilinmiyorsa sonradan doldurulabilir"
                                />
                            </div>
                            <div className="vm-field">
                                <label>Etkinlik Türü</label>
                                <input
                                    value={form.event_type || ''}
                                    onChange={(e) => setForm({ ...form, event_type: e.target.value || null })}
                                    placeholder="Sergi, Konferans, Konser, Lansman..."
                                />
                            </div>
                            <div className="vm-field">
                                <label>Organizatör / Ajans</label>
                                <input
                                    value={form.organizer_name || ''}
                                    onChange={(e) => setForm({ ...form, organizer_name: e.target.value || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Nihai Müşteri / Marka</label>
                                <input
                                    value={form.end_client_name || ''}
                                    onChange={(e) => setForm({ ...form, end_client_name: e.target.value || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Tahmini Katılımcı Sayısı (Sayısal)</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={form.estimated_guests ?? ''}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            estimated_guests: e.target.value ? Number(e.target.value) : null,
                                        })
                                    }
                                />
                            </div>
                            <div className="vm-field">
                                <label>Katılımcı Profili / Aralığı</label>
                                <input
                                    value={form.participant_profile || form.guest_count_label || ''}
                                    onChange={(e) =>
                                        setForm({ ...form, participant_profile: e.target.value || null })
                                    }
                                    placeholder="Ör. Davetli basın, akademisyen, sanat izleyicisi"
                                />
                            </div>
                        </div>

                        <div style={{ marginTop: 14 }}>
                            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                                Talep Edilen Alan(lar) — Çok Katlı Seçim Desteklenir
                            </label>
                            <div className="vm-chip-row">
                                {ALL_SPACES.map((code) => {
                                    const selected = form.selected_space_codes.includes(code);
                                    return (
                                        <button
                                            key={code}
                                            type="button"
                                            className={`vm-chip ${selected ? 'selected' : ''}`}
                                            onClick={() => toggleFormSpace(code)}
                                        >
                                            {SPACE_CODE_SHORT_TR[code]}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {acousticWarnings.length > 0 && (
                            <div className="vm-banner vm-banner--warn" style={{ marginTop: 12 }}>
                                <div>
                                    <strong>
                                        <AlertTriangle size={14} style={{ verticalAlign: 'middle' }} /> Kat 1 / Kat 2 Akustik Balkon Uyarısı:
                                    </strong>{' '}
                                    Kat 2 balkonu Büyük Salon’a (Kat 1) açık akustik ilişkiye sahiptir. Aynı tarihlerde karşı katta{' '}
                                    <strong>{acousticWarnings[0].title}</strong> ({formatDateTr(acousticWarnings[0].start_date)} –{' '}
                                    {formatDateTr(acousticWarnings[0].end_date)}) kaydı bulundu. Eşzamanlı kullanım için manuel operasyonel
                                    uygunluk kontrolü gerekir.
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontWeight: 600 }}>
                                        <input
                                            type="checkbox"
                                            checked={form.concurrent_use_checked}
                                            onChange={(e) => setForm({ ...form, concurrent_use_checked: e.target.checked })}
                                        />
                                        Eşzamanlı Kat 1 / Kat 2 kullanımının akustik ve operasyonel uygunluğu manuel kontrol edildi.
                                    </label>
                                </div>
                            </div>
                        )}

                        <div className="vm-form-grid" style={{ marginTop: 14 }}>
                            <div className="vm-field">
                                <label htmlFor="vm-setup-start">Kurulum Başlangıç</label>
                                <TrDateInput
                                    id="vm-setup-start"
                                    ariaLabel="Kurulum Başlangıç Tarihi"
                                    value={form.setup_start_date || ''}
                                    onChange={(iso) => setForm({ ...form, setup_start_date: iso || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-setup-end">Kurulum Bitiş</label>
                                <TrDateInput
                                    id="vm-setup-end"
                                    ariaLabel="Kurulum Bitiş Tarihi"
                                    value={form.setup_end_date || ''}
                                    onChange={(iso) => setForm({ ...form, setup_end_date: iso || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-event-start">Etkinlik Başlangıç</label>
                                <TrDateInput
                                    id="vm-event-start"
                                    ariaLabel="Etkinlik Başlangıç Tarihi"
                                    value={form.event_start_date || ''}
                                    onChange={(iso) => setForm({ ...form, event_start_date: iso || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-event-end">Etkinlik Bitiş</label>
                                <TrDateInput
                                    id="vm-event-end"
                                    ariaLabel="Etkinlik Bitiş Tarihi"
                                    value={form.event_end_date || ''}
                                    onChange={(iso) => setForm({ ...form, event_end_date: iso || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-teardown-start">Söküm Başlangıç</label>
                                <TrDateInput
                                    id="vm-teardown-start"
                                    ariaLabel="Söküm Başlangıç Tarihi"
                                    value={form.teardown_start_date || ''}
                                    onChange={(iso) => setForm({ ...form, teardown_start_date: iso || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-teardown-end">Söküm Bitiş</label>
                                <TrDateInput
                                    id="vm-teardown-end"
                                    ariaLabel="Söküm Bitiş Tarihi"
                                    value={form.teardown_end_date || ''}
                                    onChange={(iso) => setForm({ ...form, teardown_end_date: iso || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-option-exp">Geçici Opsiyon Bitiş Tarihi</label>
                                <TrDateInput
                                    id="vm-option-exp"
                                    ariaLabel="Geçici Opsiyon Bitiş Tarihi"
                                    value={form.option_expires_at || ''}
                                    onChange={(iso) => setForm({ ...form, option_expires_at: iso || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-contract-status">Sözleşme Durumu</label>
                                <select
                                    id="vm-contract-status"
                                    value={form.contract_status}
                                    onChange={(e) =>
                                        setForm({ ...form, contract_status: e.target.value as ContractStatus })
                                    }
                                >
                                    <option value="not_started">Henüz Başlanmadı</option>
                                    <option value="draft_sent">Taslak Gönderildi</option>
                                    <option value="signed">İmzalandı</option>
                                </select>
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-contract-signed">Sözleşme İmza Tarihi</label>
                                <TrDateInput
                                    id="vm-contract-signed"
                                    ariaLabel="Sözleşme İmza Tarihi"
                                    value={form.contract_signed_at || ''}
                                    onChange={(iso) => setForm({ ...form, contract_signed_at: iso || null })}
                                />
                            </div>
                        </div>

                        <div className="vm-two-col" style={{ marginTop: 12 }}>
                            <div className="vm-field">
                                <label>Etkinlik Amacı ve Konsept Özeti</label>
                                <textarea
                                    rows={3}
                                    value={form.event_purpose || ''}
                                    onChange={(e) => setForm({ ...form, event_purpose: e.target.value || null })}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Teknik, Ses/Işık ve Catering İhtiyaçları</label>
                                <textarea
                                    rows={3}
                                    value={form.technical_needs || ''}
                                    onChange={(e) => setForm({ ...form, technical_needs: e.target.value || null })}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: YAZIŞMALAR */}
            {tab === 'correspondence' && (
                <div className="vm-wrap">
                    {/* Original Customer Inquiry Reference Strip (so staff see what the customer wrote while replying) */}
                    <div className="vm-card vm-card--incoming" style={{ padding: '14px 16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span className="vm-section-tag vm-section-tag--incoming">MÜŞTERİ TALEBİ (REFERANS)</span>
                                <strong style={{ fontSize: 13 }}>
                                    {request.customer_name}
                                    {request.company_name ? ` — ${request.company_name}` : ''}
                                </strong>
                            </div>
                            <span className="vm-tabular" style={{ fontSize: 12, color: '#475569' }}>
                                Etkinlik: <strong>{request.event_start_date ? formatDateTr(request.event_start_date) : 'Belirsiz'}</strong>
                                {' · '}Alan: <strong>{formatSpacesTr(request.selected_space_codes)}</strong>
                            </span>
                        </div>
                        <div style={{ fontSize: 12.5, color: '#334155', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                            {request.raw_inquiry_text || 'Orijinal mesaj metni girilmemiş.'}
                        </div>
                    </div>

                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>E-posta Hazırlama (Gmail’e Kopyala-Yapıştır)</h3>
                            {activeTemplate?.is_draft_content && !smartMode && (
                                <span className="vm-badge vm-badge--draft">TASLAK ŞABLON İÇERİĞİ</span>
                            )}
                            {isSmartSupportedTpl && smartMode && (
                                <span className="vm-badge vm-badge--verified">Talebe Özel Akıllı Metin</span>
                            )}
                        </div>

                        <div className="vm-banner vm-banner--info" style={{ marginBottom: 14 }}>
                            <span>
                                <strong>Çalışma Akışı:</strong> 1) Şablon ve dili seçin · 2) Metni kontrol edip gerekirse düzenleyin ·
                                3) Konu ve metni kopyalayıp Gmail’den gönderin · 4) Gönderim sonrası
                                mutlaka <strong>“Gönderildi Olarak İşaretle”</strong> butonuna basın.
                            </span>
                        </div>

                        <div className="vm-form-grid" style={{ marginBottom: 12 }}>
                            <div className="vm-field">
                                <label>E-posta Şablonu (E01 – E10)</label>
                                <select
                                    value={tplCode}
                                    onChange={(e) => setTplCode(e.target.value as EmailTemplateCode)}
                                >
                                    {bundle.templates.map((t) => (
                                        <option key={t.code} value={t.code}>
                                            {t.code} — {t.name_tr} {t.is_draft_content ? '(TASLAK)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="vm-field">
                                <label>İletişim Dili</label>
                                <select
                                    value={emailLocale}
                                    onChange={(e) => setEmailLocale(e.target.value as VenueLocale)}
                                >
                                    <option value="tr">Türkçe (TR)</option>
                                    <option value="en">İngilizce (EN)</option>
                                    <option value="el">Yunanca (EL)</option>
                                </select>
                            </div>
                            {tplCode === 'E05' && (
                                <div className="vm-field">
                                    <label>Gönderilecek Teklif Versiyonu (Sadece Bu Talep)</label>
                                    <select
                                        value={selectedE05Quote?.id || ''}
                                        onChange={(e) => setSelectedE05QuoteId(e.target.value)}
                                    >
                                        {requestQuotes.length === 0 && <option value="">Henüz teklif oluşturulmadı</option>}
                                        {requestQuotes.map((q) => {
                                            const invalid = q.status === 'rejected' || q.status === 'superseded';
                                            const qLabel = QUOTE_STATUS_LABELS_TR[q.status].label;
                                            return (
                                                <option key={q.id} value={q.id} disabled={invalid}>
                                                    V{String(q.version_no).padStart(2, '0')} — {q.total_eur.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} EUR ({qLabel}
                                                    {q.pdf_sha256 ? ' · PDF Arşivli' : ' · PDF Bekliyor'})
                                                    {invalid ? ' [Geçersiz]' : ''}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>
                            )}
                        </div>

                        {tplCode === 'E05' && selectedE05Quote && selectedE05Quote.status === 'draft' && (
                            <div className="vm-banner vm-banner--warn" style={{ marginBottom: 12 }}>
                                <span>
                                    <strong>Taslak Teklif Ayrımı:</strong> Seçili{' '}
                                    <strong>V{String(selectedE05Quote.version_no).padStart(2, '0')}</strong> teklifi henüz{' '}
                                    <strong>Taslak</strong> durumundadır ve onaylanmamış ticari koşullar nedeniyle bağlayıcı
                                    nihai sözleşme teklifi sayılmaz. Önce tarayıcıdan PDF kaydedip{' '}
                                    <strong>Gerçek PDF Yükle (.pdf)</strong> ile arşive eklemeniz, ardından Gmail’den
                                    gönderim sonrası <strong>Gönderildi İşaretle</strong> adımıyla dondurmanız önerilir.
                                </span>
                            </div>
                        )}

                        {isSmartSupportedTpl && (
                            <div className="vm-smart-composer" data-testid="vm-smart-email-composer">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                                    <div>
                                        <strong style={{ fontSize: 12.5, color: '#111827' }}>
                                            Talebe Özel Yanıt Oluşturucu (Müşterinin yazdıklarını tekrar sormaz)
                                        </strong>
                                        <div style={{ fontSize: 11.5, color: '#4b5563', marginTop: 2 }}>
                                            Etkinlik türünü seçin ve yalnızca gerçekten eksik olan soruları işaretleyin — metin anında doğal dille güncellenir.
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="vm-btn vm-btn--sm"
                                        onClick={() => setSmartMode((prev) => !prev)}
                                    >
                                        {smartMode ? 'Standart Şablona Geç' : 'Talebe Özel Metni Aç'}
                                    </button>
                                </div>

                                {smartMode && (
                                    <>
                                        <div className="vm-chip-row" style={{ marginBottom: 10 }}>
                                            {(['shoot', 'exhibition', 'conference', 'general'] as SmartEventCategory[]).map((cat) => (
                                                <button
                                                    key={cat}
                                                    type="button"
                                                    className={`vm-chip ${smartCategory === cat ? 'selected' : ''}`}
                                                    onClick={() => handleSelectSmartCategory(cat)}
                                                >
                                                    {SMART_CATEGORY_LABELS_TR[cat]}
                                                </button>
                                            ))}
                                        </div>
                                        <div className="vm-smart-q-grid">
                                            {smartQuestionOptions.map((opt) => (
                                                <label key={opt.id} className="vm-smart-q-item">
                                                    <input
                                                        type="checkbox"
                                                        checked={smartSelectedQIds.includes(opt.id)}
                                                        onChange={() => toggleSmartQuestion(opt.id)}
                                                    />
                                                    <span>{opt.labelTr}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {(tplCode === 'E01' || tplCode === 'E03') && !smartMode && (
                            <div className="vm-banner vm-banner--warn" style={{ marginBottom: 12 }} data-testid="vm-repeat-info-reminder">
                                <span>
                                    <strong>Operatör Hatırlatması ({tplCode}):</strong> Müşterinin daha önce ilettiği bilgileri
                                    (tarih, kurum, etkinlik türü veya konsept detayı) tekrar istemeyin; yalnızca gerçekten eksik
                                    kalan maddeleri metinde bırakın.
                                </span>
                            </div>
                        )}

                        {unresolvedEmailVars.length > 0 && (
                            <div className="vm-banner vm-banner--danger" style={{ marginBottom: 12 }} data-testid="vm-unresolved-vars-banner">
                                <span>
                                    <strong>Eksik Değişken / Manuel Alan Engeli:</strong> Metinde tamamlanması gereken alan(lar)
                                    var: <code>{unresolvedEmailVars.join(', ')}</code>. Bu alanlar düzenlenene kadar{' '}
                                    <strong>Konuyu Kopyala</strong>, <strong>Metni Kopyala</strong> ve{' '}
                                    <strong>Gönderildi Olarak İşaretle</strong> aksiyonları devre dışıdır.
                                </span>
                            </div>
                        )}

                        <div className="vm-field" style={{ marginBottom: 10 }}>
                            <label>E-posta Konusu (Düzenlenebilir)</label>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <input
                                    value={emailSubject}
                                    onChange={(e) => setEmailSubject(e.target.value)}
                                />
                                <button
                                    type="button"
                                    className="vm-btn"
                                    onClick={() => handleCopyText('subject')}
                                    disabled={unresolvedEmailVars.length > 0}
                                    data-testid="vm-copy-subject-btn"
                                    style={{ whiteSpace: 'nowrap' }}
                                >
                                    {copiedField === 'subject' ? <Check size={14} /> : <Copy size={14} />} Konuyu Kopyala
                                </button>
                            </div>
                        </div>

                        <div className="vm-field" style={{ marginBottom: 12 }}>
                            <label>E-posta Metni (Düzenlenebilir)</label>
                            <textarea
                                rows={9}
                                value={emailBody}
                                onChange={(e) => setEmailBody(e.target.value)}
                            />
                        </div>

                        {/* Required Attachments Checklist */}
                        {activeTemplate && (activeTemplate.required_attachments.length > 0 || requiresMarketingDeck) && (
                            <div
                                style={{
                                    background: missingRequiredDeck ? '#fef2f2' : '#f9fafb',
                                    border: `1px solid ${missingRequiredDeck ? '#fecaca' : '#e5e7eb'}`,
                                    borderRadius: 8,
                                    padding: '10px 14px',
                                    marginBottom: 14,
                                }}
                                data-testid="vm-required-attachments-box"
                            >
                                <div style={{ fontSize: 12, fontWeight: 700, color: missingRequiredDeck ? '#991b1b' : '#374151', marginBottom: 6 }}>
                                    Gerekli E-posta Ekleri (Gmail’de Manuel Ekleyin):
                                </div>
                                {missingRequiredDeck && (
                                    <div
                                        style={{ fontSize: 12, color: '#991b1b', marginBottom: 8, lineHeight: 1.5 }}
                                        data-testid="vm-missing-deck-warning"
                                    >
                                        <strong>Eksik Zorunlu Ek ({emailLocale.toUpperCase()}):</strong>{' '}
                                        {MARKETING_DECK_META_BY_LOCALE[emailLocale].languageLabel} Kurumsal Marketing Deck PDF
                                        henüz yüklenmemiş. Farklı dildeki katalog otomatik seçilmez; lütfen{' '}
                                        <strong>Tanımlamalar → Ortak Dokümanlar</strong> ekranından ilgili dildeki PDF
                                        dosyasını yükleyin.
                                    </div>
                                )}
                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                                    {activeTemplate.required_attachments.map((att) => (
                                        <span key={att} className="vm-badge vm-badge--muted">
                                            <Paperclip size={11} /> {formatAttachmentLabelTr(att)}
                                        </span>
                                    ))}
                                    {requiresMarketingDeck && activeLocaleDeck && (
                                        <button
                                            type="button"
                                            className="vm-btn vm-btn--sm"
                                            data-testid="vm-download-locale-deck-btn"
                                            onClick={() => {
                                                if (activeLocaleDeck.storage_path) {
                                                    void handleDownloadPrivateFile(
                                                        activeLocaleDeck.storage_path,
                                                        activeLocaleDeck.file_name || `GRO_Venue_Collection_${emailLocale.toUpperCase()}.pdf`
                                                    );
                                                } else if (activeLocaleDeck.external_url) {
                                                    window.open(activeLocaleDeck.external_url, '_blank', 'noopener,noreferrer');
                                                }
                                            }}
                                        >
                                            <Download size={12} /> İndir ({emailLocale.toUpperCase()}):{' '}
                                            {activeLocaleDeck.file_name || `GRO_Venue_Collection_${emailLocale.toUpperCase()}.pdf`}
                                        </button>
                                    )}
                                    {(tplCode === 'E05' ? selectedE05Quote : latestQuote) && tplCode === 'E05' && (() => {
                                        const q = selectedE05Quote!;
                                        const stdName = getStandardQuoteFileName(q, emailLocale);
                                        return q.pdf_storage_path && q.pdf_sha256 ? (
                                            <button
                                                type="button"
                                                className="vm-btn vm-btn--gold vm-btn--sm"
                                                onClick={() => void handleDownloadPrivateFile(q.pdf_storage_path!, stdName)}
                                            >
                                                <Download size={12} /> Arşivli PDF’i İndir: {stdName}
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="vm-btn vm-btn--gold vm-btn--sm"
                                                onClick={() => handleOpenQuotePdf(q, 'print', emailLocale)}
                                            >
                                                <Printer size={12} /> Yazdır / PDF Kaydet: {stdName}
                                            </button>
                                        );
                                    })()}
                                </div>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="vm-btn"
                                onClick={() => handleCopyText('body')}
                                disabled={unresolvedEmailVars.length > 0}
                                data-testid="vm-copy-body-btn"
                            >
                                {copiedField === 'body' ? <Check size={14} /> : <Copy size={14} />} Metni Kopyala
                            </button>
                            <button
                                type="button"
                                className="vm-btn vm-btn--primary"
                                onClick={handleMarkEmailSent}
                                disabled={saving || !bundle.schemaReady || unresolvedEmailVars.length > 0 || missingRequiredDeck}
                                data-testid="vm-mark-sent-btn"
                            >
                                <Send size={14} /> Gmail’den Gönderdim — Gönderildi Olarak İşaretle
                            </button>
                        </div>
                    </div>

                    {/* Manual Inbound / Phone Note Logger */}
                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>Gelen E-posta veya Telefon Notu Kaydet</h3>
                        </div>
                        <form onSubmit={handleLogInbound}>
                            <div className="vm-form-grid" style={{ marginBottom: 10 }}>
                                <div className="vm-field">
                                    <label>Kayıt Türü</label>
                                    <select
                                        value={inboundMethod}
                                        onChange={(e) =>
                                            setInboundMethod(e.target.value as 'inbound_manual' | 'phone_note')
                                        }
                                    >
                                        <option value="inbound_manual">Gelen Müşteri E-postası (Kopyala-Yapıştır)</option>
                                        <option value="phone_note">Telefon / Yüz Yüze Görüşme Notu</option>
                                    </select>
                                </div>
                                <div className="vm-field">
                                    <label>Konu / Özet *</label>
                                    <input
                                        value={inboundSubject}
                                        onChange={(e) => setInboundSubject(e.target.value)}
                                        placeholder="Ör. Müşteriden revize konsept ve kurulum saati bilgisi"
                                    />
                                </div>
                            </div>
                            <div className="vm-field" style={{ marginBottom: 10 }}>
                                <label>İçerik *</label>
                                <textarea
                                    rows={3}
                                    value={inboundBody}
                                    onChange={(e) => setInboundBody(e.target.value)}
                                    placeholder="Gelen e-posta metnini veya görüşme notlarını buraya yapıştırın..."
                                />
                            </div>
                            <button className="vm-btn" type="submit" disabled={saving || !bundle.schemaReady}>
                                <Plus size={14} /> Yazışma Kaydı Ekle
                            </button>
                        </form>
                    </div>

                    {/* Correspondence History */}
                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>Yazışma Geçmişi ({requestCorrespondences.length})</h3>
                        </div>
                        {requestCorrespondences.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>Henüz kaydedilmiş yazışma yok.</p>
                        ) : (
                            <div className="vm-list">
                                {requestCorrespondences.map((c) => (
                                    <div key={c.id} className="vm-list-item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                                                <span
                                                    className={`vm-badge ${
                                                        c.direction === 'outbound' ? 'vm-badge--verified' : 'vm-badge--draft'
                                                    }`}
                                                >
                                                    {c.direction === 'outbound'
                                                        ? 'Gönderildi (Gmail Manuel)'
                                                        : c.direction === 'inbound'
                                                          ? 'Gelen Müşteri Mesajı'
                                                          : 'Görüşme Notu'}
                                                </span>
                                                {c.template_code && (
                                                    <span className="vm-badge vm-badge--muted">{c.template_code}</span>
                                                )}
                                                <span className="vm-badge vm-badge--muted">{c.locale.toUpperCase()}</span>
                                                {c.attachment_file_name && (
                                                    <span
                                                        className="vm-badge vm-badge--draft"
                                                        title={c.attachment_sha256 ? `Doğrulama kodu: ${c.attachment_sha256}` : undefined}
                                                    >
                                                        <Paperclip size={11} aria-hidden="true" /> {c.attachment_file_name}
                                                    </span>
                                                )}
                                                <strong>{c.subject}</strong>
                                            </div>
                                            <span style={{ fontSize: 11.5, color: '#6b7280' }}>
                                                {formatDateTimeTr(c.confirmed_sent_at)}
                                            </span>
                                        </div>
                                        <pre
                                            style={{
                                                margin: '8px 0 0',
                                                whiteSpace: 'pre-wrap',
                                                fontFamily: 'inherit',
                                                fontSize: 12.5,
                                                color: '#374151',
                                                background: '#fff',
                                                border: '1px solid #e5e7eb',
                                                borderRadius: 6,
                                                padding: '8px 10px',
                                            }}
                                        >
                                            {c.body}
                                        </pre>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 3: TEKLİF & ÖDEMELER */}
            {tab === 'quote_payments' && (
                <div className="vm-wrap">
                    {/* EUR Quote Builder */}
                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>Yeni Fiyat Teklifi Oluştur (EUR)</h3>
                            <span className="vm-badge vm-badge--draft">
                                1 Kurulum + 1 Söküm Dahil · İlave Gün %50
                            </span>
                        </div>

                        <div style={{ marginBottom: 12 }}>
                            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                                Kiralanacak Alan(lar) — Birden Fazla Kat Seçilebilir
                            </label>
                            <div className="vm-chip-row">
                                {ALL_SPACES.map((code) => {
                                    const selected = qSpaces.includes(code);
                                    const stdRate = bundle.rates.find((r) => r.space_code === code)?.daily_rate_eur;
                                    return (
                                        <button
                                            key={code}
                                            type="button"
                                            className={`vm-chip ${selected ? 'selected' : ''}`}
                                            onClick={() => toggleQuoteSpace(code)}
                                        >
                                            {SPACE_CODE_COMPACT_TR[code]}{' '}
                                            {stdRate != null ? `(${stdRate.toLocaleString('tr-TR')} €/gün)` : '· Özel Fiyat'}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="vm-form-grid" style={{ marginBottom: 12 }}>
                            <div className="vm-field">
                                <label>Etkinlik Günü (Tam Gün Bedeli)</label>
                                <input
                                    type="number"
                                    min={1}
                                    value={qEventDays}
                                    onChange={(e) => setQEventDays(Math.max(1, Number(e.target.value) || 1))}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Kurulum Günü (İlk 1 Gün Ücretsiz)</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={qSetupDays}
                                    onChange={(e) => setQSetupDays(Math.max(0, Number(e.target.value) || 0))}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Söküm Günü (İlk 1 Gün Ücretsiz)</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={qTeardownDays}
                                    onChange={(e) => setQTeardownDays(Math.max(0, Number(e.target.value) || 0))}
                                />
                            </div>
                            <div className="vm-field">
                                <label>Teklif Belgesi Dili</label>
                                <select
                                    value={qPdfLocale}
                                    onChange={(e) => setQPdfLocale(e.target.value as VenueLocale)}
                                >
                                    <option value="tr">Türkçe (TR)</option>
                                    <option value="en">İngilizce (EN)</option>
                                    <option value="el">Yunanca (EL)</option>
                                </select>
                            </div>
                            <div className="vm-field">
                                <label htmlFor="vm-quote-valid-until">Teklif Geçerlilik Tarihi (Opsiyonel)</label>
                                <TrDateInput
                                    id="vm-quote-valid-until"
                                    ariaLabel="Teklif Geçerlilik Tarihi"
                                    value={qValidUntil}
                                    onChange={setQValidUntil}
                                />
                            </div>
                        </div>

                        {/* Per-space standard or custom EUR daily rate */}
                        <div
                            style={{
                                background: '#f9fafb',
                                border: '1px solid #e5e7eb',
                                borderRadius: 8,
                                padding: 12,
                                marginBottom: 12,
                            }}
                        >
                            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#374151', marginBottom: 4 }}>
                                Günlük Mekân Kira Bedeli (EUR)
                            </div>
                            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 10 }}>
                                Standart tarife henüz girilmediği için bu teklif için belirlenen günlük kira tutarını Euro cinsinden yazın.
                            </div>
                            <div className="vm-form-grid">
                                {qSpaces.map((code) => {
                                    const stdRate = bundle.rates.find((r) => r.space_code === code)?.daily_rate_eur;
                                    return (
                                        <div key={code} className="vm-field">
                                            <label>
                                                {SPACE_CODE_COMPACT_TR[code]} — Günlük Bedel (EUR)
                                                {stdRate != null ? ` (Standart: ${stdRate.toLocaleString('tr-TR')} €)` : ''}
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                step="50"
                                                placeholder={stdRate != null ? String(stdRate) : 'Ör. 3500'}
                                                value={qCustomRates[code] ?? ''}
                                                onChange={(e) =>
                                                    setQCustomRates({ ...qCustomRates, [code]: e.target.value })
                                                }
                                            />
                                        </div>
                                    );
                                })}
                                <div className="vm-field">
                                    <label>Fiyat Notu / Onay Gerekçesi (Özel fiyat girildiyse zorunlu)</label>
                                    <input
                                        value={qCustomReason}
                                        onChange={(e) => setQCustomReason(e.target.value)}
                                        placeholder="Ör. Yönetim kurulu onaylı 1 günlük çekim bedeli"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 4 Extra Service Groups */}
                        <div style={{ marginBottom: 12 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 8 }}>
                                Ek Hizmet Grupları (EUR) — Tutar ve Kısa Açıklama
                            </div>
                            <div className="vm-two-col">
                                {SERVICE_GROUPS.map((g) => (
                                    <div
                                        key={g}
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '115px 1fr',
                                            gap: 8,
                                            alignItems: 'center',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: 8,
                                            padding: 8,
                                        }}
                                    >
                                        <div className="vm-field">
                                            <label>{SERVICE_GROUP_LABELS_TR[g]}</label>
                                            <input
                                                type="number"
                                                min={0}
                                                placeholder="0 €"
                                                value={qServices[g].amount}
                                                onChange={(e) =>
                                                    setQServices({
                                                        ...qServices,
                                                        [g]: { ...qServices[g], amount: e.target.value },
                                                    })
                                                }
                                            />
                                        </div>
                                        <div className="vm-field">
                                            <label>Kısa Açıklama</label>
                                            <input
                                                placeholder="Kapsam notu..."
                                                value={qServices[g].description}
                                                onChange={(e) =>
                                                    setQServices({
                                                        ...qServices,
                                                        [g]: { ...qServices[g], description: e.target.value },
                                                    })
                                                }
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="vm-field" style={{ marginBottom: 12 }}>
                            <label>Ticari Not / Teklif Alt Koşulu (Opsiyonel)</label>
                            <input
                                value={qTermsNote}
                                onChange={(e) => setQTermsNote(e.target.value)}
                                placeholder="Ör. Geçerlilik süresi 14 gündür. KDV ve kur tarihi sözleşmede netleştirilir."
                            />
                        </div>

                        {/* Calculation Preview */}
                        {!quotePreview.ok ? (
                            <div className="vm-banner vm-banner--warn" style={{ marginBottom: 12 }}>
                                <span>{quotePreview.error}</span>
                            </div>
                        ) : (
                            <div className="vm-banner vm-banner--success" style={{ marginBottom: 12 }}>
                                <span>
                                    <strong>Hesaplanan Teklif Özeti:</strong> Mekân {quotePreview.spaceSubtotalEur.toLocaleString('tr-TR')} €
                                    {' + '}İlave Kurulum/Söküm {quotePreview.extraDaysSubtotalEur.toLocaleString('tr-TR')} €
                                    {' + '}Ek Hizmetler {quotePreview.servicesSubtotalEur.toLocaleString('tr-TR')} €
                                    {' = '}
                                    <strong>{quotePreview.totalEur.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} EUR</strong>
                                </span>
                                <button
                                    type="button"
                                    className="vm-btn vm-btn--primary"
                                    onClick={handleCreateQuote}
                                    disabled={saving || !bundle.schemaReady}
                                >
                                    <Plus size={14} /> Taslak Teklif Versiyonu Kaydet
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Saved Quote Versions */}
                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>Hazırlanan Teklifler ({requestQuotes.length})</h3>
                        </div>
                        {requestQuotes.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>Henüz oluşturulmuş teklif yok.</p>
                        ) : (
                            <div className="vm-list">
                                {requestQuotes.map((q) => {
                                    const qSt = QUOTE_STATUS_LABELS_TR[q.status];
                                    const hasBinaryPdf = Boolean(q.pdf_storage_path && q.pdf_sha256);
                                    const pdfUploadLocked = Boolean((q.locked_at || q.status !== 'draft') && hasBinaryPdf);
                                    return (
                                    <div key={q.id} className="vm-list-item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                                <strong>Teklif v{q.version_no}</strong>
                                                <span className="vm-badge" style={{ background: qSt.bg, color: qSt.color }}>
                                                    {qSt.label}
                                                </span>
                                                {q.is_draft_commercial_pdf && (
                                                    <span className="vm-badge vm-badge--draft">Taslak Koşullar</span>
                                                )}
                                                {q.locked_at && (
                                                    <span className="vm-badge vm-badge--verified">Fiyatı Kilitli</span>
                                                )}
                                                {hasBinaryPdf && (
                                                    <span
                                                        className="vm-badge vm-badge--verified"
                                                        title={`Doğrulama kodu (SHA-256): ${q.pdf_sha256}`}
                                                    >
                                                        PDF Kaydedildi
                                                    </span>
                                                )}
                                                {q.uses_custom_rate && (
                                                    <span className="vm-badge vm-badge--draft">Özel Günlük Fiyat</span>
                                                )}
                                                <strong className="vm-tabular" style={{ fontSize: 15 }}>
                                                    {q.total_eur.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} EUR
                                                </strong>
                                                <span style={{ fontSize: 12, color: '#6b7280' }}>
                                                    ({formatSpacesTr(q.selected_space_codes)} · {q.event_days} gün etkinlik, {q.setup_days} gün kurulum, {q.teardown_days} gün söküm)
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--sm"
                                                    onClick={() => handleOpenQuotePdf(q, 'preview')}
                                                >
                                                    <Eye size={13} aria-hidden="true" /> Önizle (A4)
                                                </button>
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--sm"
                                                    onClick={() => handleOpenQuotePdf(q, 'print')}
                                                >
                                                    <Printer size={13} aria-hidden="true" /> Yazdır / PDF Kaydet
                                                </button>
                                                {!pdfUploadLocked && (
                                                    <label
                                                        className="vm-btn vm-btn--primary vm-btn--sm"
                                                        style={{ cursor: saving || !bundle.schemaReady ? 'not-allowed' : 'pointer' }}
                                                    >
                                                        <Upload size={13} aria-hidden="true" /> PDF Yükle (.pdf)
                                                        <input
                                                            type="file"
                                                            accept="application/pdf,.pdf"
                                                            style={{ display: 'none' }}
                                                            disabled={saving || !bundle.schemaReady}
                                                            onChange={(e) => void handleUploadQuoteBinaryPdf(q, e)}
                                                        />
                                                    </label>
                                                )}
                                                {hasBinaryPdf && (
                                                    <button
                                                        type="button"
                                                        className="vm-btn vm-btn--gold vm-btn--sm"
                                                        onClick={() =>
                                                            void handleDownloadPrivateFile(
                                                                q.pdf_storage_path!,
                                                                q.pdf_file_name || getStandardQuoteFileName(q)
                                                            )
                                                        }
                                                    >
                                                        <Download size={13} aria-hidden="true" /> Kayıtlı PDF’i İndir
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--sm"
                                                    onClick={() => handleSaveQuoteHtmlSnapshot(q)}
                                                    disabled={saving || !bundle.schemaReady}
                                                    title="Yardımcı web önizleme kopyasını arşive kaydeder"
                                                >
                                                    <Save size={13} aria-hidden="true" /> Web Kopyası Kaydet
                                                </button>
                                                {q.status === 'draft' && (
                                                    <button
                                                        type="button"
                                                        className="vm-btn vm-btn--sm"
                                                        onClick={() => handleQuoteStatusChange(q, 'sent')}
                                                        disabled={saving || !bundle.schemaReady}
                                                    >
                                                        Gönderildi İşaretle
                                                    </button>
                                                )}
                                                {(q.status === 'draft' || q.status === 'sent') && (
                                                    <button
                                                        type="button"
                                                        className="vm-btn vm-btn--gold vm-btn--sm"
                                                        onClick={() => handleQuoteStatusChange(q, 'accepted')}
                                                        disabled={saving || !bundle.schemaReady}
                                                    >
                                                        Kabul Edildi (%50+%50 Plan)
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <div style={{ fontSize: 11.5, color: '#6b7280', marginTop: 4 }}>
                                            Dosya Adı: <code>{getStandardQuoteFileName(q)}</code>
                                            {q.valid_until ? ` · Geçerlilik: ${formatDateTr(q.valid_until)}` : ''}
                                            {!hasBinaryPdf ? ' · PDF henüz yüklenmedi (Önce “Yazdır / PDF Kaydet” ile bilgisayara indirip “PDF Yükle (.pdf)” ile dosyaya ekleyin).' : ''}
                                        </div>
                                        {q.custom_rate_reason && (
                                            <div style={{ fontSize: 12, color: '#92400e', marginTop: 4 }}>
                                                Özel fiyat gerekçesi: {q.custom_rate_reason}
                                            </div>
                                        )}
                                        <div style={{ fontSize: 12, color: '#4b5563', marginTop: 6 }}>
                                            {q.items.map((it) => (
                                                <div key={it.id}>
                                                    • {it.label}: {it.quantity} × {it.unit_price_eur.toLocaleString('tr-TR')} € ={' '}
                                                    <strong>{it.line_total_eur.toLocaleString('tr-TR')} €</strong>
                                                    {it.description ? ` (${it.description})` : ''}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Manual TL Payments (%50 + %50) */}
                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>Tahsilatlar (TL — Manuel Kayıt) ve Sözleşme Kontrolü</h3>
                            <span className={`vm-badge ${confirmedReadiness.ready ? 'vm-badge--verified' : 'vm-badge--draft'}`}>
                                {confirmedReadiness.ready
                                    ? 'Kesin Rezervasyon Şartları Hazır'
                                    : `Eksik: ${confirmedReadiness.missing.join(' / ')}`}
                            </span>
                        </div>

                        <div className="vm-banner vm-banner--info" style={{ marginBottom: 12 }}>
                            <span>
                                Teklifler EUR bazında hazırlanır; tahsilatlar fiili <strong>TL tutarı</strong>, ödeme tarihi
                                ve varsa uygulanan kur bilgisi ile manuel kaydedilir. Kur ve vergi politikası netleşmeden
                                otomatik kur dönüşümü ile borç kapatma yapılmaz.
                            </span>
                        </div>

                        {requestPayments.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>
                                Bir teklif "Kabul Edildi" olarak işaretlendiğinde %50 kabul günü + %50 etkinlik günü ödeme
                                kalemleri otomatik oluşturulur.
                            </p>
                        ) : (
                            <div className="vm-list">
                                {requestPayments.map((p) => {
                                    const d = payDrafts[p.id];
                                    if (!d) return null;
                                    return (
                                        <div key={p.id} className="vm-list-item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                                                <strong>{p.label}</strong>
                                                <span style={{ fontSize: 12.5, color: '#374151' }}>
                                                    Planlanan EUR Referansı:{' '}
                                                    <strong>
                                                        {p.planned_eur_amount != null
                                                            ? `${p.planned_eur_amount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} EUR`
                                                            : '—'}
                                                    </strong>
                                                    {p.due_date ? ` · Vade: ${formatDateTr(p.due_date)}` : ''}
                                                </span>
                                            </div>
                                            <div className="vm-form-grid">
                                                <div className="vm-field">
                                                    <label>Ödeme Durumu</label>
                                                    <select
                                                        value={d.status}
                                                        onChange={(e) =>
                                                            setPayDrafts({
                                                                ...payDrafts,
                                                                [p.id]: { ...d, status: e.target.value as VenuePayment['status'] },
                                                            })
                                                        }
                                                    >
                                                        <option value="pending">Bekliyor</option>
                                                        <option value="partial">Kısmi Tahsilat</option>
                                                        <option value="paid">Tahsil Edildi (TL)</option>
                                                        <option value="waived">Muaf / Vazgeçildi</option>
                                                    </select>
                                                </div>
                                                <div className="vm-field">
                                                    <label>Fiili Tahsilat Tutarı (TL)</label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        step="0.01"
                                                        value={d.paid_amount_try}
                                                        onChange={(e) =>
                                                            setPayDrafts({
                                                                ...payDrafts,
                                                                [p.id]: { ...d, paid_amount_try: e.target.value },
                                                            })
                                                        }
                                                        placeholder="Ör. 195000"
                                                    />
                                                </div>
                                                <div className="vm-field">
                                                    <label>Uygulanan Kur (Opsiyonel Bilgi)</label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        step="0.0001"
                                                        value={d.applied_fx_rate}
                                                        onChange={(e) =>
                                                            setPayDrafts({
                                                                ...payDrafts,
                                                                [p.id]: { ...d, applied_fx_rate: e.target.value },
                                                            })
                                                        }
                                                        placeholder="Ör. 39.25"
                                                    />
                                                </div>
                                                <div className="vm-field">
                                                    <label htmlFor={`vm-pay-date-${p.id}`}>Ödeme Tarihi</label>
                                                    <TrDateInput
                                                        id={`vm-pay-date-${p.id}`}
                                                        ariaLabel="Ödeme Tarihi"
                                                        value={d.paid_at}
                                                        onChange={(iso) =>
                                                            setPayDrafts({
                                                                ...payDrafts,
                                                                [p.id]: { ...d, paid_at: iso },
                                                            })
                                                        }
                                                    />
                                                </div>
                                                <div className="vm-field">
                                                    <label>Dekont / Açıklama Notu</label>
                                                    <input
                                                        value={d.payment_note}
                                                        onChange={(e) =>
                                                            setPayDrafts({
                                                                ...payDrafts,
                                                                [p.id]: { ...d, payment_note: e.target.value },
                                                            })
                                                        }
                                                        placeholder="Havale referansı..."
                                                    />
                                                </div>
                                            </div>
                                            <div style={{ marginTop: 10 }}>
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--primary vm-btn--sm"
                                                    onClick={() => handleSavePayment(p)}
                                                    disabled={saving || !bundle.schemaReady}
                                                >
                                                    <Save size={13} /> Tahsilatı Kaydet
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 4: BELGELER */}
            {tab === 'files' && (
                <div className="vm-wrap">
                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>Müşteri Belgeleri (Güvenli Vakıf Arşivi)</h3>
                        </div>

                        <div className="vm-banner vm-banner--info" style={{ marginBottom: 14 }}>
                            <span>
                                Müşteri belgeleri herkese açık olarak yayınlanmaz; yalnızca yetkili vakıf yöneticilerinin
                                erişebildiği güvenli arşivde saklanır ve indirme sırasında tek kullanımlık güvenli bağlantı ile açılır.
                            </span>
                        </div>

                        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 16 }}>
                            <div className="vm-field" style={{ minWidth: 220 }}>
                                <label>Belge Kategorisi</label>
                                <select
                                    value={uploadCategory}
                                    onChange={(e) => setUploadCategory(e.target.value as VenueFileCategory)}
                                >
                                    {FILE_CATEGORIES.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {FILE_CATEGORY_LABELS_TR[cat]}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <label className="vm-btn vm-btn--primary" style={{ cursor: 'pointer' }}>
                                <Upload size={14} /> {uploading ? 'Yükleniyor…' : 'Belge Yükle (Maks. 25 MB)'}
                                <input
                                    type="file"
                                    style={{ display: 'none' }}
                                    onChange={handleUploadFile}
                                    disabled={uploading || !bundle.schemaReady}
                                />
                            </label>
                        </div>

                        {requestFiles.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>
                                Bu talep dosyasına yüklenmiş belge bulunmuyor.
                            </p>
                        ) : (
                            <div className="vm-list">
                                {requestFiles.map((f) => (
                                    <div key={f.id} className="vm-list-item">
                                        <div>
                                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                                <span className="vm-badge vm-badge--muted">
                                                    {FILE_CATEGORY_LABELS_TR[f.category] || f.category}
                                                </span>
                                                {f.doc_kind === 'quote_binary_pdf' && (
                                                    <span className="vm-badge vm-badge--verified">Gerçek PDF (.pdf)</span>
                                                )}
                                                {f.doc_kind === 'quote_html_snapshot' && (
                                                    <span className="vm-badge vm-badge--draft">HTML Önizleme (.html)</span>
                                                )}
                                                <strong>{f.file_name}</strong>
                                            </div>
                                            <div style={{ fontSize: 11.5, color: '#6b7280', marginTop: 3 }}>
                                                {f.size_bytes ? `${Math.round(f.size_bytes / 1024)} KB · ` : ''}
                                                Yükleme: {formatDateTr(f.created_at)}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            className="vm-btn vm-btn--sm"
                                            onClick={() => handleDownloadPrivateFile(f.storage_path, f.file_name)}
                                        >
                                            <Download size={13} /> Güvenli İndir
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Shared Corporate Marketing Decks (TR / EN / EL) */}
                    <div className="vm-card">
                        <div className="vm-card-head">
                            <h3>
                                <FileText size={16} /> Ortak Dokümanlar — Kurumsal Mekân Katalogları (TR / EN / EL)
                            </h3>
                        </div>
                        <p style={{ margin: '0 0 10px', fontSize: 13, color: '#4b5563' }}>
                            E01 ve E02 e-postalarında seçili dile göre yalnızca eşleşen dildeki katalog önerilir. Güncelleme
                            işlemi Tanımlamalar → Ortak Dokümanlar sekmesinden yapılır.
                        </p>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {(['tr', 'en', 'el'] as VenueLocale[]).map((loc) => {
                                const doc = getMarketingDeckForLocale(bundle.sharedDocuments, loc);
                                const meta = MARKETING_DECK_META_BY_LOCALE[loc];
                                return doc ? (
                                    <button
                                        key={loc}
                                        type="button"
                                        className="vm-btn vm-btn--sm"
                                        onClick={() => {
                                            if (doc.storage_path) {
                                                void handleDownloadPrivateFile(
                                                    doc.storage_path,
                                                    doc.file_name || `GRO_Venue_Collection_${loc.toUpperCase()}.pdf`
                                                );
                                            } else if (doc.external_url) {
                                                window.open(doc.external_url, '_blank', 'noopener,noreferrer');
                                            }
                                        }}
                                    >
                                        <Download size={13} /> {meta.shortLabel}: {doc.file_name || meta.languageLabel} (
                                        {doc.version_label})
                                    </button>
                                ) : (
                                    <span key={loc} className="vm-badge vm-badge--unverified">
                                        {meta.shortLabel} Katalog Eksik
                                    </span>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 5: GEÇMİŞ (APPEND-ONLY ACTIVITY LOG) */}
            {tab === 'history' && (
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3>İşlem Geçmişi (Değiştirilemez Denetim Kaydı)</h3>
                    </div>
                    {requestLogs.length === 0 ? (
                        <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>Henüz işlem geçmişi kaydı yok.</p>
                    ) : (
                        <div className="vm-list">
                            {requestLogs.map((l) => (
                                <div key={l.id} className="vm-list-item">
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: 13 }}>{l.summary_tr}</div>
                                        <div style={{ fontSize: 11.5, color: '#6b7280', marginTop: 2 }}>
                                            {ACTIVITY_ACTION_LABELS_TR[l.action_type] || l.action_type} · {l.actor_email || 'Yetkili Yönetici'}
                                        </div>
                                    </div>
                                    <span style={{ fontSize: 11.5, color: '#6b7280' }}>
                                        {formatDateTimeTr(l.created_at)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
