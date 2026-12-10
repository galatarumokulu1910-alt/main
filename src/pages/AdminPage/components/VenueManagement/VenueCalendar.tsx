import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import {
    findAcousticBalconyWarnings,
    findCalendarHardConflicts,
    formatDateTr,
    SPACE_CODE_COMPACT_TR,
    SPACE_CODE_SHORT_TR,
} from '../../../../services/venueManagement/domain';
import TrDateInput from './TrDateInput';
import {
    deleteCalendarBlock,
    upsertCalendarBlock,
    type VenueManagementBundle,
} from '../../../../services/venueManagement/repository';
import type { CalendarBlockCategory, CalendarHoldStatus, VenueSpaceCode } from '../../../../services/venueManagement/types';

interface VenueCalendarProps {
    bundle: VenueManagementBundle;
    onRefresh: () => Promise<void>;
    onOpenRequest: (requestId: string) => void;
}

const DOW_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTHS_TR = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const CATEGORY_LABELS: Record<CalendarBlockCategory, string> = {
    setup: 'Kurulum',
    event: 'Etkinlik',
    teardown: 'Söküm',
    foundation_event: 'Vakıf Etkinliği',
    maintenance: 'Bakım Bloğu',
};

export default function VenueCalendar({ bundle, onRefresh, onOpenRequest }: VenueCalendarProps) {
    const now = new Date();
    const [year, setYear] = useState(now.getFullYear());
    const [month, setMonth] = useState(now.getMonth());
    const [spaceFilter, setSpaceFilter] = useState<'ALL_VIEW' | VenueSpaceCode>('ALL_VIEW');
    const [showAddModal, setShowAddModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const [newBlock, setNewBlock] = useState({
        space_code: 'L1' as VenueSpaceCode,
        block_category: 'foundation_event' as CalendarBlockCategory,
        hold_status: 'internal' as CalendarHoldStatus,
        title: '',
        start_date: now.toISOString().slice(0, 10),
        end_date: now.toISOString().slice(0, 10),
        option_expires_at: '',
        notes: '',
    });

    const filteredBlocks = useMemo(() => {
        if (spaceFilter === 'ALL_VIEW') return bundle.calendarBlocks;
        return bundle.calendarBlocks.filter(
            (b) => b.space_code === spaceFilter || (b.space_code === 'ALL' && ['L1', 'L2', 'L3'].includes(spaceFilter))
        );
    }, [bundle.calendarBlocks, spaceFilter]);

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Monday=0
    const todayIso = now.toISOString().slice(0, 10);

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        cells.push({ day: d, iso });
    }

    const acousticPreview = useMemo(
        () =>
            findAcousticBalconyWarnings(
                { space_code: newBlock.space_code, start_date: newBlock.start_date, end_date: newBlock.end_date },
                bundle.calendarBlocks
            ),
        [newBlock.space_code, newBlock.start_date, newBlock.end_date, bundle.calendarBlocks]
    );

    const hardConflictPreview = useMemo(() => {
        if (newBlock.hold_status === 'option') return [];
        return findCalendarHardConflicts(
            { space_code: newBlock.space_code, start_date: newBlock.start_date, end_date: newBlock.end_date },
            bundle.calendarBlocks
        );
    }, [newBlock.space_code, newBlock.start_date, newBlock.end_date, newBlock.hold_status, bundle.calendarBlocks]);

    const handleAddBlock = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        if (!newBlock.title.trim()) {
            setErrorMsg('Blok başlığı zorunludur.');
            return;
        }
        setSaving(true);
        try {
            await upsertCalendarBlock(
                {
                    request_id: null,
                    space_code: newBlock.space_code,
                    block_category: newBlock.block_category,
                    hold_status: newBlock.hold_status,
                    title: newBlock.title.trim(),
                    start_date: newBlock.start_date,
                    end_date: newBlock.end_date,
                    option_expires_at: newBlock.hold_status === 'option' && newBlock.option_expires_at ? newBlock.option_expires_at : null,
                    notes: newBlock.notes.trim() || null,
                },
                bundle.calendarBlocks
            );
            await onRefresh();
            setShowAddModal(false);
            setNewBlock((prev) => ({ ...prev, title: '', notes: '' }));
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Takvim bloğu kaydedilemedi.');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteBlock = async (id: string, requestId: string | null) => {
        if (!window.confirm('Bu takvim bloğunu kaldırmak istiyor musunuz?')) return;
        await deleteCalendarBlock(id, requestId);
        await onRefresh();
    };

    const prevMonth = () => {
        if (month === 0) {
            setMonth(11);
            setYear((y) => y - 1);
        } else setMonth((m) => m - 1);
    };

    const nextMonth = () => {
        if (month === 11) {
            setMonth(0);
            setYear((y) => y + 1);
        } else setMonth((m) => m + 1);
    };

    return (
        <div className="vm-wrap">
            <div className="vm-banner vm-banner--warn">
                <span>
                    <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    <strong>Kapasite & Kapsam Notu:</strong> Kapasitesi doğrulanmamış alanlar için takvim otomatik uygunluk veya güvenli kapasite garantisi vermez.{' '}
                    <strong>Simone Restaurant (Teras)</strong> ve <strong>Kat 4 Vakıf Arşivi</strong> ticari kiralama kapsamı dışındadır.
                </span>
            </div>

            <div className="vm-card">
                <div className="vm-card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <button type="button" className="vm-btn vm-btn--sm" onClick={prevMonth} aria-label="Önceki ay">
                            <ChevronLeft size={15} />
                        </button>
                        <h3 style={{ minWidth: 135, justifyContent: 'center' }}>
                            {MONTHS_TR[month]} {year}
                        </h3>
                        <button type="button" className="vm-btn vm-btn--sm" onClick={nextMonth} aria-label="Sonraki ay">
                            <ChevronRight size={15} />
                        </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <select
                            aria-label="Kat filtresi"
                            value={spaceFilter}
                            onChange={(e) => setSpaceFilter(e.target.value as 'ALL_VIEW' | VenueSpaceCode)}
                            style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 13 }}
                        >
                            <option value="ALL_VIEW">Tüm Kiralanabilir Alanlar</option>
                            <option value="L1">Kat 1 — Büyük Salon & Fuaye</option>
                            <option value="L2">Kat 2 — 3 Sergi Salonu & Balkon</option>
                            <option value="L3">Kat 3 — 9 Sergi Salonu & Fuaye</option>
                            <option value="ALL">Tüm Etkinlik Katları (1+2+3)</option>
                            <option value="MEZZ">Asma Kat (Opsiyonel Ek Alan)</option>
                        </select>
                        <button type="button" className="vm-btn vm-btn--primary" onClick={() => setShowAddModal(true)}>
                            <Plus size={15} /> Vakıf / Bakım / Opsiyon Bloğu Ekle
                        </button>
                    </div>
                </div>

                {/* Legend */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14, fontSize: 11.5 }}>
                    <span className="vm-cal-pill vm-cal-pill--setup">Kurulum</span>
                    <span className="vm-cal-pill vm-cal-pill--event">Etkinlik (Kesin)</span>
                    <span className="vm-cal-pill vm-cal-pill--teardown">Söküm</span>
                    <span className="vm-cal-pill vm-cal-pill--option">Geçici Opsiyon</span>
                    <span className="vm-cal-pill vm-cal-pill--foundation_event">Vakıf Etkinliği</span>
                    <span className="vm-cal-pill vm-cal-pill--maintenance">Bakım Bloğu</span>
                </div>

                {/* Month Grid */}
                <div className="vm-cal-grid">
                    {DOW_TR.map((d) => (
                        <div key={d} className="vm-cal-dow">{d}</div>
                    ))}
                    {cells.map((cell, idx) => {
                        if (!cell.iso) {
                            return <div key={`empty-${idx}`} className="vm-cal-cell vm-cal-cell--empty" />;
                        }
                        const dayBlocks = filteredBlocks.filter((b) => b.start_date <= cell.iso! && b.end_date >= cell.iso!);
                        const hasL1 = dayBlocks.some((b) => b.space_code === 'L1');
                        const hasL2 = dayBlocks.some((b) => b.space_code === 'L2');

                        return (
                            <div key={cell.iso} className={`vm-cal-cell ${cell.iso === todayIso ? 'vm-cal-cell--today' : ''}`}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span className="vm-cal-daynum">{cell.day}</span>
                                    {hasL1 && hasL2 && (
                                        <span title="1. Kat Büyük Salon ile 2. Kat Balkonu akustik uyarısı — manuel operasyonel kontrol gerekir" style={{ fontSize: 11, color: '#b45309', fontWeight: 700 }}>
                                            ⚠ 1.&amp;2. Kat
                                        </span>
                                    )}
                                </div>
                                {dayBlocks.map((b) => {
                                    const pillClass =
                                        b.hold_status === 'option'
                                            ? 'vm-cal-pill--option'
                                            : `vm-cal-pill--${b.block_category}`;
                                    const spaceLabel = SPACE_CODE_COMPACT_TR[b.space_code] || b.space_code;
                                    return (
                                        <button
                                            key={b.id}
                                            type="button"
                                            className={`vm-cal-pill ${pillClass}`}
                                            title={`${spaceLabel} · ${CATEGORY_LABELS[b.block_category]} · ${b.title}${b.option_expires_at ? ` (Opsiyon son: ${formatDateTr(b.option_expires_at)})` : ''}`}
                                            onClick={() => {
                                                if (b.request_id) onOpenRequest(b.request_id);
                                            }}
                                        >
                                            {spaceLabel.split(' ')[0]} {spaceLabel.split(' ')[1] || ''} · {b.title}
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Upcoming Blocks Table */}
            <div className="vm-card">
                <div className="vm-card-head">
                    <h3>Kayıtlı Takvim Blokları ({filteredBlocks.length})</h3>
                </div>
                <div className="vm-table-scroll">
                    <table className="vm-table">
                        <thead>
                            <tr>
                                <th>Tarih Aralığı</th>
                                <th>Alan</th>
                                <th>Tür / Statü</th>
                                <th>Başlık</th>
                                <th>Opsiyon Bitiş</th>
                                <th>İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredBlocks.length === 0 ? (
                                <tr>
                                    <td colSpan={6} style={{ textAlign: 'center', color: '#6b7280' }}>Bu görünümde kayıtlı takvim bloğu yok.</td>
                                </tr>
                            ) : (
                                filteredBlocks.map((b) => (
                                    <tr key={b.id}>
                                        <td style={{ whiteSpace: 'nowrap' }}>{formatDateTr(b.start_date)} – {formatDateTr(b.end_date)}</td>
                                        <td><strong>{SPACE_CODE_COMPACT_TR[b.space_code] || b.space_code}</strong></td>
                                        <td>
                                            <span className={`vm-cal-pill ${b.hold_status === 'option' ? 'vm-cal-pill--option' : `vm-cal-pill--${b.block_category}`}`}>
                                                {CATEGORY_LABELS[b.block_category]} ({b.hold_status === 'confirmed' ? 'Kesin' : b.hold_status === 'option' ? 'Opsiyon' : 'İç Blok'})
                                            </span>
                                        </td>
                                        <td>{b.title}</td>
                                        <td>{b.option_expires_at ? formatDateTr(b.option_expires_at) : '—'}</td>
                                        <td>
                                            <div style={{ display: 'flex', gap: 6 }}>
                                                {b.request_id && (
                                                    <button type="button" className="vm-btn vm-btn--sm" onClick={() => onOpenRequest(b.request_id!)}>
                                                        Dosya
                                                    </button>
                                                )}
                                                <button type="button" className="vm-btn vm-btn--sm vm-btn--danger" onClick={() => handleDeleteBlock(b.id, b.request_id)}>
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Block Modal */}
            {showAddModal && (
                <div className="vm-modal-backdrop" onClick={() => setShowAddModal(false)}>
                    <div className="vm-modal" onClick={(e) => e.stopPropagation()}>
                        <h3 style={{ marginTop: 0 }}>Takvime Vakıf / Bakım / Opsiyon Bloğu Ekle</h3>
                        {errorMsg && <div className="vm-banner vm-banner--danger" style={{ marginBottom: 12 }}>{errorMsg}</div>}
                        {hardConflictPreview.length > 0 && (
                            <div className="vm-banner vm-banner--danger" style={{ marginBottom: 12 }}>
                                <strong>Çakışma Engeli:</strong> {hardConflictPreview[0].title} ({SPACE_CODE_COMPACT_TR[hardConflictPreview[0].space_code]}, {formatDateTr(hardConflictPreview[0].start_date)} – {formatDateTr(hardConflictPreview[0].end_date)}) ile kesin/iç blok çakışması var.
                            </div>
                        )}
                        {acousticPreview.length > 0 && (
                            <div className="vm-banner vm-banner--warn" style={{ marginBottom: 12 }}>
                                <strong>1. Kat / 2. Kat Balkon Akustik Uyarısı:</strong> Aynı tarihlerde {SPACE_CODE_COMPACT_TR[acousticPreview[0].space_code]} üzerinde “{acousticPreview[0].title}” mevcut. Eşzamanlı kullanım için manuel operasyonel uygunluk kontrolü yapın.
                            </div>
                        )}
                        <form onSubmit={handleAddBlock} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div className="vm-form-grid">
                                <div className="vm-field">
                                    <label>Kiralanabilir Alan</label>
                                    <select
                                        value={newBlock.space_code}
                                        onChange={(e) => setNewBlock({ ...newBlock, space_code: e.target.value as VenueSpaceCode })}
                                    >
                                        {(['L1', 'L2', 'L3', 'ALL', 'MEZZ'] as VenueSpaceCode[]).map((c) => (
                                            <option key={c} value={c}>{SPACE_CODE_SHORT_TR[c]}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="vm-field">
                                    <label>Blok Türü</label>
                                    <select
                                        value={newBlock.block_category}
                                        onChange={(e) => {
                                            const cat = e.target.value as CalendarBlockCategory;
                                            setNewBlock({
                                                ...newBlock,
                                                block_category: cat,
                                                hold_status: cat === 'foundation_event' || cat === 'maintenance' ? 'internal' : 'option',
                                            });
                                        }}
                                    >
                                        <option value="foundation_event">Vakıf Etkinliği</option>
                                        <option value="maintenance">Bakım Bloğu</option>
                                        <option value="event">Geçici Opsiyon (Etkinlik)</option>
                                        <option value="setup">Kurulum Günü</option>
                                        <option value="teardown">Söküm Günü</option>
                                    </select>
                                </div>
                                <div className="vm-field">
                                    <label htmlFor="vm-cal-start">Başlangıç Tarihi</label>
                                    <TrDateInput
                                        id="vm-cal-start"
                                        ariaLabel="Başlangıç Tarihi"
                                        required
                                        value={newBlock.start_date}
                                        onChange={(iso) => setNewBlock({ ...newBlock, start_date: iso, end_date: iso && iso > newBlock.end_date ? iso : newBlock.end_date })}
                                    />
                                </div>
                                <div className="vm-field">
                                    <label htmlFor="vm-cal-end">Bitiş Tarihi</label>
                                    <TrDateInput
                                        id="vm-cal-end"
                                        ariaLabel="Bitiş Tarihi"
                                        required
                                        value={newBlock.end_date}
                                        onChange={(iso) => setNewBlock({ ...newBlock, end_date: iso })}
                                    />
                                </div>
                            </div>
                            <div className="vm-field">
                                <label>Başlık *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Örn. Vakıf Konseri / Kat 2 Aydınlatma Bakımı"
                                    value={newBlock.title}
                                    onChange={(e) => setNewBlock({ ...newBlock, title: e.target.value })}
                                />
                            </div>
                            {newBlock.hold_status === 'option' && (
                                <div className="vm-field">
                                    <label htmlFor="vm-cal-option-exp">Geçici Rezervasyon (Opsiyon) Bitiş Tarihi</label>
                                    <TrDateInput
                                        id="vm-cal-option-exp"
                                        ariaLabel="Opsiyon Bitiş Tarihi"
                                        value={newBlock.option_expires_at}
                                        onChange={(iso) => setNewBlock({ ...newBlock, option_expires_at: iso })}
                                    />
                                </div>
                            )}
                            <div className="vm-field">
                                <label>Not</label>
                                <textarea rows={2} value={newBlock.notes} onChange={(e) => setNewBlock({ ...newBlock, notes: e.target.value })} />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                <button type="button" className="vm-btn" onClick={() => setShowAddModal(false)}>İptal</button>
                                <button type="submit" className="vm-btn vm-btn--primary" disabled={saving || hardConflictPreview.length > 0}>
                                    {saving ? 'Kaydediliyor…' : 'Takvime Ekle'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
