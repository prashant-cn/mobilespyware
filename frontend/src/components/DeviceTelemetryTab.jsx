import React, { useState, useMemo, useEffect } from 'react';
import {
  ChatText,
  MapPin,
  EnvelopeSimple,
  WarningDiamond,
  WifiHigh,
  AppStoreLogo,
  Globe,
  MagnifyingGlass,
  ArrowClockwise,
  Trash,
  Clock,
  Copy,
  Check,
  Sparkle,
  ArrowSquareOut,
  Power,
  XCircle
} from '@phosphor-icons/react';
import { api, copyToClipboard } from '../services/api';

export const TELEMETRY_TAB_CONFIGS = [
  {
    key: 'sms',
    label: 'SMS',
    countProp: 'smsCount',
    listKey: 'messages',
    Icon: ChatText,
    color: '#2563eb',
    searchPlaceholder: 'Search SMS by phone address, message body, or type...',
    filters: [
      { id: '', label: 'All' },
      { id: 'INBOX', label: 'INBOX', match: (item) => item.type === 'INBOX' },
      { id: 'SENT', label: 'SENT', match: (item) => item.type === 'SENT' },
      { id: 'DRAFT', label: 'DRAFT', match: (item) => item.type === 'DRAFT' },
      { id: 'OUTBOX', label: 'OUTBOX', match: (item) => item.type === 'OUTBOX' }
    ]
  },
  {
    key: 'location',
    label: 'Location',
    countProp: 'locationsCount',
    listKey: 'locations',
    Icon: MapPin,
    color: '#10b981',
    searchPlaceholder: 'Search location points by provider, coordinates, or date...',
    filters: [
      { id: '', label: 'All' },
      { id: 'gps', label: 'GPS', match: (item) => (item.provider || '').toLowerCase() === 'gps' },
      { id: 'network', label: 'Network', match: (item) => (item.provider || '').toLowerCase() === 'network' },
      { id: 'fused', label: 'Fused', match: (item) => (item.provider || '').toLowerCase() === 'fused' }
    ]
  },
  {
    key: 'emails',
    label: 'Emails',
    countProp: 'emailsCount',
    listKey: 'emails',
    Icon: EnvelopeSimple,
    color: '#8b5cf6',
    searchPlaceholder: 'Search emails by address, subject, owner, or source...',
    filters: [
      { id: '', label: 'All' },
      { id: 'DEVICE_ACCOUNT', label: 'Device Accounts', match: (item) => item.source === 'DEVICE_ACCOUNT' },
      { id: 'CONTACT_EMAIL', label: 'Contact Emails', match: (item) => item.source === 'CONTACT_EMAIL' },
      { id: 'INCOMING_EMAIL', label: 'Incoming', match: (item) => item.source === 'INCOMING_EMAIL' }
    ]
  },
  {
    key: 'keywords',
    label: 'Keywords',
    countProp: 'keywordsCount',
    listKey: 'matches',
    Icon: WarningDiamond,
    color: '#ef4444',
    searchPlaceholder: 'Search keyword alerts by keyword, source app, or message...',
    filters: [
      { id: '', label: 'All' },
      { id: 'notify', label: 'Email Alerts Only', match: (item) => Boolean(item.notifyToEmail) }
    ]
  },
  {
    key: 'wifi',
    label: 'WiFi',
    countProp: 'wifiCount',
    listKey: 'networks',
    Icon: WifiHigh,
    color: '#0891b2',
    searchPlaceholder: 'Search WiFi networks by SSID, BSSID, or security...',
    filters: [
      { id: '', label: 'All' },
      { id: 'connected', label: 'Connected Only', match: (item) => Boolean(item.isConnected) }
    ]
  },
  {
    key: 'apps',
    label: 'Apps & AI',
    countProp: 'appsCount',
    listKey: 'apps',
    Icon: AppStoreLogo,
    color: '#6366f1',
    searchPlaceholder: 'Search installed apps by name, package, or version...',
    filters: [
      { id: '', label: 'All' },
      { id: 'ai', label: 'AI Tools', match: (item) => Boolean(item.isAiTool) },
      { id: 'user', label: 'User Apps', match: (item) => !item.isSystemApp },
      { id: 'system', label: 'System Apps', match: (item) => Boolean(item.isSystemApp) }
    ]
  },
  {
    key: 'browser',
    label: 'Browser History',
    countProp: 'browserCount',
    listKey: 'entries',
    Icon: Globe,
    color: '#ea580c',
    searchPlaceholder: 'Search browser history by page title, URL, or browser...',
    filters: [
      { id: '', label: 'All' },
      { id: 'HISTORY', label: 'HISTORY', match: (item) => item.entryType === 'HISTORY' },
      { id: 'SEARCH', label: 'SEARCH', match: (item) => item.entryType === 'SEARCH' }
    ]
  }
];

