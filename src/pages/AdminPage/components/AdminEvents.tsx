import { useState, useEffect } from 'react';
import { supabase } from '../../../services/supabaseClient';
import { mergeCanonicalEventTypes } from '../../../services/dbSync';
import ImageUploader from './ImageUploader';
import DatePicker, { registerLocale } from 'react-datepicker';
import { tr } from 'date-fns/locale/tr';
import 'react-datepicker/dist/react-datepicker.css';

registerLocale('tr', tr);

interface EventCategory {
    key: string;
    tr: string;
    en: string;
    el: string;
}

const LEGACY_TYPE_KEY_MAP: Record<string, string> = {
    'Sanat Sergisi': 'sanat-sergisi',
    'Art Exhibition': 'sanat-sergisi',
    'Konferans': 'konferans',
    'Conference': 'konferans',
    'Söyleşi': 'soylesi-panel',
    'Performans / Konser': 'performans-konser',
    'Performance / Concert': 'performans-konser',
    'Özel Resepsiyon': 'ozel-resepsiyon',
    'Private Reception': 'ozel-resepsiyon',
    'Kurumsal Seminer': 'kurumsal-seminer',
    'Corporate Seminar': 'kurumsal-seminer',
    'Atölye': 'atolye-egitim',
    'Film Gösterimi': 'foto-film',
};

function resolveCategoryKey(typeTr: string, typeEn: string, categories: EventCategory[]): string {
    const trNorm = (typeTr || '').trim();
    const enNorm = (typeEn || '').trim();
    if (!trNorm && !enNorm) return '';

    const exact = categories.find(
        c => c.tr === trNorm || c.en === enNorm || c.key === trNorm
    );
    if (exact) return exact.key;

    const mappedKey = LEGACY_TYPE_KEY_MAP[trNorm] || LEGACY_TYPE_KEY_MAP[enNorm];
    if (mappedKey && categories.some(c => c.key === mappedKey)) {
        return mappedKey;
    }

    const prefixMatch = categories.find(
        c =>
            (trNorm && c.tr.toLowerCase().startsWith(trNorm.toLowerCase())) ||
            (enNorm && c.en.toLowerCase().startsWith(enNorm.toLowerCase()))
    );
    return prefixMatch?.key || '';
}

