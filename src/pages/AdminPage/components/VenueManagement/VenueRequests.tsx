import { useMemo, useState } from 'react';
import {
    Archive,
    ArrowRight,
    Clock,
    DownloadCloud,
    History,
    Plus,
    Search,
} from 'lucide-react';
import {
    CHANNEL_LABELS_TR,
    formatDateTr,
    SPACE_CODE_SHORT_TR,
    STATUS_LABELS_TR,
} from '../../../../services/venueManagement/domain';
import {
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
import VenueRequestDetail from './VenueRequestDetail';

interface VenueRequestsProps {
    bundle: VenueManagementBundle;
    selectedRequestId: string | null;
    onSelectRequest: (requestId: string | null) => void;
    onRefresh: () => Promise<void>;
    autoOpenCreateModal?: boolean;
    onConsumedAutoCreate?: () => void;
}

const ALL_SPACES: VenueSpaceCode[] = ['L1', 'L2', 'L3', 'ALL', 'MEZZ'];

export default function VenueRequests({
    bundle,
    selectedRequestId,
    onSelectRequest,
    onRefresh,
    autoOpenCreateModal,
    onConsumedAutoCreate,
}: VenueRequestsProps) {
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | VenueRequestStatus>('all');
    const [localeFilter, setLocaleFilter] = useState<'all' | VenueLocale>('all');
    const [spaceFilter, setSpaceFilter] = useState<'all' | VenueSpaceCode>('all');
    const [showHistorical, setShowHistorical] = useState(true);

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

    const filteredRequests = useMemo(() => {
        const q = search.trim().toLowerCase();
        return bundle.requests.filter((r) => {
            if (!showHistorical && r.is_historical_record) return false;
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
        });
    }, [bundle.requests, search, statusFilter, localeFilter, spaceFilter, showHistorical]);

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

    const todayIso = new Date().toISOString().slice(0, 10);

    return (
        <div className="vm-wrap">
            {feedback && <div className="vm-banner vm-banner--success">{feedback}</div>}
            {errorMsg && <div className="vm-banner vm-banner--danger">{errorMsg}</div>}

            {/* Unimported Web Inquiries Banner (Prevents duplicates via source_inquiry_id) */}
            {bundle.unimportedWebInquiries.length > 0 && (
                <div className="vm-card" style={{ borderColor: '#f59e0b', background: '#fffbeb' }}>
                    <div className="vm-card-head">
                        <h3 style={{ color: '#92400e' }}>
                            <DownloadCloud size={17} /> Eski / Henüz Aktarılmamış Web Talepleri (
                            {bundle.unimportedWebInquiries.length})
                        </h3>
                        <span style={{ fontSize: 12, color: '#92400e' }}>
                            Yeni web başvuruları otomatik dosya açar. Bu bölüm yalnızca eski veya aktarılmamış kayıtların manuel kurtarılması içindir (mükerrer engel aktif).
                        </span>
                    </div>
                    <div className="vm-list">
                        {bundle.unimportedWebInquiries.slice(0, 5).map((inq) => (
                            <div key={inq.id} className="vm-list-item" style={{ background: '#fff' }}>
                                <div>
                                    <strong>{inq.full_name}</strong>
                                    {inq.company ? ` — ${inq.company}` : ''}{' '}
                                    <span className="vm-badge vm-badge--muted">{(inq.locale || 'tr').toUpperCase()}</span>
                                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                                        {inq.email} · {inq.event_type || 'Etkinlik türü belirtilmemiş'} ·{' '}
                                        {inq.proposed_date ? formatDateTr(inq.proposed_date) : 'Tarih esnek'}
                                    </div>
                                </div>
                                <button
                                    className="vm-btn vm-btn--gold vm-btn--sm"
                                    onClick={() => handleImportWebInquiry(inq)}
                                    disabled={busy || !bundle.schemaReady}
                                >
                                    İşlem Dosyasına Aktar <ArrowRight size={13} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Filter & Action Toolbar */}
            <div className="vm-card">
                <div className="vm-card-head">
                    <h3>Kiralama Talepleri ({filteredRequests.length})</h3>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                            className="vm-btn"
                            onClick={() => {
                                setNewReq((prev) => ({ ...prev, is_historical_record: true }));
                                setShowCreateModal(true);
                            }}
                            disabled={!bundle.schemaReady}
                        >
                            <History size={14} /> Geçmiş Kiralama Kaydı Ekle
                        </button>
                        <button
                            className="vm-btn vm-btn--primary"
                            onClick={() => {
                                setNewReq((prev) => ({ ...prev, is_historical_record: false }));
                                setShowCreateModal(true);
                            }}
                            disabled={!bundle.schemaReady}
                        >
                            <Plus size={15} /> Yeni Talep Ekle
                        </button>
                    </div>
                </div>

                <div className="vm-form-grid" style={{ marginBottom: 14 }}>
                    <div className="vm-field">
                        <label>
                            <Search size={12} style={{ verticalAlign: 'middle' }} /> Ara (Ref No, Müşteri, Kurum, Etkinlik)
                        </label>
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Ör. GRO-2026 veya kurum adı..."
                        />
                    </div>
                    <div className="vm-field">
                        <label>Durum</label>
                        <select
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
                        <label>İletişim Dili</label>
                        <select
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
                        <label>Alan</label>
                        <select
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
                    <Archive size={13} /> Geçmiş Kiralama / Teklif Kayıtlarını Listede Göster (Aktif pipeline
                    istatistiklerini etkilemez)
                </label>

                <div className="vm-table-scroll">
                    <table className="vm-table">
                        <thead>
                            <tr>
                                <th>Ref No</th>
                                <th>Müşteri / Kurum</th>
                                <th>Etkinlik &amp; Alan</th>
                                <th>Tarih</th>
                                <th>Durum</th>
                                <th>Sonraki İş &amp; Takip</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRequests.length === 0 ? (
                                <tr>
                                    <td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#6b7280' }}>
                                        Filtrelere uygun talep kaydı bulunamadı.
                                    </td>
                                </tr>
                            ) : (
                                filteredRequests.map((r) => {
                                    const st = STATUS_LABELS_TR[r.status] || STATUS_LABELS_TR.new;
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
                                            style={{ cursor: 'pointer' }}
                                            onClick={() => onSelectRequest(r.id)}
                                        >
                                            <td>
                                                <strong>{r.reference_code}</strong>
                                                <div style={{ marginTop: 3, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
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
                                                        <span className="vm-badge vm-badge--draft">Geçmiş</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: 600 }}>{r.customer_name}</div>
                                                <div style={{ fontSize: 12, color: '#6b7280' }}>
                                                    {r.company_name || r.customer_email || '—'}
                                                </div>
                                            </td>
                                            <td>
                                                <div>{r.event_title || r.event_type || 'Etkinlik detayı bekleniyor'}</div>
                                                <div style={{ fontSize: 12, color: '#6b7280' }}>
                                                    {r.selected_space_codes.length
                                                        ? r.selected_space_codes.join(' + ')
                                                        : 'Alan belirlenmedi'}
                                                </div>
                                            </td>
                                            <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                                                {r.event_start_date ? formatDateTr(r.event_start_date) : 'Belirsiz'}
                                            </td>
                                            <td>
                                                <span className="vm-badge" style={{ background: st.bg, color: st.color }}>
                                                    {st.label}
                                                </span>
                                            </td>
                                            <td>
                                                <div style={{ fontSize: 12.5, maxWidth: 220 }}>
                                                    {r.next_action || (r.is_historical_record ? 'Arşiv kaydı' : '—')}
                                                </div>
                                                {r.follow_up_date && !r.is_historical_record && (
                                                    <div
                                                        style={{
                                                            fontSize: 11.5,
                                                            color: overdue ? '#b91c1c' : '#6b7280',
                                                            fontWeight: overdue ? 700 : 400,
                                                            marginTop: 2,
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: 4,
                                                        }}
                                                    >
                                                        <Clock size={11} /> {formatDateTr(r.follow_up_date)}
                                                        {overdue ? ' (Gecikti/Bugün)' : ''}
                                                    </div>
                                                )}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onSelectRequest(r.id);
                                                    }}
                                                >
                                                    Dosyayı Aç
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
                                    <label>Etkinlik Tarihi (Opsiyonel)</label>
                                    <input
                                        type="date"
                                        value={newReq.event_start_date}
                                        onChange={(e) => setNewReq({ ...newReq, event_start_date: e.target.value })}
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
                                            {code}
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
                                    placeholder="Müşteriden gelen e-posta metnini veya telefon özetini doğrudan buraya yapıştırabilirsiniz..."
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
                                        <label>Takip Tarihi</label>
                                        <input
                                            type="date"
                                            value={newReq.follow_up_date}
                                            onChange={(e) => setNewReq({ ...newReq, follow_up_date: e.target.value })}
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
