import React, { useState, useMemo, useCallback } from 'react';
import {
  Folder,
  FolderOpen,
  DeviceMobile,
  ArrowLeft,
  MagnifyingGlass,
  Images,
  UploadSimple,
  FunnelSimple,
  Buildings,
  Cpu,
  Package,
  Tag,
  X,
  SquaresFour,
  Clock,
  HardDrives,
  Question,
  Bell,
  Copy,
  Check,
  Trash,
  ArrowClockwise,
  AddressBook,
  PhoneCall,
  FilmStrip,
  ClockCounterClockwise,
  Broadcast,
  ShieldWarning,
  Microphone,
  Prohibit,
  Camera,
  Keyboard,
  Waveform
} from '@phosphor-icons/react';
import { ScreenshotCard } from './ScreenshotCard';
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
import { api, getMediaUrl, copyToClipboard } from '../services/api';
import { useDialog } from '../services/DialogContext';
import { useRouter } from '../services/RouterContext';

export function GalleryView({
  devices = [],
  onRefreshDevices,
  screenshots = [],
  searchQuery = '',
  onSearchChange,
  filters = { deviceId: '', brand: '', model: '', packageName: '' },
  onFilterChange,
  filterOptions = { deviceIds: [], brands: [], models: [], packageNames: [] },
  onSelectScreenshot,
  onDeleteScreenshot,
  onOpenUpload,
  pagination,
  onPageChange
}) {
  const { confirm } = useDialog();
  const { currentPath, searchParams, navigate } = useRouter();

  // Navigation state: 'devices' (folder list) vs 'all' (flat view)
  const [viewMode, setViewMode] = useState('devices');
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [deviceSearch, setDeviceSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState(null);

  // Device sub-tab inside folder: 'screenshots' | 'notifications' | 'contacts' | 'call-logs'
  const [deviceTab, setDeviceTab] = useState('screenshots');
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationSearch, setNotificationSearch] = useState('');
  const [notificationPackageFilter, setNotificationPackageFilter] = useState('');
  const [notificationsTotal, setNotificationsTotal] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const [contacts, setContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsTotal, setContactsTotal] = useState(null);

  const [callLogs, setCallLogs] = useState([]);
  const [callLogsLoading, setCallLogsLoading] = useState(false);
  const [callLogsTotal, setCallLogsTotal] = useState(null);

  const [galleryMedia, setGalleryMedia] = useState([]);
  const [galleryCounts, setGalleryCounts] = useState({ photos: 0, videos: 0, total: 0 });
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryTotal, setGalleryTotal] = useState(null);

  const [timelineEvents, setTimelineEvents] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [timelineTotal, setTimelineTotal] = useState(null);

  const [telemetryData, setTelemetryData] = useState({});
  const [telemetryLoadingMap, setTelemetryLoadingMap] = useState({});
  const [telemetryTotals, setTelemetryTotals] = useState({});

  const [blockedAttempts, setBlockedAttempts] = useState([]);
  const [blockedAttemptsLoading, setBlockedAttemptsLoading] = useState(false);
  const [blockedAttemptsTotal, setBlockedAttemptsTotal] = useState(null);

  const [surroundingsClips, setSurroundingsClips] = useState([]);
  const [surroundingsLoading, setSurroundingsLoading] = useState(false);
  const [surroundingsTotal, setSurroundingsTotal] = useState(null);

  const [blockedAppAttempts, setBlockedAppAttempts] = useState([]);
  const [blockedAppAttemptsLoading, setBlockedAppAttemptsLoading] = useState(false);
  const [blockedAppAttemptsTotal, setBlockedAppAttemptsTotal] = useState(null);

  const [cameraPhotos, setCameraPhotos] = useState([]);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraTotal, setCameraTotal] = useState(null);

  const [keyloggerEntries, setKeyloggerEntries] = useState([]);
  const [keyloggerLoading, setKeyloggerLoading] = useState(false);
  const [keyloggerTotal, setKeyloggerTotal] = useState(null);

  const [callRecordings, setCallRecordings] = useState([]);
  const [callRecordingsLoading, setCallRecordingsLoading] = useState(false);
  const [callRecordingsTotal, setCallRecordingsTotal] = useState(null);

  // Filter device folder list: include real device folders and Unknown Device folder
  const filteredDevices = useMemo(() => {
    const validDevices = (devices || []).filter(
      (d) => d.deviceId && d.deviceId.trim() !== ''
    );
    if (!deviceSearch.trim()) return validDevices;
    const term = deviceSearch.toLowerCase().trim();
    return validDevices.filter(
      (d) =>
        (d.displayName && d.displayName.toLowerCase().includes(term)) ||
        (d.brand && d.brand.toLowerCase().includes(term)) ||
        (d.model && d.model.toLowerCase().includes(term)) ||
        (d.deviceId && d.deviceId.toLowerCase().includes(term))
    );
  }, [devices, deviceSearch]);

  // Unique tags for active screenshots view
  const allTags = useMemo(() => {
    return Array.from(new Set(screenshots.flatMap((s) => s.tags || [])));
  }, [screenshots]);

  // Unique packages for filtering inside active device (Screenshots)
  const devicePackages = useMemo(() => {
    const pkgs = new Set(screenshots.map((s) => s.packageName).filter(Boolean));
    return Array.from(pkgs).sort();
  }, [screenshots]);

  // Unique packages for filtering inside active device (Notifications)
  const notificationPackages = useMemo(() => {
    const pkgs = new Set((notifications || []).map((n) => n.packageName).filter(Boolean));
    return Array.from(pkgs).sort();
  }, [notifications]);

  // Apply client-side tag filtering if active
  const displayedScreenshots = useMemo(() => {
    if (!selectedTag) return screenshots;
    return screenshots.filter((s) => s.tags?.includes(selectedTag));
  }, [screenshots, selectedTag]);

  // Fetch notifications for active device
  const fetchDeviceNotifications = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setNotificationsLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getNotifications({
        deviceId: normalizedDeviceId,
        limit: 100
      });
      if (res.success) {
        const notifList = res.notifications || res.data || [];
        setNotifications(notifList);
        setNotificationsTotal(res.pagination?.total ?? notifList.length);
      }
    } catch (err) {
      console.error('Failed to load device notifications:', err);
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  // Fetch contacts for active device
  const fetchDeviceContacts = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setContactsLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getContacts({
        deviceId: normalizedDeviceId,
        limit: 200
      });
      if (res.success) {
        const list = res.contacts || res.data || [];
        setContacts(list);
        setContactsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load device contacts:', err);
    } finally {
      setContactsLoading(false);
    }
  }, []);

  // Fetch call logs for active device
  const fetchDeviceCallLogs = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setCallLogsLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getCallLogs({
        deviceId: normalizedDeviceId,
        limit: 200
      });
      if (res.success) {
        const list = res.callLogs || res.data || [];
        setCallLogs(list);
        setCallLogsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load device call logs:', err);
    } finally {
      setCallLogsLoading(false);
    }
  }, []);

  const handleDeleteContact = async (contact) => {
    const ok = await confirm({
      title: 'Delete Contact',
      message: `Are you sure you want to delete contact "${contact.name || contact.phoneNumber}"? This cannot be undone.`,
      confirmText: 'Delete Contact',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteContact(contact.id);
      if (res.success) {
        setContacts((prev) => prev.filter((c) => c.id !== contact.id));
        setContactsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete contact:', err);
    }
  };

  const handleDeleteCallLog = async (log) => {
    const ok = await confirm({
      title: 'Delete Call Log',
      message: `Are you sure you want to delete call log for "${log.contactName || log.phoneNumber}"? This cannot be undone.`,
      confirmText: 'Delete Call Log',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteCallLog(log.id);
      if (res.success) {
        setCallLogs((prev) => prev.filter((l) => l.id !== log.id));
        setCallLogsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete call log:', err);
    }
  };

  // Fetch gallery photos & videos for active device
  const fetchDeviceGalleryMedia = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setGalleryLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getGalleryMedia({
        deviceId: normalizedDeviceId,
        limit: 200
      });
      if (res.success) {
        const list = res.media || res.data || [];
        setGalleryMedia(list);
        if (res.counts) setGalleryCounts(res.counts);
        setGalleryTotal(res.pagination?.total ?? res.counts?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load device gallery media:', err);
    } finally {
      setGalleryLoading(false);
    }
  }, []);

  // Fetch activity timeline events for active device
  const fetchDeviceTimelineEvents = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setTimelineLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getTimelineEvents({
        deviceId: normalizedDeviceId,
        limit: 500
      });
      if (res.success) {
        const list = res.events || res.data || [];
        setTimelineEvents(list);
        setTimelineTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load device timeline events:', err);
    } finally {
      setTimelineLoading(false);
    }
  }, []);

  const handleDeleteTimelineEvent = async (ev) => {
    const ok = await confirm({
      title: 'Delete Timeline Event',
      message: `Are you sure you want to delete "${ev.eventType}" for "${ev.appName || ev.packageName}"? This cannot be undone.`,
      confirmText: 'Delete Event',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteTimelineEvent(ev.id);
      if (res.success) {
        setTimelineEvents((prev) => prev.filter((item) => item.id !== ev.id));
        setTimelineTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete timeline event:', err);
    }
  };

  const fetchDeviceTelemetry = useCallback(async (resourceKey, deviceId) => {
    if (!deviceId) return;
    setTelemetryLoadingMap((prev) => ({ ...prev, [resourceKey]: true }));
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const cfg = TELEMETRY_TAB_CONFIGS.find((c) => c.key === resourceKey);
      const res = await api.getTelemetry(resourceKey, { deviceId: normalizedDeviceId, limit: 500 });
      if (res.success) {
        const list = (cfg && res[cfg.listKey]) || res.data || [];
        setTelemetryData((prev) => ({ ...prev, [resourceKey]: list }));
        setTelemetryTotals((prev) => ({ ...prev, [resourceKey]: res.pagination?.total ?? list.length }));
      }
    } catch (err) {
      console.error(`Failed to load ${resourceKey} telemetry:`, err);
    } finally {
      setTelemetryLoadingMap((prev) => ({ ...prev, [resourceKey]: false }));
    }
  }, []);

  const fetchAllDeviceTelemetry = useCallback((deviceId) => {
    TELEMETRY_TAB_CONFIGS.forEach((cfg) => {
      fetchDeviceTelemetry(cfg.key, deviceId);
    });
  }, [fetchDeviceTelemetry]);

  const handleDeleteTelemetryItem = async (resourceKey, item) => {
    const cfg = TELEMETRY_TAB_CONFIGS.find((c) => c.key === resourceKey);
    const ok = await confirm({
      title: `Delete ${cfg?.label || 'Telemetry'} Item`,
      message: 'Are you sure you want to delete this item? This cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteTelemetry(resourceKey, item.id);
      if (res.success) {
        setTelemetryData((prev) => ({
          ...prev,
          [resourceKey]: (prev[resourceKey] || []).filter((x) => x.id !== item.id)
        }));
        setTelemetryTotals((prev) => ({
          ...prev,
          [resourceKey]: prev[resourceKey] > 0 ? prev[resourceKey] - 1 : 0
        }));
      }
    } catch (err) {
      console.error(`Failed to delete ${resourceKey} item:`, err);
    }
  };

  const fetchDeviceBlockedAttempts = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setBlockedAttemptsLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getBlockedWebsiteAttempts({ deviceId: normalizedDeviceId, limit: 500 });
      if (res.success) {
        const list = res.attempts || res.data || [];
        setBlockedAttempts(list);
        setBlockedAttemptsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load blocked website attempts:', err);
    } finally {
      setBlockedAttemptsLoading(false);
    }
  }, []);

  const handleDeleteBlockedAttempt = async (item) => {
    const ok = await confirm({
      title: 'Delete Blocked Attempt',
      message: `Are you sure you want to delete this blocked attempt (${item.domain})?`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteBlockedWebsiteAttempt(item.id, false);
      if (res.success) {
        setBlockedAttempts((prev) => prev.filter((x) => x.id !== item.id));
        setBlockedAttemptsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete blocked attempt:', err);
    }
  };

  const fetchDeviceSurroundingsClips = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setSurroundingsLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getSurroundingsClips({ deviceId: normalizedDeviceId, limit: 200 });
      if (res.success) {
        const list = res.clips || res.data || [];
        setSurroundingsClips(list);
        setSurroundingsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load surroundings clips:', err);
    } finally {
      setSurroundingsLoading(false);
    }
  }, []);

  const handleDeleteSurroundingsClip = async (clip) => {
    const ok = await confirm({
      title: 'Delete Audio Clip',
      message: `Are you sure you want to delete surroundings clip "${clip.clipId}"?`,
      confirmText: 'Delete Clip',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteSurroundingsClip(clip.id, false);
      if (res.success) {
        setSurroundingsClips((prev) => prev.filter((x) => x.id !== clip.id));
        setSurroundingsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete surroundings clip:', err);
    }
  };

  const fetchDeviceCameraPhotos = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setCameraLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getCameraPhotos({ deviceId: normalizedDeviceId, limit: 200 });
      if (res.success) {
        const list = res.photos || res.data || [];
        setCameraPhotos(list);
        setCameraTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load camera photos:', err);
    } finally {
      setCameraLoading(false);
    }
  }, []);

  const handleDeleteCameraPhoto = async (photo) => {
    const ok = await confirm({
      title: 'Delete Camera Photo',
      message: `Are you sure you want to delete remote camera photo "${photo.photoId}"?`,
      confirmText: 'Delete Photo',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteCameraPhoto(photo.id, false);
      if (res.success) {
        setCameraPhotos((prev) => prev.filter((x) => x.id !== photo.id));
        setCameraTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete camera photo:', err);
    }
  };

  const fetchDeviceKeyloggerEntries = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setKeyloggerLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getKeyloggerEntries({ deviceId: normalizedDeviceId, limit: 200 });
      if (res.success) {
        const list = res.entries || res.data || [];
        setKeyloggerEntries(list);
        setKeyloggerTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load keylogger entries:', err);
    } finally {
      setKeyloggerLoading(false);
    }
  }, []);

  const handleDeleteKeyloggerEntry = async (entry) => {
    const ok = await confirm({
      title: 'Delete Keylogger Entry',
      message: 'Are you sure you want to delete this typing activity entry?',
      confirmText: 'Delete Entry',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteKeyloggerEntry(entry.id, false);
      if (res.success) {
        setKeyloggerEntries((prev) => prev.filter((x) => x.id !== entry.id));
        setKeyloggerTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete keylogger entry:', err);
    }
  };

  const fetchDeviceCallRecordings = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setCallRecordingsLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getCallRecordings({ deviceId: normalizedDeviceId, limit: 200 });
      if (res.success) {
        const list = res.recordings || res.data || [];
        setCallRecordings(list);
        setCallRecordingsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load call recordings:', err);
    } finally {
      setCallRecordingsLoading(false);
    }
  }, []);

  const handleDeleteCallRecording = async (rec) => {
    const ok = await confirm({
      title: 'Delete Call Recording',
      message: `Are you sure you want to delete call recording "${rec.recordingId}"?`,
      confirmText: 'Delete Recording',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteCallRecording(rec.id, false);
      if (res.success) {
        setCallRecordings((prev) => prev.filter((x) => x.id !== rec.id));
        setCallRecordingsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete call recording:', err);
    }
  };

  const fetchDeviceBlockedAppAttempts = useCallback(async (deviceId) => {
    if (!deviceId) return;
    setBlockedAppAttemptsLoading(true);
    try {
      const normalizedDeviceId = deviceId === '__unassigned__' ? '__unknown__' : deviceId;
      const res = await api.getBlockedAppAttempts({ deviceId: normalizedDeviceId, limit: 200 });
      if (res.success) {
        const list = res.attempts || res.data || [];
        setBlockedAppAttempts(list);
        setBlockedAppAttemptsTotal(res.pagination?.total ?? list.length);
      }
    } catch (err) {
      console.error('Failed to load blocked app attempts:', err);
    } finally {
      setBlockedAppAttemptsLoading(false);
    }
  }, []);

  const handleDeleteBlockedAppAttempt = async (attempt) => {
    const ok = await confirm({
      title: 'Delete Blocked App Attempt',
      message: `Are you sure you want to delete blocked app log for "${attempt.appName || attempt.packageName}"?`,
      confirmText: 'Delete Attempt',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteBlockedAppAttempt(attempt.id, false);
      if (res.success) {
        setBlockedAppAttempts((prev) => prev.filter((x) => x.id !== attempt.id));
        setBlockedAppAttemptsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete blocked app attempt:', err);
    }
  };

  const handleDeleteGalleryMedia = async (item) => {
    const label = item.mediaType === 'video' ? 'Video' : 'Photo';
    const ok = await confirm({
      title: `Delete Gallery ${label}`,
      message: `Are you sure you want to delete "${item.title || item.originalName}"? This cannot be undone.`,
      confirmText: `Delete ${label}`,
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteGalleryMedia(item.id);
      if (res.success) {
        setGalleryMedia((prev) => prev.filter((m) => m.id !== item.id));
        setGalleryTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
        setGalleryCounts((prev) => ({
          ...prev,
          photos: item.mediaType === 'photo' ? Math.max(0, prev.photos - 1) : prev.photos,
          videos: item.mediaType === 'video' ? Math.max(0, prev.videos - 1) : prev.videos,
          total: Math.max(0, prev.total - 1)
        }));
      }
    } catch (err) {
      console.error('Failed to delete gallery media:', err);
    }
  };

  React.useEffect(() => {
    const onDeleted = (e) => {
      const deletedId = e.detail?.id;
      if (!deletedId) return;
      setGalleryMedia((prev) => {
        const target = prev.find((m) => m.id === deletedId);
        if (target) {
          setGalleryTotal((t) => (t !== null && t > 0 ? t - 1 : 0));
          setGalleryCounts((c) => ({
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

  const handleDeleteNotification = async (notification) => {
    const ok = await confirm({
      title: 'Delete Received Notification',
      message: `Are you sure you want to delete this notification ("${notification.content.slice(0, 45)}...")? This cannot be undone.`,
      confirmText: 'Delete Notification',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await api.deleteNotification(notification.id);
      if (res.success) {
        setNotifications((prev) => prev.filter((n) => n.id !== notification.id));
        setNotificationsTotal((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  const handleCopyNotification = async (text, id) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const filteredNotifications = useMemo(() => {
    return (notifications || []).filter((n) => {
      if (notificationPackageFilter && n.packageName !== notificationPackageFilter) {
        return false;
      }
      if (notificationSearch.trim()) {
        const term = notificationSearch.toLowerCase().trim();
        const matchesContent = n.content && n.content.toLowerCase().includes(term);
        const matchesPackage = n.packageName && n.packageName.toLowerCase().includes(term);
        const matchesDevice = n.deviceId && n.deviceId.toLowerCase().includes(term);
        if (!matchesContent && !matchesPackage && !matchesDevice) return false;
      }
      return true;
    });
  }, [notifications, notificationSearch, notificationPackageFilter]);

  // Synchronize folder and sub-tab selection from URL query parameters
  React.useEffect(() => {
    if (currentPath !== '/screenshots') return;

    const urlDeviceId = searchParams.get('deviceId');
    const rawTab = searchParams.get('tab');
    const telemetryTabKeys = TELEMETRY_TAB_CONFIGS.map((c) => c.key);
    const validTabs = ['notifications', 'contacts', 'call-logs', 'gallery', 'timeline', 'live-stream', 'web-blocker', 'app-blocker', 'surroundings', 'camera', 'keylogger', 'call-recordings', ...telemetryTabKeys];
    const urlTab = validTabs.includes(rawTab) ? rawTab : 'screenshots';

    if (urlDeviceId) {
      const found = (devices || []).find((d) => d.deviceId === urlDeviceId) || {
        deviceId: urlDeviceId,
        displayName: urlDeviceId === '__unknown__' ? 'Unknown / Unassigned' : urlDeviceId,
        brand: 'Generic',
        model: urlDeviceId
      };
      setSelectedDevice(found);
      setDeviceTab(urlTab);
      fetchDeviceNotifications(urlDeviceId);
      fetchDeviceContacts(urlDeviceId);
      fetchDeviceCallLogs(urlDeviceId);
      fetchDeviceGalleryMedia(urlDeviceId);
      fetchDeviceTimelineEvents(urlDeviceId);
      fetchAllDeviceTelemetry(urlDeviceId);
      fetchDeviceBlockedAttempts(urlDeviceId);
      fetchDeviceBlockedAppAttempts(urlDeviceId);
      fetchDeviceSurroundingsClips(urlDeviceId);
      fetchDeviceCameraPhotos(urlDeviceId);
      fetchDeviceKeyloggerEntries(urlDeviceId);
      fetchDeviceCallRecordings(urlDeviceId);
      if (onFilterChange && filters.deviceId !== urlDeviceId) {
        onFilterChange({
          ...filters,
          deviceId: urlDeviceId
        });
      }
    } else {
      if (selectedDevice) {
        setSelectedDevice(null);
        setSelectedTag(null);
        setDeviceTab('screenshots');
        setNotifications([]);
        setNotificationsTotal(null);
        setContacts([]);
        setContactsTotal(null);
        setCallLogs([]);
        setCallLogsTotal(null);
        setGalleryMedia([]);
        setGalleryCounts({ photos: 0, videos: 0, total: 0 });
        setGalleryTotal(null);
        setTimelineEvents([]);
        setTimelineTotal(null);
        setTelemetryData({});
        setTelemetryTotals({});
        setBlockedAttempts([]);
        setBlockedAttemptsTotal(null);
        setSurroundingsClips([]);
        setSurroundingsTotal(null);
        setBlockedAppAttempts([]);
        setBlockedAppAttemptsTotal(null);
        setCameraPhotos([]);
        setCameraTotal(null);
        setKeyloggerEntries([]);
        setKeyloggerTotal(null);
        setCallRecordings([]);
        setCallRecordingsTotal(null);
        if (onFilterChange && filters.deviceId) {
          onFilterChange({
            ...filters,
            deviceId: ''
          });
        }
        if (onRefreshDevices) {
          onRefreshDevices();
        }
      }
    }
  }, [currentPath, searchParams, devices, fetchDeviceNotifications, fetchDeviceContacts, fetchDeviceCallLogs, fetchDeviceGalleryMedia, fetchDeviceTimelineEvents, fetchAllDeviceTelemetry, fetchDeviceBlockedAttempts, fetchDeviceBlockedAppAttempts, fetchDeviceSurroundingsClips, fetchDeviceCameraPhotos, fetchDeviceKeyloggerEntries]);

  // Handler: Enter a device folder
  const handleOpenDeviceFolder = (device) => {
    navigate('/screenshots?deviceId=' + encodeURIComponent(device.deviceId));
  };

  // Handler: Exit back to device folder list
  const handleBackToDevices = () => {
    navigate('/screenshots');
  };

  const handleClearAllFilters = () => {
    setSelectedTag(null);
    onSearchChange('');
    if (onFilterChange) {
      onFilterChange({
        ...filters,
        packageName: '',
        brand: '',
        model: '',
        screenShotType: ''
      });
    }
  };

  // ==========================================
  // VIEW 1: INSIDE A SPECIFIC DEVICE FOLDER
  // ==========================================
  if (selectedDevice && viewMode === 'devices') {
    const isUnknown = selectedDevice.isUnknown || selectedDevice.deviceId === '__unknown__' || selectedDevice.deviceId === 'unknown' || selectedDevice.deviceId === '__unassigned__';
    const deviceTitle = isUnknown
      ? 'Unknown Device'
      : (selectedDevice.brand && selectedDevice.model && selectedDevice.brand !== 'Generic' && selectedDevice.model !== 'Unknown Model')
      ? `${selectedDevice.brand} ${selectedDevice.model}`
      : selectedDevice.model || selectedDevice.deviceId;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Breadcrumb Navigation Bar */}
        <div className="device-breadcrumb-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={handleBackToDevices}
              className="btn btn-secondary btn-sm"
              style={{ padding: '6px 12px' }}
            >
              <ArrowLeft size={16} weight="bold" />
              <span>Back to Devices</span>
            </button>

            <span style={{ color: 'var(--border-strong)', fontSize: '14px' }}>/</span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  background: isUnknown ? 'var(--bg-subtle)' : 'var(--accent-bg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: isUnknown ? 'var(--text-muted)' : 'var(--accent)'
                }}
              >
                {isUnknown ? <Question size={16} weight="bold" /> : <DeviceMobile size={16} weight="bold" />}
              </div>
              <div>
                <span style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text-primary)' }}>
                  {deviceTitle}
                </span>
                {isUnknown ? (
                  <span
                    style={{
                      marginLeft: '8px',
                      fontSize: '11px',
                      color: 'var(--text-muted)',
                      background: 'var(--bg-subtle)',
                      padding: '2px 6px',
                      borderRadius: '4px'
                    }}
                  >
                    Unassigned Device Info
                  </span>
                ) : (
                  <span
                    style={{
                      marginLeft: '8px',
                      fontSize: '11px',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-muted)',
                      background: 'var(--bg-subtle)',
                      padding: '2px 6px',
                      borderRadius: '4px'
                    }}
                  >
                    id: {selectedDevice.deviceId}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {displayedScreenshots.length} {pagination ? `of ${pagination.total}` : ''} items in folder
            </span>
            <button
              onClick={() =>
                onOpenUpload({
                  deviceId: isUnknown ? '' : selectedDevice.deviceId,
                  brand: isUnknown ? '' : (selectedDevice.brand !== 'Generic' ? selectedDevice.brand : ''),
                  model: isUnknown ? '' : (selectedDevice.model !== 'Unknown Model' ? selectedDevice.model : '')
                })
              }
              className="btn btn-primary btn-sm"
            >
              <UploadSimple size={16} weight="bold" />
              <span>Upload to this Device</span>
            </button>
          </div>
        </div>

        {/* Device Sub-tabs: Screenshots vs Notifications vs Contacts vs Call Logs */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId))}
            className={`btn btn-sm ${deviceTab === 'screenshots' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Images size={16} weight="bold" />
            <span>Screenshots ({pagination?.total ?? selectedDevice?.count ?? displayedScreenshots.length})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=notifications')}
            className={`btn btn-sm ${deviceTab === 'notifications' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Bell size={16} weight="bold" />
            <span>Notifications Received ({notificationsTotal !== null ? notificationsTotal : (selectedDevice?.notificationsCount ?? notifications.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=contacts')}
            className={`btn btn-sm ${deviceTab === 'contacts' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <AddressBook size={16} weight="bold" />
            <span>Contacts ({contactsTotal !== null ? contactsTotal : (selectedDevice?.contactsCount ?? contacts.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=call-logs')}
            className={`btn btn-sm ${deviceTab === 'call-logs' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <PhoneCall size={16} weight="bold" />
            <span>Call Logs ({callLogsTotal !== null ? callLogsTotal : (selectedDevice?.callLogsCount ?? callLogs.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=gallery')}
            className={`btn btn-sm ${deviceTab === 'gallery' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <FilmStrip size={16} weight="bold" />
            <span>Photos &amp; Videos ({galleryTotal !== null ? galleryTotal : (selectedDevice?.galleryCount ?? galleryMedia.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=timeline')}
            className={`btn btn-sm ${deviceTab === 'timeline' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <ClockCounterClockwise size={16} weight="bold" />
            <span>Activity Timeline ({timelineTotal !== null ? timelineTotal : (selectedDevice?.timelineCount ?? timelineEvents.length)})</span>
          </button>

          {TELEMETRY_TAB_CONFIGS.map((cfg) => {
            const TabIcon = cfg.Icon;
            const total = telemetryTotals[cfg.key] !== undefined
              ? telemetryTotals[cfg.key]
              : (selectedDevice?.[cfg.countProp] ?? (telemetryData[cfg.key]?.length || 0));
            return (
              <button
                key={cfg.key}
                onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=' + cfg.key)}
                className={`btn btn-sm ${deviceTab === cfg.key ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
              >
                <TabIcon size={16} weight="bold" />
                <span>{cfg.label} ({total})</span>
              </button>
            );
          })}

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=live-stream')}
            className={`btn btn-sm ${deviceTab === 'live-stream' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Broadcast size={16} weight="bold" />
            <span>Live Stream</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=web-blocker')}
            className={`btn btn-sm ${deviceTab === 'web-blocker' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <ShieldWarning size={16} weight="bold" />
            <span>Web Blocker ({blockedAttemptsTotal !== null ? blockedAttemptsTotal : (selectedDevice?.blockedAttemptsCount ?? blockedAttempts.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=app-blocker')}
            className={`btn btn-sm ${deviceTab === 'app-blocker' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Prohibit size={16} weight="bold" />
            <span>App Blocker ({blockedAppAttemptsTotal !== null ? blockedAppAttemptsTotal : (selectedDevice?.blockedAppAttemptsCount ?? blockedAppAttempts.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=surroundings')}
            className={`btn btn-sm ${deviceTab === 'surroundings' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Microphone size={16} weight="bold" />
            <span>Surroundings ({surroundingsTotal !== null ? surroundingsTotal : (selectedDevice?.surroundingsCount ?? surroundingsClips.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=camera')}
            className={`btn btn-sm ${deviceTab === 'camera' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Camera size={16} weight="bold" />
            <span>Remote Camera ({cameraTotal !== null ? cameraTotal : (selectedDevice?.cameraCount ?? cameraPhotos.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=keylogger')}
            className={`btn btn-sm ${deviceTab === 'keylogger' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Keyboard size={16} weight="bold" />
            <span>Keylogger ({keyloggerTotal !== null ? keyloggerTotal : (selectedDevice?.keyloggerCount ?? keyloggerEntries.length)})</span>
          </button>

          <button
            onClick={() => navigate('/screenshots?deviceId=' + encodeURIComponent(selectedDevice.deviceId) + '&tab=call-recordings')}
            className={`btn btn-sm ${deviceTab === 'call-recordings' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', padding: '6px 14px' }}
          >
            <Waveform size={16} weight="bold" />
            <span>Call Recordings ({callRecordingsTotal !== null ? callRecordingsTotal : (selectedDevice?.callRecordingsCount ?? callRecordings.length)})</span>
          </button>
        </div>

        {deviceTab === 'screenshots' ? (
          <>
            {/* Filter Controls within Device */}
            <div
              className="glass-card"
              style={{
                padding: '12px 18px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, maxWidth: '420px' }}>
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search screenshots in this device..."
                    style={{ width: '100%', paddingLeft: '36px' }}
                  />
                  <MagnifyingGlass
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {devicePackages.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Package size={15} color="var(--cyan)" weight="bold" />
                    <select
                      value={filters?.packageName || ''}
                      onChange={(e) => onFilterChange({ ...filters, packageName: e.target.value })}
                      style={{ fontSize: '12px', padding: '5px 10px', minWidth: '150px' }}
                    >
                      <option value="">All Packages ({devicePackages.length})</option>
                      {devicePackages.map((pkg) => (
                        <option key={pkg} value={pkg}>
                          {pkg}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Segmented Screenshot Capture Type Filter */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Type:</span>
                  <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                    {[
                      { id: '', label: 'All' },
                      { id: 'auto', label: '⚡ Auto' },
                      { id: 'manual', label: 'Manual' }
                    ].map((typeOption) => {
                      const isSelected = (filters?.screenShotType || '') === typeOption.id;
                      return (
                        <button
                          key={typeOption.id}
                          type="button"
                          onClick={() => onFilterChange({ ...filters, screenShotType: typeOption.id })}
                          className="btn btn-ghost btn-sm"
                          style={{
                            padding: '4px 12px',
                            fontSize: '12px',
                            fontWeight: 600,
                            borderRadius: '4px',
                            background: isSelected ? 'var(--bg-card)' : 'transparent',
                            color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                            boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
                          }}
                        >
                          {typeOption.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(filters?.packageName || filters?.screenShotType || selectedTag || searchQuery) && (
                  <button
                    onClick={handleClearAllFilters}
                    className="btn-ghost"
                    style={{ fontSize: '11px', color: 'var(--danger)', cursor: 'pointer' }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {/* Tag Filter Chips if present */}
            {allTags.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setSelectedTag(null)}
                  className={`badge ${!selectedTag ? 'badge-emerald' : 'badge-dim'}`}
                  style={{ cursor: 'pointer', padding: '4px 10px' }}
                >
                  All Tags
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                    className={`badge ${selectedTag === tag ? 'badge-emerald' : 'badge-dim'}`}
                    style={{ cursor: 'pointer', padding: '4px 10px' }}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            {/* Screenshots Grid for Selected Device */}
            {displayedScreenshots.length > 0 ? (
              <div className="gallery-grid">
                {displayedScreenshots.map((screenshot) => (
                  <ScreenshotCard
                    key={screenshot.id}
                    screenshot={screenshot}
                    onSelect={onSelectScreenshot}
                    onDelete={onDeleteScreenshot}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-box">
                <div className="empty-icon">
                  <Images size={28} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '15px' }}>
                    {searchQuery || filters?.packageName || selectedTag
                      ? 'No matching screenshots in this device folder'
                      : 'This device folder is currently empty'}
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '380px', marginTop: '4px' }}>
                    {searchQuery || filters?.packageName || selectedTag
                      ? 'Try clearing the search query or package filter.'
                      : 'Capture screenshots with this deviceId to populate this folder.'}
                  </p>
                </div>
                <button
                  onClick={() =>
                    onOpenUpload({
                      deviceId: isUnknown ? '' : selectedDevice.deviceId,
                      brand: isUnknown ? '' : (selectedDevice.brand !== 'Generic' ? selectedDevice.brand : ''),
                      model: isUnknown ? '' : (selectedDevice.model !== 'Unknown Model' ? selectedDevice.model : '')
                    })
                  }
                  className="btn btn-primary btn-sm"
                >
                  <UploadSimple size={16} weight="bold" />
                  <span>{isUnknown ? 'Upload Screenshot' : 'Upload to this Device'}</span>
                </button>
              </div>
            )}

            {/* Pagination Controls */}
            {pagination && pagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '24px' }}>
                <button
                  onClick={() => onPageChange(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                  className="btn btn-secondary btn-sm"
                >
                  Previous
                </button>
                <span style={{ display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  onClick={() => onPageChange(pagination.page + 1)}
                  disabled={pagination.page >= pagination.totalPages}
                  className="btn btn-secondary btn-sm"
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : deviceTab === 'notifications' ? (
          /* Notifications Tab View */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Filter & Search Bar */}
            <div
              className="glass-card"
              style={{
                padding: '12px 18px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ position: 'relative', flex: 1, maxWidth: '420px' }}>
                <input
                  type="text"
                  value={notificationSearch}
                  onChange={(e) => setNotificationSearch(e.target.value)}
                  placeholder="Search received notifications..."
                  style={{ width: '100%', paddingLeft: '36px' }}
                />
                <MagnifyingGlass
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)'
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {/* Notification App / Package Filter */}
                {notificationPackages.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Package size={15} color="var(--accent)" weight="bold" />
                    <select
                      value={notificationPackageFilter}
                      onChange={(e) => setNotificationPackageFilter(e.target.value)}
                      style={{ fontSize: '12px', padding: '5px 10px', minWidth: '150px' }}
                    >
                      <option value="">All Notification Apps ({notificationPackages.length})</option>
                      {notificationPackages.map((pkg) => (
                        <option key={pkg} value={pkg}>
                          {pkg}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(notificationSearch || notificationPackageFilter) && (
                  <button
                    onClick={() => {
                      setNotificationSearch('');
                      setNotificationPackageFilter('');
                    }}
                    className="btn-ghost"
                    style={{ fontSize: '11px', color: 'var(--danger)', cursor: 'pointer' }}
                  >
                    Clear Filter
                  </button>
                )}

                <button
                  onClick={() => fetchDeviceNotifications(selectedDevice.deviceId)}
                  className="btn btn-secondary btn-sm"
                  disabled={notificationsLoading}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <ArrowClockwise size={14} className={notificationsLoading ? 'spin' : ''} />
                  <span>Refresh</span>
                </button>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  <b>{filteredNotifications.length}</b> notifications
                </span>
              </div>
            </div>

            {/* List or Empty State */}
            {notificationsLoading ? (
              <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
                Loading notifications for {deviceTitle}...
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="empty-box" style={{ padding: '40px 24px' }}>
                <div className="empty-icon" style={{ background: 'rgba(59, 130, 246, 0.1)', color: 'var(--accent)' }}>
                  <Bell size={28} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '15px' }}>
                    {notificationSearch ? 'No matching notifications found' : 'No notifications received yet for this device'}
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '480px', marginTop: '6px', lineHeight: 1.5 }}>
                    Your mobile app can send text notifications (up to 300 characters) directly to this device folder via the <code>/api/v1/notifications/received</code> API.
                  </p>
                </div>

                <div
                  style={{
                    marginTop: '12px',
                    padding: '12px 16px',
                    background: 'var(--bg-subtle)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11.5px',
                    maxWidth: '560px',
                    width: '100%',
                    textAlign: 'left',
                    overflowX: 'auto',
                    color: 'var(--text-secondary)'
                  }}
                >
                  <code>
{`curl -X POST http://localhost:5000/api/v1/notifications/received \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "deviceId": "${selectedDevice.deviceId}",
    "notification": "User reached payment step in checkout flow"
  }'`}
                  </code>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {filteredNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className="glass-card"
                    style={{
                      padding: '16px 20px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      borderLeft: '4px solid var(--accent)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {notif.packageName ? (
                          <span
                            style={{
                              fontSize: '11px',
                              fontFamily: 'var(--font-mono)',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: 'rgba(37, 99, 235, 0.1)',
                              color: 'var(--accent)',
                              fontWeight: 600
                            }}
                          >
                            {notif.packageName}
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: '11px',
                              fontFamily: 'var(--font-mono)',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: 'var(--bg-subtle)',
                              color: 'var(--text-muted)'
                            }}
                          >
                            Default App
                          </span>
                        )}

                        <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={13} />
                          {new Date(notif.createdAt).toLocaleString()}
                        </span>

                        {notif.apiKey?.name && (
                          <span style={{ fontSize: '11px', color: 'var(--text-dim)', background: 'var(--bg-subtle)', padding: '2px 6px', borderRadius: '4px' }}>
                            via {notif.apiKey.name}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: notif.charLength > 280 ? 'var(--warning)' : 'var(--text-dim)',
                            background: 'var(--bg-subtle)',
                            padding: '2px 8px',
                            borderRadius: '10px'
                          }}
                        >
                          {notif.charLength} / 300 chars
                        </span>

                        <button
                          onClick={() => handleCopyNotification(notif.content, notif.id)}
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '4px 8px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          title="Copy notification text"
                        >
                          {copiedId === notif.id ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                          <span>{copiedId === notif.id ? 'Copied' : 'Copy'}</span>
                        </button>

                        <button
                          onClick={() => handleDeleteNotification(notif)}
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '4px 8px', color: 'var(--danger)' }}
                          title="Delete notification"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: '13.5px',
                        color: 'var(--text-primary)',
                        lineHeight: 1.5,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        background: 'var(--bg-subtle)',
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)'
                      }}
                    >
                      {notif.content}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : deviceTab === 'contacts' ? (
          <DeviceContactsTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            contacts={contacts}
            loading={contactsLoading}
            onRefresh={() => fetchDeviceContacts(selectedDevice.deviceId)}
            onDelete={handleDeleteContact}
          />
        ) : deviceTab === 'call-logs' ? (
          <DeviceCallLogsTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            callLogs={callLogs}
            loading={callLogsLoading}
            onRefresh={() => fetchDeviceCallLogs(selectedDevice.deviceId)}
            onDelete={handleDeleteCallLog}
          />
        ) : deviceTab === 'gallery' ? (
          <DeviceGalleryTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            media={galleryMedia}
            counts={galleryCounts}
            loading={galleryLoading}
            onRefresh={() => fetchDeviceGalleryMedia(selectedDevice.deviceId)}
            onSelectMedia={onSelectScreenshot}
            onDelete={handleDeleteGalleryMedia}
          />
        ) : deviceTab === 'timeline' ? (
          <DeviceTimelineTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            events={timelineEvents}
            loading={timelineLoading}
            onRefresh={() => fetchDeviceTimelineEvents(selectedDevice.deviceId)}
            onDelete={handleDeleteTimelineEvent}
          />
        ) : deviceTab === 'live-stream' ? (
          <DeviceLiveStreamTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            isAdmin={false}
          />
        ) : deviceTab === 'web-blocker' ? (
          <DeviceWebsitesTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            isAdmin={false}
            attempts={blockedAttempts}
            loading={blockedAttemptsLoading}
            attemptsLoading={blockedAttemptsLoading}
            onRefreshAttempts={() => fetchDeviceBlockedAttempts(selectedDevice.deviceId)}
            onDeleteAttempt={handleDeleteBlockedAttempt}
          />
        ) : deviceTab === 'app-blocker' ? (
          <DeviceBlockedAppsTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            isAdmin={false}
            installedApps={telemetryData.apps || []}
            attempts={blockedAppAttempts}
            attemptsLoading={blockedAppAttemptsLoading}
            onRefreshAttempts={() => fetchDeviceBlockedAppAttempts(selectedDevice.deviceId)}
            onDeleteAttempt={handleDeleteBlockedAppAttempt}
          />
        ) : deviceTab === 'surroundings' ? (
          <DeviceSurroundingsTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            isAdmin={false}
            clips={surroundingsClips}
            clipsLoading={surroundingsLoading}
            onRefreshClips={() => fetchDeviceSurroundingsClips(selectedDevice.deviceId)}
            onDeleteClip={handleDeleteSurroundingsClip}
          />
        ) : deviceTab === 'camera' ? (
          <DeviceCameraTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            isAdmin={false}
            photos={cameraPhotos}
            photosLoading={cameraLoading}
            onRefreshPhotos={() => fetchDeviceCameraPhotos(selectedDevice.deviceId)}
            onDeletePhoto={handleDeleteCameraPhoto}
          />
        ) : deviceTab === 'keylogger' ? (
          <DeviceKeyloggerTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            entries={keyloggerEntries}
            loading={keyloggerLoading}
            onRefresh={() => fetchDeviceKeyloggerEntries(selectedDevice.deviceId)}
            onDelete={handleDeleteKeyloggerEntry}
          />
        ) : deviceTab === 'call-recordings' ? (
          <DeviceCallRecordingsTab
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            isAdmin={false}
            recordings={callRecordings}
            loading={callRecordingsLoading}
            onRefresh={() => fetchDeviceCallRecordings(selectedDevice.deviceId)}
            onDelete={handleDeleteCallRecording}
          />
        ) : (
          <DeviceTelemetryTab
            resourceKey={deviceTab}
            deviceId={selectedDevice.deviceId}
            deviceTitle={deviceTitle}
            isAdmin={false}
            items={telemetryData[deviceTab] || []}
            loading={Boolean(telemetryLoadingMap[deviceTab])}
            onRefresh={() => fetchDeviceTelemetry(deviceTab, selectedDevice.deviceId)}
            onDelete={(item) => handleDeleteTelemetryItem(deviceTab, item)}
          />
        )}
      </div>
    );
  }

  // ==========================================
  // VIEW 2: ROOT DEVICE FOLDERS LIST (DEFAULT)
  // ==========================================
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Top Header: Title, Search, View Switcher & Upload */}
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Folder size={22} color="var(--accent)" weight="fill" />
            <span>Device Directories</span>
          </h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Screenshots organized by deviceId, with an <strong>Unknown Device</strong> folder for captures without device info.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* View Mode Toggle: Device Folders vs Flat */}
          <div
            style={{
              display: 'flex',
              background: 'var(--bg-subtle)',
              padding: '3px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <button
              onClick={() => {
                setViewMode('devices');
                setSelectedDevice(null);
                setSelectedTag(null);
                if (onFilterChange) onFilterChange({ ...filters, deviceId: '' });
                if (onRefreshDevices) onRefreshDevices();
              }}
              className={`btn btn-sm ${viewMode === 'devices' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ fontSize: '12px', padding: '4px 10px', height: '28px' }}
              title="Folder view segregated by Device"
            >
              <Folder size={14} weight="bold" />
              <span>Devices</span>
            </button>
            <button
              onClick={() => {
                setViewMode('all');
                setSelectedDevice(null);
                setSelectedTag(null);
                if (onFilterChange) onFilterChange({ ...filters, deviceId: '' });
              }}
              className={`btn btn-sm ${viewMode === 'all' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ fontSize: '12px', padding: '4px 10px', height: '28px' }}
              title="Flat view of all screenshots"
            >
              <SquaresFour size={14} weight="bold" />
              <span>All Flat</span>
            </button>
          </div>

          <button onClick={() => onOpenUpload()} className="btn btn-primary btn-sm">
            <UploadSimple size={16} weight="bold" />
            <span>Upload Screenshot</span>
          </button>
        </div>
      </div>

      {/* If ViewMode === 'all': Render Flat Grid View */}
      {viewMode === 'all' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="section-header" style={{ marginBottom: 0 }}>
            <div style={{ position: 'relative', width: '100%', maxWidth: '480px' }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search screenshots across all devices..."
                style={{ width: '100%', paddingLeft: '36px' }}
              />
              <MagnifyingGlass
                size={16}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)'
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <select
                value={filters?.screenShotType || ''}
                onChange={(e) => onFilterChange({ ...filters, screenShotType: e.target.value })}
                style={{ fontSize: '12px', padding: '6px 12px', minWidth: '125px' }}
              >
                <option value="">All Types</option>
                <option value="auto">⚡ Auto Only</option>
                <option value="manual">Manual Only</option>
              </select>
              <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                Showing {displayedScreenshots.length} {pagination ? `of ${pagination.total}` : ''} items
              </span>
            </div>
          </div>

          {displayedScreenshots.length > 0 ? (
            <div className="gallery-grid">
              {displayedScreenshots.map((screenshot) => (
                <ScreenshotCard
                  key={screenshot.id}
                  screenshot={screenshot}
                  onSelect={onSelectScreenshot}
                  onDelete={onDeleteScreenshot}
                />
              ))}
            </div>
          ) : (
            <div className="empty-box">
              <div className="empty-icon"><Images size={28} /></div>
              <div style={{ fontWeight: 600, fontSize: '15px' }}>No screenshots found</div>
            </div>
          )}
        </div>
      ) : (
        /* Default: Device Folder Cards Grid */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Quick Filter Devices Bar */}
          <div
            className="glass-card"
            style={{
              padding: '12px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, maxWidth: '400px' }}>
              <div style={{ position: 'relative', width: '100%' }}>
                <input
                  type="text"
                  value={deviceSearch}
                  onChange={(e) => setDeviceSearch(e.target.value)}
                  placeholder="Filter device folders by brand, model, or deviceId..."
                  style={{ width: '100%', paddingLeft: '34px', fontSize: '12.5px' }}
                />
                <MagnifyingGlass
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '11px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)'
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px', color: 'var(--text-muted)' }}>
              <span>
                <strong>{filteredDevices.length}</strong> {filteredDevices.length === 1 ? 'device folder' : 'device folders'}
              </span>
              <span>•</span>
              <span>
                <strong>{filteredDevices.reduce((sum, d) => sum + (d.count || 0), 0)}</strong> total screenshots
              </span>
            </div>
          </div>

          {/* Grid of Device Folders */}
          {filteredDevices.length > 0 ? (
            <div className="device-folder-grid">
              {filteredDevices.map((device) => {
                const isUnknown = device.isUnknown || device.deviceId === '__unknown__' || device.deviceId === 'unknown';
                const folderTitle = isUnknown
                  ? 'Unknown Device'
                  : (device.brand && device.model && device.brand !== 'Generic' && device.model !== 'Unknown Model')
                  ? `${device.brand} ${device.model}`
                  : device.model || device.deviceId;

                const hasThumbs = device.thumbnails && device.thumbnails.length > 0;

                return (
                  <div
                    key={device.deviceId}
                    className="device-folder-card"
                    onClick={() => handleOpenDeviceFolder(device)}
                    title={`Click to open ${folderTitle}`}
                    style={isUnknown ? { borderStyle: 'dashed' } : undefined}
                  >
                    {/* Header */}
                    <div className="device-folder-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                        <div
                          className="device-icon-box"
                          style={isUnknown ? { background: 'var(--bg-card)', color: 'var(--text-muted)' } : undefined}
                        >
                          {isUnknown ? (
                            <Question size={22} weight="bold" />
                          ) : (
                            <DeviceMobile size={22} weight="fill" />
                          )}
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <div
                            className="device-folder-title"
                            style={{
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            {folderTitle}
                          </div>
                          <div className="device-folder-subtitle">
                            {isUnknown ? (
                              <span>No device metadata</span>
                            ) : (
                              <span>deviceId: {device.deviceId}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`badge ${isUnknown ? 'badge-dim' : 'badge-emerald'}`}
                        style={{ fontSize: '11px', padding: '3px 8px' }}
                      >
                        {device.count} {device.count === 1 ? 'shot' : 'shots'}
                      </span>
                    </div>

                    {/* Preview Mosaic */}
                    <div className="device-mosaic">
                      {hasThumbs ? (
                        device.thumbnails.slice(0, 4).map((thumb) => (
                          <img
                            key={thumb.id}
                            src={getMediaUrl(thumb.url)}
                            alt={thumb.title || 'Preview'}
                            className="device-mosaic-thumb"
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ))
                      ) : (
                        <div className="device-mosaic-empty">
                          <span>No Previews</span>
                        </div>
                      )}
                    </div>

                    {/* Footer Info */}
                    <div className="device-folder-footer">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <HardDrives size={13} />
                        <span>{device.totalFormatted || '0 B'}</span>
                      </div>

                      {device.lastActivity && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Clock size={13} />
                          <span>
                            {new Date(device.lastActivity).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                      )}

                      <span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '11px' }}>
                        Open →
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-box">
              <div className="empty-icon">
                <DeviceMobile size={28} />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: '15px' }}>
                  {deviceSearch ? 'No matching device folders found' : 'No device folders available'}
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '420px', marginTop: '6px' }}>
                  {deviceSearch
                    ? 'Try adjusting your search query.'
                    : 'Screenshots uploaded without a deviceId are shown in "All Flat". To organize captures into folders, provide a deviceId when uploading via API or modal.'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  onClick={() => {
                    setViewMode('all');
                    setSelectedDevice(null);
                    setSelectedTag(null);
                    if (onFilterChange) onFilterChange({ ...filters, deviceId: '' });
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  <SquaresFour size={16} weight="bold" />
                  <span>View All Flat ({pagination?.total || screenshots.length})</span>
                </button>
                <button onClick={() => onOpenUpload()} className="btn btn-primary btn-sm">
                  <UploadSimple size={16} weight="bold" />
                  <span>Upload Screenshot</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
