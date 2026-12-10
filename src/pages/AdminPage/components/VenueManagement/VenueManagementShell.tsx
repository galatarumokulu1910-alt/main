import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import {
    fetchVenueManagementBundle,
    resetDevSandbox,
    type VenueManagementBundle,
} from '../../../../services/venueManagement/repository';
import VenueCalendar from './VenueCalendar';
import VenueOverview from './VenueOverview';
import VenueRequests from './VenueRequests';
import VenueSettings from './VenueSettings';
import './VenueManagement.css';

export type VenueManagementScreen = 'vm_overview' | 'vm_requests' | 'vm_calendar' | 'vm_settings';
export type VenueRequestsQuickFilter =
    | 'all'
    | 'unanswered'
    | 'waiting_info'
    | 'follow_up_due'
    | 'quotes_to_prepare'
    | 'quotes_awaiting'
    | 'pending_payments';

interface VenueManagementShellProps {
    activeScreen: VenueManagementScreen;
    onNavigateScreen: (screen: VenueManagementScreen) => void;
}

export default function VenueManagementShell({
    activeScreen,
    onNavigateScreen,
}: VenueManagementShellProps) {
    const [bundle, setBundle] = useState<VenueManagementBundle | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
    const [autoOpenCreate, setAutoOpenCreate] = useState(false);
    const [quickFilter, setQuickFilter] = useState<VenueRequestsQuickFilter>('all');

    const loadBundle = useCallback(async () => {
        setErrorMsg(null);
        try {
            const data = await fetchVenueManagementBundle();
            setBundle(data);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Mekân Yönetimi verileri yüklenemedi.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadBundle();
    }, [loadBundle]);

    const handleOpenRequest = (requestId: string) => {
        setSelectedRequestId(requestId);
        onNavigateScreen('vm_requests');
    };

    const handleCreateManualFromOverview = () => {
        setSelectedRequestId(null);
        setAutoOpenCreate(true);
        onNavigateScreen('vm_requests');
    };

    if (loading) {
        return <div className="admin-loading">Mekân Yönetimi yükleniyor…</div>;
    }

    if (!bundle) {
        return (
            <div className="vm-banner vm-banner--danger">
                <span>{errorMsg || 'Veriler yüklenemedi.'}</span>
                <button className="vm-btn vm-btn--sm" onClick={() => void loadBundle()}>
                    <RefreshCw size={13} /> Yeniden Dene
                </button>
            </div>
        );
    }

    return (
        <div className="vm-wrap">
            {bundle.mode === 'dev_sandbox' && (
                <div className="vm-banner vm-banner--info" data-testid="vm-sandbox-banner">
                    <span>
                        <strong>İZOLASYONLU YEREL TEST MODU (DEV SANDBOX):</strong> Örnek test verileri canlı
                        Supabase veritabanından tamamen ayrıdır. Canlı müşteri verilerine dokunulmaz.
                    </span>
                    <button
                        className="vm-btn vm-btn--sm"
                        onClick={() => {
                            resetDevSandbox();
                            setSelectedRequestId(null);
                            void loadBundle();
                        }}
                    >
                        <RotateCcw size={13} /> Test Verisini Sıfırla
                    </button>
                </div>
            )}

            {!bundle.schemaReady && bundle.schemaWarning && (
                <div className="vm-banner vm-banner--warn">
                    <span>
                        <strong>Veritabanı Şeması Bekleniyor:</strong> {bundle.schemaWarning}
                    </span>
                </div>
            )}

            {errorMsg && <div className="vm-banner vm-banner--danger">{errorMsg}</div>}

            {activeScreen === 'vm_overview' && (
                <VenueOverview
                    bundle={bundle}
                    onOpenRequest={handleOpenRequest}
                    onCreateManualClick={handleCreateManualFromOverview}
                    onGoToRequests={(preset = 'all') => {
                        setSelectedRequestId(null);
                        setQuickFilter(preset);
                        onNavigateScreen('vm_requests');
                    }}
                    onGoToCalendar={() => onNavigateScreen('vm_calendar')}
                />
            )}

            {activeScreen === 'vm_requests' && (
                <VenueRequests
                    bundle={bundle}
                    selectedRequestId={selectedRequestId}
                    onSelectRequest={setSelectedRequestId}
                    onRefresh={loadBundle}
                    autoOpenCreateModal={autoOpenCreate}
                    onConsumedAutoCreate={() => setAutoOpenCreate(false)}
                    quickFilter={quickFilter}
                    onClearQuickFilter={() => setQuickFilter('all')}
                />
            )}

            {activeScreen === 'vm_calendar' && (
                <VenueCalendar
                    bundle={bundle}
                    onRefresh={loadBundle}
                    onOpenRequest={handleOpenRequest}
                />
            )}

            {activeScreen === 'vm_settings' && (
                <VenueSettings bundle={bundle} onRefresh={loadBundle} />
            )}
        </div>
    );
}
