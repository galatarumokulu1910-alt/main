import { useMemo, useState } from 'react';
import {
    Archive,
    ArrowRight,
    Clock,
    DownloadCloud,
    History,
    Plus,
    Search,
    X,
} from 'lucide-react';
import {
    CHANNEL_LABELS_TR,
    computeOverviewSummary,
    formatDateTr,
    formatSpacesTr,
    SPACE_CODE_COMPACT_TR,
    SPACE_CODE_SHORT_TR,
    STATUS_LABELS_TR,
} from '../../../../services/venueManagement/domain';
import {
    archiveWebInquiry,
    createManualVenueRequest,
    importWebInquiryToCaseFile,
    type VenueManagementBundle,
} from '../../../../services/venueManagement/repository';
import type {
    VenueLocale,
    VenueRequestChannel,
    VenueRequestStatus,
    VenueSpaceCode,
    WebVenueInquiryRecord,
} from '../../../../services/venueManagement/types';
import type { VenueRequestsQuickFilter } from './VenueManagementShell';
import TrDateInput from './TrDateInput';
import VenueRequestDetail from './VenueRequestDetail';

interface VenueRequestsProps {
    bundle: VenueManagementBundle;
    selectedRequestId: string | null;
    onSelectRequest: (requestId: string | null) => void;
    onRefresh: () => Promise<void>;
    autoOpenCreateModal?: boolean;
    onConsumedAutoCreate?: () => void;
    quickFilter?: VenueRequestsQuickFilter;
    onClearQuickFilter?: () => void;
}

const ALL_SPACES: VenueSpaceCode[] = ['L1', 'L2', 'L3', 'ALL', 'MEZZ'];

const QUICK_FILTER_LABELS: Record<Exclude<VenueRequestsQuickFilter, 'all'>, string> = {
    unanswered: 'Cevaplanmamış Talepler',
    waiting_info: 'Bilgi Beklenen Talepler',
    follow_up_due: 'Takip Günü Gelen / Gecikenler',
    quotes_to_prepare: 'Hazırlanacak Teklifler',
    quotes_awaiting: 'Karar Beklenen Teklifler',
    pending_payments: 'Bekleyen Ödemeler',
};

const CONCEPT_SHORT_TR: Record<string, { label: string; cls: string }> = {
    pending: { label: 'Konsept: Bekliyor', cls: 'vm-badge--draft' },
    needs_info: { label: 'Konsept: Ek Bilgi', cls: 'vm-badge--draft' },
    approved: { label: 'Konsept: Uygun', cls: 'vm-badge--verified' },
    rejected: { label: 'Konsept: Uygun Değil', cls: 'vm-badge--unverified' },
};