export function DeviceTelemetryTab({
  resourceKey,
  deviceId,
  userId = '',
  deviceTitle,
  isAdmin = false,
  items = [],
  loading = false,
  onRefresh,
  onDelete,
  onDeleteAll
}) {
  const cfg = TELEMETRY_TAB_CONFIGS.find((c) => c.key === resourceKey) || TELEMETRY_TAB_CONFIGS[0];
  const TabIcon = cfg.Icon;
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Auto Location Enabler state (used when resourceKey === 'location')
  const [locToggle, setLocToggle] = useState(null);
  const [locToggleLoading, setLocToggleLoading] = useState(false);

  useEffect(() => {
    setSearch('');
    setActiveFilter('');
  }, [resourceKey, deviceId]);

  useEffect(() => {
    if (resourceKey !== 'location' || !deviceId) {
      setLocToggle(null);
      return undefined;
    }
    let cancelled = false;
    const loadState = async () => {
      try {
        const res = await api.getLocationToggleStatus({ deviceId, userId, isAdmin });
        if (!cancelled && res) setLocToggle(res);
      } catch {
        // ignore transient poll failures
      }
    };
    loadState();
    const timer = setInterval(loadState, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [resourceKey, deviceId, userId, isAdmin]);

  const handleLocationCommand = async (action) => {
    if (!deviceId) return;
    setLocToggleLoading(true);
    try {
      const res = await api.triggerLocationToggleCommand({ deviceId, userId, action, isAdmin });
      if (res) setLocToggle(res);
    } catch (err) {
      console.error('Failed to send location toggle command:', err);
    } finally {
      setLocToggleLoading(false);
    }
  };

  const filteredItems = useMemo(() => {
    return (items || []).filter((item) => {
      if (activeFilter) {
        const filterObj = cfg.filters.find((f) => f.id === activeFilter);
        if (filterObj?.match && !filterObj.match(item)) return false;
      }
      if (search.trim()) {
        const term = search.toLowerCase().trim();
        const hay = JSON.stringify(item).toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [items, activeFilter, search, cfg]);

  const handleCopy = async (text, id) => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Auto Location Enabler Remote Control Card (Location tab only) */}
      {resourceKey === 'location' && (
        <div
          className="glass-card"
          data-testid="location-enabler-card"
          style={{
            padding: '14px 18px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#10b981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <MapPin size={20} weight="fill" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text-primary)' }}>
                  Auto Location Enabler (GPS)
                </span>
                <span
                  data-testid="location-toggle-status-badge"
                  className={`badge ${
                    locToggle?.displayState === 'completed'
                      ? 'badge-emerald'
                      : locToggle?.displayState === 'waiting_for_unlock' || locToggle?.displayState === 'pending'
                        ? 'badge-amber'
                        : 'badge-dim'
                  }`}
                  style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px' }}
                >
                  {locToggle?.statusText || 'Idle'}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {locToggle?.displayState === 'waiting_for_unlock'
                  ? 'Phone is locked or screen is off — command will execute automatically once unlocked with screen on.'
                  : <>Device polls <code>GET /api/v1/location/toggle-status</code> every 10s (executes only when unlocked &amp; screen on).</>}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              data-testid="turn-location-on-btn"
              disabled={locToggleLoading}
              onClick={() => handleLocationCommand('enable')}
              className="btn btn-primary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Power size={14} weight="bold" />
              <span>Turn Location ON</span>
            </button>
            <button
              type="button"
              data-testid="turn-location-off-btn"
              disabled={locToggleLoading}
              onClick={() => handleLocationCommand('disable')}
              className="btn btn-secondary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Power size={14} weight="bold" />
              <span>Turn Location OFF</span>
            </button>
            {locToggle?.status === 'pending' && (
              <button
                type="button"
                data-testid="cancel-location-toggle-btn"
                disabled={locToggleLoading}
                onClick={() => handleLocationCommand('cancel')}
                className="btn btn-danger btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <XCircle size={14} weight="bold" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter & Search Toolbar */}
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
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={cfg.searchPlaceholder}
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
          <div style={{ display: 'flex', gap: '3px', background: 'var(--bg-subtle)', padding: '3px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
            {cfg.filters.map((opt) => {
              const isSelected = activeFilter === opt.id;
              return (
                <button
                  key={opt.id || 'all'}
                  type="button"
                  onClick={() => setActiveFilter(opt.id)}
                  className="btn btn-ghost btn-sm"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    borderRadius: '4px',
                    background: isSelected ? 'var(--bg-card)' : 'transparent',
                    color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                    boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {(search || activeFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveFilter('');
              }}
              className="btn-ghost"
              style={{ fontSize: '11px', color: 'var(--danger)', cursor: 'pointer' }}
            >
              Clear Filter
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="btn btn-secondary btn-sm"
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ArrowClockwise size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            <b>{filteredItems.length}</b> items
          </span>

          {onDeleteAll && filteredItems.length > 0 && (
            <button
              type="button"
              onClick={() => onDeleteAll()}
              className="btn btn-danger btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
              title={`Delete all ${cfg.label} items for this device`}
            >
              <Trash size={14} weight="bold" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>

      {/* Records List or Empty State */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
          Loading {cfg.label} data for {deviceTitle}...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-box" style={{ padding: '40px 24px' }}>
          <div className="empty-icon" style={{ background: `${cfg.color}1a`, color: cfg.color }}>
            <TabIcon size={28} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '15px' }}>
              {search || activeFilter ? `No matching ${cfg.label} items found` : `No ${cfg.label} data synced yet for this device`}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '520px', marginTop: '6px', lineHeight: 1.5 }}>
              Your client app can stream data for this device to <code>POST /api/v1/{cfg.key}/sync</code> with header <code>X-API-Key</code>.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="glass-card"
              data-testid={`telemetry-card-${cfg.key}`}
              style={{
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                borderLeft: `4px solid ${cfg.color}`
              }}
            >
              <div style={{ flex: 1, minWidth: '260px' }}>
                {renderCardContent(cfg.key, item)}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {(item.date || item.collectedAt) && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                    <Clock size={13} />
                    <span>{item.date || new Date(item.collectedAt).toLocaleString()}</span>
                  </span>
                )}

                {getCopyValue(cfg.key, item) && (
                  <button
                    type="button"
                    onClick={() => handleCopy(getCopyValue(cfg.key, item), item.id)}
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '4px 8px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    title="Copy value"
                  >
                    {copiedId === item.id ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                  </button>
                )}

                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--danger)', padding: '5px 8px' }}
                    title="Delete item"
                  >
                    <Trash size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getCopyValue(key, item) {
  switch (key) {
    case 'sms':
      return item.body || item.address;
    case 'location':
      return `${item.latitude}, ${item.longitude}`;
    case 'emails':
      return item.email;
    case 'keywords':
      return `${item.keyword}: ${item.message || ''}`;
    case 'wifi':
      return item.bssid ? `${item.ssid} (${item.bssid})` : item.ssid;
    case 'apps':
      return item.packageName;
    case 'browser':
      return item.url;
    default:
      return null;
  }
}

function renderCardContent(key, item) {
  switch (key) {
    case 'sms':
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '14px', fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
              {item.address}
            </span>
            <span className="badge badge-cyan" style={{ fontSize: '10.5px', padding: '2px 7px' }}>{item.type}</span>
            <span className={`badge ${item.isRead ? 'badge-dim' : 'badge-emerald'}`} style={{ fontSize: '10.5px', padding: '2px 7px' }}>
              {item.isRead ? 'Read' : 'Unread'}
            </span>
            {item.smsId !== null && item.smsId !== undefined && (
              <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>#{item.smsId}</span>
            )}
          </div>
          {item.body && (
            <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.45, wordBreak: 'break-word' }}>
              {item.body}
            </div>
          )}
        </div>
      );

    case 'location':
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '14px', fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
              {item.latitude}, {item.longitude}
            </span>
            {item.provider && (
              <span className="badge badge-emerald" style={{ fontSize: '10.5px', padding: '2px 7px', textTransform: 'uppercase' }}>
                {item.provider}
              </span>
            )}
            <a
              href={`https://maps.google.com/?q=${item.latitude},${item.longitude}`}
              target="_blank"
              rel="noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--accent)', fontWeight: 600 }}
            >
              <span>Map</span>
              <ArrowSquareOut size={13} />
            </a>
          </div>
          <div style={{ marginTop: '5px', display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-muted)' }}>
            {item.accuracyMeters !== null && item.accuracyMeters !== undefined && <span>Accuracy: {item.accuracyMeters}m</span>}
            {item.altitude !== null && item.altitude !== undefined && <span>Altitude: {item.altitude}m</span>}
            {item.speedMps !== null && item.speedMps !== undefined && <span>Speed: {item.speedMps} m/s</span>}
          </div>
        </div>
      );

    case 'emails':
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
              {item.ownerName ? `${item.ownerName} ` : ''}{item.email}
            </span>
            <span className="badge badge-cyan" style={{ fontSize: '10.5px', padding: '2px 7px' }}>{item.source}</span>
            {item.accountType && (
              <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', background: 'var(--bg-subtle)', padding: '2px 7px', borderRadius: '4px', color: 'var(--accent)' }}>
                {item.accountType}
              </span>
            )}
          </div>
          {item.subject && (
            <div style={{ marginTop: '5px', fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>
              Subject: {item.subject} {item.recipient ? `(to ${item.recipient})` : ''}
            </div>
          )}
          {item.body && (
            <div style={{ marginTop: '4px', fontSize: '12.5px', color: 'var(--text-secondary)', wordBreak: 'break-word' }}>
              {item.body}
            </div>
          )}
        </div>
      );

    case 'keywords':
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-danger" style={{ fontSize: '11.5px', fontWeight: 700, padding: '2px 8px' }}>
              {item.keyword}
            </span>
            <span style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', background: 'var(--bg-subtle)', padding: '2px 7px', borderRadius: '4px', color: 'var(--accent)' }}>
              {item.detectedIn}
            </span>
            {item.notifyToEmail && (
              <span className="badge badge-emerald" style={{ fontSize: '10.5px', padding: '2px 7px' }}>Notify Email</span>
            )}
          </div>
          {item.message && (
            <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--text-secondary)', wordBreak: 'break-word' }}>
              {item.message}
            </div>
          )}
        </div>
      );

    case 'wifi':
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>{item.ssid}</span>
            {item.isConnected && (
              <span className="badge badge-emerald" style={{ fontSize: '10.5px', padding: '2px 7px' }}>Connected</span>
            )}
            {item.bssid && (
              <span style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                BSSID: {item.bssid}
              </span>
            )}
          </div>
          <div style={{ marginTop: '5px', display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-muted)' }}>
            {item.rssiDbm !== null && item.rssiDbm !== undefined && <span>Signal: {item.rssiDbm} dBm</span>}
            {item.frequencyMhz !== null && item.frequencyMhz !== undefined && <span>Freq: {item.frequencyMhz} MHz</span>}
            {item.capabilities && <span style={{ fontFamily: 'var(--font-mono)' }}>{item.capabilities}</span>}
          </div>
        </div>
      );

    case 'apps':
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
              {item.appName || item.packageName}
            </span>
            {item.isAiTool && (
              <span className="badge badge-emerald" style={{ fontSize: '10.5px', padding: '2px 7px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <Sparkle size={11} weight="fill" />
                <span>AI Tool</span>
              </span>
            )}
            <span className={`badge ${item.isSystemApp ? 'badge-dim' : 'badge-cyan'}`} style={{ fontSize: '10.5px', padding: '2px 7px' }}>
              {item.isSystemApp ? 'System App' : 'User App'}
            </span>
            {item.versionName && (
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>v{item.versionName}</span>
            )}
          </div>
          <div style={{ marginTop: '4px', fontSize: '11.5px', fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
            {item.packageName}
          </div>
        </div>
      );

    case 'browser':
    default:
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
              {item.title || item.url}
            </span>
            <span className="badge badge-cyan" style={{ fontSize: '10.5px', padding: '2px 7px' }}>{item.entryType}</span>
            {item.browserPackage && (
              <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', background: 'var(--bg-subtle)', padding: '2px 7px', borderRadius: '4px', color: 'var(--accent)' }}>
                {item.browserPackage}
              </span>
            )}
          </div>
          <div style={{ marginTop: '4px', fontSize: '12.5px', wordBreak: 'break-all' }}>
            <a href={item.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
              {item.url}
            </a>
          </div>
        </div>
      );
  }
}
