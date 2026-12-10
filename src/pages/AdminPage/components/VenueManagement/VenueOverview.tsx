import { useMemo } from 'react';
import {
    AlertCircle,
    ArrowRight,
    Calendar,
    CheckCircle2,
    Clock,
    CreditCard,
    FileText,
    Inbox,
    Plus,
    Send,
} from 'lucide-react';
import { CHANNEL_LABELS_TR, computeOverviewSummary, formatDateTr, SPACE_CODE_SHORT_TR, STATUS_LABELS_TR } from '../../../../services/venueManagement/domain';
import type { VenueManagementBundle } from '../../../../services/venueManagement/repository';
import type { VenueRequestsQuickFilter } from './VenueManagementShell';

interface VenueOverviewProps {
    bundle: VenueManagementBundle;
    onOpenRequest: (requestId: string) => void;
    onCreateManualClick: () => void;
    onGoToRequests: (preset?: VenueRequestsQuickFilter) => void;
    onGoToCalendar: () => void;
}

export default function VenueOverview({
    bundle,
    onOpenRequest,
    onCreateManualClick,
    onGoToRequests,
    onGoToCalendar,
}: VenueOverviewProps) {
    const todayIso = new Date().toISOString().slice(0, 10);

    const summary = useMemo(
        () => computeOverviewSummary(bundle.requests, bundle.quotes, bundle.payments, todayIso),
        [bundle.requests, bundle.quotes, bundle.payments, todayIso]
    );

    return (
        <div className="vm-wrap">
            {/* Top Action Bar */}
            <div className="vm-card-head" style={{ marginBottom: 0 }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Günlük Operasyon Özeti</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6b7280' }}>
                        Tüm aksiyonlar aktif talepleri gösterir; geçmiş kiralama arşiv kayıtları ({summary.stats.historicalCount}) aktif kuyruğu etkilemez.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="vm-btn" onClick={onGoToCalendar}>
                        <Calendar size={15} /> Takvimi Aç
                    </button>
                    <button type="button" className="vm-btn vm-btn--primary" onClick={onCreateManualClick}>
                        <Plus size={15} /> Yeni Talep Ekle
                    </button>
                </div>
            </div>

            {bundle.unimportedWebInquiries.length > 0 && (
                <div className="vm-banner vm-banner--info">
                    <span>
                        <strong>{bundle.unimportedWebInquiries.length} adet eski / aktarılmamış web formu başvurusu</strong> manuel inceleme bekliyor (yeni web başvuruları otomatik dosya açar).
                    </span>
                    <button type="button" className="vm-btn vm-btn--sm vm-btn--primary" onClick={() => onGoToRequests('all')}>
                        Kiralama Taleplerine Git <ArrowRight size={13} aria-hidden="true" />
                    </button>
                </div>
            )}

            {/* 7 Action KPI Cards */}
            <div className="vm-kpi-grid">
                <button
                    type="button"
                    className={`vm-kpi-card ${summary.unanswered.length > 0 ? 'vm-kpi-card--alert' : ''}`}
                    onClick={() => onGoToRequests('unanswered')}
                >
                    <span className="vm-kpi-label"><Inbox size={13} aria-hidden="true" /> Cevaplanmamış Talepler</span>
                    <span className="vm-kpi-value">{summary.unanswered.length}</span>
                </button>
                <button type="button" className="vm-kpi-card" onClick={() => onGoToRequests('waiting_info')}>
                    <span className="vm-kpi-label"><Clock size={13} aria-hidden="true" /> Bilgi Beklenen Talepler</span>
                    <span className="vm-kpi-value">{summary.waitingInfo.length}</span>
                </button>
                <button
                    type="button"
                    className={`vm-kpi-card ${summary.followUpDue.length > 0 ? 'vm-kpi-card--danger' : ''}`}
                    onClick={() => onGoToRequests('follow_up_due')}
                >
                    <span className="vm-kpi-label"><AlertCircle size={13} aria-hidden="true" /> Takip Günü Gelen / Geciken</span>
                    <span className="vm-kpi-value">{summary.followUpDue.length}</span>
                </button>
                <button type="button" className="vm-kpi-card" onClick={() => onGoToRequests('quotes_to_prepare')}>
                    <span className="vm-kpi-label"><FileText size={13} aria-hidden="true" /> Hazırlanacak Teklifler</span>
                    <span className="vm-kpi-value">{summary.quotesToPrepare.length}</span>
                </button>
                <button type="button" className="vm-kpi-card" onClick={() => onGoToRequests('quotes_awaiting')}>
                    <span className="vm-kpi-label"><Send size={13} aria-hidden="true" /> Karar Beklenen Teklifler</span>
                    <span className="vm-kpi-value">{summary.quotesAwaitingDecision.length}</span>
                </button>
                <button
                    type="button"
                    className={`vm-kpi-card ${summary.pendingPayments.length > 0 ? 'vm-kpi-card--alert' : ''}`}
                    onClick={() => onGoToRequests('pending_payments')}
                >
                    <span className="vm-kpi-label"><CreditCard size={13} aria-hidden="true" /> Bekleyen Ödemeler</span>
                    <span className="vm-kpi-value">{summary.pendingPayments.length}</span>
                </button>
                <button type="button" className="vm-kpi-card vm-kpi-card--ok" onClick={onGoToCalendar}>
                    <span className="vm-kpi-label"><Calendar size={13} aria-hidden="true" /> Yaklaşan Etkinlikler (30g)</span>
                    <span className="vm-kpi-value">{summary.upcomingEvents.length}</span>
                </button>
            </div>

            {/* Action Lists Grid */}
            <div className="vm-two-col">
                {/* Unanswered + Follow-up Due */}
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3><AlertCircle size={16} color="#b45309" /> Cevaplanmamış & Takip Günü Gelenler</h3>
                    </div>
                    <div className="vm-list">
                        {summary.unanswered.length === 0 && summary.followUpDue.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>Bugün bekleyen acil aksiyon yok.</p>
                        ) : (
                            [...summary.unanswered, ...summary.followUpDue.filter((f) => f.status !== 'new')].map((req) => {
                                const isOverdue = Boolean(req.follow_up_date && req.follow_up_date < todayIso);
                                const st = STATUS_LABELS_TR[req.status];
                                return (
                                    <div key={req.id} className={`vm-list-item ${isOverdue ? 'vm-list-item--overdue' : ''}`}>
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                <strong>{req.reference_code}</strong>
                                                <span>{req.customer_name}</span>
                                                <span className="vm-badge" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                                                {req.channel === 'web_form' && (
                                                    <span className="vm-badge" style={{ background: '#e0e7ff', color: '#3730a3' }}>
                                                        {CHANNEL_LABELS_TR.web_form}
                                                    </span>
                                                )}
                                                <span className="vm-badge vm-badge--muted">{req.locale.toUpperCase()}</span>
                                            </div>
                                            <div style={{ fontSize: 12, color: '#4b5563', marginTop: 4 }}>
                                                <strong style={{ color: '#92400e' }}>Benim Adımım:</strong>{' '}
                                                {req.next_action || 'Sonraki iş belirtilmedi'}
                                            </div>
                                            <div className="vm-meta-dates" style={{ fontSize: 11.5, color: '#6b7280', marginTop: 3 }}>
                                                Etkinlik: <strong>{req.event_start_date ? formatDateTr(req.event_start_date) : 'Belirsiz'}</strong>
                                                {' · '}Talep: {formatDateTr(req.created_at)}
                                                {req.follow_up_date ? ` · Takip: ${formatDateTr(req.follow_up_date)}${isOverdue ? ' (GECİKMİŞ)' : ''}` : ''}
                                            </div>
                                        </div>
                                        <button type="button" className="vm-btn vm-btn--sm vm-btn--primary" onClick={() => onOpenRequest(req.id)}>
                                            Dosyayı Aç
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Quotes To Prepare + Awaiting Decision + Waiting Info */}
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3><FileText size={16} color="#5b21b6" /> Teklif & Bilgi Sürecindekiler</h3>
                    </div>
                    <div className="vm-list">
                        {summary.quotesToPrepare.length === 0 && summary.quotesAwaitingDecision.length === 0 && summary.waitingInfo.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>Teklif veya bilgi aşamasında bekleyen talep yok.</p>
                        ) : (
                            [...summary.quotesToPrepare, ...summary.quotesAwaitingDecision, ...summary.waitingInfo].map((req) => {
                                const st = STATUS_LABELS_TR[req.status];
                                return (
                                    <div key={req.id} className="vm-list-item">
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                <strong>{req.reference_code}</strong>
                                                <span>{req.company_name || req.customer_name}</span>
                                                <span className="vm-badge" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                                            </div>
                                            <div className="vm-meta-dates" style={{ fontSize: 12, color: '#4b5563', marginTop: 3 }}>
                                                {req.selected_space_codes.map((c) => SPACE_CODE_SHORT_TR[c]).join(', ') || 'Alan henüz seçilmedi'}
                                                {req.event_start_date ? ` · Etkinlik: ${formatDateTr(req.event_start_date)}` : ''}
                                                {` · Talep: ${formatDateTr(req.created_at)}`}
                                            </div>
                                        </div>
                                        <button type="button" className="vm-btn vm-btn--sm" onClick={() => onOpenRequest(req.id)}>
                                            Dosyayı Aç
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Pending Payments */}
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3><CreditCard size={16} color="#9a3412" /> Bekleyen Ödemeler (%50 / %50)</h3>
                    </div>
                    <div className="vm-list">
                        {summary.pendingPayments.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>Bekleyen ödeme kaydı bulunmuyor.</p>
                        ) : (
                            summary.pendingPayments.map(({ payment, request }) => {
                                const isOverdue = Boolean(payment.due_date && payment.due_date < todayIso);
                                return (
                                    <div key={payment.id} className={`vm-list-item ${isOverdue ? 'vm-list-item--overdue' : ''}`}>
                                        <div>
                                            <strong>{request.reference_code}</strong> — {request.company_name || request.customer_name}
                                            <div style={{ fontSize: 12, color: '#4b5563', marginTop: 3 }}>
                                                {payment.label}
                                                {payment.planned_eur_amount ? ` · Plan: ${payment.planned_eur_amount.toLocaleString('tr-TR')} € (TL tahsil edilir)` : ''}
                                                {payment.due_date ? ` · Vade: ${formatDateTr(payment.due_date)}` : ''}
                                            </div>
                                        </div>
                                        <button type="button" className="vm-btn vm-btn--sm" onClick={() => onOpenRequest(request.id)}>
                                            Tahsilat Gir
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Upcoming Events + Basic Indicators */}
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3><CheckCircle2 size={16} color="#047857" /> Yaklaşan Etkinlikler & Temel Göstergeler</h3>
                    </div>
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid #f3f4f6', fontSize: 13 }}>
                        <span>Aktif Talep: <strong>{summary.stats.activeTotal}</strong></span>
                        <span>Aktif Teklif: <strong>{summary.stats.totalQuotes}</strong></span>
                        <span>Kesin Kiralama: <strong>{summary.stats.confirmedCount}</strong></span>
                        <span style={{ color: '#6b7280' }}>Geçmiş Arşiv: <strong>{summary.stats.historicalCount}</strong></span>
                    </div>
                    <div className="vm-list">
                        {summary.upcomingEvents.length === 0 ? (
                            <p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>Önümüzdeki 30 günde kesinleşmiş etkinlik yok.</p>
                        ) : (
                            summary.upcomingEvents.map((req) => (
                                <div key={req.id} className="vm-list-item">
                                    <div>
                                        <strong>{formatDateTr(req.event_start_date)}</strong> — {req.event_title || req.customer_name}
                                        <div style={{ fontSize: 12, color: '#4b5563', marginTop: 2 }}>
                                            {req.reference_code} · {req.selected_space_codes.join(', ') || 'Kat seçilmedi'}
                                        </div>
                                    </div>
                                    <button type="button" className="vm-btn vm-btn--sm" onClick={() => onOpenRequest(req.id)}>
                                        Dosya
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
