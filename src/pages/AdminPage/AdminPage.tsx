import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { supabase } from '../../services/supabaseClient';
import { syncDatabaseWithAuthenticatedSession } from '../../services/dbSync';
import type { Session } from '@supabase/supabase-js';
import {
    LayoutDashboard, Image as ImageIcon, Calendar, Building2, BookOpen,
    FileText, LogOut, ArrowRight, Plus, Package, Clock, FolderOpen, Users,
    CheckSquare, Inbox, Download, ClipboardList, CalendarDays, SlidersHorizontal, Menu, X
} from 'lucide-react';
import { isLocalDevSandboxActive } from '../../services/venueManagement/repository';
import type { VenueManagementScreen } from './components/VenueManagement/VenueManagementShell';
import SEO from '../../components/SEO/SEO';
import './AdminPage.css';
import './components/AdminForms.css';

const VenueManagementShell = lazy(() => import('./components/VenueManagement/VenueManagementShell'));
const AdminHero = lazy(() => import('./components/AdminHero'));
const AdminInquiries = lazy(() => import('./components/AdminInquiries'));
const AdminArtifacts = lazy(() => import('./components/AdminArtifacts'));
const AdminEvents = lazy(() => import('./components/AdminEvents'));
const AdminVenue = lazy(() => import('./components/AdminVenue'));
const AdminHistory = lazy(() => import('./components/AdminHistory'));
const AdminContent = lazy(() => import('./components/AdminContent'));
const AdminCategories = lazy(() => import('./components/AdminCategories'));
const AdminIstanbulRum = lazy(() => import('./components/AdminIstanbulRum'));
const AdminTestPlans = lazy(() => import('./components/AdminTestPlans'));

interface Stats {
    inquiries: number;
    artifacts: number;
    events: number;
    venues: number;
    history: number;
    content: number;
    categories: number;
    istanbulRum: number;
    testPlans: number;
    mediaKitDownloads: number;
}

