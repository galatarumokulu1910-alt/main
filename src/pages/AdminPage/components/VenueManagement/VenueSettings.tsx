import { useState } from 'react';
import { Building2, Download, FileText, Mail, Plus, Save, Trash2, Upload, Wrench } from 'lucide-react';
import {
    formatDateTimeTr,
    MARKETING_DECK_META_BY_LOCALE,
    SERVICE_GROUP_LABELS_TR,
} from '../../../../services/venueManagement/domain';
import {
    deleteServiceCatalogItem,
    getPrivateDocumentSignedUrl,
    saveEmailTemplate,
    saveSharedDocument,
    saveSpaceSettings,
    upsertServiceCatalogItem,
    type VenueManagementBundle,
} from '../../../../services/venueManagement/repository';
import type {
    ServiceGroupKey,
    VenueEmailTemplate,
    VenueLocale,
    VenueSharedDocument,
    VenueSpace,
    VenueSpaceRate,
} from '../../../../services/venueManagement/types';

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

    // Multilingual Shared Marketing Deck state (TR / EN / EL)
    const DECK_LOCALES: VenueLocale[] = ['tr', 'en', 'el'];
    const resolveDeckDoc = (loc: VenueLocale): VenueSharedDocument => {
        const meta = MARKETING_DECK_META_BY_LOCALE[loc];
        const found = bundle.sharedDocuments.find((d) => d.doc_key === meta.doc_key);
        if (found) return found;
        return {
            id: `sh-deck-${loc}`,
            doc_key: meta.doc_key,
            title_tr: meta.defaultTitle,
            description_tr: meta.defaultDescription,
            file_name: null,
            storage_bucket: 'venue-documents',
            storage_path: null,
            external_url: null,
            version_label: '2026-v2',
            updated_by: null,
            updated_at: '',
        };
    };

    const [deckVersions, setDeckVersions] = useState<Record<VenueLocale, string>>(() => ({
        tr: resolveDeckDoc('tr').version_label || '2026-v2',
        en: resolveDeckDoc('en').version_label || '2026-v2',
        el: resolveDeckDoc('el').version_label || '2026-v2',
    }));
    const [deckFiles, setDeckFiles] = useState<Record<VenueLocale, File | null>>({
        tr: null,
        en: null,
        el: null,
    });
    const [uploadingDeckLoc, setUploadingDeckLoc] = useState<VenueLocale | null>(null);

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

    const handleSaveLocalizedDeck = async (loc: VenueLocale, e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        const currentDoc = resolveDeckDoc(loc);
        const file = deckFiles[loc];
        const version = (deckVersions[loc] || '').trim() || '2026-v2';
        if (!file && !currentDoc.storage_path) {
            setErrorMsg(`${MARKETING_DECK_META_BY_LOCALE[loc].languageLabel} için lütfen bir .pdf dosyası seçin.`);
            return;
        }
        setUploadingDeckLoc(loc);
        try {
            await saveSharedDocument(
                {
                    ...currentDoc,
                    version_label: version,
                },
                file
            );
            setDeckFiles((prev) => ({ ...prev, [loc]: null }));
            await onRefresh();
            flash(
                `${MARKETING_DECK_META_BY_LOCALE[loc].languageLabel} Kurumsal Marketing Deck (${version}) güncellendi. Eski sürümler private depolamada korunur.`
            );
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Doküman güncellenemedi.');
        } finally {
            setUploadingDeckLoc(null);
        }
    };

    const handleDownloadDeck = async (doc: VenueSharedDocument) => {
        setErrorMsg(null);
        try {
            if (doc.storage_path) {
                const url = await getPrivateDocumentSignedUrl(doc.storage_path);
                if (!url) {
                    flash(`Sandbox modunda gerçek dosya indirimi kapalıdır (${doc.file_name || doc.doc_key}).`);
                    return;
                }
                window.open(url, '_blank', 'noopener,noreferrer');
            } else if (doc.external_url) {
                window.open(doc.external_url, '_blank', 'noopener,noreferrer');
            }
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'PDF görüntüleme bağlantısı alınamadı.');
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

            {tab === 'shared_docs' && (
                <div className="vm-wrap">
                    <div className="vm-banner vm-banner--info">
                        <span>
                            <strong>Çok Dilli Kurumsal Marketing Deck (TR / EN / EL):</strong> E01 (İlk Yanıt) ve E02
                            (Mekân Tanıtımı) yazışmalarında seçili iletişim diline göre yalnızca eşleşen dildeki PDF
                            otomatik önerilir. İlgili dilde PDF yüklü değilse başka bir dile otomatik geçiş yapılmaz.
                            Yeni sürüm yüklendiğinde önceki PDF sürümleri private <code>venue-documents</code> alanında
                            korunur.
                        </span>
                    </div>

                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                            gap: 16,
                        }}
                    >
                        {DECK_LOCALES.map((loc) => {
                            const meta = MARKETING_DECK_META_BY_LOCALE[loc];
                            const doc = resolveDeckDoc(loc);
                            const isUploaded = Boolean(doc.storage_path || doc.external_url);
                            return (
                                <div key={meta.doc_key} className="vm-card" data-testid={`vm-deck-card-${loc}`}>
                                    <div className="vm-card-head">
                                        <div>
                                            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                <FileText size={16} /> {meta.languageLabel}
                                            </h3>
                                            <span style={{ fontSize: 11, color: '#6b7280' }}>{meta.doc_key}</span>
                                        </div>
                                        <span className={`vm-badge ${isUploaded ? 'vm-badge--verified' : 'vm-badge--unverified'}`}>
                                            {isUploaded ? 'Yüklü' : 'Eksik'}
                                        </span>
                                    </div>

                                    <div
                                        style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 6,
                                            fontSize: 13,
                                            background: '#f9fafb',
                                            border: '1px solid #e5e7eb',
                                            borderRadius: 8,
                                            padding: '10px 12px',
                                            marginBottom: 14,
                                        }}
                                    >
                                        <div>
                                            <strong>Dil:</strong> {meta.languageLabel}
                                        </div>
                                        <div style={{ wordBreak: 'break-word' }}>
                                            <strong>Dosya Adı:</strong>{' '}
                                            {doc.file_name ? (
                                                <span style={{ color: '#065f46', fontWeight: 600 }}>{doc.file_name}</span>
                                            ) : (
                                                <span style={{ color: '#991b1b' }}>Henüz yüklenmedi</span>
                                            )}
                                        </div>
                                        <div>
                                            <strong>Versiyon:</strong> {doc.version_label || '—'}
                                        </div>
                                        <div>
                                            <strong>Son Güncelleme:</strong>{' '}
                                            {doc.updated_at ? formatDateTimeTr(doc.updated_at) : '—'}
                                        </div>
                                        {isUploaded && (
                                            <div style={{ marginTop: 6 }}>
                                                <button
                                                    type="button"
                                                    className="vm-btn vm-btn--sm"
                                                    onClick={() => void handleDownloadDeck(doc)}
                                                >
                                                    <Download size={13} /> PDF Görüntüle / İndir
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    <form
                                        onSubmit={(e) => void handleSaveLocalizedDeck(loc, e)}
                                        style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                                    >
                                        <div className="vm-field">
                                            <label>Yeni Sürüm Etiketi</label>
                                            <input
                                                type="text"
                                                value={deckVersions[loc]}
                                                onChange={(e) =>
                                                    setDeckVersions((prev) => ({ ...prev, [loc]: e.target.value }))
                                                }
                                                placeholder="Örn. 2026-v2"
                                            />
                                        </div>
                                        <div className="vm-field">
                                            <label>Yeni PDF Sürümü Yükle (.pdf — Private Storage)</label>
                                            <input
                                                type="file"
                                                accept="application/pdf,.pdf"
                                                onChange={(e) =>
                                                    setDeckFiles((prev) => ({
                                                        ...prev,
                                                        [loc]: e.target.files?.[0] || null,
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div>
                                            <button
                                                type="submit"
                                                className="vm-btn vm-btn--primary vm-btn--sm"
                                                disabled={uploadingDeckLoc === loc}
                                            >
                                                <Upload size={13} />{' '}
                                                {uploadingDeckLoc === loc
                                                    ? 'Yükleniyor…'
                                                    : isUploaded
                                                      ? 'Yeni Sürüm Yükle'
                                                      : 'PDF Yükle'}
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