export default function VenueRequests({
    bundle,
    selectedRequestId,
    onSelectRequest,
    onRefresh,
    autoOpenCreateModal,
    onConsumedAutoCreate,
    quickFilter = 'all',
    onClearQuickFilter,
}: VenueRequestsProps) {
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | VenueRequestStatus>('all');
    const [localeFilter, setLocaleFilter] = useState<'all' | VenueLocale>('all');
    const [spaceFilter, setSpaceFilter] = useState<'all' | VenueSpaceCode>('all');
    const [showHistorical, setShowHistorical] = useState(false);

    const [showCreateModal, setShowCreateModal] = useState(Boolean(autoOpenCreateModal));
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const [newReq, setNewReq] = useState({
        customer_name: '',
        company_name: '',
        customer_email: '',
        customer_phone: '',
        channel: 'email' as VenueRequestChannel,
        locale: 'tr' as VenueLocale,
        raw_inquiry_text: '',
        event_title: '',
        event_start_date: '',
        selected_space_codes: [] as VenueSpaceCode[],
        next_action: 'E01 ilk yanıtı hazırla',
        follow_up_date: new Date().toISOString().slice(0, 10),
        is_historical_record: false,
    });

    if (autoOpenCreateModal && !showCreateModal) {
        setShowCreateModal(true);
        onConsumedAutoCreate?.();
    } else if (autoOpenCreateModal) {
        onConsumedAutoCreate?.();
    }

    const selectedRequest = useMemo(
        () => (selectedRequestId ? bundle.requests.find((r) => r.id === selectedRequestId) || null : null),
        [bundle.requests, selectedRequestId]
    );

    const todayIso = new Date().toISOString().slice(0, 10);

    const historicalCount = useMemo(
        () => bundle.requests.filter((r) => r.is_historical_record).length,
        [bundle.requests]
    );

    const quickFilterIds = useMemo<Set<string> | null>(() => {
        if (quickFilter === 'all') return null;
        const summary = computeOverviewSummary(bundle.requests, bundle.quotes, bundle.payments, todayIso);
        switch (quickFilter) {
            case 'unanswered':
                return new Set(summary.unanswered.map((r) => r.id));
            case 'waiting_info':
                return new Set(summary.waitingInfo.map((r) => r.id));
            case 'follow_up_due':
                return new Set(summary.followUpDue.map((r) => r.id));
            case 'quotes_to_prepare':
                return new Set(summary.quotesToPrepare.map((r) => r.id));
            case 'quotes_awaiting':
                return new Set(summary.quotesAwaitingDecision.map((r) => r.id));
            case 'pending_payments':
                return new Set(summary.pendingPayments.map((p) => p.request.id));
            default:
                return null;
        }
    }, [quickFilter, bundle.requests, bundle.quotes, bundle.payments, todayIso]);

    const filteredRequests = useMemo(() => {
        const q = search.trim().toLowerCase();
        return bundle.requests
            .filter((r) => {
                if (!showHistorical && r.is_historical_record) return false;
                if (quickFilterIds && !quickFilterIds.has(r.id)) return false;
                if (statusFilter !== 'all' && r.status !== statusFilter) return false;
                if (localeFilter !== 'all' && r.locale !== localeFilter) return false;
                if (spaceFilter !== 'all' && !r.selected_space_codes.includes(spaceFilter)) return false;
                if (q) {
                    const hay = [
                        r.reference_code,
                        r.customer_name,
                        r.company_name,
                        r.customer_email,
                        r.event_title,
                        r.next_action,
                    ]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => {
                // Keep active operational requests always above historical/archive rows
                if (a.is_historical_record !== b.is_historical_record) {
                    return a.is_historical_record ? 1 : -1;
                }
                return b.created_at.localeCompare(a.created_at);
            });
    }, [bundle.requests, search, statusFilter, localeFilter, spaceFilter, showHistorical, quickFilterIds]);

    if (selectedRequest) {
        return (
            <VenueRequestDetail
                request={selectedRequest}
                bundle={bundle}
                onBack={() => onSelectRequest(null)}
                onOpenRequest={(id) => onSelectRequest(id)}
                onRefresh={onRefresh}
            />
        );
    }

    const handleImportWebInquiry = async (inq: WebVenueInquiryRecord) => {
        setFeedback(null);
        setErrorMsg(null);
        setBusy(true);
        try {
            const created = await importWebInquiryToCaseFile(inq);
            await onRefresh();
            setFeedback(`Web başvurusu işlem dosyasına aktarıldı: ${created.reference_code}`);
            onSelectRequest(created.id);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Aktarım başarısız oldu.');
        } finally {
            setBusy(false);
        }
    };

    const handleArchiveWebInquiry = async (inq: WebVenueInquiryRecord) => {
        const confirmed = window.confirm(
            `"${inq.full_name}" web başvurusunu (ör. test veya mükerrer kayıt) arşivleyip bu listeden gizlemek istiyor musunuz?\n\nOrijinal kayıt silinmez; "Ham Web Formları & Aboneler" bölümünde saklanmaya devam eder.`
        );
        if (!confirmed) return;
        setFeedback(null);
        setErrorMsg(null);
        setBusy(true);
        try {
            await archiveWebInquiry(inq.id);
            await onRefresh();
            setFeedback(`"${inq.full_name}" başvurusu arşivlendi ve aktarım listesinden kaldırıldı.`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Arşivleme başarısız oldu.');
        } finally {
            setBusy(false);
        }
    };

    const handleCreateManual = async (e: React.FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        setErrorMsg(null);
        setBusy(true);
        try {
            const created = await createManualVenueRequest({
                customer_name: newReq.customer_name,
                company_name: newReq.company_name || undefined,
                customer_email: newReq.customer_email || undefined,
                customer_phone: newReq.customer_phone || undefined,
                channel: newReq.channel,
                locale: newReq.locale,
                raw_inquiry_text: newReq.raw_inquiry_text || undefined,
                event_title: newReq.event_title || undefined,
                event_start_date: newReq.event_start_date || undefined,
                selected_space_codes: newReq.selected_space_codes,
                next_action: newReq.is_historical_record ? undefined : newReq.next_action,
                follow_up_date: newReq.is_historical_record ? undefined : newReq.follow_up_date,
                is_historical_record: newReq.is_historical_record,
            });
            setShowCreateModal(false);
            setNewReq({
                customer_name: '',
                company_name: '',
                customer_email: '',
                customer_phone: '',
                channel: 'email',
                locale: 'tr',
                raw_inquiry_text: '',
                event_title: '',
                event_start_date: '',
                selected_space_codes: [],
                next_action: 'E01 ilk yanıtı hazırla',
                follow_up_date: new Date().toISOString().slice(0, 10),
                is_historical_record: false,
            });
            await onRefresh();
            onSelectRequest(created.id);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Talep oluşturulamadı.');
        } finally {
            setBusy(false);
        }
    };

    const toggleNewSpace = (code: VenueSpaceCode) => {
        setNewReq((prev) => ({
            ...prev,
            selected_space_codes: prev.selected_space_codes.includes(code)
                ? prev.selected_space_codes.filter((c) => c !== code)
                : [...prev.selected_space_codes, code],
        }));
    };

    return (
        <div className="vm-wrap">
            {feedback && <div className="vm-banner vm-banner--success" role="status" aria-live="polite">{feedback}</div>}
            {errorMsg && <div className="vm-banner vm-banner--danger" role="alert" aria-live="polite">{errorMsg}</div>}

            {/* Unimported Web Inquiries Banner (Prevents duplicates via source_inquiry_id) */}
            {bundle.unimportedWebInquiries.length > 0 && (
                <div className="vm-card" style={{ borderColor: '#f59e0b', background: '#fffbeb' }}>
                    <div className="vm-card-head">
                        <h3 style={{ color: '#92400e' }}>
                            <DownloadCloud size={17} aria-hidden="true" /> Eski / Henüz Aktarılmamış Web Talepleri (
                            {bundle.unimportedWebInquiries.length})
                        </h3>
                        <span style={{ fontSize: 12, color: '#92400e' }}>
                            Yeni web başvuruları otomatik dosya açar. Test veya mükerrer kayıtları “Yoksay / Arşivle” ile silmeden bu kutudan kaldırabilirsiniz.
                        </span>
                    </div>
                    <div className="vm-list">
                        {bundle.unimportedWebInquiries.slice(0, 5).map((inq) => (
                            <div key={inq.id} className="vm-list-item" style={{ background: '#fff' }}>
                                <div>
                                    <strong>{inq.full_name}</strong>
                                    {inq.company ? ` — ${inq.company}` : ''}{' '}
                                    <span className="vm-badge vm-badge--muted">{(inq.locale || 'tr').toUpperCase()}</span>
                                    <div className="vm-meta-dates" style={{ fontSize: 12, color: '#6b7280', marginTop: 3 }}>
                                        {inq.email} · {inq.event_type || 'Etkinlik türü belirtilmemiş'} ·{' '}
                                        <strong>Etkinlik:</strong>{' '}
                                        {inq.proposed_date ? formatDateTr(inq.proposed_date) : 'Tarih esnek'} ·{' '}
                                        <strong>Talep:</strong> {formatDateTr(inq.created_at)}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        className="vm-btn vm-btn--sm"
                                        onClick={() => handleArchiveWebInquiry(inq)}
                                        disabled={busy || !bundle.schemaReady}
                                        title="Test veya mükerrer kaydı silmeden bu listeden gizle"
                                    >
                                        <Archive size={13} aria-hidden="true" /> Yoksay / Arşivle
                                    </button>
                                    <button
                                        type="button"
                                        className="vm-btn vm-btn--gold vm-btn--sm"
                                        onClick={() => handleImportWebInquiry(inq)}
                                        disabled={busy || !bundle.schemaReady}
                                    >
                                        İşlem Dosyasına Aktar <ArrowRight size={13} aria-hidden="true" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Filter & Action Toolbar */}
            <div className="vm-card">
                <div className="vm-card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <h3>Kiralama Talepleri ({filteredRequests.length})</h3>
                        {quickFilter !== 'all' && (
                            <span className="vm-badge" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }}>
                                Hızlı Filtre: {QUICK_FILTER_LABELS[quickFilter]}
                                {onClearQuickFilter && (
                                    <button
                                        type="button"
                                        onClick={onClearQuickFilter}
                                        aria-label="Hızlı filtreyi kaldır"
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            padding: 0,
                                            marginLeft: 4,
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            color: '#92400e',
                                        }}
                                    >
                                        <X size={12} aria-hidden="true" />
                                    </button>
                                )}
                            </span>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            className="vm-btn"
                            onClick={() => {
                                setNewReq((prev) => ({ ...prev, is_historical_record: true }));
                                setShowCreateModal(true);
                            }}
                            disabled={!bundle.schemaReady}
                        >
                            <History size={14} aria-hidden="true" /> Geçmiş Kiralama Kaydı Ekle
                        </button>
                        <button
                            type="button"
                            className="vm-btn vm-btn--primary"
                            onClick={() => {
                                setNewReq((prev) => ({ ...prev, is_historical_record: false }));
                                setShowCreateModal(true);
                            }}
                            disabled={!bundle.schemaReady}
                        >
                            <Plus size={15} aria-hidden="true" /> Yeni Talep Ekle
                        </button>
                    </div>
                </div>

                <div className="vm-form-grid" style={{ marginBottom: 14 }}>
                    <div className="vm-field">
                        <label htmlFor="vm-req-search">
                            <Search size={12} style={{ verticalAlign: 'middle' }} aria-hidden="true" /> Ara (Ref No, Müşteri, Kurum, Etkinlik)
                        </label>
                        <input
                            id="vm-req-search"
                            name="requestSearch"
                            autoComplete="off"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Ör. GRO-2026 veya kurum adı…"
                        />
                    </div>
                    <div className="vm-field">
                        <label htmlFor="vm-req-status">Durum</label>
                        <select
                            id="vm-req-status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as 'all' | VenueRequestStatus)}
                        >
                            <option value="all">Tüm Durumlar</option>
                            {(Object.keys(STATUS_LABELS_TR) as VenueRequestStatus[]).map((st) => (
                                <option key={st} value={st}>
                                    {STATUS_LABELS_TR[st].label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="vm-field">
                        <label htmlFor="vm-req-locale">İletişim Dili</label>
                        <select
                            id="vm-req-locale"
                            value={localeFilter}
                            onChange={(e) => setLocaleFilter(e.target.value as 'all' | VenueLocale)}
                        >
                            <option value="all">Tüm Diller (TR / EN / EL)</option>
                            <option value="tr">Türkçe (TR)</option>
                            <option value="en">İngilizce (EN)</option>
                            <option value="el">Yunanca (EL)</option>
                        </select>
                    </div>
                    <div className="vm-field">
                        <label htmlFor="vm-req-space">Alan</label>
                        <select
                            id="vm-req-space"
                            value={spaceFilter}
                            onChange={(e) => setSpaceFilter(e.target.value as 'all' | VenueSpaceCode)}
                        >
                            <option value="all">Tüm Alanlar</option>
                            {ALL_SPACES.map((c) => (
                                <option key={c} value={c}>
                                    {SPACE_CODE_SHORT_TR[c]}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <label
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12.5,
                        color: '#4b5563',
                        marginBottom: 12,
                        cursor: 'pointer',
                    }}
                >
                    <input
                        type="checkbox"
                        checked={showHistorical}
                        onChange={(e) => setShowHistorical(e.target.checked)}
                    />
                    <Archive size={13} aria-hidden="true" /> Geçmiş / Arşiv Kayıtlarını Listede Göster
                    {historicalCount > 0 ? ` (${historicalCount} kayıt${showHistorical ? ' görünür' : ' gizli'})` : ''}
                </label>

                <div className="vm-table-scroll">
                    <table className="vm-table">
                        <thead>
                            <tr>
                                <th>Ref No</th>
                                <th>Müşteri &amp; Gelen Talep</th>
                                <th>Etkinlik / Talep Tarihi</th>
                                <th>Süreç Aşaması</th>
                                <th>Benim Sıradaki Adımım</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRequests.length === 0 ? (
                                <tr>
                                    <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#6b7280' }}>
                                        Filtrelere uygun aktif talep kaydı bulunamadı.
                                    </td>
                                </tr>
                            ) : (
                                filteredRequests.map((r) => {
                                    const st = STATUS_LABELS_TR[r.status] || STATUS_LABELS_TR.new;
                                    const conceptBadge = CONCEPT_SHORT_TR[r.concept_decision] || CONCEPT_SHORT_TR.pending;
                                    const overdue =
                                        !r.is_historical_record &&
                                        r.follow_up_date &&
                                        r.follow_up_date <= todayIso &&
                                        r.status !== 'completed' &&
                                        r.status !== 'archived' &&
                                        r.status !== 'cancelled';
                                    return (
                                        <tr
                                            key={r.id}
                                            className={r.is_historical_record ? 'vm-row-historical' : undefined}
                                            style={{ cursor: 'pointer' }}
                                            onClick={() => onSelectRequest(r.id)}
                                        >
                                            <td>
                                                <strong className="vm-tabular" translate="no">{r.reference_code}</strong>
                                                <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                                    <span className="vm-badge vm-badge--muted">{r.locale.toUpperCase()}</span>
                                                    {r.channel === 'web_form' && (
                                                        <span
                                                            className="vm-badge"
                                                            style={{ background: '#e0e7ff', color: '#3730a3' }}
                                                        >
                                                            {CHANNEL_LABELS_TR.web_form}
                                                        </span>
                                                    )}
                                                    {r.is_historical_record && (
                                                        <span className="vm-badge vm-badge--draft">Geçmiş / Arşiv</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: 700, color: '#111827' }}>{r.customer_name}</div>
                                                <div style={{ fontSize: 12, color: '#4b5563', marginTop: 1 }}>
                                                    {r.company_name || r.customer_email || '—'}
                                                </div>
                                                <div style={{ fontSize: 12, color: '#374151', marginTop: 4 }}>
                                                    {r.event_title || r.event_type || 'Etkinlik detayı bekleniyor'}
                                                    <span style={{ color: '#6b7280' }}>
                                                        {' · '}
                                                        {formatSpacesTr(r.selected_space_codes)}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="vm-tabular" style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                                                <div style={{ fontWeight: 700, color: '#111827' }}>
                                                    Etkinlik: {r.event_start_date ? formatDateTr(r.event_start_date) : 'Belirsiz'}
                                                </div>
                                                <div style={{ fontSize: 11.5, color: '#6b7280', marginTop: 3 }}>
                                                    Talep: {formatDateTr(r.created_at)}
                                                </div>
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                                                    <span className="vm-badge" style={{ background: st.bg, color: st.color }}>
                                                        {st.label}
                                                    </span>
                                                    {!r.is_historical_record && (
                                                        <span className={`vm-badge ${conceptBadge.cls}`} style={{ fontSize: 11 }}>
                                                            {conceptBadge.label}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                {r.is_historical_record ? (
                                                    <span style={{ fontSize: 12, color: '#6b7280' }}>Arşiv kaydı</span>
                                                ) : (
                                                    <div className={`vm-step-cell ${overdue ? 'vm-step-cell--due' : ''}`}>
                                                        <div style={{ fontSize: 12.5, lineHeight: 1.4, color: '#111827' }}>
                                                            {r.next_action || 'İlk inceleme ve yanıt planla'}
                                                        </div>
                                                        {r.follow_up_date && (
                                                            <div
                                                                className="vm-tabular"
                                                                style={{
                                                                    fontSize: 11.5,
                                                                    color: overdue ? '#b91c1c' : '#6b7280',
                                                                    fontWeight: overdue ? 700 : 500,
                                                                    marginTop: 4,
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: 4,
                                                                }}
                                                            >
                                                                <Clock size={11} aria-hidden="true" /> Takip: {formatDateTr(r.follow_up_date)}
                                                                {overdue ? ' (Bugün / Gecikti)' : ''}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--sm vm-btn--primary"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onSelectRequest(r.id);
                                                    }}
                                                >
                                                    Dosyayı Aç <ArrowRight size={12} aria-hidden="true" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MINIMAL MANUAL INTAKE / HISTORICAL RECORD MODAL */}
            {showCreateModal && (
                <div className="vm-modal-backdrop" onClick={() => setShowCreateModal(false)}>
                    <div className="vm-modal" onClick={(e) => e.stopPropagation()}>
                        <h3 style={{ margin: '0 0 6px' }}>
                            {newReq.is_historical_record
                                ? 'Geçmiş Kiralama / Teklif Kaydı Ekle'
                                : 'Yeni Manuel Kiralama Talebi'}
                        </h3>
                        <p style={{ margin: '0 0 14px', fontSize: 12.5, color: '#6b7280' }}>
                            İlk kayıtta yalnızca müşteri adı yeterlidir; bilinmeyen etkinlik detayları sonradan işlem
                            dosyasından doldurulabilir.
                        </p>

                        <form onSubmit={handleCreateManual} className="vm-wrap">
                            <label
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    fontSize: 13,
                                    fontWeight: 600,
                                    background: '#fffbeb',
                                    border: '1px solid #fcd34d',
                                    borderRadius: 8,
                                    padding: '8px 10px',
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={newReq.is_historical_record}
                                    onChange={(e) =>
                                        setNewReq({ ...newReq, is_historical_record: e.target.checked })
                                    }
                                />
                                Geçmiş Kiralama / Teklif Kaydı (Aktif yeni talep ve bekleyen aksiyon sayılarını
                                etkilemez)
                            </label>

                            <div className="vm-form-grid">
                                <div className="vm-field">
                                    <label>Müşteri Adı Soyadı *</label>
                                    <input
                                        required
                                        value={newReq.customer_name}
                                        onChange={(e) => setNewReq({ ...newReq, customer_name: e.target.value })}
                                        placeholder="Zorunlu alan"
                                    />
                                </div>
                                <div className="vm-field">
                                    <label>Kurum / Firma</label>
                                    <input
                                        value={newReq.company_name}
                                        onChange={(e) => setNewReq({ ...newReq, company_name: e.target.value })}
                                    />
                                </div>
                                <div className="vm-field">
                                    <label>E-posta</label>
                                    <input
                                        type="email"
                                        value={newReq.customer_email}
                                        onChange={(e) => setNewReq({ ...newReq, customer_email: e.target.value })}
                                    />
                                </div>
                                <div className="vm-field">
                                    <label>Telefon</label>
                                    <input
                                        value={newReq.customer_phone}
                                        onChange={(e) => setNewReq({ ...newReq, customer_phone: e.target.value })}
                                    />
                                </div>
                                <div className="vm-field">
                                    <label>Talep Kanalı</label>
                                    <select
                                        value={newReq.channel}
                                        onChange={(e) =>
                                            setNewReq({ ...newReq, channel: e.target.value as VenueRequestChannel })
                                        }
                                    >
                                        <option value="email">E-posta (Gmail)</option>
                                        <option value="phone">Telefon</option>
                                        <option value="in_person">Yüz Yüze / Ziyaret</option>
                                        <option value="web_form">Web Formu (Manuel)</option>
                                    </select>
                                </div>
                                <div className="vm-field">
                                    <label>İletişim Dili</label>
                                    <select
                                        value={newReq.locale}
                                        onChange={(e) => setNewReq({ ...newReq, locale: e.target.value as VenueLocale })}
                                    >
                                        <option value="tr">Türkçe (TR)</option>
                                        <option value="en">İngilizce (EN)</option>
                                        <option value="el">Yunanca (EL)</option>
                                    </select>
                                </div>
                                <div className="vm-field">
                                    <label>Etkinlik Adı (Opsiyonel)</label>
                                    <input
                                        value={newReq.event_title}
                                        onChange={(e) => setNewReq({ ...newReq, event_title: e.target.value })}
                                    />
                                </div>
                                <div className="vm-field">
                                    <label htmlFor="vm-new-event-date">Etkinlik Tarihi (Opsiyonel)</label>
                                    <TrDateInput
                                        id="vm-new-event-date"
                                        ariaLabel="Etkinlik Tarihi"
                                        value={newReq.event_start_date}
                                        onChange={(iso) => setNewReq({ ...newReq, event_start_date: iso })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>
                                    İlgilenilen Alan(lar) (Opsiyonel)
                                </label>
                                <div className="vm-chip-row">
                                    {ALL_SPACES.map((code) => (
                                        <button
                                            key={code}
                                            type="button"
                                            className={`vm-chip ${newReq.selected_space_codes.includes(code) ? 'selected' : ''}`}
                                            onClick={() => toggleNewSpace(code)}
                                        >
                                            {SPACE_CODE_COMPACT_TR[code]}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="vm-field">
                                <label>Gelen E-posta / Orijinal Müşteri Talebi (Kopyala-Yapıştır)</label>
                                <textarea
                                    rows={4}
                                    value={newReq.raw_inquiry_text}
                                    onChange={(e) => setNewReq({ ...newReq, raw_inquiry_text: e.target.value })}
                                    placeholder="Müşteriden gelen e-posta metnini veya telefon özetini doğrudan buraya yapıştırabilirsiniz…"
                                />
                            </div>

                            {!newReq.is_historical_record && (
                                <div className="vm-form-grid">
                                    <div className="vm-field">
                                        <label>Sonraki Yapılacak İş</label>
                                        <input
                                            value={newReq.next_action}
                                            onChange={(e) => setNewReq({ ...newReq, next_action: e.target.value })}
                                        />
                                    </div>
                                    <div className="vm-field">
                                        <label htmlFor="vm-new-followup-date">Takip Tarihi</label>
                                        <TrDateInput
                                            id="vm-new-followup-date"
                                            ariaLabel="Takip Tarihi"
                                            value={newReq.follow_up_date}
                                            onChange={(iso) => setNewReq({ ...newReq, follow_up_date: iso })}
                                        />
                                    </div>
                                </div>
                            )}

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                <button type="button" className="vm-btn" onClick={() => setShowCreateModal(false)}>
                                    Vazgeç
                                </button>
                                <button type="submit" className="vm-btn vm-btn--primary" disabled={busy}>
                                    {busy ? 'Kaydediliyor…' : 'İşlem Dosyası Oluştur'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
