import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  UsersThree,
  Images,
  HardDrives,
  Key,
  MagnifyingGlass,
  ArrowClockwise,
  Trash,
  Funnel,
  DeviceMobile,
  Sparkle,
  Eye,
  CalendarBlank,
  FileArrowDown,
  CheckCircle,
  WarningCircle,
  ArrowLeft,
  KeyReturn,
  Prohibit,
  UserGear,
  Clock,
  ChartLineUp,
  FolderOpen,
  Bell,
  Copy,
  Check,
  Package,
  AddressBook,
  PhoneCall,
  FilmStrip,
  ClockCounterClockwise,
  Broadcast,
  ShieldWarning,
  Microphone,
  CaretDown,
  CaretUp,
  Camera,
  Keyboard,
  Waveform
} from '@phosphor-icons/react';
import { api, getMediaUrl, copyToClipboard } from '../services/api';
import { DeviceContactsTab } from './DeviceContactsTab';
import { DeviceCallLogsTab } from './DeviceCallLogsTab';
import { DeviceGalleryTab } from './DeviceGalleryTab';
import { DeviceTimelineTab } from './DeviceTimelineTab';
import { DeviceTelemetryTab, TELEMETRY_TAB_CONFIGS } from './DeviceTelemetryTab';
import { DeviceLiveStreamTab } from './DeviceLiveStreamTab';
import { DeviceWebsitesTab } from './DeviceWebsitesTab';
import { DeviceSurroundingsTab } from './DeviceSurroundingsTab';
import { DeviceBlockedAppsTab } from './DeviceBlockedAppsTab';
import { DeviceCameraTab } from './DeviceCameraTab';
import { DeviceKeyloggerTab } from './DeviceKeyloggerTab';
import { DeviceCallRecordingsTab } from './DeviceCallRecordingsTab';
import { useAuth } from '../services/AuthContext';
import { useDialog } from '../services/DialogContext';
import { useRouter } from '../services/RouterContext';

