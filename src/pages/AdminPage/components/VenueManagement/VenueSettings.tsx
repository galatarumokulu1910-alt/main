import { useState } from 'react';
import { Building2, FileText, Mail, Plus, Save, Trash2, Upload, Wrench } from 'lucide-react';
import { SERVICE_GROUP_LABELS_TR } from '../../../../services/venueManagement/domain';
import {
    deleteServiceCatalogItem,
    saveEmailTemplate,
    saveSharedDocument,
    saveSpaceSettings,
    upsertServiceCatalogItem,
    type VenueManagementBundle,
} from '../../../../services/venueManagement/repository';
import type { ServiceGroupKey, VenueEmailTemplate, VenueSpace, VenueSpaceRate } from '../../../../services/venueManagement/types';

interface VenueSettingsProps {
    bundle: VenueManagementBundle;
    onRefresh: () => Promise<void>;
}

type SettingsTab = 'spaces_rates' | 'services' | 'templates' | 'shared_docs';

export default function VenueSettings({ bundle, onRefresh }: VenueSettingsProps) {
    const [tab, setTab] = useState<SettingsTab>('spaces_rates');
    const [feedback, setFeedback] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Local edits for spaces & rates
    const [editingSpaces, setEditingSpaces] = useState<Record<string, VenueSpace>>(() =>
        Object.fromEntries(bundle.spaces.map((s) => [s.code, { ...s }]))
    );
    const [editingRates, setEditingRates] = useState<Record<string, VenueSpaceRate>>(() =>
        Object.fromEntries(bundle.rates.map((r) => [r.space_code, { ...r }]))
    );

    // Extra service form
    const [newService, setNewService] = useState({
        service_group: 'energy_tech' as ServiceGroupKey,
        name_tr: '',
        description_tr: '',
        unit_label: 'Sabit',
        default_price_eur: '',
    });

    // Email template editor state
    const [selectedTplCode, setSelectedTplCode] = useState(bundle.templates[0]?.code || 'E01');
    const [tplLang, setTplLang] = useState<'tr' | 'en' | 'el'>('tr');
    const [tplDraft, setTplDraft] = useState<VenueEmailTemplate>(() => ({ ...(bundle.templates[0]) }));

    // Shared Marketing Deck state
    const deck = bundle.sharedDocuments.find((d) => d.doc_key === 'corporate_marketing_deck') || bundle.sharedDocuments[0];
    const [deckVersion, setDeckVersion] = useState(deck?.version_label || 'v1');
    const [deckUrl, setDeckUrl] = useState(deck?.external_url || '');
    const [deckFile, setDeckFile] = useState<File | null>(null);

    const flash = (msg: string) => {
        setErrorMsg(null);
        setFeedback(msg);
        window.setTimeout(() => setFeedback(null), 4000);
    };

    const handleSaveSpaceRate = async (code: string) => {
        setErrorMsg(null);
        const sp = editingSpaces[code];
        const rt = editingRates[code];
        if (!sp || !rt) return;
        try {
            await saveSpaceSettings(sp, rt);
            await onRefresh();
            flash(`${sp.code} mekân ve tarife ayarları kaydedildi. Geçmiş teklif fiyatları etkilenmez.`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Kaydedilemedi.');
        }
    };

    const handleAddService = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newService.name_tr.trim()) return;
        try {
            await upsertServiceCatalogItem({
                service_group: newService.service_group,
                name_tr: newService.name_tr.trim(),
                description_tr: newService.description_tr.trim() || null,
                unit_label: newService.unit_label.trim() || 'Sabit',
                default_price_eur: newService.default_price_eur ? Number(newService.default_price_eur) : null,
                is_active: true,
                display_order: bundle.services.length + 1,
            });
            setNewService({ service_group: 'energy_tech', name_tr: '', description_tr: '', unit_label: 'Sabit', default_price_eur: '' });
            await onRefresh();
            flash('Ek hizmet kalemi eklendi.');
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Hizmet eklenemedi.');
        }
    };

    const handleSelectTemplate = (code: string) => {
        const found = bundle.templates.find((t) => t.code === code);
        if (found) {
            setSelectedTplCode(found.code);
            setTplDraft({ ...found });
        }
    };

    const handleSaveTemplate = async () => {
        try {
            await saveEmailTemplate(tplDraft);
            await onRefresh();
            flash(`${tplDraft.code} (${tplDraft.name_tr}) şablonu güncellendi.`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Şablon kaydedilemedi.');
        }
    };

    const handleSaveDeck = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!deck) return;
        try {
            await saveSharedDocument(
                { ...deck, version_label: deckVersion.trim() || 'v1', external_url: deckUrl.trim() || null },
                deckFile
            );
            setDeckFile(null);
            await onRefresh();
            flash('Kurumsal Marketing Deck ortak dokümanı güncellendi.');
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Doküman güncellenemedi.');
        }
    };

    return (
        <div className="vm-wrap">
            {feedback && <div className="vm-banner vm-banner--success">{feedback}</div>}
            {errorMsg && <div className="vm-banner vm-banner--danger">{errorMsg}</div>}

            <div className="vm-tabs">
                <button type="button" className={`vm-tab ${tab === 'spaces_rates' ? 'active' : ''}`} onClick={() => setTab('spaces_rates')}>
                    <Building2 size={15} /> Mekânlar & EUR Tarifeler
                </button>
                <button type="button" className={`vm-tab ${tab === 'services' ? 'active' : ''}`} onClick={() => setTab('services')}>
                    <Wrench size={15} /> Ek Hizmet Grupları (4)
                </button>
                <button type="button" className={`vm-tab ${tab === 'templates' ? 'active' : ''}`} onClick={() => setTab('templates')}>
                    <Mail size={15} /> E-posta Şablonları (E01–E10 · TR/EN/EL)
                </button>
                <button type="button" className={`vm-tab ${tab === 'shared_docs' ? 'active' : ''}`} onClick={() => setTab('shared_docs')}>
                    <FileText size={15} /> Ortak Dokümanlar (Marketing Deck)
                </button>
            </div>

            {tab === 'spaces_rates' && (
                <div className="vm-wrap">
                    <div className="vm-banner vm-banner--info">
                        <span>
                            <strong>Fiyat Yönetişimi:</strong> Nihai EUR tarifeler belirlenene kadar alan tarifeleri boş bırakılır (hard-code fiyat yoktur).
                            Tarife güncellendiğinde geçmiş tekliflerin dondurulmuş (snapshot) fiyatları <strong>asla etkilenmez</strong>. Simone Restaurant ve Kat 4 Arşiv kapsam dışıdır.
                        </span>
                    </div>

                    {bundle.spaces.map((sp) => {
                        const editSp = editingSpaces[sp.code] || sp;
                        const editRt = editingRates[sp.code] || bundle.rates.find((r) => r.space_code === sp.code)!;
                        return (
                            <div key={sp.code} className="vm-card">
                                <div className="vm-card-head">
                                    <div>
                                        <h3>
                                            [{sp.code}] {sp.name_tr}
                                            {sp.is_optional_addon && <span className="vm-badge vm-badge--draft">Opsiyonel Ek Alan</span>}
                                        </h3>
                                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                                            <span className={`vm-badge ${sp.area_verification_status === 'verified_cad' ? 'vm-badge--verified' : 'vm-badge--draft'}`}>
                                                Alan: {sp.net_area_m2 ?? '—'} m² ({sp.area_verification_status === 'verified_cad' ? 'CAD Doğrulandı' : 'Kaynak PDF Bekleniyor'})
                                            </span>
                                            <span className="vm-badge vm-badge--unverified">
                                                Kapasite: {sp.capacity_verification_status === 'verified_official' ? 'Resmi Onaylı' : 'DOĞRULANMADI (Otomatik garanti yok)'}
                                            </span>
                                        </div>
                                    </div>
                                    <button type="button" className="vm-btn vm-btn--primary vm-btn--sm" onClick={() => handleSaveSpaceRate(sp.code)}>
                                        <Save size={14} /> Kaydet
                                    </button>
                                </div>

                                <div className="vm-form-grid">
                                    <div className="vm-field">
                                        <label>Günlük Mekân Tarifesi (EUR — Boş bırakılabilir)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="Henüz belirlenmedi"
                                            value={editRt.daily_rate_eur ?? ''}
                                            onChange={(e) =>
                                                setEditingRates({
                                                    ...editingRates,
                                                    [sp.code]: { ...editRt, daily_rate_eur: e.target.value === '' ? null : Number(e.target.value) },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="vm-field">
                                        <label>Dahil Kurulum Günü</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={editRt.included_setup_days}
                                            onChange={(e) =>
                                                setEditingRates({
                                                    ...editingRates,
                                                    [sp.code]: { ...editRt, included_setup_days: Number(e.target.value) || 0 },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="vm-field">
                                        <label>Dahil Söküm Günü</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={editRt.included_teardown_days}
                                            onChange={(e) =>
                                                setEditingRates({
                                                    ...editingRates,
                                                    [sp.code]: { ...editRt, included_teardown_days: Number(e.target.value) || 0 },
                                                })
                                            }
                                        />
                                    </div>
                                    <div className="vm-field">
                                        <label>İlave Kurulum/Söküm Oranı (%)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            max="200"
                                            value={editRt.extra_day_rate_pct}
                                            onChange={(e) =>
                                                setEditingRates({
                                                    ...editingRates,
                                                    [sp.code]: { ...editRt, extra_day_rate_pct: Number(e.target.value) || 50 },
                                                })
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="vm-field" style={{ marginTop: 10 }}>
                                    <label>
                                        Destek Alanları & Kapsam Notu {editSp.support_areas_confirmed ? '(Onaylı)' : '(Taslak — Nihai kapsam henüz onaylanmadı)'}
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={editSp.support_areas_note || ''}
                                        onChange={(e) =>
                                            setEditingSpaces({
                                                ...editingSpaces,
                                                [sp.code]: { ...editSp, support_areas_note: e.target.value },
                                            })
                                        }
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {tab === 'services' && (
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3>Ek Hizmet Grupları (4 Sabit Grup — Dinamik Kalemler)</h3>
                    </div>
                    <p style={{ marginTop: 0, fontSize: 13, color: '#6b7280' }}>
                        Tekliflerde bu dört gruptan doğrudan tutar ve kısa açıklama girilebilir; ayrıca sık kullanılan kalemleri aşağıya kaydedebilirsiniz.
                    </p>
                    <form onSubmit={handleAddService} className="vm-form-grid" style={{ marginBottom: 16, padding: 14, background: '#f9fafb', borderRadius: 8 }}>
                        <div className="vm-field">
                            <label>Hizmet Grubu</label>
                            <select
                                value={newService.service_group}
                                onChange={(e) => setNewService({ ...newService, service_group: e.target.value as ServiceGroupKey })}
                            >
                                {(Object.keys(SERVICE_GROUP_LABELS_TR) as ServiceGroupKey[]).map((k) => (
                                    <option key={k} value={k}>{SERVICE_GROUP_LABELS_TR[k]}</option>
                                ))}
                            </select>
                        </div>
                        <div className="vm-field">
                            <label>Hizmet Adı *</label>
                            <input
                                type="text"
                                required
                                placeholder="Örn. Etkinlik Sonrası Genel Temizlik"
                                value={newService.name_tr}
                                onChange={(e) => setNewService({ ...newService, name_tr: e.target.value })}
                            />
                        </div>
                        <div className="vm-field">
                            <label>Varsayılan Tutar (EUR — Opsiyonel)</label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="Teklifte belirlenir"
                                value={newService.default_price_eur}
                                onChange={(e) => setNewService({ ...newService, default_price_eur: e.target.value })}
                            />
                        </div>
                        <div className="vm-field" style={{ justifyContent: 'flex-end' }}>
                            <button type="submit" className="vm-btn vm-btn--primary">
                                <Plus size={14} /> Kalem Ekle
                            </button>
                        </div>
                    </form>

                    <div className="vm-table-scroll">
                        <table className="vm-table">
                            <thead>
                                <tr>
                                    <th>Grup</th>
                                    <th>Hizmet Adı</th>
                                    <th>Varsayılan EUR</th>
                                    <th>İşlem</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bundle.services.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} style={{ textAlign: 'center', color: '#6b7280' }}>
                                            Henüz kayıtlı katalog kalemi yok (teklif ekranında 4 grup için doğrudan tutar ve açıklama girebilirsiniz).
                                        </td>
                                    </tr>
                                ) : (
                                    bundle.services.map((s) => (
                                        <tr key={s.id}>
                                            <td><span className="vm-badge vm-badge--muted">{SERVICE_GROUP_LABELS_TR[s.service_group]}</span></td>
                                            <td><strong>{s.name_tr}</strong></td>
                                            <td>{s.default_price_eur !== null ? `${s.default_price_eur} €` : 'Teklifte belirlenir'}</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--sm vm-btn--danger"
                                                    onClick={async () => {
                                                        await deleteServiceCatalogItem(s.id);
                                                        await onRefresh();
                                                    }}
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {tab === 'templates' && (
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3>E-posta Şablon Editörü (E01–E10 · TR / EN / EL · Copy & Paste)</h3>
                        <button type="button" className="vm-btn vm-btn--primary vm-btn--sm" onClick={handleSaveTemplate}>
                            <Save size={14} /> Şablonu Kaydet
                        </button>
                    </div>
                    <div className="vm-banner vm-banner--warn" style={{ marginBottom: 14 }}>
                        <span>
                            Nihai müşteri metinleri proje sahibi tarafından sağlanacaktır. Test ve önizleme içerikleri <strong>TASLAK</strong> olarak işaretlenmiştir.
                            Kullanılabilir değişkenler: <code>{'{{musteri_adi}}'}</code>, <code>{'{{kurum}}'}</code>, <code>{'{{talep_no}}'}</code>, <code>{'{{etkinlik_adi}}'}</code>, <code>{'{{secilen_katlar}}'}</code>, <code>{'{{tarih_araligi}}'}</code>, <code>{'{{teklif_toplam_eur}}'}</code>.
                        </span>
                    </div>

                    <div className="vm-form-grid" style={{ marginBottom: 14 }}>
                        <div className="vm-field">
                            <label>Şablon Seçin (10 Şablon)</label>
                            <select value={selectedTplCode} onChange={(e) => handleSelectTemplate(e.target.value)}>
                                {bundle.templates.map((t) => (
                                    <option key={t.code} value={t.code}>
                                        {t.code} — {t.name_tr} {t.is_draft_content ? '[TASLAK]' : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="vm-field">
                            <label>Dil Seçimi</label>
                            <div className="vm-chip-row">
                                {(['tr', 'en', 'el'] as const).map((l) => (
                                    <button
                                        key={l}
                                        type="button"
                                        className={`vm-chip ${tplLang === l ? 'selected' : ''}`}
                                        onClick={() => setTplLang(l)}
                                    >
                                        {l === 'tr' ? 'Türkçe (TR)' : l === 'en' ? 'English (EN)' : 'Ελληνικά (EL)'}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                            <input
                                type="checkbox"
                                checked={tplDraft.is_draft_content}
                                onChange={(e) => setTplDraft({ ...tplDraft, is_draft_content: e.target.checked })}
                            />
                            Bu şablon içeriğini TASLAK olarak işaretle (nihai proje sahibi metni girilince kaldırılır)
                        </label>

                        <div className="vm-field">
                            <label>E-posta Konusu ({tplLang.toUpperCase()})</label>
                            <input
                                type="text"
                                value={tplDraft[`subject_${tplLang}` as keyof VenueEmailTemplate] as string}
                                onChange={(e) => setTplDraft({ ...tplDraft, [`subject_${tplLang}`]: e.target.value })}
                            />
                        </div>

                        <div className="vm-field">
                            <label>E-posta Metni ({tplLang.toUpperCase()})</label>
                            <textarea
                                rows={10}
                                value={tplDraft[`body_${tplLang}` as keyof VenueEmailTemplate] as string}
                                onChange={(e) => setTplDraft({ ...tplDraft, [`body_${tplLang}`]: e.target.value })}
                            />
                        </div>
                    </div>
                </div>
            )}

            {tab === 'shared_docs' && deck && (
                <div className="vm-card">
                    <div className="vm-card-head">
                        <h3><FileText size={16} /> Kurumsal Marketing Deck (Ortak Doküman)</h3>
                    </div>
                    <p style={{ marginTop: 0, fontSize: 13, color: '#4b5563' }}>
                        E02 (Mekân Tanıtımı) e-postası hazırlanırken bu dosya "Gerekli E-posta Ekleri" listesinde indirilebilir olarak otomatik gösterilir.
                        Private <code>venue-documents</code> alanında saklanır.
                    </p>
                    <form onSubmit={handleSaveDeck} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 560 }}>
                        <div className="vm-field">
                            <label>Sürüm Etiketi</label>
                            <input type="text" value={deckVersion} onChange={(e) => setDeckVersion(e.target.value)} placeholder="Örn. 2026-v1" />
                        </div>
                        <div className="vm-field">
                            <label>Güncel Dosya Yükle (PDF / PPTX — Private Storage)</label>
                            <input type="file" accept=".pdf,.ppt,.pptx" onChange={(e) => setDeckFile(e.target.files?.[0] || null)} />
                            {deck.file_name && <span style={{ fontSize: 12, color: '#047857' }}>Mevcut dosya: {deck.file_name}</span>}
                        </div>
                        <div className="vm-field">
                            <label>Veya Harici Paylaşım Bağlantısı (Opsiyonel — ör. Google Drive PDF)</label>
                            <input type="url" value={deckUrl} onChange={(e) => setDeckUrl(e.target.value)} placeholder="https://…" />
                        </div>
                        <div>
                            <button type="submit" className="vm-btn vm-btn--primary">
                                <Upload size={14} /> Marketing Deck Güncelle
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
