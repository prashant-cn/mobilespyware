import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from './services/AuthContext';
import { useRouter, TAB_MAP, getDocumentTitle } from './services/RouterContext';
import { api } from './services/api';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { StatsOverview } from './components/StatsOverview';
import { GalleryView } from './components/GalleryView';
import { ApiKeyManager } from './components/ApiKeyManager';
import { ApiDocs } from './components/ApiDocs';
import { UploadModal } from './components/UploadModal';
import { LightboxModal } from './components/LightboxModal';
import { AuthView } from './components/AuthView';
import { AdminView } from './components/AdminView';
import { CheckCircle, Info } from '@phosphor-icons/react';

export function App() {
  const { user, token, loading: authLoading } = useAuth();
  const { currentPath, currentSearch, navigate } = useRouter();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  // Compute activeTab from current URL pathname and user role
  const activeTab = TAB_MAP.toTab(currentPath, isAdmin);
  const [stats, setStats] = useState(null);
  const [screenshots, setScreenshots] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 24, total: 0, totalPages: 1 });
  const [apiKeys, setApiKeys] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedScreenshot, setSelectedScreenshot] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [pastedFile, setPastedFile] = useState(null);
  const [selectedKeyForDocs, setSelectedKeyForDocs] = useState(null);
  const [toast, setToast] = useState(null);

  const [filters, setFilters] = useState({
    deviceId: '',
    brand: '',
    model: '',
    packageName: '',
    screenShotType: ''
  });
  const [filterOptions, setFilterOptions] = useState({
    deviceIds: [],
    brands: [],
    models: [],
    packageNames: [],
    screenshotTypes: ['manual', 'auto']
  });

  const [devices, setDevices] = useState([]);
  const [uploadPrefill, setUploadPrefill] = useState({ deviceId: '', brand: '', model: '' });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadStats = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getStatsOverview();
      if (res.success) setStats(res.data);
    } catch (err) {
      console.error('Error fetching stats:', err.message);
    }
  }, [token]);

  const loadFilterOptions = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getFilterOptions();
      if (res.success) setFilterOptions(res.data);
    } catch (err) {
      console.error('Error fetching filter options:', err.message);
    }
  }, [token]);

  const loadDevices = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getDevices();
      if (res.success) setDevices(res.data);
    } catch (err) {
      console.error('Error fetching devices:', err.message);
    }
  }, [token]);

  const loadScreenshots = useCallback(async (page = 1, search = '', activeFilters = filters) => {
    if (!token) return;
    try {
      const res = await api.getScreenshots({
        page,
        limit: 24,
        search,
        deviceId: activeFilters.deviceId,
        brand: activeFilters.brand,
        model: activeFilters.model,
        packageName: activeFilters.packageName,
        screenShotType: activeFilters.screenShotType
      });
      if (res.success) {
        setScreenshots(res.data);
        if (res.pagination) setPagination(res.pagination);
      }
    } catch (err) {
      console.error('Error fetching screenshots:', err.message);
    }
  }, [token, filters]);

  const loadApiKeys = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.getApiKeys();
      if (res.success) setApiKeys(res.data);
    } catch (err) {
      console.error('Error fetching API keys:', err.message);
    }
  }, [token]);

  // Initial data loading when token changes (only for regular users)
  useEffect(() => {
    if (token && !isAdmin) {
      loadStats();
      loadFilterOptions();
      loadDevices();
      loadScreenshots(1, searchQuery, filters);
      loadApiKeys();
    }
  }, [token, isAdmin, loadStats, loadFilterOptions, loadDevices, loadScreenshots, loadApiKeys]);

  // Tab selection handler: updates the browser address path via Router
  const handleSelectTab = useCallback((tabId) => {
    const targetPath = TAB_MAP.toPath(tabId);
    navigate(targetPath);
  }, [navigate]);

  // Sync route and browser tab title on auth state change or direct URL navigation
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      if (currentPath !== '/login' && currentPath !== '/register') {
        navigate('/login', { replace: true });
      }
      document.title = currentPath === '/register' ? 'ShotVault - Create Account' : 'ShotVault - Sign In';
      return;
    }

    if (isAdmin) {
      // Super Admin should be on an /admin/* route
      if (!currentPath.startsWith('/admin')) {
        navigate('/admin/users', { replace: true });
        return;
      }
    } else {
      // Regular user should not be on an /admin/* route or auth route
      if (currentPath.startsWith('/admin') || currentPath === '/' || currentPath === '/login' || currentPath === '/register') {
        navigate('/overview', { replace: true });
        return;
      }
    }

    document.title = getDocumentTitle(activeTab, isAdmin);
  }, [user, isAdmin, currentPath, activeTab, authLoading, navigate]);

  // Global Clipboard Paste Listener (Ctrl+V) — disabled for Super Admin
  useEffect(() => {
    const handlePaste = (e) => {
      if (isAdmin) return;
      // Ignore if user is currently typing in an input or textarea
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

      if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0) {
        const file = e.clipboardData.files[0];
        if (file && file.type && file.type.startsWith('image/')) {
          e.preventDefault();
          setPastedFile(file);
          setUploadPrefill({ deviceId: '', brand: '', model: '' });
          setIsUploadOpen(true);
          showToast('Image captured from clipboard! Ready to upload.', 'info');
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isAdmin]);

  const handleSearchChange = (query) => {
    setSearchQuery(query);
    loadScreenshots(1, query, filters);
  };

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
    loadScreenshots(1, searchQuery, newFilters);
  };

  const handlePageChange = (newPage) => {
    loadScreenshots(newPage, searchQuery, filters);
  };

  const handleScreenshotUploaded = (newScreenshot) => {
    showToast('Screenshot uploaded successfully!');
    loadStats();
    loadFilterOptions();
    loadDevices();
    loadScreenshots(1, searchQuery, filters);
    setPastedFile(null);
    setUploadPrefill({ deviceId: '', brand: '', model: '' });
  };

  const handleDeleteScreenshot = async (id) => {
    try {
      if (selectedScreenshot?.id === id && selectedScreenshot?.mediaType) {
        if (isAdmin) {
          await api.adminDeleteGalleryMedia(id);
        } else {
          await api.deleteGalleryMedia(id);
        }
        showToast('Gallery media deleted');
        loadDevices();
        setSelectedScreenshot(null);
        window.dispatchEvent(new CustomEvent('shotvault:gallery-deleted', { detail: { id } }));
        return;
      }

      await api.deleteScreenshot(id);
      showToast('Screenshot deleted');
      loadStats();
      loadFilterOptions();
      loadDevices();
      loadScreenshots(pagination.page, searchQuery, filters);
      if (selectedScreenshot?.id === id) {
        setSelectedScreenshot(null);
      }
    } catch (err) {
      showToast('Delete failed: ' + err.message);
    }
  };

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-canvas)' }}>
        <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading ShotVault...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  return (
    <div className="dashboard-layout">
      {/* Sidebar Navigation */}
      <Sidebar activeTab={activeTab} onSelectTab={handleSelectTab} />

      {/* Main Content View */}
      <main className="dashboard-main">
        <Topbar
          activeTab={activeTab}
          onOpenUpload={() => { setPastedFile(null); setIsUploadOpen(true); }}
        />

        <div className="content-body">
          {activeTab === 'overview' && (
            <StatsOverview
              stats={stats}
              onSelectTab={handleSelectTab}
              onOpenUpload={() => { setPastedFile(null); setIsUploadOpen(true); }}
              onSelectScreenshot={setSelectedScreenshot}
            />
          )}

          {activeTab === 'gallery' && (
            <GalleryView
              devices={devices}
              onRefreshDevices={loadDevices}
              screenshots={screenshots}
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              filters={filters}
              onFilterChange={handleFilterChange}
              filterOptions={filterOptions}
              onSelectScreenshot={setSelectedScreenshot}
              onDeleteScreenshot={handleDeleteScreenshot}
              onOpenUpload={(prefill = {}) => {
                setUploadPrefill(prefill);
                setPastedFile(null);
                setIsUploadOpen(true);
              }}
              pagination={pagination}
              onPageChange={handlePageChange}
            />
          )}

          {activeTab === 'keys' && (
            <ApiKeyManager
              apiKeys={apiKeys}
              onRefresh={loadApiKeys}
              onSelectKeyForDocs={(key) => {
                setSelectedKeyForDocs(key);
                handleSelectTab('docs');
              }}
            />
          )}

          {(activeTab === 'docs' || activeTab === 'admin-docs') && (
            <ApiDocs
              apiKeys={apiKeys}
              preselectedKey={selectedKeyForDocs}
              onScreenshotUploaded={() => {
                loadStats();
                loadDevices();
                loadScreenshots(1, searchQuery);
              }}
            />
          )}

          {activeTab.startsWith('admin-') && activeTab !== 'admin-docs' && (
            <AdminView
              activeTab={activeTab}
              onSelectTab={handleSelectTab}
              onSelectScreenshot={setSelectedScreenshot}
            />
          )}
        </div>
      </main>

      {/* Upload Modal */}
      {isUploadOpen && (
        <UploadModal
          initialFile={pastedFile}
          initialDeviceId={uploadPrefill.deviceId || ''}
          initialBrand={uploadPrefill.brand || ''}
          initialModel={uploadPrefill.model || ''}
          onClose={() => {
            setIsUploadOpen(false);
            setPastedFile(null);
            setUploadPrefill({ deviceId: '', brand: '', model: '' });
          }}
          onUploaded={handleScreenshotUploaded}
        />
      )}

      {/* Lightbox Fullscreen Modal */}
      {selectedScreenshot && (
        <LightboxModal
          screenshot={selectedScreenshot}
          onClose={() => setSelectedScreenshot(null)}
          onDelete={handleDeleteScreenshot}
        />
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="toast-notice">
          {toast.type === 'info' ? (
            <Info size={18} color="var(--cyan)" weight="fill" />
          ) : (
            <CheckCircle size={18} color="var(--accent)" weight="fill" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