export function AdminView({ activeTab, onSelectTab, onSelectScreenshot }) {
  const { user } = useAuth();
  const { confirm, alert: showAlert } = useDialog();
  const { currentPath, searchParams, navigate } = useRouter();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  // Sub tab: 'users' | 'keys' | 'devices' | 'screenshots' | 'overview'
  // Synced with activeTab from parent ('admin-users', 'admin-devices', 'admin-screenshots', 'admin-overview')
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [devices, setDevices] = useState([]);
  const [allKeys, setAllKeys] = useState([]);
  const [screenshots, setScreenshots] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 30, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [actionNotice, setActionNotice] = useState(null);
  const [showStatsStrip, setShowStatsStrip] = useState(() => {
    try {
      return localStorage.getItem('shotvault_admin_stats_open') === 'true';
    } catch {
      return false;
    }
  });
  const toggleStatsStrip = () => {
    setShowStatsStrip((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('shotvault_admin_stats_open', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // User details modal for API keys
  const [selectedUserForKeys, setSelectedUserForKeys] = useState(null);
  const [userKeys, setUserKeys] = useState([]);
  const [keysLoading, setKeysLoading] = useState(false);

  // Device explorer hierarchical folder state:
  // Level 1: selectedUserForDevices === null && selectedDevice === null -> Users Directory
  // Level 2: selectedUserForDevices !== null && selectedDevice === null -> That User's Devices
  // Level 3: selectedDevice !== null -> That Device's Screenshots & Notifications
  const [selectedUserForDevices, setSelectedUserForDevices] = useState(null);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [deviceSearchQuery, setDeviceSearchQuery] = useState('');
  const [deviceScreenshotTypeFilter, setDeviceScreenshotTypeFilter] = useState('');

  // Device explorer drill-down state
  const [selectedDevice, setSelectedDevice] = useState(null); // When non-null, drill into device screenshots
  const [deviceScreenshots, setDeviceScreenshots] = useState([]);
  const [deviceLoading, setDeviceLoading] = useState(false);
  const [deviceScreenshotsTotal, setDeviceScreenshotsTotal] = useState(null);
  const [deviceScreenshotsPagination, setDeviceScreenshotsPagination] = useState(null);

  // Device explorer drill-down sub-tab (Level 3): 'screenshots' | 'notifications' | 'contacts' | 'call-logs'
  const [deviceSubTab, setDeviceSubTab] = useState('screenshots');
  const [deviceNotifications, setDeviceNotifications] = useState([]);
  const [deviceNotificationsLoading, setDeviceNotificationsLoading] = useState(false);
  const [deviceNotificationSearch, setDeviceNotificationSearch] = useState('');
  const [deviceNotificationPackageFilter, setDeviceNotificationPackageFilter] = useState('');
  const [deviceNotificationsTotal, setDeviceNotificationsTotal] = useState(null);
  const [adminCopiedId, setAdminCopiedId] = useState(null);

  const [deviceContacts, setDeviceContacts] = useState([]);
  const [deviceContactsLoading, setDeviceContactsLoading] = useState(false);
  const [deviceContactsTotal, setDeviceContactsTotal] = useState(null);

  const [deviceCallLogs, setDeviceCallLogs] = useState([]);
  const [deviceCallLogsLoading, setDeviceCallLogsLoading] = useState(false);
  const [deviceCallLogsTotal, setDeviceCallLogsTotal] = useState(null);

  const [deviceGalleryMedia, setDeviceGalleryMedia] = useState([]);
  const [deviceGalleryCounts, setDeviceGalleryCounts] = useState({ photos: 0, videos: 0, total: 0 });
  const [deviceGalleryLoading, setDeviceGalleryLoading] = useState(false);
  const [deviceGalleryTotal, setDeviceGalleryTotal] = useState(null);

  const [deviceTimelineEvents, setDeviceTimelineEvents] = useState([]);
  const [deviceTimelineLoading, setDeviceTimelineLoading] = useState(false);
  const [deviceTimelineTotal, setDeviceTimelineTotal] = useState(null);

  const [adminTelemetryData, setAdminTelemetryData] = useState({});
  const [adminTelemetryLoadingMap, setAdminTelemetryLoadingMap] = useState({});
  const [adminTelemetryTotals, setAdminTelemetryTotals] = useState({});

  const [deviceBlockedAttempts, setDeviceBlockedAttempts] = useState([]);
  const [deviceBlockedAttemptsLoading, setDeviceBlockedAttemptsLoading] = useState(false);
  const [deviceBlockedAttemptsTotal, setDeviceBlockedAttemptsTotal] = useState(null);

  const [deviceSurroundingsClips, setDeviceSurroundingsClips] = useState([]);
  const [deviceSurroundingsLoading, setDeviceSurroundingsLoading] = useState(false);
  const [deviceSurroundingsTotal, setDeviceSurroundingsTotal] = useState(null);

  const [deviceBlockedAppAttempts, setDeviceBlockedAppAttempts] = useState([]);
  const [deviceBlockedAppAttemptsLoading, setDeviceBlockedAppAttemptsLoading] = useState(false);
  const [deviceBlockedAppAttemptsTotal, setDeviceBlockedAppAttemptsTotal] = useState(null);

  const [deviceCameraPhotos, setDeviceCameraPhotos] = useState([]);
  const [deviceCameraLoading, setDeviceCameraLoading] = useState(false);
  const [deviceCameraTotal, setDeviceCameraTotal] = useState(null);

  const [deviceKeyloggerEntries, setDeviceKeyloggerEntries] = useState([]);
  const [deviceKeyloggerLoading, setDeviceKeyloggerLoading] = useState(false);
  const [deviceKeyloggerTotal, setDeviceKeyloggerTotal] = useState(null);

  const [deviceCallRecordings, setDeviceCallRecordings] = useState([]);
  const [deviceCallRecordingsLoading, setDeviceCallRecordingsLoading] = useState(false);
  const [deviceCallRecordingsTotal, setDeviceCallRecordingsTotal] = useState(null);

  // Unique notification packages inside active device
  const adminNotificationPackages = useMemo(() => {
    const pkgs = new Set((deviceNotifications || []).map((n) => n.packageName).filter(Boolean));
    return Array.from(pkgs).sort();
  }, [deviceNotifications]);

  // Filtered notifications matching search and package filter
  const filteredAdminNotifications = useMemo(() => {
    return (deviceNotifications || []).filter((n) => {
      if (deviceNotificationPackageFilter && n.packageName !== deviceNotificationPackageFilter) {
        return false;
      }
      if (deviceNotificationSearch.trim()) {
        const term = deviceNotificationSearch.toLowerCase().trim();
        const matchesContent = n.content && n.content.toLowerCase().includes(term);
        const matchesPackage = n.packageName && n.packageName.toLowerCase().includes(term);
        const matchesDevice = n.deviceId && n.deviceId.toLowerCase().includes(term);
        if (!matchesContent && !matchesPackage && !matchesDevice) return false;
      }
      return true;
    });
  }, [deviceNotifications, deviceNotificationSearch, deviceNotificationPackageFilter]);

  // Filters for global uploads
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedDeviceId, setSelectedDeviceId] = useState('');

  const showNotice = (msg, type = 'success') => {
    setActionNotice({ msg, type });
    setTimeout(() => setActionNotice(null), 3500);
  };

  // 1. Fetch Stats & Users
  const fetchOverviewData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [statsRes, usersRes] = await Promise.all([
        api.adminGetStats(),
        api.adminGetUsers()
      ]);
      if (statsRes.success) setStats(statsRes.stats);
      if (usersRes.success) setUsers(usersRes.users);
    } catch (err) {
      console.error('Failed to load admin stats:', err);
      showNotice(err.message || 'Failed to load platform data', 'error');
    }
  }, [isAdmin]);

  // 2. Fetch Devices
  const fetchDevices = useCallback(async (uid = selectedUserId) => {
    if (!isAdmin) return;
    try {
      const res = await api.adminGetDevices({ userId: uid });
      if (res.success) setDevices(res.devices);
    } catch (err) {
      console.error('Failed to load devices:', err);
    }
  }, [isAdmin, selectedUserId]);

  // 3. Fetch All API Keys
  const fetchAllKeys = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await api.adminGetAllApiKeys();
      if (res.success) setAllKeys(res.keys);
    } catch (err) {
      console.error('Failed to load all API keys:', err);
    }
  }, [isAdmin]);

  // 4. Fetch Global Screenshots
  const fetchScreenshots = useCallback(async (page = 1) => {
    if (!isAdmin) return;
    try {
      const res = await api.adminGetScreenshots({
        page,
        limit: 30,
        search,
        userId: selectedUserId,
        screenShotType: selectedType,
        deviceId: selectedDeviceId
      });
      if (res.success) {
        setScreenshots(res.screenshots);
        if (res.pagination) setPagination(res.pagination);
      }
    } catch (err) {
      console.error('Failed to load global screenshots:', err);
    }
  }, [isAdmin, search, selectedUserId, selectedType, selectedDeviceId]);

  // 5. Fetch Device-Specific Screenshots (Drill-down)
  const fetchDeviceScreenshots = useCallback(async (device, filterType = '', page = 1) => {
    if (!isAdmin || !device) return;
    setDeviceLoading(true);
    try {
      const res = await api.adminGetScreenshots({
        page,
        limit: 50,
        userId: device.userId,
        deviceId: device.deviceId,
        screenShotType: filterType || undefined
      });
      if (res.success) {
        setDeviceScreenshots(res.screenshots || []);
        if (res.pagination) {
          setDeviceScreenshotsTotal(res.pagination.total);
          setDeviceScreenshotsPagination(res.pagination);
        } else {
          setDeviceScreenshotsTotal((res.screenshots || []).length);
        }
      }
    } catch (err) {
      console.error('Failed to load device screenshots:', err);
    } finally {
      setDeviceLoading(false);
    }
  }, [isAdmin]);

  // 6. Fetch Device Notifications for Level 3
  const fetchAdminDeviceNotifications = useCallback(async (device) => {
    if (!isAdmin || !device) return;
    setDeviceNotificationsLoading(true);
    try {
      const res = await api.adminGetNotifications({
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 100
      });
      if (res.success) {
        const notifs = res.notifications || res.data || [];
        setDeviceNotifications(notifs);
        if (res.pagination) {
          setDeviceNotificationsTotal(res.pagination.total);
        } else {
          setDeviceNotificationsTotal(notifs.length);
        }
      }
    } catch (err) {
      console.error('Failed to load admin device notifications:', err);
    } finally {
      setDeviceNotificationsLoading(false);
    }
  }, [isAdmin]);

  // Administrative delete notification
  const handleAdminDeleteNotification = async (notificationId, preview) => {
    const ok = await confirm({
      title: 'Permanently Delete Notification',
      message: `Are you sure you want to permanently delete notification "${(preview || '').slice(0, 40)}..." as Super Admin?`,
      confirmText: 'Purge Notification',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteNotification(notificationId);
      if (res.success) {
        showNotice('Notification purged permanently.');
        setDeviceNotifications((prev) => prev.filter((n) => n.id !== notificationId));
        setDeviceNotificationsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({
        title: 'Purge Failed',
        message: 'Failed to delete notification: ' + err.message,
        variant: 'error',
      });
    }
  };

  // 7. Fetch Device Contacts for Level 3
  const fetchAdminDeviceContacts = useCallback(async (device) => {
    if (!isAdmin || !device) return;
    setDeviceContactsLoading(true);
    try {
      const res = await api.adminGetContacts({
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 200
      });
      if (res.success) {
        const list = res.contacts || res.data || [];
        setDeviceContacts(list);
        setDeviceContactsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin device contacts:', err);
    } finally {
      setDeviceContactsLoading(false);
    }
  }, [isAdmin]);

  // 8. Fetch Device Call Logs for Level 3
  const fetchAdminDeviceCallLogs = useCallback(async (device) => {
    if (!isAdmin || !device) return;
    setDeviceCallLogsLoading(true);
    try {
      const res = await api.adminGetCallLogs({
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 200
      });
      if (res.success) {
        const list = res.callLogs || res.data || [];
        setDeviceCallLogs(list);
        setDeviceCallLogsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin device call logs:', err);
    } finally {
      setDeviceCallLogsLoading(false);
    }
  }, [isAdmin]);

  // 9. Fetch Device Gallery Photos & Videos for Level 3
  const fetchAdminDeviceGallery = useCallback(async (device) => {
    if (!isAdmin || !device) return;
    setDeviceGalleryLoading(true);
    try {
      const res = await api.adminGetGalleryMedia({
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 200
      });
      if (res.success) {
        const list = res.media || res.data || [];
        setDeviceGalleryMedia(list);
        if (res.counts) setDeviceGalleryCounts(res.counts);
        setDeviceGalleryTotal(res.pagination?.total ?? res.counts?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin device gallery media:', err);
    } finally {
      setDeviceGalleryLoading(false);
    }
  }, [isAdmin]);

  // 10. Fetch Device Activity Timeline for Level 3
  const fetchAdminDeviceTimeline = useCallback(async (device) => {
    if (!isAdmin || !device) return;
    setDeviceTimelineLoading(true);
    try {
      const res = await api.adminGetTimelineEvents({
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 500
      });
      if (res.success) {
        const list = res.events || res.data || [];
        setDeviceTimelineEvents(list);
        setDeviceTimelineTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin device timeline events:', err);
    } finally {
      setDeviceTimelineLoading(false);
    }
  }, [isAdmin]);

  // 11. Fetch Unified Telemetry Data for Level 3
  const fetchAdminDeviceTelemetry = useCallback(async (resourceKey, device) => {
    if (!isAdmin || !device) return;
    setAdminTelemetryLoadingMap((prev) => ({ ...prev, [resourceKey]: true }));
    try {
      const cfg = TELEMETRY_TAB_CONFIGS.find((c) => c.key === resourceKey);
      const res = await api.adminGetTelemetry(resourceKey, {
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 500
      });
      if (res.success) {
        const list = (cfg && res[cfg.listKey]) || res.data || [];
        setAdminTelemetryData((prev) => ({ ...prev, [resourceKey]: list }));
        setAdminTelemetryTotals((prev) => ({ ...prev, [resourceKey]: res.pagination?.total ?? list.length }));
      }
    } catch (err) {
      console.error(`Failed to load admin device ${resourceKey}:`, err);
    } finally {
      setAdminTelemetryLoadingMap((prev) => ({ ...prev, [resourceKey]: false }));
    }
  }, [isAdmin]);

  const fetchAllAdminDeviceTelemetry = useCallback((device) => {
    TELEMETRY_TAB_CONFIGS.forEach((cfg) => {
      fetchAdminDeviceTelemetry(cfg.key, device);
    });
  }, [fetchAdminDeviceTelemetry]);

  const fetchAdminDeviceBlockedAttempts = useCallback(async (device) => {
    if (!isAdmin || !device) return;
    setDeviceBlockedAttemptsLoading(true);
    try {
      const res = await api.getBlockedWebsiteAttempts({
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 500,
        isAdmin: true
      });
      if (res.success) {
        const list = res.attempts || res.data || [];
        setDeviceBlockedAttempts(list);
        setDeviceBlockedAttemptsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin blocked attempts:', err);
    } finally {
      setDeviceBlockedAttemptsLoading(false);
    }
  }, [isAdmin]);

  const handleAdminDeleteBlockedAttempt = async (item) => {
    const ok = await confirm({
      title: 'Permanently Delete Blocked Attempt',
      message: `Are you sure you want to purge blocked attempt "${item.domain}" as Super Admin?`,
      confirmText: 'Purge Attempt',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteBlockedWebsiteAttempt(item.id, true);
      if (res.success) {
        showNotice('Blocked attempt purged permanently.');
        setDeviceBlockedAttempts((prev) => prev.filter((x) => x.id !== item.id));
        setDeviceBlockedAttemptsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({ title: 'Purge Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllBlockedAttempts = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Blocked Attempts',
      message: `Are you sure you want to permanently purge ALL blocked website attempts for "${device.displayName}"?`,
      confirmText: 'Delete All Attempts',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.adminDeleteAllBlockedAttempts({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} blocked website attempt(s).`);
        await fetchAdminDeviceBlockedAttempts(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteGalleryMedia = async (item) => {
    const label = item.mediaType === 'video' ? 'Video' : 'Photo';
    const ok = await confirm({
      title: `Permanently Delete ${label}`,
      message: `Are you sure you want to permanently purge "${item.title || item.originalName}" as Super Admin?`,
      confirmText: `Purge ${label}`,
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteGalleryMedia(item.id);
      if (res.success) {
        showNotice(`Gallery ${label.toLowerCase()} purged permanently.`);
        setDeviceGalleryMedia((prev) => prev.filter((m) => m.id !== item.id));
        setDeviceGalleryTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
        setDeviceGalleryCounts((prev) => ({
          ...prev,
          photos: item.mediaType === 'photo' ? Math.max(0, prev.photos - 1) : prev.photos,
          videos: item.mediaType === 'video' ? Math.max(0, prev.videos - 1) : prev.videos,
          total: Math.max(0, prev.total - 1)
        }));
      }
    } catch (err) {
      await showAlert({
        title: 'Purge Failed',
        message: 'Failed to delete gallery media: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Bulk delete handlers for Admin tabs
  const handleAdminDeleteAllDeviceScreenshots = async (device, filterType = '') => {
    if (!device) return;
    const label = filterType ? `${filterType} screenshots` : 'screenshots';
    const ok = await confirm({
      title: `Delete All ${filterType ? filterType.toUpperCase() + ' ' : ''}Screenshots`,
      message: `Are you sure you want to permanently purge ALL ${label} for device "${device.displayName}"? Both database records and image files on disk will be deleted.`,
      confirmText: 'Delete All Screenshots',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllScreenshots({
        userId: device.userId,
        deviceId: device.deviceId,
        screenShotType: filterType || ''
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} ${label} permanently.`);
        await fetchDeviceScreenshots(device, filterType, 1);
        fetchOverviewData();
        fetchDevices(selectedUserForDevices?.id || device.userId);
        fetchScreenshots(1);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllNotifications = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Notifications',
      message: `Are you sure you want to permanently delete ALL received notifications for device "${device.displayName}"?`,
      confirmText: 'Delete All Notifications',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllNotifications({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} notifications permanently.`);
        setDeviceNotifications([]);
        setDeviceNotificationsTotal(0);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllContacts = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Contacts',
      message: `Are you sure you want to permanently delete ALL contacts synced from device "${device.displayName}"?`,
      confirmText: 'Delete All Contacts',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllContacts({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} contacts permanently.`);
        setDeviceContacts([]);
        setDeviceContactsTotal(0);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllCallLogs = async (device, { callType = '' } = {}) => {
    if (!device) return;
    const label = callType ? `${callType} call logs` : 'call logs';
    const ok = await confirm({
      title: `Delete All ${callType ? callType.charAt(0).toUpperCase() + callType.slice(1) + ' ' : ''}Call Logs`,
      message: `Are you sure you want to permanently delete ALL ${label} for device "${device.displayName}"?`,
      confirmText: 'Delete All Call Logs',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllCallLogs({
        userId: device.userId,
        deviceId: device.deviceId,
        callType: callType || ''
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} ${label} permanently.`);
        await fetchAdminDeviceCallLogs(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllGallery = async (device, { mediaType = '', album = '' } = {}) => {
    if (!device) return;
    const label = mediaType === 'photo' ? 'photos' : mediaType === 'video' ? 'videos' : 'photos & videos';
    const ok = await confirm({
      title: `Delete All Gallery ${mediaType ? mediaType.charAt(0).toUpperCase() + mediaType.slice(1) + 's' : 'Media'}`,
      message: `Are you sure you want to permanently delete ALL ${label}${album ? ` in album "${album}"` : ''} for device "${device.displayName}"? Files will be removed from disk.`,
      confirmText: 'Delete All Media',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllGalleryMedia({
        userId: device.userId,
        deviceId: device.deviceId,
        mediaType: mediaType || '',
        album: album || ''
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} gallery item(s) permanently.`);
        await fetchAdminDeviceGallery(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllTimeline = async (device, { eventType = '', packageName = '' } = {}) => {
    if (!device) return;
    const ok = await confirm({
      title: `Delete All ${eventType ? eventType + ' ' : ''}Timeline Events`,
      message: `Are you sure you want to permanently delete ALL activity timeline events${packageName ? ` for ${packageName}` : ''} on device "${device.displayName}"?`,
      confirmText: 'Delete All Timeline Events',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllTimelineEvents({
        userId: device.userId,
        deviceId: device.deviceId,
        eventType: eventType || '',
        packageName: packageName || ''
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} timeline event(s) permanently.`);
        await fetchAdminDeviceTimeline(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllTelemetry = async (resourceKey, device) => {
    if (!device) return;
    const cfg = TELEMETRY_TAB_CONFIGS.find((c) => c.key === resourceKey);
    const ok = await confirm({
      title: `Delete All ${cfg?.label || resourceKey} Items`,
      message: `Are you sure you want to permanently delete ALL ${cfg?.label || resourceKey} items for device "${device.displayName}"?`,
      confirmText: `Delete All ${cfg?.label || ''}`,
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllTelemetry(resourceKey, {
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} ${cfg?.label || resourceKey} item(s) permanently.`);
        await fetchAdminDeviceTelemetry(resourceKey, device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const fetchAdminDeviceSurroundings = useCallback(async (device) => {
    if (!isAdmin || !device) return;
    setDeviceSurroundingsLoading(true);
    try {
      const res = await api.getSurroundingsClips({
        userId: device.userId,
        deviceId: device.deviceId,
        limit: 200,
        isAdmin: true
      });
      if (res.success) {
        const list = res.clips || res.data || [];
        setDeviceSurroundingsClips(list);
        setDeviceSurroundingsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin surroundings clips:', err);
    } finally {
      setDeviceSurroundingsLoading(false);
    }
  }, [isAdmin]);

  const handleAdminDeleteSurroundingsClip = async (clip) => {
    const ok = await confirm({
      title: 'Permanently Delete Audio Clip',
      message: `Are you sure you want to purge surroundings clip "${clip.clipId}" as Super Admin?`,
      confirmText: 'Purge Clip',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteSurroundingsClip(clip.id, true);
      if (res.success) {
        showNotice('Audio clip purged permanently.');
        setDeviceSurroundingsClips((prev) => prev.filter((x) => x.id !== clip.id));
        setDeviceSurroundingsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({ title: 'Purge Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllSurroundingsClips = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Surroundings Clips',
      message: `Are you sure you want to permanently delete ALL recorded audio clips for "${device.displayName}"?`,
      confirmText: 'Delete All Clips',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.adminDeleteAllSurroundingsClips({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} surroundings clip(s).`);
        await fetchAdminDeviceSurroundings(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const fetchAdminDeviceCamera = useCallback(async (device) => {
    if (!device) return;
    setDeviceCameraLoading(true);
    try {
      const res = await api.getCameraPhotos({
        deviceId: device.deviceId,
        userId: device.userId,
        limit: 200,
        isAdmin: true
      });
      if (res.success) {
        const list = res.photos || res.data || [];
        setDeviceCameraPhotos(list);
        setDeviceCameraTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin camera photos:', err);
    } finally {
      setDeviceCameraLoading(false);
    }
  }, []);

  const handleAdminDeleteCameraPhoto = async (photo) => {
    const ok = await confirm({
      title: 'Permanently Delete Camera Photo',
      message: `Are you sure you want to purge camera photo "${photo.photoId}" as Super Admin?`,
      confirmText: 'Purge Photo',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteCameraPhoto(photo.id, true);
      if (res.success) {
        setDeviceCameraPhotos((prev) => prev.filter((x) => x.id !== photo.id));
        setDeviceCameraTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({ title: 'Purge Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllCameraPhotos = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Remote Camera Photos',
      message: `Are you sure you want to permanently delete ALL remote camera photos for "${device.displayName}"?`,
      confirmText: 'Delete All Photos',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.adminDeleteAllCameraPhotos({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} camera photo(s).`);
        await fetchAdminDeviceCamera(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const fetchAdminDeviceKeylogger = useCallback(async (device) => {
    if (!device) return;
    setDeviceKeyloggerLoading(true);
    try {
      const res = await api.getKeyloggerEntries({
        deviceId: device.deviceId,
        userId: device.userId,
        limit: 200,
        isAdmin: true
      });
      if (res.success) {
        const list = res.entries || res.data || [];
        setDeviceKeyloggerEntries(list);
        setDeviceKeyloggerTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin keylogger entries:', err);
    } finally {
      setDeviceKeyloggerLoading(false);
    }
  }, []);

  const handleAdminDeleteKeyloggerEntry = async (entry) => {
    const ok = await confirm({
      title: 'Permanently Delete Keylogger Entry',
      message: 'Are you sure you want to purge this typing activity entry as Super Admin?',
      confirmText: 'Purge Entry',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteKeyloggerEntry(entry.id, true);
      if (res.success) {
        setDeviceKeyloggerEntries((prev) => prev.filter((x) => x.id !== entry.id));
        setDeviceKeyloggerTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({ title: 'Purge Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllKeyloggerEntries = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Keylogger Entries',
      message: `Are you sure you want to permanently delete ALL keylogger entries for "${device.displayName}"?`,
      confirmText: 'Delete All Entries',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.adminDeleteAllKeyloggerEntries({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} keylogger entry(s).`);
        await fetchAdminDeviceKeylogger(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const fetchAdminDeviceCallRecordings = useCallback(async (device) => {
    if (!device) return;
    setDeviceCallRecordingsLoading(true);
    try {
      const res = await api.getCallRecordings({
        deviceId: device.deviceId,
        userId: device.userId,
        limit: 200,
        isAdmin: true
      });
      if (res.success) {
        const list = res.recordings || res.data || [];
        setDeviceCallRecordings(list);
        setDeviceCallRecordingsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin call recordings:', err);
    } finally {
      setDeviceCallRecordingsLoading(false);
    }
  }, []);

  const handleAdminDeleteCallRecording = async (rec) => {
    const ok = await confirm({
      title: 'Permanently Delete Call Recording',
      message: `Are you sure you want to purge call recording "${rec.recordingId}" as Super Admin?`,
      confirmText: 'Purge Recording',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteCallRecording(rec.id, true);
      if (res.success) {
        setDeviceCallRecordings((prev) => prev.filter((x) => x.id !== rec.id));
        setDeviceCallRecordingsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({ title: 'Purge Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllCallRecordings = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Call Recordings',
      message: `Are you sure you want to permanently delete ALL call recordings for "${device.displayName}"?`,
      confirmText: 'Delete All Recordings',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.adminDeleteAllCallRecordings({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} call recording(s).`);
        await fetchAdminDeviceCallRecordings(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const fetchAdminDeviceBlockedAppAttempts = useCallback(async (device) => {
    if (!device) return;
    setDeviceBlockedAppAttemptsLoading(true);
    try {
      const res = await api.getBlockedAppAttempts({
        deviceId: device.deviceId,
        userId: device.userId,
        limit: 200
      });
      if (res.success) {
        const list = res.attempts || res.data || [];
        setDeviceBlockedAppAttempts(list);
        setDeviceBlockedAppAttemptsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load admin blocked app attempts:', err);
    } finally {
      setDeviceBlockedAppAttemptsLoading(false);
    }
  }, []);

  const handleAdminDeleteBlockedAppAttempt = async (attempt) => {
    const ok = await confirm({
      title: 'Permanently Delete Blocked App Attempt',
      message: `Are you sure you want to purge blocked app log for "${attempt.appName || attempt.packageName}" as Super Admin?`,
      confirmText: 'Purge Attempt',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteBlockedAppAttempt(attempt.id, true);
      if (res.success) {
        setDeviceBlockedAppAttempts((prev) => prev.filter((x) => x.id !== attempt.id));
        setDeviceBlockedAppAttemptsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({ title: 'Purge Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllBlockedAppAttempts = async (device) => {
    if (!device) return;
    const ok = await confirm({
      title: 'Delete All Blocked App Attempts',
      message: `Are you sure you want to permanently delete ALL blocked app attempt logs for "${device.displayName}"?`,
      confirmText: 'Delete All Attempts',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.adminDeleteAllBlockedAppAttempts({
        userId: device.userId,
        deviceId: device.deviceId
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} blocked app attempt log(s).`);
        await fetchAdminDeviceBlockedAppAttempts(device);
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteTelemetryItem = async (resourceKey, item) => {
    const cfg = TELEMETRY_TAB_CONFIGS.find((c) => c.key === resourceKey);
    const ok = await confirm({
      title: `Permanently Delete ${cfg?.label || 'Item'}`,
      message: 'Are you sure you want to permanently purge this item as Super Admin?',
      confirmText: 'Purge Item',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteTelemetry(resourceKey, item.id);
      if (res.success) {
        showNotice(`${cfg?.label || 'Item'} purged permanently.`);
        setAdminTelemetryData((prev) => ({
          ...prev,
          [resourceKey]: (prev[resourceKey] || []).filter((x) => x.id !== item.id)
        }));
        setAdminTelemetryTotals((prev) => ({
          ...prev,
          [resourceKey]: prev[resourceKey] > 0 ? prev[resourceKey] - 1 : 0
        }));
      }
    } catch (err) {
      await showAlert({ title: 'Purge Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAdminDeleteAllGlobalScreenshots = async () => {
    const scopeParts = [];
    if (selectedUserId) scopeParts.push('for the selected user');
    if (selectedType) scopeParts.push(`of type "${selectedType}"`);
    if (search) scopeParts.push(`matching "${search}"`);
    const scopeText = scopeParts.length > 0 ? scopeParts.join(' ') : 'across the entire platform';

    const ok = await confirm({
      title: 'Delete All Matching Screenshots',
      message: `Are you sure you want to permanently purge ALL ${pagination.total} screenshots ${scopeText}? Files will be permanently erased from disk.`,
      confirmText: `Delete All (${pagination.total})`,
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteAllScreenshots({
        userId: selectedUserId,
        deviceId: selectedDeviceId,
        screenShotType: selectedType,
        search
      });
      if (res.success) {
        showNotice(`Purged ${res.deletedCount} screenshots permanently.`);
        await fetchScreenshots(1);
        fetchOverviewData();
        fetchDevices();
      }
    } catch (err) {
      await showAlert({ title: 'Bulk Delete Failed', message: err.message, variant: 'error' });
    }
  };

  useEffect(() => {
    const onDeleted = (e) => {
      const deletedId = e.detail?.id;
      if (!deletedId) return;
      setDeviceGalleryMedia((prev) => {
        const target = prev.find((m) => m.id === deletedId);
        if (target) {
          setDeviceGalleryTotal((t) => (t !== null && t > 0 ? t - 1 : 0));
          setDeviceGalleryCounts((c) => ({
            photos: target.mediaType === 'photo' ? Math.max(0, c.photos - 1) : c.photos,
            videos: target.mediaType === 'video' ? Math.max(0, c.videos - 1) : c.videos,
            total: Math.max(0, c.total - 1)
          }));
        }
        return prev.filter((m) => m.id !== deletedId);
      });
    };
    window.addEventListener('shotvault:gallery-deleted', onDeleted);
    return () => window.removeEventListener('shotvault:gallery-deleted', onDeleted);
  }, []);

  // Administrative delete contact
  const handleAdminDeleteContact = async (contact) => {
    const ok = await confirm({
      title: 'Permanently Delete Contact',
      message: `Are you sure you want to permanently delete contact "${contact.name || contact.phoneNumber}" as Super Admin?`,
      confirmText: 'Purge Contact',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteContact(contact.id);
      if (res.success) {
        showNotice('Contact purged permanently.');
        setDeviceContacts((prev) => prev.filter((c) => c.id !== contact.id));
        setDeviceContactsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({
        title: 'Purge Failed',
        message: 'Failed to delete contact: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Administrative delete call log
  const handleAdminDeleteCallLog = async (log) => {
    const ok = await confirm({
      title: 'Permanently Delete Call Log',
      message: `Are you sure you want to permanently delete call log for "${log.contactName || log.phoneNumber}" as Super Admin?`,
      confirmText: 'Purge Call Log',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteCallLog(log.id);
      if (res.success) {
        showNotice('Call log purged permanently.');
        setDeviceCallLogs((prev) => prev.filter((l) => l.id !== log.id));
        setDeviceCallLogsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({
        title: 'Purge Failed',
        message: 'Failed to delete call log: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Administrative delete timeline event
  const handleAdminDeleteTimelineEvent = async (ev) => {
    const ok = await confirm({
      title: 'Permanently Delete Timeline Event',
      message: `Are you sure you want to permanently delete "${ev.eventType}" for "${ev.appName || ev.packageName}" as Super Admin?`,
      confirmText: 'Purge Event',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteTimelineEvent(ev.id);
      if (res.success) {
        showNotice('Timeline event purged permanently.');
        setDeviceTimelineEvents((prev) => prev.filter((item) => item.id !== ev.id));
        setDeviceTimelineTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      await showAlert({
        title: 'Purge Failed',
        message: 'Failed to delete timeline event: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Initial load
  useEffect(() => {
    if (isAdmin) {
      setLoading(true);
      Promise.all([fetchOverviewData(), fetchDevices(), fetchAllKeys(), fetchScreenshots(1)])
        .finally(() => setLoading(false));
    }
  }, [isAdmin, fetchOverviewData, fetchDevices, fetchAllKeys, fetchScreenshots]);

  // Handle opening user's API keys modal
  const handleOpenUserKeys = async (u) => {
    setSelectedUserForKeys(u);
    setKeysLoading(true);
    try {
      const res = await api.adminGetUserApiKeys(u.id);
      if (res.success) setUserKeys(res.keys);
    } catch (err) {
      showNotice(err.message || 'Failed to fetch user keys', 'error');
    } finally {
      setKeysLoading(false);
    }
  };

  // Revoke user API key
  const handleRevokeKey = async (keyId, keyName) => {
    const ok = await confirm({
      title: 'Revoke User API Key',
      message: `Are you sure you want to permanently revoke API key "${keyName || 'this key'}"? Any integration using this key will immediately stop working.`,
      confirmText: 'Revoke Key',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminRevokeApiKey(keyId);
      if (res.success) {
        showNotice('API Key revoked successfully.');
        // Refresh local user keys and all keys
        if (selectedUserForKeys) {
          setUserKeys(prev => prev.filter(k => k.id !== keyId));
        }
        fetchAllKeys();
        fetchOverviewData();
      }
    } catch (err) {
      await showAlert({
        title: 'Revocation Failed',
        message: 'Failed to revoke API key: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Revoke ALL API keys for a user
  const handleRevokeAllKeys = async () => {
    if (!selectedUserForKeys || userKeys.length === 0) return;
    const targetUser = selectedUserForKeys;
    const count = userKeys.length;
    const ok = await confirm({
      title: 'Revoke All User API Keys',
      message: `Are you sure you want to permanently revoke all ${count} API key(s) for "${targetUser.name} (${targetUser.email})"? Every paired device and integration for this user will immediately stop working.`,
      confirmText: `Revoke All (${count})`,
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminRevokeAllUserApiKeys(targetUser.id);
      if (res.success) {
        showNotice(`Revoked all ${res.revokedCount ?? count} API key(s) for ${targetUser.name}.`);
        setUserKeys([]);
        fetchAllKeys();
        fetchOverviewData();
      }
    } catch (err) {
      await showAlert({
        title: 'Revocation Failed',
        message: 'Failed to revoke all user API keys: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Delete User's Device (all captures, telemetry, rules & disk folder)
  const handleDeleteDevice = async (device, e) => {
    if (e) e.stopPropagation();
    if (!device) return;
    const targetUserId = device.userId || selectedUserForDevices?.id;
    const targetDeviceId = device.deviceId;
    if (!targetUserId || !targetDeviceId) return;

    const ownerName = selectedUserForDevices?.name || device.userName || 'this user';
    const ok = await confirm({
      title: 'Delete User Device',
      message: `DANGER: Permanently delete device "${device.displayName || targetDeviceId}" (${targetDeviceId}) for ${ownerName}? This will remove all screenshots, gallery photos/videos, notifications, contacts, call logs, telemetry, audio/camera captures, and rules for this device.`,
      confirmText: 'Delete Device',
      cancelText: 'Cancel',
      variant: 'danger'
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteUserDevice(targetUserId, targetDeviceId);
      if (res.success) {
        showNotice(res.message || `Device "${device.displayName || targetDeviceId}" deleted.`);
        setDevices((prev) => prev.filter((d) => !(d.userId === targetUserId && d.deviceId === targetDeviceId)));
        fetchOverviewData();
        if (selectedDevice && selectedDevice.deviceId === targetDeviceId && (selectedDevice.userId || selectedUserForDevices?.id) === targetUserId) {
          setSelectedDevice(null);
          navigate('/admin/devices?userId=' + encodeURIComponent(targetUserId));
        }
      }
    } catch (err) {
      await showAlert({
        title: 'Delete Device Failed',
        message: 'Failed to delete device: ' + err.message,
        variant: 'error'
      });
    }
  };

  // Delete User
  const handleDeleteUser = async (u) => {
    const ok = await confirm({
      title: 'Delete User Account',
      message: `DANGER: Are you sure you want to permanently delete user "${u.name} (${u.email})" and all their screenshots, devices, and API keys? This action cannot be undone.`,
      confirmText: 'Delete User',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteUser(u.id);
      if (res.success) {
        showNotice(res.message || 'User deleted successfully.');
        fetchOverviewData();
        fetchDevices();
        fetchScreenshots(1);
      }
    } catch (err) {
      await showAlert({
        title: 'Delete Failed',
        message: 'Delete failed: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Toggle Role
  const handleToggleRole = async (u) => {
    const newRole = u.role === 'admin' ? 'user' : 'admin';
    const ok = await confirm({
      title: 'Change User Role',
      message: `Are you sure you want to change the role for ${u.name} to "${newRole.toUpperCase()}"?`,
      confirmText: `Set Role to ${newRole.toUpperCase()}`,
      cancelText: 'Cancel',
      variant: newRole === 'admin' ? 'primary' : 'warning',
    });
    if (!ok) return;

    try {
      const res = await api.adminUpdateUserRole(u.id, newRole);
      if (res.success) {
        showNotice(`Role updated to ${newRole.toUpperCase()}.`);
        fetchOverviewData();
      }
    } catch (err) {
      await showAlert({
        title: 'Role Update Failed',
        message: 'Role update failed: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Administrative screenshot delete
  const handleAdminDeleteScreenshot = async (id, originalName) => {
    const ok = await confirm({
      title: 'Permanently Delete Screenshot',
      message: `Are you sure you want to permanently delete "${originalName || 'this screenshot'}" across the system as Super Admin?`,
      confirmText: 'Purge Screenshot',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.adminDeleteScreenshot(id);
      if (res.success) {
        showNotice('Screenshot permanently purged across system.');
        fetchScreenshots(pagination.page);
        if (selectedDevice) {
          setDeviceScreenshots(prev => prev.filter(s => s.id !== id));
          setDeviceScreenshotsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
        }
        fetchOverviewData();
        if (selectedUserForDevices) {
          fetchDevices(selectedUserForDevices.id);
        } else {
          fetchDevices();
        }
      }
    } catch (err) {
      await showAlert({
        title: 'Purge Failed',
        message: 'Delete failed: ' + err.message,
        variant: 'error',
      });
    }
  };

  // Synchronize Level 1 / Level 2 / Level 3 state from URL query parameters
  useEffect(() => {
    if (currentPath !== '/admin/devices') return;

    const urlUserId = searchParams.get('userId');
    const urlDeviceId = searchParams.get('deviceId');
    const rawTab = searchParams.get('tab');
    const telemetryTabKeys = TELEMETRY_TAB_CONFIGS.map((c) => c.key);
    const validTabs = ['notifications', 'contacts', 'call-logs', 'gallery', 'timeline', 'live-stream', 'web-blocker', 'app-blocker', 'surroundings', 'camera', 'keylogger', 'call-recordings', ...telemetryTabKeys];
    const urlTab = validTabs.includes(rawTab) ? rawTab : 'screenshots';

    if (urlUserId) {
      const foundUser = (users || []).find((u) => String(u.id) === String(urlUserId)) || {
        id: urlUserId,
        name: 'User #' + urlUserId,
        email: ''
      };
      setSelectedUserForDevices(foundUser);
      setDeviceLoading(true);
      fetchDevices(urlUserId).finally(() => setDeviceLoading(false));

      if (urlDeviceId) {
        const foundDevice = (devices || []).find((d) => d.deviceId === urlDeviceId) || {
          deviceId: urlDeviceId,
          userId: urlUserId,
          displayName: urlDeviceId
        };
        setSelectedDevice(foundDevice);
        setDeviceSubTab(urlTab);
        fetchDeviceScreenshots(foundDevice, deviceScreenshotTypeFilter);
        fetchAdminDeviceNotifications(foundDevice);
        fetchAdminDeviceContacts(foundDevice);
        fetchAdminDeviceCallLogs(foundDevice);
        fetchAdminDeviceGallery(foundDevice);
        fetchAdminDeviceTimeline(foundDevice);
        fetchAllAdminDeviceTelemetry(foundDevice);
        fetchAdminDeviceBlockedAttempts(foundDevice);
        fetchAdminDeviceBlockedAppAttempts(foundDevice);
        fetchAdminDeviceSurroundings(foundDevice);
        fetchAdminDeviceCamera(foundDevice);
        fetchAdminDeviceKeylogger(foundDevice);
        fetchAdminDeviceCallRecordings(foundDevice);
      } else {
        setSelectedDevice(null);
        setDeviceSubTab('screenshots');
        setDeviceScreenshots([]);
        setDeviceScreenshotsTotal(null);
        setDeviceScreenshotsPagination(null);
        setDeviceNotifications([]);
        setDeviceNotificationsTotal(null);
        setDeviceContacts([]);
        setDeviceContactsTotal(null);
        setDeviceCallLogs([]);
        setDeviceCallLogsTotal(null);
        setDeviceGalleryMedia([]);
        setDeviceGalleryCounts({ photos: 0, videos: 0, total: 0 });
        setDeviceGalleryTotal(null);
        setDeviceTimelineEvents([]);
        setDeviceTimelineTotal(null);
        setAdminTelemetryData({});
        setAdminTelemetryTotals({});
        setDeviceBlockedAttempts([]);
        setDeviceBlockedAttemptsTotal(null);
        setDeviceSurroundingsClips([]);
        setDeviceSurroundingsTotal(null);
        setDeviceBlockedAppAttempts([]);
        setDeviceBlockedAppAttemptsTotal(null);
        setDeviceCameraPhotos([]);
        setDeviceCameraTotal(null);
        setDeviceKeyloggerEntries([]);
        setDeviceKeyloggerTotal(null);
        setDeviceCallRecordings([]);
        setDeviceCallRecordingsTotal(null);
      }
    } else {
      setSelectedUserForDevices(null);
      setSelectedDevice(null);
      setDeviceSubTab('screenshots');
      setDeviceScreenshots([]);
      setDeviceScreenshotsTotal(null);
      setDeviceScreenshotsPagination(null);
      setDeviceNotifications([]);
      setDeviceNotificationsTotal(null);
      setDeviceContacts([]);
      setDeviceContactsTotal(null);
      setDeviceCallLogs([]);
      setDeviceCallLogsTotal(null);
      setDeviceGalleryMedia([]);
      setDeviceGalleryCounts({ photos: 0, videos: 0, total: 0 });
      setDeviceGalleryTotal(null);
      setDeviceTimelineEvents([]);
      setDeviceTimelineTotal(null);
      setAdminTelemetryData({});
      setAdminTelemetryTotals({});
      setDeviceBlockedAttempts([]);
      setDeviceBlockedAttemptsTotal(null);
      setDeviceSurroundingsClips([]);
      setDeviceSurroundingsTotal(null);
      setDeviceBlockedAppAttempts([]);
      setDeviceBlockedAppAttemptsTotal(null);
      setDeviceCameraPhotos([]);
      setDeviceCameraTotal(null);
      setDeviceKeyloggerEntries([]);
      setDeviceKeyloggerTotal(null);
      setDeviceCallRecordings([]);
      setDeviceCallRecordingsTotal(null);
      fetchDevices();
    }
  }, [currentPath, searchParams, users]);

  // Synchronize selectedUserId from URL in admin-screenshots
  useEffect(() => {
    if (currentPath !== '/admin/screenshots') return;
    const urlUserId = searchParams.get('userId') || '';
    if (urlUserId !== selectedUserId) {
      setSelectedUserId(urlUserId);
      fetchScreenshots(1);
    }
  }, [currentPath, searchParams]);

  // Level 1 -> Level 2: Navigate into a user's device folder
  const handleSelectUserForDevices = (u) => {
    navigate('/admin/devices?userId=' + encodeURIComponent(u.id));
  };

  // Level 2 -> Level 1: Back to all users
  const handleBackToUsers = () => {
    navigate('/admin/devices');
  };

  // Level 2 -> Level 3: Navigate into a device's screenshots & notifications
  const handleSelectDevice = (device) => {
    const uid = device.userId || selectedUserForDevices?.id;
    navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(device.deviceId));
  };

  // Level 3 -> Level 2: Back to user's devices
  const handleBackToDevices = () => {
    const uid = selectedUserForDevices?.id || selectedDevice?.userId;
    if (uid) {
      navigate('/admin/devices?userId=' + encodeURIComponent(uid));
    } else {
      navigate('/admin/devices');
    }
  };

  // Shortcut from Users & Keys table
  const handleViewUserDevices = (u) => {
    const uid = typeof u === 'object' && u !== null ? u.id : u;
    navigate('/admin/devices?userId=' + encodeURIComponent(uid));
  };

  const handleViewUserScreenshots = (userId) => {
    navigate('/admin/screenshots?userId=' + encodeURIComponent(userId));
  };

  if (!isAdmin) {
    return null;
  }

  // Determine which subview to show based on activeTab
  const currentView = activeTab || 'admin-users';
  const isOverviewPage = currentView === 'admin-overview';
  const statsExpanded = isOverviewPage || showStatsStrip;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Top Banner Notice */}
      {actionNotice && (
        <div style={{
          padding: '12px 18px',
          borderRadius: 'var(--radius-md)',
          background: actionNotice.type === 'error' ? 'var(--danger-bg)' : 'rgba(16, 185, 129, 0.1)',
          border: `1px solid ${actionNotice.type === 'error' ? 'var(--danger-border)' : 'rgba(16, 185, 129, 0.25)'}`,
          color: actionNotice.type === 'error' ? 'var(--danger)' : '#10b981',
          fontSize: '13px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}>
          {actionNotice.type === 'error' ? <WarningCircle size={18} /> : <CheckCircle size={18} weight="fill" />}
          <span>{actionNotice.msg}</span>
        </div>
      )}

      {/* Collapsible KPI Stats Bar (collapsed by default outside Platform Metrics so workspace gets full viewport) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {!isOverviewPage && (
          <div
            data-testid="admin-stats-collapsed-bar"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              padding: '6px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: 'var(--text-primary)' }}>
                <ChartLineUp size={15} weight="bold" color="var(--accent)" />
                <span>Platform Stats</span>
              </span>
              {!statsExpanded && stats && (
                <>
                  <span style={{ color: 'var(--border-medium)' }}>•</span>
                  <span><strong>{stats.totalUsers}</strong> users</span>
                  <span><strong>{stats.totalScreenshots}</strong> screenshots</span>
                  <span><strong>{stats.totalBytesFormatted}</strong> storage</span>
                  <span><strong>{stats.autoCount}</strong> auto / <strong>{stats.manualCount}</strong> manual</span>
                </>
              )}
            </div>

            <button
              type="button"
              data-testid="toggle-admin-stats-btn"
              onClick={toggleStatsStrip}
              className="btn btn-secondary btn-sm"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 10px',
                fontSize: '11.5px',
                height: '26px'
              }}
            >
              {statsExpanded ? <CaretUp size={13} weight="bold" /> : <CaretDown size={13} weight="bold" />}
              <span>{statsExpanded ? 'Collapse Stats' : 'Expand Stats'}</span>
            </button>
          </div>
        )}

        {statsExpanded && (
          <div data-testid="admin-stats-cards-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            {/* Total Users */}
            <div className="stats-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Platform Users</span>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'rgba(37, 99, 235, 0.1)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UsersThree size={18} weight="bold" />
                </div>
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                {stats ? stats.totalUsers : '...'}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Registered parent accounts
              </div>
            </div>

            {/* Global Screenshots */}
            <div className="stats-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Total Screenshots</span>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Images size={18} weight="bold" />
                </div>
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                {stats ? stats.totalScreenshots : '...'}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                {stats ? `${stats.todayCount} uploaded today` : 'Loading...'}
              </div>
            </div>

            {/* Global Storage */}
            <div className="stats-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Storage Consumed</span>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'rgba(234, 88, 12, 0.1)', color: '#ea580c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <HardDrives size={18} weight="bold" />
                </div>
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                {stats ? stats.totalBytesFormatted : '...'}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Screenshots, gallery media, audio, camera &amp; logs
              </div>
            </div>

            {/* Ingestion Split */}
            <div className="stats-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Ingestion Types</span>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'rgba(147, 51, 234, 0.1)', color: '#9333ea', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Sparkle size={18} weight="bold" />
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '24px', fontWeight: 800, color: '#10b981' }}>{stats ? stats.autoCount : 0}</span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Auto</span>
                <span style={{ color: 'var(--border-subtle)', margin: '0 4px' }}>/</span>
                <span style={{ fontSize: '24px', fontWeight: 800, color: '#2563eb' }}>{stats ? stats.manualCount : 0}</span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Manual</span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                {stats ? `${stats.activeKeys} active API keys` : 'Ingestion pipeline'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* VIEW: Users & API Keys Management (`admin-users`)                         */}
      {/* ========================================================================= */}
      {currentView === 'admin-users' && (
        <div className="bezel-tray">
          <div className="bezel-core" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)' }}>Parent Accounts Directory</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Manage family parent accounts, inspect connected child devices, and revoke pairing keys.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => { fetchOverviewData(); fetchDevices(); }}
                  className="btn btn-secondary btn-sm"
                >
                  <ArrowClockwise size={15} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Parent Account</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Role</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Captures</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Storage</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>API Keys</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Last Upload</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSuper = u.role === 'admin' || u.role === 'super_admin';
                    return (
                      <tr key={u.id} style={{ borderBottom: '1px solid var(--border-subtle)' }} className="table-row-hover">
                        <td style={{ padding: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: 'var(--radius-sm)',
                              background: isSuper ? 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)' : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                              color: '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '14px'
                            }}>
                              {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <div>
                              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{u.name}</div>
                              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{u.email}</div>
                            </div>
                          </div>
                        </td>

                        <td style={{ padding: '14px' }}>
                          <span style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            background: isSuper ? 'rgba(234, 88, 12, 0.12)' : 'rgba(15, 23, 42, 0.06)',
                            color: isSuper ? '#ea580c' : 'var(--text-secondary)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em'
                          }}>
                            {u.role}
                          </span>
                        </td>

                        <td style={{ padding: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {u.screenshotCount}
                        </td>

                        <td style={{ padding: '14px', color: 'var(--text-secondary)' }}>
                          {u.totalBytesFormatted}
                        </td>

                        <td style={{ padding: '14px' }}>
                          <button
                            onClick={() => handleOpenUserKeys(u)}
                            className="btn btn-secondary btn-sm"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                            title="Inspect and revoke API keys for this user"
                          >
                            <Key size={13} color="var(--accent)" />
                            <span>{u.apiKeyCount} Keys</span>
                          </button>
                        </td>

                        <td style={{ padding: '14px', color: 'var(--text-muted)', fontSize: '12px' }}>
                          {u.lastUploadAt ? new Date(u.lastUploadAt).toLocaleString() : 'Never'}
                        </td>

                        <td style={{ padding: '14px', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <button
                              onClick={() => handleViewUserDevices(u)}
                              className="btn btn-secondary btn-sm"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                              title="See devices and folders of this user"
                            >
                              <DeviceMobile size={14} color="var(--accent)" />
                              <span>Devices</span>
                            </button>

                            <button
                              onClick={() => handleViewUserScreenshots(u.id)}
                              className="btn btn-secondary btn-sm"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                              title="View screenshots of this user"
                            >
                              <Eye size={14} />
                              <span>Uploads</span>
                            </button>

                            {!isSuper && (
                              <button
                                onClick={() => handleDeleteUser(u)}
                                className="btn btn-ghost btn-sm"
                                style={{ color: 'var(--danger)', padding: '6px' }}
                                title="Delete user"
                              >
                                <Trash size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW: User Devices Explorer & Folder Drill-down (`admin-devices`)         */}
      {/* ========================================================================= */}
      {currentView === 'admin-devices' && (
        <div className="bezel-tray">
          <div className="bezel-core" style={{ padding: '24px' }}>
            {selectedDevice ? (
              /* =================================================================== */
              /* LEVEL 3: Screenshots of this specific device                        */
              /* =================================================================== */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Breadcrumb Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid var(--border-subtle)', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                      onClick={handleBackToDevices}
                      className="btn btn-secondary btn-sm"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <ArrowLeft size={14} />
                      <span>Back to Devices</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
                      <span
                        onClick={handleBackToUsers}
                        style={{ color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                        title="Back to all users"
                      >
                        <UsersThree size={15} />
                        <span>Users</span>
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>/</span>
                      <span
                        onClick={handleBackToDevices}
                        style={{ color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}
                        title={`Back to ${selectedUserForDevices?.name || selectedDevice.userName}'s devices`}
                      >
                        {selectedUserForDevices?.name || selectedDevice.userName}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>/</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {selectedDevice.displayName}
                      </span>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: 'rgba(37, 99, 235, 0.1)',
                        color: 'var(--accent)',
                        fontFamily: 'var(--font-mono)'
                      }}>
                        {selectedDevice.deviceId}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="admin-level3-delete-device-btn"
                    onClick={() => handleDeleteDevice(selectedDevice)}
                    className="btn btn-danger btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                    title="Permanently delete this device and all its captured data"
                  >
                    <Trash size={14} weight="bold" />
                    <span>Delete Device</span>
                  </button>
                </div>

                {/* Level 3 Sub-tabs: Screenshots vs Notifications vs Contacts vs Call Logs */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId));
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'screenshots' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Images size={15} weight="bold" />
                    <span>Screenshots ({deviceScreenshotsTotal !== null ? deviceScreenshotsTotal : (selectedDevice?.count ?? deviceScreenshots.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=notifications');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'notifications' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Bell size={15} weight="bold" />
                    <span>Notifications Received ({deviceNotificationsTotal !== null ? deviceNotificationsTotal : (selectedDevice?.notificationsCount ?? deviceNotifications.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=contacts');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'contacts' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <AddressBook size={15} weight="bold" />
                    <span>Contacts ({deviceContactsTotal !== null ? deviceContactsTotal : (selectedDevice?.contactsCount ?? deviceContacts.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=call-logs');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'call-logs' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <PhoneCall size={15} weight="bold" />
                    <span>Call Logs ({deviceCallLogsTotal !== null ? deviceCallLogsTotal : (selectedDevice?.callLogsCount ?? deviceCallLogs.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=gallery');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'gallery' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <FilmStrip size={15} weight="bold" />
                    <span>Photos &amp; Videos ({deviceGalleryTotal !== null ? deviceGalleryTotal : (selectedDevice?.galleryCount ?? deviceGalleryMedia.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=timeline');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'timeline' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <ClockCounterClockwise size={15} weight="bold" />
                    <span>Activity Timeline ({deviceTimelineTotal !== null ? deviceTimelineTotal : (selectedDevice?.timelineCount ?? deviceTimelineEvents.length)})</span>
                  </button>

                  {TELEMETRY_TAB_CONFIGS.map((cfg) => {
                    const TabIcon = cfg.Icon;
                    const total = adminTelemetryTotals[cfg.key] !== undefined
                      ? adminTelemetryTotals[cfg.key]
                      : (selectedDevice?.[cfg.countProp] ?? (adminTelemetryData[cfg.key]?.length || 0));
                    return (
                      <button
                        key={cfg.key}
                        onClick={() => {
                          const uid = selectedDevice.userId || selectedUserForDevices?.id;
                          navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=' + cfg.key);
                        }}
                        className={`btn btn-sm ${deviceSubTab === cfg.key ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                      >
                        <TabIcon size={15} weight="bold" />
                        <span>{cfg.label} ({total})</span>
                      </button>
                    );
                  })}

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=live-stream');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'live-stream' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Broadcast size={15} weight="bold" />
                    <span>Live Stream</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=web-blocker');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'web-blocker' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <ShieldWarning size={15} weight="bold" />
                    <span>Web Blocker ({deviceBlockedAttemptsTotal !== null ? deviceBlockedAttemptsTotal : (selectedDevice?.blockedAttemptsCount ?? deviceBlockedAttempts.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=app-blocker');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'app-blocker' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Prohibit size={15} weight="bold" />
                    <span>App Blocker ({deviceBlockedAppAttemptsTotal !== null ? deviceBlockedAppAttemptsTotal : (selectedDevice?.blockedAppAttemptsCount ?? deviceBlockedAppAttempts.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=surroundings');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'surroundings' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Microphone size={15} weight="bold" />
                    <span>Surroundings ({deviceSurroundingsTotal !== null ? deviceSurroundingsTotal : (selectedDevice?.surroundingsCount ?? deviceSurroundingsClips.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=camera');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'camera' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Camera size={15} weight="bold" />
                    <span>Remote Camera ({deviceCameraTotal !== null ? deviceCameraTotal : (selectedDevice?.cameraCount ?? deviceCameraPhotos.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=keylogger');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'keylogger' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Keyboard size={15} weight="bold" />
                    <span>Keylogger ({deviceKeyloggerTotal !== null ? deviceKeyloggerTotal : (selectedDevice?.keyloggerCount ?? deviceKeyloggerEntries.length)})</span>
                  </button>

                  <button
                    onClick={() => {
                      const uid = selectedDevice.userId || selectedUserForDevices?.id;
                      navigate('/admin/devices?userId=' + encodeURIComponent(uid) + '&deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=call-recordings');
                    }}
                    className={`btn btn-sm ${deviceSubTab === 'call-recordings' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
                  >
                    <Waveform size={15} weight="bold" />
                    <span>Call Recordings ({deviceCallRecordingsTotal !== null ? deviceCallRecordingsTotal : (selectedDevice?.callRecordingsCount ?? deviceCallRecordings.length)})</span>
                  </button>
                </div>

                {deviceSubTab === 'screenshots' ? (
                  <>
                    {/* Screenshots Filter Bar: All / Auto / Manual (Specific to Screenshots Tab) */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', background: 'var(--bg-subtle)', padding: '10px 14px', borderRadius: 'var(--radius-sm)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Capture Type:</span>
                        <div style={{ display: 'flex', gap: '4px', background: 'var(--bg-card)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                          {[
                            { id: '', label: 'All' },
                            { id: 'auto', label: '⚡ Auto' },
                            { id: 'manual', label: 'Manual' }
                          ].map(typeTab => (
                            <button
                              key={typeTab.id}
                              onClick={() => {
                                setDeviceScreenshotTypeFilter(typeTab.id);
                                fetchDeviceScreenshots(selectedDevice, typeTab.id, 1);
                              }}
                              className="btn btn-ghost btn-sm"
                              style={{
                                padding: '3px 12px',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                borderRadius: '4px',
                                background: deviceScreenshotTypeFilter === typeTab.id ? 'var(--accent)' : 'transparent',
                                color: deviceScreenshotTypeFilter === typeTab.id ? '#ffffff' : 'var(--text-muted)',
                                boxShadow: deviceScreenshotTypeFilter === typeTab.id ? '0 1px 3px rgba(37,99,235,0.3)' : 'none'
                              }}
                            >
                              {typeTab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                          <b>{deviceScreenshotsTotal !== null ? deviceScreenshotsTotal : (selectedDevice?.count ?? deviceScreenshots.length)}</b> captures
                        </span>

                        {deviceScreenshots.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleAdminDeleteAllDeviceScreenshots(selectedDevice, deviceScreenshotTypeFilter)}
                            className="btn btn-danger btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                            title="Delete all screenshots in this tab"
                          >
                            <Trash size={14} weight="bold" />
                            <span>Delete All</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {/* Screenshots of this device */}
                    {deviceLoading ? (
                      <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                        Loading screenshots for device {selectedDevice.displayName}...
                      </div>
                    ) : deviceScreenshots.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '60px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
                        <Images size={36} style={{ color: 'var(--text-dim)', marginBottom: '8px' }} />
                        <p style={{ color: 'var(--text-muted)' }}>No screenshots found for this device{deviceScreenshotTypeFilter ? ` (${deviceScreenshotTypeFilter})` : ''}.</p>
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
                        {deviceScreenshots.map((item) => {
                          const isAuto = item.screenShotType === 'auto';
                          return (
                            <div
                              key={item.id}
                              className="screenshot-card"
                              style={{
                                borderRadius: 'var(--radius-md)',
                                overflow: 'hidden',
                                border: '1px solid var(--border-subtle)',
                                background: 'var(--bg-card)',
                                display: 'flex',
                                flexDirection: 'column'
                              }}
                            >
                              <div
                                onClick={() => onSelectScreenshot(item)}
                                style={{
                                  height: '180px',
                                  background: 'var(--bg-subtle)',
                                  cursor: 'pointer',
                                  position: 'relative',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                <img
                                  src={getMediaUrl(item.url)}
                                  alt={item.title}
                                  loading="lazy"
                                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                />
                                <div style={{ position: 'absolute', top: '8px', left: '8px' }}>
                                  <span style={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    background: isAuto ? 'rgba(16, 185, 129, 0.9)' : 'rgba(37, 99, 235, 0.9)',
                                    color: '#ffffff',
                                    textTransform: 'uppercase'
                                  }}>
                                    {item.screenShotType}
                                  </span>
                                </div>
                              </div>

                              <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {item.title || item.originalName}
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                                  <span>{item.sizeFormatted}</span>
                                  <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                                </div>
                                {item.packageName && (
                                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                                    {item.packageName}
                                  </div>
                                )}

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
                                  <button
                                    onClick={() => onSelectScreenshot(item)}
                                    className="btn btn-secondary btn-sm"
                                    style={{ fontSize: '11.5px', padding: '4px 8px' }}
                                  >
                                    <Eye size={13} />
                                    <span>Inspect</span>
                                  </button>
                                  <button
                                    onClick={() => handleAdminDeleteScreenshot(item.id, item.originalName)}
                                    className="btn btn-ghost btn-sm"
                                    style={{ color: 'var(--danger)', padding: '4px 8px' }}
                                    title="Delete screenshot"
                                  >
                                    <Trash size={14} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Level 3 Pagination Controls if multiple pages */}
                    {deviceScreenshotsPagination && deviceScreenshotsPagination.totalPages > 1 && (
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '20px' }}>
                        <button
                          onClick={() => fetchDeviceScreenshots(selectedDevice, deviceScreenshotTypeFilter, deviceScreenshotsPagination.page - 1)}
                          disabled={deviceScreenshotsPagination.page <= 1}
                          className="btn btn-secondary btn-sm"
                        >
                          Previous
                        </button>
                        <span style={{ display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                          Page {deviceScreenshotsPagination.page} of {deviceScreenshotsPagination.totalPages}
                        </span>
                        <button
                          onClick={() => fetchDeviceScreenshots(selectedDevice, deviceScreenshotTypeFilter, deviceScreenshotsPagination.page + 1)}
                          disabled={deviceScreenshotsPagination.page >= deviceScreenshotsPagination.totalPages}
                          className="btn btn-secondary btn-sm"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </>
                ) : deviceSubTab === 'notifications' ? (
                  /* Notifications Sub-tab in Admin Level 3 */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {/* Search & Notification-Specific Filters Bar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', background: 'var(--bg-subtle)', padding: '10px 14px', borderRadius: 'var(--radius-sm)' }}>
                      <div style={{ position: 'relative', flex: 1, maxWidth: '360px' }}>
                        <input
                          type="text"
                          value={deviceNotificationSearch}
                          onChange={(e) => setDeviceNotificationSearch(e.target.value)}
                          placeholder="Search received notifications..."
                          style={{ width: '100%', paddingLeft: '34px', fontSize: '12.5px' }}
                        />
                        <MagnifyingGlass
                          size={15}
                          style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        {adminNotificationPackages.length > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Package size={15} color="var(--accent)" weight="bold" />
                            <select
                              value={deviceNotificationPackageFilter}
                              onChange={(e) => setDeviceNotificationPackageFilter(e.target.value)}
                              style={{ fontSize: '12px', padding: '5px 10px', minWidth: '150px' }}
                            >
                              <option value="">All Notification Apps ({adminNotificationPackages.length})</option>
                              {adminNotificationPackages.map((pkg) => (
                                <option key={pkg} value={pkg}>
                                  {pkg}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {(deviceNotificationSearch || deviceNotificationPackageFilter) && (
                          <button
                            onClick={() => {
                              setDeviceNotificationSearch('');
                              setDeviceNotificationPackageFilter('');
                            }}
                            className="btn-ghost"
                            style={{ fontSize: '11px', color: 'var(--danger)', cursor: 'pointer' }}
                          >
                            Clear Filter
                          </button>
                        )}

                        <button
                          onClick={() => fetchAdminDeviceNotifications(selectedDevice)}
                          className="btn btn-secondary btn-sm"
                          disabled={deviceNotificationsLoading}
                          style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                        >
                          <ArrowClockwise size={13} className={deviceNotificationsLoading ? 'spin' : ''} />
                          <span>Refresh</span>
                        </button>
                        <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                          <b>{filteredAdminNotifications.length}</b> notifications
                        </span>

                        {deviceNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleAdminDeleteAllNotifications(selectedDevice)}
                            className="btn btn-danger btn-sm"
                            style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                            title="Delete all notifications for this device"
                          >
                            <Trash size={14} weight="bold" />
                            <span>Delete All</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Notifications List */}
                    {deviceNotificationsLoading ? (
                      <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                        Loading notifications for device {selectedDevice.displayName}...
                      </div>
                    ) : filteredAdminNotifications.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '60px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
                        <Bell size={36} style={{ color: 'var(--text-dim)', marginBottom: '8px' }} />
                        <p style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
                          {deviceNotificationSearch || deviceNotificationPackageFilter
                            ? 'No notifications match your search or app filter.'
                            : 'No notifications received yet for this device.'}
                        </p>
                        {(deviceNotificationSearch || deviceNotificationPackageFilter) && (
                          <button
                            onClick={() => {
                              setDeviceNotificationSearch('');
                              setDeviceNotificationPackageFilter('');
                            }}
                            className="btn btn-secondary btn-sm"
                            style={{ marginTop: '10px' }}
                          >
                            Clear Filter
                          </button>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {filteredAdminNotifications.map((notif) => (
                            <div
                              key={notif.id}
                              style={{
                                padding: '14px 18px',
                                borderRadius: 'var(--radius-md)',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-subtle)',
                                borderLeft: '4px solid var(--accent)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  {notif.packageName ? (
                                    <span style={{
                                      fontSize: '11px',
                                      fontFamily: 'var(--font-mono)',
                                      padding: '2px 8px',
                                      borderRadius: '4px',
                                      background: 'rgba(37, 99, 235, 0.1)',
                                      color: 'var(--accent)',
                                      fontWeight: 600
                                    }}>
                                      {notif.packageName}
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', padding: '2px 8px', borderRadius: '4px', background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}>
                                      Default App
                                    </span>
                                  )}

                                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Clock size={13} />
                                    {new Date(notif.createdAt).toLocaleString()}
                                  </span>

                                  {notif.apiKey?.name && (
                                    <span style={{ fontSize: '11px', color: 'var(--text-dim)', background: 'var(--bg-subtle)', padding: '2px 6px', borderRadius: '4px' }}>
                                      key: {notif.apiKey.name}
                                    </span>
                                  )}
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    color: notif.charLength > 280 ? 'var(--warning)' : 'var(--text-dim)',
                                    background: 'var(--bg-subtle)',
                                    padding: '2px 8px',
                                    borderRadius: '10px'
                                  }}>
                                    {notif.charLength} / 300 chars
                                  </span>

                                  <button
                                    onClick={async () => {
                                      const ok = await copyToClipboard(notif.content);
                                      if (ok) {
                                        setAdminCopiedId(notif.id);
                                        setTimeout(() => setAdminCopiedId(null), 2000);
                                      }
                                    }}
                                    className="btn btn-ghost btn-sm"
                                    style={{ padding: '3px 8px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                    title="Copy notification text"
                                  >
                                    {adminCopiedId === notif.id ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                                    <span>{adminCopiedId === notif.id ? 'Copied' : 'Copy'}</span>
                                  </button>

                                  <button
                                    onClick={() => handleAdminDeleteNotification(notif.id, notif.content)}
                                    className="btn btn-ghost btn-sm"
                                    style={{ color: 'var(--danger)', padding: '3px 8px' }}
                                    title="Purge notification as Super Admin"
                                  >
                                    <Trash size={14} />
                                  </button>
                                </div>
                              </div>

                              <div style={{
                                fontSize: '13.5px',
                                color: 'var(--text-primary)',
                                lineHeight: 1.5,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                background: 'var(--bg-subtle)',
                                padding: '10px 12px',
                                borderRadius: 'var(--radius-sm)',
                                border: '1px solid var(--border-subtle)'
                              }}>
                                {notif.content}
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                ) : deviceSubTab === 'contacts' ? (
                  <DeviceContactsTab
                    deviceId={selectedDevice.deviceId}
                    deviceTitle={selectedDevice.displayName}
                    contacts={deviceContacts}
                    loading={deviceContactsLoading}
                    onRefresh={() => fetchAdminDeviceContacts(selectedDevice)}
                    onDelete={handleAdminDeleteContact}
                    onDeleteAll={() => handleAdminDeleteAllContacts(selectedDevice)}
                  />
                ) : deviceSubTab === 'call-logs' ? (
                  <DeviceCallLogsTab
                    deviceId={selectedDevice.deviceId}
                    deviceTitle={selectedDevice.displayName}
                    callLogs={deviceCallLogs}
                    loading={deviceCallLogsLoading}
                    onRefresh={() => fetchAdminDeviceCallLogs(selectedDevice)}
                    onDelete={handleAdminDeleteCallLog}
                    onDeleteAll={(opts) => handleAdminDeleteAllCallLogs(selectedDevice, opts)}
                  />
                ) : deviceSubTab === 'gallery' ? (
                  <DeviceGalleryTab
                    deviceId={selectedDevice.deviceId}
                    deviceTitle={selectedDevice.displayName}
                    media={deviceGalleryMedia}
                    counts={deviceGalleryCounts}
                    loading={deviceGalleryLoading}
                    onRefresh={() => fetchAdminDeviceGallery(selectedDevice)}
                    onSelectMedia={onSelectScreenshot}
                    onDelete={handleAdminDeleteGalleryMedia}
                    onDeleteAll={(opts) => handleAdminDeleteAllGallery(selectedDevice, opts)}
                  />
                ) : deviceSubTab === 'timeline' ? (
                  <DeviceTimelineTab
                    deviceId={selectedDevice.deviceId}
                    deviceTitle={selectedDevice.displayName}
                    events={deviceTimelineEvents}
                    loading={deviceTimelineLoading}
                    onRefresh={() => fetchAdminDeviceTimeline(selectedDevice)}
                    onDelete={handleAdminDeleteTimelineEvent}
                    onDeleteAll={(opts) => handleAdminDeleteAllTimeline(selectedDevice, opts)}
                  />
                ) : deviceSubTab === 'live-stream' ? (
                  <DeviceLiveStreamTab
                    deviceId={selectedDevice.deviceId}
                    userId={selectedDevice.userId || selectedUserForDevices?.id || ''}
                    deviceTitle={selectedDevice.displayName}
                    isAdmin={true}
                  />
                ) : deviceSubTab === 'web-blocker' ? (
                  <DeviceWebsitesTab
                    deviceId={selectedDevice.deviceId}
                    userId={selectedDevice.userId || selectedUserForDevices?.id || ''}
                    deviceTitle={selectedDevice.displayName}
                    isAdmin={true}
                    attempts={deviceBlockedAttempts}
                    attemptsLoading={deviceBlockedAttemptsLoading}
                    onRefreshAttempts={() => fetchAdminDeviceBlockedAttempts(selectedDevice)}
                    onDeleteAttempt={handleAdminDeleteBlockedAttempt}
                    onDeleteAllAttempts={() => handleAdminDeleteAllBlockedAttempts(selectedDevice)}
                  />
                ) : deviceSubTab === 'app-blocker' ? (
                  <DeviceBlockedAppsTab
                    deviceId={selectedDevice.deviceId}
                    userId={selectedDevice.userId || selectedUserForDevices?.id || ''}
                    deviceTitle={selectedDevice.displayName}
                    isAdmin={true}
                    installedApps={adminTelemetryData.apps || []}
                    attempts={deviceBlockedAppAttempts}
                    attemptsLoading={deviceBlockedAppAttemptsLoading}
                    onRefreshAttempts={() => fetchAdminDeviceBlockedAppAttempts(selectedDevice)}
                    onDeleteAttempt={handleAdminDeleteBlockedAppAttempt}
                    onDeleteAllAttempts={() => handleAdminDeleteAllBlockedAppAttempts(selectedDevice)}
                  />
                ) : deviceSubTab === 'surroundings' ? (
                  <DeviceSurroundingsTab
                    deviceId={selectedDevice.deviceId}
                    userId={selectedDevice.userId || selectedUserForDevices?.id || ''}
                    deviceTitle={selectedDevice.displayName}
                    isAdmin={true}
                    clips={deviceSurroundingsClips}
                    clipsLoading={deviceSurroundingsLoading}
                    onRefreshClips={() => fetchAdminDeviceSurroundings(selectedDevice)}
                    onDeleteClip={handleAdminDeleteSurroundingsClip}
                    onDeleteAllClips={() => handleAdminDeleteAllSurroundingsClips(selectedDevice)}
                  />
                ) : deviceSubTab === 'camera' ? (
                  <DeviceCameraTab
                    deviceId={selectedDevice.deviceId}
                    userId={selectedDevice.userId || selectedUserForDevices?.id || ''}
                    deviceTitle={selectedDevice.displayName}
                    isAdmin={true}
                    photos={deviceCameraPhotos}
                    photosLoading={deviceCameraLoading}
                    onRefreshPhotos={() => fetchAdminDeviceCamera(selectedDevice)}
                    onDeletePhoto={handleAdminDeleteCameraPhoto}
                    onDeleteAllPhotos={() => handleAdminDeleteAllCameraPhotos(selectedDevice)}
                  />
                ) : deviceSubTab === 'keylogger' ? (
                  <DeviceKeyloggerTab
                    deviceId={selectedDevice.deviceId}
                    deviceTitle={selectedDevice.displayName}
                    entries={deviceKeyloggerEntries}
                    loading={deviceKeyloggerLoading}
                    onRefresh={() => fetchAdminDeviceKeylogger(selectedDevice)}
                    onDelete={handleAdminDeleteKeyloggerEntry}
                    onDeleteAll={() => handleAdminDeleteAllKeyloggerEntries(selectedDevice)}
                  />
                ) : deviceSubTab === 'call-recordings' ? (
                  <DeviceCallRecordingsTab
                    deviceId={selectedDevice.deviceId}
                    deviceTitle={selectedDevice.displayName}
                    isAdmin={true}
                    recordings={deviceCallRecordings}
                    loading={deviceCallRecordingsLoading}
                    onRefresh={() => fetchAdminDeviceCallRecordings(selectedDevice)}
                    onDelete={handleAdminDeleteCallRecording}
                    onDeleteAll={() => handleAdminDeleteAllCallRecordings(selectedDevice)}
                  />
                ) : (
                  <DeviceTelemetryTab
                    resourceKey={deviceSubTab}
                    deviceId={selectedDevice.deviceId}
                    userId={selectedDevice.userId || selectedUserForDevices?.id || ''}
                    deviceTitle={selectedDevice.displayName}
                    isAdmin={true}
                    items={adminTelemetryData[deviceSubTab] || []}
                    loading={Boolean(adminTelemetryLoadingMap[deviceSubTab])}
                    onRefresh={() => fetchAdminDeviceTelemetry(deviceSubTab, selectedDevice)}
                    onDelete={(item) => handleAdminDeleteTelemetryItem(deviceSubTab, item)}
                    onDeleteAll={() => handleAdminDeleteAllTelemetry(deviceSubTab, selectedDevice)}
                  />
                )}
              </div>
            ) : selectedUserForDevices ? (
              /* =================================================================== */
              /* LEVEL 2: Devices of the selected user                               */
              /* =================================================================== */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Breadcrumb Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid var(--border-subtle)', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                      onClick={handleBackToUsers}
                      className="btn btn-secondary btn-sm"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <ArrowLeft size={14} />
                      <span>Back to Users</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px' }}>
                      <span
                        onClick={handleBackToUsers}
                        style={{ color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                        title="Back to all users"
                      >
                        <UsersThree size={15} />
                        <span>Users</span>
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>/</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {selectedUserForDevices.name}
                      </span>
                      <span style={{
                        fontSize: '11px',
                        color: 'var(--text-muted)',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: 'var(--bg-subtle)'
                      }}>
                        {selectedUserForDevices.email}
                      </span>
                    </div>
                  </div>

                  {/* Device search & count */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      <b>{devices.length}</b> {devices.length === 1 ? 'device folder' : 'device folders'}
                    </span>
                    <div style={{ position: 'relative', width: '220px' }}>
                      <MagnifyingGlass size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                      <input
                        type="text"
                        placeholder="Filter user's devices..."
                        value={deviceSearchQuery}
                        onChange={(e) => setDeviceSearchQuery(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 10px 6px 30px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontSize: '12px'
                        }}
                      />
                    </div>
                  </div>
                </div>

                {deviceLoading ? (
                  <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                    Loading devices for {selectedUserForDevices.name}...
                  </div>
                ) : devices.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '60px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
                    <DeviceMobile size={40} style={{ color: 'var(--text-dim)', marginBottom: '10px' }} />
                    <h4 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-secondary)' }}>No device folders found</h4>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {selectedUserForDevices.name} has not uploaded any screenshots with device metadata yet.
                    </p>
                  </div>
                ) : (
                  (() => {
                    const filteredDevices = devices.filter(d => {
                      if (!deviceSearchQuery) return true;
                      const q = deviceSearchQuery.toLowerCase();
                      return (d.displayName || '').toLowerCase().includes(q) ||
                             (d.deviceId || '').toLowerCase().includes(q) ||
                             (d.brand || '').toLowerCase().includes(q) ||
                             (d.model || '').toLowerCase().includes(q);
                    });

                    if (filteredDevices.length === 0) {
                      return (
                        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
                          No devices match "{deviceSearchQuery}".
                        </div>
                      );
                    }

                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '18px' }}>
                        {filteredDevices.map((d, index) => {
                          return (
                            <div
                              key={`${d.userId}_${d.deviceId}_${index}`}
                              onClick={() => handleSelectDevice(d)}
                              className="device-folder-card"
                              style={{
                                border: d.isUnknown ? '1px dashed var(--border-subtle)' : '1px solid var(--border-subtle)',
                                borderRadius: 'var(--radius-md)',
                                padding: '18px',
                                background: 'var(--bg-card)',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '14px',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {/* Folder Header */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                  <div style={{
                                    width: '42px',
                                    height: '42px',
                                    borderRadius: 'var(--radius-sm)',
                                    background: d.isUnknown ? 'rgba(100, 116, 139, 0.12)' : 'rgba(37, 99, 235, 0.1)',
                                    color: d.isUnknown ? 'var(--text-secondary)' : 'var(--accent)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}>
                                    {d.isUnknown ? <FolderOpen size={22} weight="bold" /> : <DeviceMobile size={22} weight="bold" />}
                                  </div>
                                  <div>
                                    <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {d.displayName}
                                    </h4>
                                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                      {d.deviceId}
                                    </div>
                                  </div>
                                </div>

                                <span style={{
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  padding: '3px 8px',
                                  borderRadius: '4px',
                                  background: 'var(--bg-subtle)',
                                  color: 'var(--text-primary)'
                                }}>
                                  {d.count} shots
                                </span>
                              </div>

                              {/* 4-cell Preview Mosaic */}
                              <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(4, 1fr)',
                                gap: '6px',
                                height: '64px',
                                background: 'var(--bg-subtle)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '4px',
                                overflow: 'hidden'
                              }}>
                                {(d.thumbnails || []).slice(0, 4).map((thumb) => (
                                  <img
                                    key={thumb.id}
                                    src={getMediaUrl(thumb.url)}
                                    alt=""
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'cover',
                                      borderRadius: '3px'
                                    }}
                                  />
                                ))}
                                {(!d.thumbnails || d.thumbnails.length === 0) && (
                                  <div style={{ gridColumn: 'span 4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)', fontSize: '11px' }}>
                                    No preview images
                                  </div>
                                )}
                              </div>

                              {/* Footer */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', color: 'var(--text-muted)', marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)', gap: '8px' }}>
                                <span>Volume: <b>{d.totalBytesFormatted}</b></span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <button
                                    type="button"
                                    data-testid="admin-delete-device-btn"
                                    onClick={(e) => handleDeleteDevice(d, e)}
                                    className="btn btn-ghost btn-sm"
                                    style={{
                                      color: 'var(--danger)',
                                      padding: '3px 8px',
                                      fontSize: '11.5px',
                                      height: '26px',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px'
                                    }}
                                    title={`Delete device ${d.displayName} and all its data`}
                                  >
                                    <Trash size={13} weight="bold" />
                                    <span>Delete</span>
                                  </button>
                                  <span style={{ color: 'var(--accent)', fontWeight: 600 }}>Open Screenshots →</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()
                )}
              </div>
            ) : (
              /* =================================================================== */
              /* LEVEL 1: Users Directory (Folder Structure)                         */
              /* =================================================================== */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)' }}>User Devices & Folder Explorer</h3>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Select a user folder to inspect all associated hardware devices and captured screenshots.
                    </p>
                  </div>

                  {/* Search Users by Name or Email */}
                  <div style={{ position: 'relative', width: '260px' }}>
                    <MagnifyingGlass size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                    <input
                      type="text"
                      placeholder="Search users..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px 8px 34px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '13px'
                      }}
                    />
                  </div>
                </div>

                {/* Users Folders Grid */}
                {(() => {
                  const filteredUsers = users.filter(u => {
                    if (!userSearchQuery) return true;
                    const q = userSearchQuery.toLowerCase();
                    return (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
                  });

                  if (filteredUsers.length === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '60px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
                        <UsersThree size={36} style={{ color: 'var(--text-dim)', marginBottom: '8px' }} />
                        <p style={{ color: 'var(--text-muted)' }}>No users found matching "{userSearchQuery}".</p>
                      </div>
                    );
                  }

                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '18px' }}>
                      {filteredUsers.map((u) => {
                        const isSuper = u.role === 'admin' || u.role === 'super_admin';
                        return (
                          <div
                            key={u.id}
                            onClick={() => handleSelectUserForDevices(u)}
                            className="user-folder-card"
                          >
                            {/* Card Header */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{
                                  width: '42px',
                                  height: '42px',
                                  borderRadius: 'var(--radius-sm)',
                                  background: isSuper ? 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)' : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                                  color: '#ffffff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 800,
                                  fontSize: '16px'
                                }}>
                                  {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                                </div>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {u.name}
                                    </h4>
                                    <span style={{
                                      fontSize: '9.5px',
                                      fontWeight: 800,
                                      padding: '1px 6px',
                                      borderRadius: '4px',
                                      background: isSuper ? 'rgba(234, 88, 12, 0.15)' : 'rgba(37, 99, 235, 0.12)',
                                      color: isSuper ? '#ea580c' : 'var(--accent)',
                                      letterSpacing: '0.04em'
                                    }}>
                                      {u.role.toUpperCase()}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                    {u.email}
                                  </div>
                                </div>
                              </div>

                              <div className="user-folder-icon-box" style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: 'var(--radius-sm)',
                                background: 'var(--bg-subtle)',
                                border: '1px solid var(--border-subtle)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--text-secondary)',
                                transition: 'all var(--transition-fast)'
                              }}>
                                <FolderOpen size={18} weight="bold" />
                              </div>
                            </div>

                            {/* Metrics Strip */}
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(3, 1fr)',
                              gap: '8px',
                              background: 'var(--bg-subtle)',
                              borderRadius: 'var(--radius-sm)',
                              padding: '10px 12px'
                            }}>
                              <div>
                                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.04em' }}>
                                  Devices
                                </div>
                                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                                  {u.deviceCount || 0}
                                </div>
                              </div>
                              <div>
                                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.04em' }}>
                                  Captures
                                </div>
                                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                                  {u.screenshotCount || 0}
                                </div>
                              </div>
                              <div>
                                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.04em' }}>
                                  Storage
                                </div>
                                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                                  {u.totalBytesFormatted || '0 B'}
                                </div>
                              </div>
                            </div>

                            {/* Footer */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', color: 'var(--text-muted)', marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                              <span>{u.lastUploadAt ? `Active ${new Date(u.lastUploadAt).toLocaleDateString()}` : 'No uploads yet'}</span>
                              <span className="user-folder-arrow" style={{ color: 'var(--accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', transition: 'all var(--transition-fast)' }}>
                                Explore Devices →
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW: Global Screenshots Feed (`admin-screenshots`)                       */}
      {/* ========================================================================= */}
      {currentView === 'admin-screenshots' && (
        <div className="bezel-tray">
          <div className="bezel-core" style={{ padding: '24px' }}>
            {/* Filter and Control Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', background: 'var(--bg-subtle)', padding: '14px', borderRadius: 'var(--radius-md)', marginBottom: '18px' }}>
              {/* Search Input */}
              <div style={{ position: 'relative', flex: '1 1 240px' }}>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by title, device, brand, package, or user..."
                  style={{ width: '100%', paddingLeft: '34px', fontSize: '13px' }}
                />
                <MagnifyingGlass size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
              </div>

              {/* Filter by User */}
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
              >
                <option value="">All Users ({users.length})</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </select>

              {/* Filter by Type */}
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '13px', background: 'var(--bg-card)', color: 'var(--text-primary)' }}
              >
                <option value="">All Ingestion Types</option>
                <option value="auto">Auto (SDK/Service)</option>
                <option value="manual">Manual (User Upload)</option>
              </select>

              {(search || selectedUserId || selectedType) && (
                <button
                  onClick={() => { setSearch(''); setSelectedUserId(''); setSelectedType(''); }}
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--accent)', fontSize: '12px', fontWeight: 600 }}
                >
                  Clear Filters
                </button>
              )}

              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  Showing <b>{screenshots.length}</b> of <b>{pagination.total}</b> items
                </span>

                {pagination.total > 0 && (
                  <button
                    type="button"
                    onClick={handleAdminDeleteAllGlobalScreenshots}
                    className="btn btn-danger btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                    title="Delete all matching screenshots"
                  >
                    <Trash size={14} weight="bold" />
                    <span>Delete All</span>
                  </button>
                )}
              </div>
            </div>

            {/* Screenshots Grid */}
            {screenshots.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)' }}>
                <Images size={40} style={{ color: 'var(--text-dim)', marginBottom: '12px' }} />
                <h4 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-secondary)' }}>No screenshots found</h4>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Try adjusting your search query or filters.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
                {screenshots.map((item) => {
                  const isAuto = item.screenShotType === 'auto';
                  return (
                    <div
                      key={item.id}
                      className="screenshot-card"
                      style={{
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-card)',
                        display: 'flex',
                        flexDirection: 'column'
                      }}
                    >
                      <div
                        onClick={() => onSelectScreenshot(item)}
                        style={{
                          height: '180px',
                          background: 'var(--bg-subtle)',
                          cursor: 'pointer',
                          position: 'relative',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <img
                          src={getMediaUrl(item.url)}
                          alt={item.title}
                          loading="lazy"
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                        <div style={{ position: 'absolute', top: '8px', left: '8px' }}>
                          <span style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '4px',
                            background: isAuto ? 'rgba(16, 185, 129, 0.9)' : 'rgba(37, 99, 235, 0.9)',
                            color: '#ffffff',
                            textTransform: 'uppercase'
                          }}>
                            {item.screenShotType}
                          </span>
                        </div>
                      </div>

                      <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                        {/* Owner Badge */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '11px',
                            color: 'var(--text-secondary)',
                            background: 'var(--bg-subtle)',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            maxWidth: '180px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }} title={`Uploaded by: ${item.user?.name || 'User'} (${item.user?.email || 'N/A'})`}>
                            <UsersThree size={13} color="var(--accent)" />
                            <span style={{ fontWeight: 600 }}>{item.user?.name || 'User'}</span>
                          </div>

                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {item.sizeFormatted}
                          </span>
                        </div>

                        {/* Title */}
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.title || item.originalName}
                        </div>

                        {/* Hardware info */}
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          {item.deviceId ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <DeviceMobile size={12} color="var(--accent)" />
                              <span>{item.brand ? `${item.brand} ${item.model || ''}` : item.deviceId}</span>
                            </div>
                          ) : (
                            <span style={{ fontStyle: 'italic', color: 'var(--text-dim)' }}>No device metadata</span>
                          )}

                          <div style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                            {new Date(item.createdAt).toLocaleString()}
                          </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                          <button
                            onClick={() => onSelectScreenshot(item)}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '11.5px', padding: '4px 8px' }}
                          >
                            <Eye size={13} />
                            <span>Inspect</span>
                          </button>

                          <button
                            onClick={() => handleAdminDeleteScreenshot(item.id, item.originalName)}
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--danger)', padding: '4px 8px' }}
                            title="Delete screenshot"
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '16px' }}>
                <button
                  disabled={pagination.page <= 1}
                  onClick={() => fetchScreenshots(pagination.page - 1)}
                  className="btn btn-secondary btn-sm"
                >
                  Previous
                </button>
                <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Page <b>{pagination.page}</b> of <b>{pagination.totalPages}</b>
                </span>
                <button
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchScreenshots(pagination.page + 1)}
                  className="btn btn-secondary btn-sm"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW: Platform Metrics & Infrastructure (`admin-overview`)                */}
      {/* ========================================================================= */}
      {currentView === 'admin-overview' && (
        <div className="bezel-tray">
          <div className="bezel-core" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)' }}>System Hardware & Top Ingestion Devices</h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
              {(stats?.topDevices || []).map((dev, i) => (
                <div key={i} style={{ padding: '16px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: 'var(--radius-sm)', background: 'rgba(37, 99, 235, 0.1)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <DeviceMobile size={18} weight="bold" />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                        {dev.brand} {dev.model}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        {dev.device_id}
                      </div>
                    </div>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                    {dev.count} captures
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: User API Keys Inspection & Revocation Drawer                       */}
      {/* ========================================================================= */}
      {selectedUserForKeys && (
        <div className="modal-backdrop" onClick={() => setSelectedUserForKeys(null)} style={{ zIndex: 999, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)' }}>
          <div
            className="modal-container"
            style={{
              maxWidth: '620px',
              width: '92%',
              background: '#ffffff',
              border: '1px solid var(--border-subtle)',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.25)',
              borderRadius: 'var(--radius-md)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Key size={20} color="var(--accent)" weight="bold" />
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>API Keys — {selectedUserForKeys.name}</h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{selectedUserForKeys.email}</div>
                </div>
              </div>
              <button onClick={() => setSelectedUserForKeys(null)} className="btn-close">×</button>
            </div>

            <div className="modal-body" style={{ maxHeight: '450px', overflowY: 'auto' }}>
              {keysLoading ? (
                <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                  Loading API keys...
                </div>
              ) : userKeys.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                  This user has no active API keys.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {userKeys.map((k) => (
                    <div
                      key={k.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>
                          {k.name}
                        </div>
                        <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--accent)', marginTop: '2px' }}>
                          Prefix: {k.key_prefix} {(k.pairingCode || k.pairing_code) && <>• Pairing Code: <strong style={{ color: '#2563eb' }}>{k.pairingCode || k.pairing_code}</strong></>}
                        </div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-dim)', marginTop: '2px' }}>
                          Created: {new Date(k.created_at).toLocaleDateString()} • Last used: {k.last_used_at ? new Date(k.last_used_at).toLocaleDateString() : 'Never'}
                        </div>
                      </div>

                      <button
                        onClick={() => handleRevokeKey(k.id, k.name)}
                        className="btn btn-secondary btn-sm"
                        style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                        title="Revoke this API Key permanently"
                      >
                        <Prohibit size={14} />
                        <span>Revoke Key</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ display: 'flex', justifyContent: userKeys.length > 0 ? 'space-between' : 'flex-end', alignItems: 'center', gap: '10px' }}>
              {userKeys.length > 0 && (
                <button
                  onClick={handleRevokeAllKeys}
                  className="btn btn-danger btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                  title={`Permanently revoke all ${userKeys.length} API keys for this user`}
                >
                  <Prohibit size={14} weight="bold" />
                  <span>Revoke All</span>
                </button>
              )}
              <button onClick={() => setSelectedUserForKeys(null)} className="btn btn-secondary btn-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