export default function AdminEvents() {
    const [events, setEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [sortBy, setSortBy] = useState<'date' | 'title'>('date');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [eventCategories, setEventCategories] = useState<EventCategory[]>([]);

    // Form State
    const [isEditing, setIsEditing] = useState(false);
    const [currentId, setCurrentId] = useState<string | null>(null);
    const [currentSlug, setCurrentSlug] = useState<string>('');
    const [activeLangTab, setActiveLangTab] = useState<'tr' | 'en' | 'el'>('tr');
    const [formData, setFormData] = useState({
        cover_image_url: '',
        thumbnail_images: [] as string[],
        title_tr: '', title_en: '', title_el: '',
        type_tr: '', type_en: '', type_el: '',
        description_tr: '', description_en: '', description_el: '',
        event_date: '',
        status: 'draft'
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [eventsRes, typesRes] = await Promise.all([
                supabase.from('past_events').select('*').order('event_date', { ascending: false }),
                supabase.from('event_types')
                    .select('key, label_tr, label_en, label_el')
                    .order('order_index', { ascending: true })
            ]);

            if (eventsRes.data) setEvents(eventsRes.data);
            const mergedCategories = mergeCanonicalEventTypes(typesRes.data);
            if (eventsRes.data) {
                for (const ev of eventsRes.data) {
                    const trVal = (ev.type_tr || '').trim();
                    if (trVal && !resolveCategoryKey(trVal, ev.type_en || '', mergedCategories)) {
                        mergedCategories.push({
                            key: trVal,
                            tr: trVal,
                            en: ev.type_en || trVal,
                            el: ev.type_el || ev.type_en || trVal,
                        });
                    }
                }
            }
            setEventCategories(mergedCategories);
        } catch (error) {
            console.error("Error in fetchData:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const key = e.target.value;
        const cat = eventCategories.find(c => c.key === key);
        if (cat) {
            setFormData(prev => ({ ...prev, type_tr: cat.tr, type_en: cat.en, type_el: cat.el }));
        } else {
            setFormData(prev => ({ ...prev, type_tr: '', type_en: '', type_el: '' }));
        }
    };

    const resetForm = () => {
        setIsEditing(false);
        setCurrentId(null);
        setCurrentSlug('');
        setFormData({
            cover_image_url: '',
            thumbnail_images: [],
            title_tr: '', title_en: '', title_el: '',
            type_tr: '', type_en: '', type_el: '',
            description_tr: '', description_en: '', description_el: '',
            event_date: '',
            status: 'draft'
        });
        setActiveLangTab('tr');
    };

    const slugify = (text: string) => {
        const map: Record<string, string> = {
            'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u',
            'Ç': 'c', 'Ğ': 'g', 'İ': 'i', 'Ö': 'o', 'Ş': 's', 'Ü': 'u'
        };
        let s = text;
        for (const [from, to] of Object.entries(map)) s = s.split(from).join(to);
        return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-')
            .replace(/^-|-$/g, '').substring(0, 100);
    };

    const editItem = (item: any) => {
        setIsEditing(true);
        setCurrentId(item.id);
        setCurrentSlug(typeof item.slug === 'string' ? item.slug.trim() : '');
        const matchedKey = resolveCategoryKey(item.type_tr || '', item.type_en || '', eventCategories);
        const matchedCat = eventCategories.find(c => c.key === matchedKey);
        setFormData({
            cover_image_url: item.cover_image_url || '',
            thumbnail_images: item.thumbnail_images || [],
            title_tr: item.title_tr || '', title_en: item.title_en || '', title_el: item.title_el || '',
            type_tr: matchedCat ? matchedCat.tr : (item.type_tr || ''),
            type_en: matchedCat ? matchedCat.en : (item.type_en || ''),
            type_el: matchedCat ? matchedCat.el : (item.type_el || ''),
            description_tr: item.description_tr || '',
            description_en: item.description_en || '',
            description_el: item.description_el || '',
            event_date: item.event_date || '',
            status: item.status || 'draft'
        });
    };

    const saveItem = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.cover_image_url) {
            alert("HATA: Lütfen bir kapak görseli yükleyin (Zorunlu).");
            return;
        }
        if (!formData.title_tr.trim()) {
            alert("HATA: Lütfen etkinlik için Türkçe başlık giriniz (Zorunlu).");
            return;
        }
        if (!formData.event_date) {
            alert("HATA: Lütfen etkinlik tarihini seçiniz (Zorunlu).");
            return;
        }

        setLoading(true);

        try {
            const payload: any = { ...formData, sub_tag: null };
            // Auto-generate deterministic, collision-free slug for new events or legacy rows missing a slug
            if (!isEditing || !currentSlug) {
                const baseSlug = slugify(formData.title_tr) || `etkinlik-${Date.now()}`;
                const takenSlugs = new Set(
                    events
                        .filter((ev) => !currentId || ev.id !== currentId)
                        .map((ev) => (typeof ev.slug === 'string' ? ev.slug.trim() : ''))
                        .filter(Boolean)
                );
                let uniqueSlug = baseSlug;
                if (takenSlugs.has(uniqueSlug)) {
                    const yearSuffix = (formData.event_date || '').slice(0, 4);
                    uniqueSlug =
                        yearSuffix && !takenSlugs.has(`${baseSlug}-${yearSuffix}`)
                            ? `${baseSlug}-${yearSuffix}`
                            : `${baseSlug}-${Date.now().toString().slice(-4)}`;
                }
                payload.slug = uniqueSlug;
            }

            if (isEditing && currentId) {
                const { error } = await supabase.from('past_events').update(payload).eq('id', currentId);
                if (error) throw error;
            } else {
                const { error } = await supabase.from('past_events').insert([payload]);
                if (error) throw error;
            }
            await fetchData();
            resetForm();
        } catch (error: any) {
            alert(`Etkinlik kaydedilemedi: ${error.message || 'Bilinmeyen hata.'}\nLütfen internet bağlantınızı ve bilgileri kontrol edip tekrar deneyin.`);
            setLoading(false);
        }
    };

    const deleteItem = async (id: string) => {
        if (window.confirm("Bu etkinliği silmek istediğinizden emin misiniz?")) {
            setLoading(true);
            try {
                const { error } = await supabase.from('past_events').delete().eq('id', id);
                if (error) throw error;
                await fetchData();
            } catch (error: any) {
                console.error("Etkinlik silinirken hata oluştu:", error);
                alert("Etkinlik silinirken bir hata oluştu: " + (error.message || error));
                setLoading(false);
            }
        }
    };

    const addThumbnail = (url: string) => {
        if (url) {
            setFormData(prev => ({ ...prev, thumbnail_images: [...prev.thumbnail_images, url] }));
        }
    };

    const removeThumbnail = (index: number) => {
        setFormData(prev => {
            const newThumbs = [...prev.thumbnail_images];
            newThumbs.splice(index, 1);
            return { ...prev, thumbnail_images: newThumbs };
        });
    };

    // Sort & filter events
    const filteredEvents = events
        .filter(e => {
            if (typeFilter) {
                const evKey = resolveCategoryKey(e.type_tr || '', e.type_en || '', eventCategories);
                if (evKey !== typeFilter && e.type_tr !== typeFilter) return false;
            }
            if (!searchQuery.trim()) return true;
            const q = searchQuery.toLowerCase();
            return (e.title_tr || '').toLowerCase().includes(q) ||
                (e.title_en || '').toLowerCase().includes(q) ||
                (e.type_tr || '').toLowerCase().includes(q) ||
                (e.type_en || '').toLowerCase().includes(q);
        })
        .sort((a, b) => {
            if (sortBy === 'date') {
                const dA = a.event_date || '';
                const dB = b.event_date || '';
                return sortDirection === 'desc' ? dB.localeCompare(dA) : dA.localeCompare(dB);
            } else {
                const tA = (a.title_tr || '').toLowerCase();
                const tB = (b.title_tr || '').toLowerCase();
                return sortDirection === 'asc' ? tA.localeCompare(tB, 'tr') : tB.localeCompare(tA, 'tr');
            }
        });

    const toggleSort = (field: 'date' | 'title') => {
        if (sortBy === field) {
            setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(field);
            setSortDirection(field === 'date' ? 'desc' : 'asc');
        }
    };

    if (loading && events.length === 0) return <div>Etkinlikler yükleniyor...</div>;

    return (
        <div className="admin-module">
            <div className="admin-module-header">
                <h2>Geçmiş Etkinlikler <span style={{ fontSize: '13px', fontWeight: 400, color: '#888' }}>({filteredEvents.length})</span></h2>
                {!isEditing && (
                    <button className="admin-btn-add" onClick={() => setIsEditing(true)}>
                        <span>+</span> Yeni Etkinlik Ekle
                    </button>
                )}
            </div>

            {/* Sorting & Search Toolbar */}
            {!isEditing && (
                <div className="admin-events-toolbar" style={{ flexWrap: 'wrap', gap: '12px' }}>
                    <div className="admin-sort-group">
                        <span className="admin-sort-label">Sırala:</span>
                        <button
                            className={`admin-sort-btn ${sortBy === 'date' ? 'active' : ''}`}
                            onClick={() => toggleSort('date')}
                        >
                            Tarih {sortBy === 'date' ? (sortDirection === 'desc' ? '↓' : '↑') : ''}
                        </button>
                        <button
                            className={`admin-sort-btn ${sortBy === 'title' ? 'active' : ''}`}
                            onClick={() => toggleSort('title')}
                        >
                            Başlık {sortBy === 'title' ? (sortDirection === 'asc' ? 'A→Z' : 'Z→A') : ''}
                        </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            aria-label="Etkinlik Türü Filtresi"
                            style={{
                                padding: '7px 12px',
                                borderRadius: '6px',
                                border: '1px solid var(--admin-border, #ddd)',
                                backgroundColor: 'var(--admin-surface, #fff)',
                                fontSize: '0.85rem',
                                color: 'var(--admin-text, #222)',
                            }}
                        >
                            <option value="">Tüm Etkinlik Türleri ({events.length})</option>
                            {eventCategories.map((cat: EventCategory) => {
                                const count = events.filter(
                                    ev => resolveCategoryKey(ev.type_tr || '', ev.type_en || '', eventCategories) === cat.key
                                ).length;
                                return (
                                    <option key={cat.key} value={cat.key}>
                                        {cat.tr} ({count})
                                    </option>
                                );
                            })}
                        </select>
                        <div className="admin-search-box">
                            <input
                                type="text"
                                placeholder="Etkinlik ara..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {searchQuery && (
                                <button className="admin-search-clear" onClick={() => setSearchQuery('')}>✕</button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {isEditing ? (
                <div className="admin-form-card">
                    <div className="admin-form-card-header">
                        <button type="button" className="admin-form-back-btn" onClick={resetForm}>←</button>
                        <h3>{currentId ? 'Etkinliği Düzenle' : 'Yeni Etkinlik'}</h3>
                    </div>
                    <form onSubmit={saveItem} className="admin-form">

                        <div className="admin-form-row">
                            <div className="admin-form-group">
                                <label>Etkinlik Tarihi</label>
                                <DatePicker
                                    selected={formData.event_date ? new Date(formData.event_date + 'T00:00:00') : null}
                                    onChange={(date: Date | null) => {
                                        if (date) {
                                            const yyyy = date.getFullYear();
                                            const mm = String(date.getMonth() + 1).padStart(2, '0');
                                            const dd = String(date.getDate()).padStart(2, '0');
                                            setFormData(prev => ({ ...prev, event_date: `${yyyy}-${mm}-${dd}` }));
                                        } else {
                                            setFormData(prev => ({ ...prev, event_date: '' }));
                                        }
                                    }}
                                    dateFormat="dd/MM/yyyy"
                                    locale="tr"
                                    placeholderText="Tarih seçin..."
                                    className="admin-datepicker-input"
                                    showMonthDropdown
                                    showYearDropdown
                                    dropdownMode="select"
                                    isClearable
                                    required
                                />
                            </div>
                            <div className="admin-form-group">
                                <label>Durum</label>
                                <select name="status" value={formData.status} onChange={handleInputChange}>
                                    <option value="draft">Taslak</option>
                                    <option value="published">Yayında</option>
                                </select>
                            </div>
                        </div>

                        <div className="admin-form-row">
                            <div className="admin-form-group">
                                <label>Kapak Görseli (Zorunlu)</label>
                                <ImageUploader
                                    value={formData.cover_image_url}
                                    onChange={(url) => setFormData({ ...formData, cover_image_url: url })}
                                    folderPath="events"
                                    maxWidth={1920}
                                />
                                <p style={{ fontSize: '0.8rem', color: '#666', marginTop: '4px' }}>
                                    Yatay önerilir. Optimum: 1920x1080px
                                </p>
                            </div>
                        </div>

                        <div className="admin-form-group" style={{ marginTop: '20px' }}>
                            <label>Galeri Küçük Resimleri</label>
                            <p className="admin-field-hint">İsteğe bağlı, birden fazla eklenebilir. Etkinlik detay galerisinde görünür.</p>
                            {formData.thumbnail_images.length > 0 && (
                                <div className="admin-gallery-strip">
                                    {formData.thumbnail_images.map((imgUrl, i) => (
                                        <div key={i} className="admin-gallery-thumb-wrapper">
                                            <img src={imgUrl} alt={`thumb-${i}`} width={90} height={90} />
                                            <button type="button" className="admin-gallery-remove-btn" onClick={() => removeThumbnail(i)}>✕</button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div style={{ maxWidth: '280px' }}>
                                <ImageUploader
                                    value={""}
                                    onChange={(url) => addThumbnail(url)}
                                    folderPath="events"
                                    maxWidth={1280}
                                />
                            </div>
                        </div>

                        {/* EVENT CATEGORY DROPDOWN */}
                        <div className="admin-form-group" style={{ marginTop: '20px' }}>
                            <label>Etkinlik Türü / Event Type</label>
                            <select
                                value={resolveCategoryKey(formData.type_tr, formData.type_en, eventCategories)}
                                onChange={handleCategoryChange}
                            >
                                <option value="">— Tür Seçin / Select Type —</option>
                                {eventCategories.map((cat: EventCategory) => (
                                    <option key={cat.key} value={cat.key}>
                                        {cat.tr} / {cat.en}
                                    </option>
                                ))}
                            </select>
                            {formData.type_tr && (
                                <p style={{ fontSize: '0.8rem', color: '#888', marginTop: '4px' }}>
                                    TR: {formData.type_tr} · EN: {formData.type_en} · EL: {formData.type_el}
                                </p>
                            )}
                        </div>

                        {/* TRILINGUAL TABS */}
                        <div className="admin-lang-tabs" style={{ marginTop: '30px' }}>
                            <button type="button" className={`lang-tab ${activeLangTab === 'tr' ? 'active' : ''}`} onClick={() => setActiveLangTab('tr')}>TR</button>
                            <button type="button" className={`lang-tab ${activeLangTab === 'en' ? 'active' : ''}`} onClick={() => setActiveLangTab('en')}>EN</button>
                            <button type="button" className={`lang-tab ${activeLangTab === 'el' ? 'active' : ''}`} onClick={() => setActiveLangTab('el')}>EL</button>
                        </div>

                        <div className="admin-lang-content">
                            <div className="admin-form-group">
                                <label>Etkinlik Başlığı ({activeLangTab.toUpperCase()}) {activeLangTab === 'tr' ? '*' : '(İsteğe bağlı)'}</label>
                                <input
                                    type="text"
                                    name={`title_${activeLangTab}`}
                                    value={formData[`title_${activeLangTab}` as keyof typeof formData] as string}
                                    onChange={handleInputChange}
                                    required={activeLangTab === 'tr'}
                                />
                            </div>
                            <div className="admin-form-group">
                                <label>Açıklama ({activeLangTab.toUpperCase()})</label>
                                <textarea
                                    name={`description_${activeLangTab}`}
                                    value={formData[`description_${activeLangTab}` as keyof typeof formData] as string}
                                    onChange={handleInputChange}
                                    rows={6}
                                    placeholder={
                                        activeLangTab === 'tr'
                                            ? 'Etkinlik hakkında detaylı açıklama (TR)...'
                                            : activeLangTab === 'el'
                                                ? 'Αναλυτική περιγραφή της εκδήλωσης (EL)...'
                                                : 'Detailed event description (EN)...'
                                    }
                                    style={{ resize: 'vertical', minHeight: '120px' }}
                                />
                            </div>
                        </div>

                        <div className="admin-form-actions">
                            <button type="button" className="admin-btn-secondary" onClick={resetForm}>İptal</button>
                            <button type="submit" className="admin-btn-primary">Etkinliği Kaydet</button>
                        </div>
                    </form>
                </div >
            ) : (
                <div className="admin-table-container">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Kapak</th>
                                <th>Başlık (TR)</th>
                                <th>Etkinlik Türü</th>
                                <th>Tarih</th>
                                <th>Durum</th>
                                <th>İşlemler</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredEvents.length === 0 ? (
                                <tr className="admin-empty-row"><td colSpan={6}>{searchQuery || typeFilter ? 'Arama sonucu bulunamadı.' : 'Henüz hiç etkinlik eklenmemiş.'}</td></tr>
                            ) : (
                                filteredEvents.map(event => (
                                    <tr key={event.id}>
                                        <td>
                                            {event.cover_image_url ? (
                                                <img src={event.cover_image_url} alt="cover" width={48} height={48} className="admin-thumb" />
                                            ) : (
                                                <div className="admin-thumb-placeholder">Görsel Yok</div>
                                            )}
                                        </td>
                                        <td>{event.title_tr}</td>
                                        <td>
                                            {event.type_tr ? (
                                                <span className="admin-badge badge-draft" title={`${event.type_tr} / ${event.type_en || ''}`}>
                                                    {event.type_tr}
                                                </span>
                                            ) : (
                                                <span style={{ color: '#999', fontSize: '0.8rem' }}>—</span>
                                            )}
                                        </td>
                                        <td>{event.event_date ? new Date(event.event_date).toLocaleDateString('tr-TR') : '-'}</td>
                                        <td>
                                            <span className={`admin-badge ${event.status === 'published' ? 'badge-success' : 'badge-draft'}`}>
                                                {event.status === 'published' ? 'Yayında' : 'Taslak'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="admin-table-actions">
                                                <button className="admin-btn-icon" onClick={() => editItem(event)}>Düzenle</button>
                                                <button className="admin-btn-icon text-danger" onClick={() => deleteItem(event.id)}>Sil</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )
            }
        </div >
    );
}