export default function AdminPage() {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [activeTab, setActiveTab] = useState(() => (import.meta.env.DEV && isLocalDevSandboxActive() ? 'vm_overview' : 'dashboard'));
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [loginError, setLoginError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [stats, setStats] = useState<Stats>({ inquiries: 0, artifacts: 0, events: 0, venues: 0, history: 0, content: 0, categories: 0, istanbulRum: 0, testPlans: 0, mediaKitDownloads: 0 });
    const syncedSessionIdRef = useRef<string | null>(null);
    const verifiedAdminUserIdRef = useRef<string | null>(null);

    const fetchStats = async () => {
        const [vInq, aInq, arts, evts, vens, hist, cont, cats, irArts, plans, mkDl] = await Promise.all([
            supabase.from('venue_inquiries').select('id', { count: 'exact', head: true }),
            supabase.from('archive_inquiries').select('id', { count: 'exact', head: true }),
            supabase.from('artifacts').select('id', { count: 'exact', head: true }),
            supabase.from('past_events').select('id', { count: 'exact', head: true }),
            supabase.from('venue_events').select('id', { count: 'exact', head: true }),
            supabase.from('history_timeline').select('id', { count: 'exact', head: true }),
            supabase.from('page_content').select('id', { count: 'exact', head: true }),
            supabase.from('archive_categories').select('id', { count: 'exact', head: true }),
            supabase.from('artifacts').select('id', { count: 'exact', head: true }).eq('archive_type', 'istanbul_rum'),
            supabase.from('test_cases').select('id', { count: 'exact', head: true }).eq('is_plan', true),
            supabase.from('media_kit_downloads').select('id', { count: 'exact', head: true }),
        ]);
        setStats({
            inquiries: (vInq.count ?? 0) + (aInq.count ?? 0),
            artifacts: arts.count ?? 0,
            events: evts.count ?? 0,
            venues: vens.count ?? 0,
            history: hist.count ?? 0,
            content: cont.count ?? 0,
            categories: cats.count ?? 0,
            istanbulRum: irArts.count ?? 0,
            testPlans: plans.count ?? 0,
            mediaKitDownloads: mkDl.error ? 0 : (mkDl.count ?? 0),
        });
    };

    useEffect(() => {
        if (import.meta.env.DEV && isLocalDevSandboxActive()) {
            // Isolated DEV+localhost sandbox session for QA & screenshots only (compiled out in production builds).
            setSession({
                user: { id: 'sandbox-admin', email: 'sandbox@localhost' },
            } as unknown as Session);
            setLoading(false);
            return;
        }

        const verifyAdminRole = async (currentSession: Session): Promise<boolean> => {
            if (!currentSession?.user?.id) {
                return false;
            }
            // 1. Primary authoritative check: server-side SECURITY DEFINER function `public.is_admin()`
            //    Enforces strict default-deny against `public.admin_users` (never trusting user_metadata or stale app_metadata)
            const { data, error } = await supabase.rpc('is_admin');
            if (!error && typeof data === 'boolean') {
                return data;
            }
            // 2. Fallback only if `is_admin()` RPC is unreachable: require active row in `public.admin_users`
            const { data: allowRow, error: allowErr } = await supabase
                .from('admin_users')
                .select('user_id')
                .eq('user_id', currentSession.user.id)
                .eq('is_active', true)
                .maybeSingle();
            if (allowErr) {
                return false;
            }
            return Boolean(allowRow);
        };

        const handleAuthenticatedSession = async (currentSession: Session | null) => {
            if (!currentSession) {
                setSession(null);
                syncedSessionIdRef.current = null;
                verifiedAdminUserIdRef.current = null;
                return;
            }

            const userId = currentSession.user?.id ?? 'active';
            if (verifiedAdminUserIdRef.current !== userId) {
                const isAuthorizedAdmin = await verifyAdminRole(currentSession);
                if (!isAuthorizedAdmin) {
                    verifiedAdminUserIdRef.current = null;
                    await supabase.auth.signOut();
                    setSession(null);
                    syncedSessionIdRef.current = null;
                    setLoginError('Yetkisiz hesap: Bu kullanıcı yönetici (admin) yetkisine sahip değildir.');
                    return;
                }
                verifiedAdminUserIdRef.current = userId;
            }

            if (syncedSessionIdRef.current !== userId) {
                syncedSessionIdRef.current = userId;
                await syncDatabaseWithAuthenticatedSession();
            }
            setSession(currentSession);
            void fetchStats();
        };

        // Listen for auth state changes (INITIAL_SESSION, SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED).
        // Per Context7 Supabase Auth guidance, defer async RPC work outside the synchronous event callback lock.
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (_event, currentSession) => {
                window.setTimeout(() => {
                    void handleAuthenticatedSession(currentSession).finally(() => {
                        setLoading(false);
                    });
                }, 0);
            }
        );

        // Clean up old localStorage session if it exists
        localStorage.removeItem('galata_admin_session');

        return () => subscription.unsubscribe();
    }, []);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        setLoginError('');
        setIsSubmitting(true);
        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password,
            });

            if (error) {
                const status = typeof error.status === 'number' ? error.status : 0;
                const msg = (error.message || '').toLowerCase();
                if (status >= 500 || msg.includes('timeout') || msg.includes('failed to fetch') || msg.includes('network')) {
                    setLoginError(
                        `Sunucu geçici olarak yanıt vermedi${status ? ` (HTTP ${status})` : ''}. Şifreniz hatalı olmayabilir; birkaç saniye bekleyip tekrar deneyin.`
                    );
                } else if (status === 429 || msg.includes('rate limit')) {
                    setLoginError('Çok fazla giriş denemesi yapıldı. Lütfen 1 dakika bekleyip tekrar deneyin.');
                } else if (status === 400 || msg.includes('invalid login credentials')) {
                    setLoginError('E-posta veya şifre hatalı. Bilgilerinizi kontrol edip tekrar deneyin.');
                } else {
                    setLoginError(`Giriş yapılamadı: ${error.message || 'Lütfen tekrar deneyin.'}`);
                }
            }
        } catch {
            setLoginError('Bağlantı zaman aşımına uğradı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
        } finally {
            setIsSubmitting(false);
        }
        // Session will be set automatically by onAuthStateChange listener
    };

    const handleLogout = async () => {
        if (import.meta.env.DEV && isLocalDevSandboxActive()) {
            window.location.href = '/admin';
            return;
        }
        await supabase.auth.signOut();
        setSession(null);
    };

    const navigateTo = (tab: string) => {
        setActiveTab(tab);
        setMobileMenuOpen(false);
    };

    if (loading) {
        return (
            <div className="admin-loading">
                <SEO
                    overrideTitle="Galata CMS — Yönetici Paneli"
                    overrideDescription="Galata Rum Okulu Yönetim Paneli"
                    noindex={true}
                />
                Yükleniyor…
            </div>
        );
    }

    if (!session) {
        return (
            <div className="admin-login-wrapper">
                <SEO
                    overrideTitle="Galata CMS — Yönetici Paneli"
                    overrideDescription="Galata Rum Okulu Yönetim Paneli"
                    noindex={true}
                />
                <div className="admin-login-container">
                    <div className="admin-login-header">
                        <div className="admin-login-logo">G</div>
                        <h2>Galata CMS</h2>
                        <p>Yönetici Portalına Giriş Yapın</p>
                    </div>
                    <form onSubmit={handleLogin} className="admin-login-form" data-testid="admin-login-form">
                        {loginError && <div className="admin-error" role="alert" aria-live="polite">{loginError}</div>}
                        <div className="admin-input-group">
                            <label htmlFor="admin-email">E-posta</label>
                            <input
                                id="admin-email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                spellCheck={false}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="ornek@galatarumokulu.org"
                                disabled={isSubmitting}
                                required
                            />
                        </div>
                        <div className="admin-input-group">
                            <label htmlFor="admin-password">Şifre</label>
                            <input
                                id="admin-password"
                                name="password"
                                type="password"
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                disabled={isSubmitting}
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            className="admin-btn-primary"
                            style={{ marginTop: '8px' }}
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? 'Giriş Yapılıyor…' : 'Giriş Yap'}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    const venueManagementTabs = [
        { id: 'vm_overview', label: 'Genel Bakış', Icon: LayoutDashboard },
        { id: 'vm_requests', label: 'Kiralama Talepleri', Icon: ClipboardList },
        { id: 'vm_calendar', label: 'Takvim', Icon: CalendarDays },
        { id: 'vm_settings', label: 'Tanımlamalar', Icon: SlidersHorizontal },
    ];

    const tabs = [
        { id: 'dashboard', label: 'CMS Özet Paneli', Icon: LayoutDashboard },
        { id: 'inquiries', label: 'Ham Web Formları & Aboneler', Icon: Inbox },
        { id: 'hero', label: 'Ana Sayfa Hero & Pan', Icon: ImageIcon },
        { id: 'artifacts', label: 'Arşiv Eserleri', Icon: Package },
        { id: 'events', label: 'Geçmiş Etkinlikler', Icon: Calendar },
        { id: 'venue', label: 'Web Mekân İçerikleri', Icon: Building2 },
        { id: 'history', label: 'Tarihçe', Icon: BookOpen },
        { id: 'istanbul_rum', label: 'İstanbul Rumları', Icon: Users },
        { id: 'categories', label: 'Kategoriler', Icon: FolderOpen },
        { id: 'content', label: 'Sayfa İçerikleri', Icon: FileText },
        { id: 'test_plans', label: 'Test Planları', Icon: CheckSquare },
    ];

    const pageTitles: Record<string, { title: string; sub: string }> = {
        vm_overview: { title: 'Mekân Yönetimi — Genel Bakış', sub: 'Günlük kiralama operasyonları, bekleyen aksiyonlar ve yakındaki etkinlikler' },
        vm_requests: { title: 'Mekân Yönetimi — Kiralama Talepleri', sub: 'Tek işlem dosyası, konsept değerlendirmesi, TR/EN/EL e-posta şablonları, EUR teklif ve TL tahsilat takibi' },
        vm_calendar: { title: 'Mekân Yönetimi — Takvim', sub: 'Kurulum, etkinlik, söküm, vakıf etkinlikleri ve bakım blokları' },
        vm_settings: { title: 'Mekân Yönetimi — Tanımlamalar', sub: 'Alan kapsamları, dinamik EUR tarifeler, ek hizmet grupları, e-posta şablonları ve ortak dokümanlar' },
        dashboard: { title: 'CMS Özet Paneli', sub: 'Web sitesi ve arşiv içerik sayıları — ticari kiralama takibi için sol üstteki Mekân Yönetimi bölümünü kullanın' },
        inquiries: { title: 'Ham Web Formları & Aboneler', sub: 'Ham web formu kayıtları (mekân başvuruları otomatik olarak Kiralama Talepleri’ne aktarılır), arşiv başvuruları ve bülten aboneleri' },
        hero: { title: 'Ana Sayfa Hero & Pan Yönetimi', sub: 'Açılan kapı görselini, iç mekân sahnelerini ve pan yönlerini yönetin' },
        artifacts: { title: 'Arşiv Eserleri', sub: 'Arşiv eserlerini ekleyin ve yönetin' },
        events: { title: 'Geçmiş Etkinlikler', sub: 'Etkinlik kayıtlarını yönetin' },
        venue: { title: 'Mekan Kiralama', sub: 'Kiralanabilir alanları yönetin' },
        history: { title: 'Tarihçe', sub: 'Zaman çizelgesini yönetin' },
        istanbul_rum: { title: 'İstanbul Rumları Arşivi', sub: 'İstanbul Rum toplumunun eserlerini yönetin' },
        categories: { title: 'Arşiv Kategorileri', sub: 'Ana ve alt kategorileri yönetin' },
        content: { title: 'Sayfa İçerikleri', sub: 'Statik metin içeriklerini yönetin' },
        test_plans: { title: 'QA Test Planları', sub: 'Otomasyon ve manuel test planlarını yönetin' },
    };

    const statsCards = [
        { label: 'Gelen Başvuru', value: stats.inquiries, Icon: Inbox, color: 'gold', tab: 'inquiries' },
        { label: 'Medya Kiti İndirme', value: stats.mediaKitDownloads, Icon: Download, color: 'teal', tab: 'content' },
        { label: 'Arşiv Eseri', value: stats.artifacts, Icon: Package, color: 'gold', tab: 'artifacts' },
        { label: 'Etkinlik', value: stats.events, Icon: Calendar, color: 'blue', tab: 'events' },
        { label: 'Mekan', value: stats.venues, Icon: Building2, color: 'green', tab: 'venue' },
        { label: 'Tarihçe Kaydı', value: stats.history, Icon: BookOpen, color: 'purple', tab: 'history' },
        { label: 'İstanbul Rum', value: stats.istanbulRum, Icon: Users, color: 'teal', tab: 'istanbul_rum' },
        { label: 'Kategori', value: stats.categories, Icon: FolderOpen, color: 'cyan', tab: 'categories' },
        { label: 'İçerik Bloğu', value: stats.content, Icon: FileText, color: 'orange', tab: 'content' },
        { label: 'Test Planı', value: stats.testPlans, Icon: CheckSquare, color: 'red', tab: 'test_plans' },
    ];

    const quickActions = [
        { label: 'Mekân Yönetimi — Genel Bakış', tab: 'vm_overview', Icon: ClipboardList },
        { label: 'Kiralama Talepleri', tab: 'vm_requests', Icon: Inbox },
        { label: 'Rezervasyon Takvimi', tab: 'vm_calendar', Icon: CalendarDays },
        { label: 'Gelen Başvuruları Görüntüle', tab: 'inquiries', Icon: Inbox },
        { label: 'Hero Görselleri & Pan Yönetimi', tab: 'hero', Icon: ImageIcon },
        { label: 'Yeni Eser Ekle', tab: 'artifacts', Icon: Package },
        { label: 'Yeni Etkinlik Ekle', tab: 'events', Icon: Calendar },
        { label: 'Yeni Mekan Ekle', tab: 'venue', Icon: Building2 },
        { label: 'Yeni Tarihçe Kaydı', tab: 'history', Icon: Clock },
        { label: 'İçerik Düzenle', tab: 'content', Icon: FileText },
    ];

    const userEmail = session.user?.email ?? '';
    const userInitial = userEmail.charAt(0).toUpperCase();
    const currentPage = pageTitles[activeTab] ?? pageTitles.dashboard;
    const isVenueManagementTab =
        activeTab === 'vm_overview' ||
        activeTab === 'vm_requests' ||
        activeTab === 'vm_calendar' ||
        activeTab === 'vm_settings';

    return (
        <div className="admin-layout">
            {/* Sidebar */}
            <aside className={`admin-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
                <div className="admin-sidebar-header">
                    <div className="admin-sidebar-logo">
                        <div className="admin-sidebar-logo-icon">G</div>
                        <div>
                            <h2>Galata CMS</h2>
                            <span>Yönetici Paneli</span>
                        </div>
                    </div>
                </div>

                <div className="admin-nav-section-label">Mekân Yönetimi (Ticari)</div>
                <nav className="admin-nav" style={{ flex: '0 0 auto' }}>
                    {venueManagementTabs.map(({ id, label, Icon }) => (
                        <button
                            key={id}
                            className={`admin-nav-item ${activeTab === id ? 'active' : ''}`}
                            onClick={() => navigateTo(id)}
                        >
                            <Icon size={17} />
                            {label}
                        </button>
                    ))}
                </nav>

                <div className="admin-nav-section-label">Web Sitesi &amp; Arşiv CMS</div>
                <nav className="admin-nav">
                    {tabs.map(({ id, label, Icon }) => (
                        <button
                            key={id}
                            className={`admin-nav-item ${activeTab === id ? 'active' : ''}`}
                            onClick={() => navigateTo(id)}
                        >
                            <Icon size={17} />
                            {label}
                        </button>
                    ))}
                </nav>

                <div className="admin-sidebar-footer">
                    <button className="admin-nav-item text-danger" onClick={handleLogout}>
                        <LogOut size={17} /> Çıkış Yap
                    </button>
                </div>
            </aside>

            {/* Main */}
            <main className="admin-main">
                {/* Top Bar */}
                <header className="admin-topbar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button
                            type="button"
                            className="admin-mobile-menu-btn"
                            onClick={() => setMobileMenuOpen((prev) => !prev)}
                            aria-label="Menüyü Aç/Kapat"
                        >
                            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />} Menü
                        </button>
                        <div className="admin-topbar-left">
                            <h1>{currentPage.title}</h1>
                            <p>{currentPage.sub}</p>
                        </div>
                    </div>
                    <div className="admin-topbar-right">
                        <div className="admin-user-badge">
                            <div className="admin-user-avatar">{userInitial}</div>
                            {userEmail}
                        </div>
                    </div>
                </header>

                {/* Content */}
                <div className="admin-content-area">
                    {activeTab === 'dashboard' && (
                        <div className="admin-dashboard">
                            <div className="admin-dashboard-welcome">
                                <h2>Hoş Geldiniz 👋</h2>
                                <p>Galata İçerik Yönetim Sistemi'ne giriş yaptınız. Aşağıdan bir modül seçerek içerik yönetimine başlayabilirsiniz.</p>
                            </div>

                            {/* Stats */}
                            <div className="admin-stats-grid">
                                {statsCards.map(({ label, value, Icon, color, tab }) => (
                                    <button
                                        key={`${tab}-${label}`}
                                        type="button"
                                        className={`admin-stat-card ${color}`}
                                        onClick={() => navigateTo(tab)}
                                        style={{ cursor: 'pointer' }}
                                        title={`${label} modülüne git`}
                                    >
                                        <div className="admin-stat-icon" aria-hidden="true"><Icon size={20} /></div>
                                        <div>
                                            <div className="admin-stat-label">{label}</div>
                                            <div className="admin-stat-value">{value}</div>
                                            <div className="admin-stat-sub">kayıt mevcut</div>
                                        </div>
                                    </button>
                                ))}
                            </div>

                            {/* Quick Actions */}
                            <div className="admin-quick-actions">
                                <h3>Hızlı İşlemler</h3>
                                <div className="admin-quick-grid">
                                    {quickActions.map(({ label, tab, Icon }) => (
                                        <button
                                            key={tab}
                                            className="admin-quick-btn"
                                            onClick={() => navigateTo(tab)}
                                        >
                                            <div className="admin-quick-btn-icon"><Icon size={18} /></div>
                                            <div>
                                                <div className="admin-quick-btn-text">{label}</div>
                                            </div>
                                            <ArrowRight size={14} style={{ marginLeft: 'auto', color: 'var(--admin-text-muted)' }} />
                                        </button>
                                    ))}
                                    <button
                                        className="admin-quick-btn"
                                        onClick={() => navigateTo('artifacts')}
                                    >
                                        <div className="admin-quick-btn-icon"><Plus size={18} /></div>
                                        <div>
                                            <div className="admin-quick-btn-text">Tüm Modülleri Gör</div>
                                        </div>
                                        <ArrowRight size={14} style={{ marginLeft: 'auto', color: 'var(--admin-text-muted)' }} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                    <Suspense fallback={<div className="admin-loading">Modül yükleniyor…</div>}>
                        {isVenueManagementTab && (
                            <VenueManagementShell
                                activeScreen={activeTab as VenueManagementScreen}
                                onNavigateScreen={(screen) => navigateTo(screen)}
                            />
                        )}
                        {activeTab === 'inquiries' && <AdminInquiries />}
                        {activeTab === 'hero' && <AdminHero />}
                        {activeTab === 'artifacts' && <AdminArtifacts />}
                        {activeTab === 'events' && <AdminEvents />}
                        {activeTab === 'venue' && <AdminVenue />}
                        {activeTab === 'history' && <AdminHistory />}
                        {activeTab === 'istanbul_rum' && <AdminIstanbulRum />}
                        {activeTab === 'categories' && <AdminCategories />}
                        {activeTab === 'content' && <AdminContent />}
                        {activeTab === 'test_plans' && <AdminTestPlans sessionEmail={userEmail} />}
                    </Suspense>
                </div>
            </main>
        </div>
    );
}
