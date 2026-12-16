import React, { useState, useEffect } from 'react';
import {
  TerminalWindow,
  Copy,
  Check,
  Lightning,
  UploadSimple,
  Play,
  Key,
  CheckCircle,
  FileCode,
  Bell,
  Camera,
  MagnifyingGlass,
  Trash,
  Pulse,
  ArrowSquareOut,
  Funnel,
  ShieldCheck,
  UsersThree,
  Images,
  ChartLineUp,
  AddressBook,
  PhoneCall,
  FilmStrip,
  ClockCounterClockwise
} from '@phosphor-icons/react';
import { api, copyToClipboard } from '../services/api';
import { useAuth } from '../services/AuthContext';

const TELEMETRY_SAMPLE_PAYLOADS = {
  sms: {
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796896458000,
    count: 1,
    messages: [
      {
        id: 101,
        address: '+919876543210',
        body: 'Your OTP is 482910',
        type: 'INBOX',
        timestamp: 1796896400000,
        isRead: false,
        date: '2026-12-10 15:23:20'
      }
    ]
  },
  location: {
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    latitude: 28.6139,
    longitude: 77.209,
    accuracyMeters: 12.5,
    altitude: 216.0,
    speedMps: 0.0,
    provider: 'gps',
    timestamp: 1796896458000,
    date: '2026-12-10 15:24:18'
  },
  emails: {
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796896458000,
    count: 2,
    emails: [
      {
        source: 'DEVICE_ACCOUNT',
        email: 'user@gmail.com',
        ownerName: 'user',
        accountType: 'com.google',
        timestamp: 1796896458000
      },
      {
        source: 'INCOMING_EMAIL',
        email: 'Mailsender <donotreply@e0.wordpress.com>',
        ownerName: 'Mailsender',
        accountType: 'com.google.android.gm',
        recipient: 'user@gmail.com',
        subject: 'Grow your audience',
        body: 'FLASH SALE ENDS SOON...',
        timestamp: 1796896458000,
        date: '2026-12-10 15:24:18'
      }
    ]
  },
  keywords: {
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796896458000,
    count: 1,
    matches: [
      {
        keyword: 'bomb',
        detectedIn: 'whatsapp.message',
        message: 'check this message',
        notifyToEmail: true,
        timestamp: 1796896458000,
        date: '2026-12-10 15:24:18'
      }
    ]
  },
  wifi: {
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796896458000,
    count: 2,
    networks: [
      {
        ssid: 'Office_WiFi_5G',
        bssid: 'aa:bb:cc:dd:ee:ff',
        capabilities: '[WPA2-PSK-CCMP][ESS]',
        rssiDbm: -52,
        frequencyMhz: 5180,
        isConnected: true,
        timestamp: 1796896458000,
        date: '2026-12-10 15:24:18'
      }
    ]
  },
  apps: {
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796896458000,
    totalCount: 2,
    nonSystemCount: 2,
    apps: [
      {
        packageName: 'com.openai.chatgpt',
        appName: 'ChatGPT',
        versionName: '1.2026.10',
        versionCode: 240100,
        isSystemApp: false,
        isAiTool: true,
        firstInstallTime: 1790000000000,
        lastUpdateTime: 1796000000000
      }
    ]
  },
  browser: {
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796896458000,
    count: 1,
    entries: [
      {
        title: 'NY Times',
        url: 'https://www.nytimes.com/',
        browserPackage: 'com.android.chrome',
        entryType: 'HISTORY',
        timestamp: 1796896458000,
        date: '2026-12-10 15:24:18'
      }
    ]
  }
};

const TELEMETRY_DOCS_SPECS = [
  { key: 'sms', category: 'SMS Messages', title: 'Sync All Text Messages (SMS)', summary: 'Ingest SMS messages (INBOX, SENT, DRAFT, OUTBOX, FAILED, QUEUED) with automatic duplicacy check.' },
  { key: 'location', category: 'Location', title: 'Sync Device Location', summary: 'Ingest GPS/network/fused coordinates, accuracy, altitude, and speed for the device.' },
  { key: 'emails', category: 'Emails', title: 'Sync Device & Incoming Emails', summary: 'Ingest DEVICE_ACCOUNT, CONTACT_EMAIL, and INCOMING_EMAIL records for the device.' },
  { key: 'keywords', category: 'Keyword Tracking', title: 'Sync Keyword Tracking Matches', summary: 'Ingest tracked keyword detections across whatsapp.message, sms, browser.search, email, or package names.' },
  { key: 'wifi', category: 'WiFi Networks', title: 'Sync WiFi Networks Scan', summary: 'Ingest nearby/connected WiFi SSID, BSSID, RSSI signal, frequency, and capabilities (restricted to once per day per BSSID).' },
  { key: 'apps', category: 'Installed Apps & AI', title: 'Sync Installed Apps & AI Tools', summary: 'Upsert installed apps and AI tools snapshot per device with version, install, and update timestamps.' },
  { key: 'browser', category: 'Browser History', title: 'Sync Browser History Entries', summary: 'Ingest mobile browser URL visits and search history with browser package and entryType.' }
];

const API_ENDPOINTS = [
  // 1. POST Endpoints (Available to BOTH Normal Users and Super Admin)
  {
    id: 'post-exchange-secret',
    method: 'POST',
    path: '/api/v1/auth/exchange-secret',
    category: 'Authentication',
    title: 'Get API Key (Email & 8-Digit Code)',
    summary: 'Step 1: Send email and 8-character alphanumeric pairing/secret code to receive the paired active API key. Use that returned apiKey in X-API-Key on all subsequent requests.',
    auth: 'None (Public with rate limit)',
    authType: 'public',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: 'exchange-secret'
  },
  {
    id: 'post-screenshot-upload',
    method: 'POST',
    path: '/api/v1/screenshots/upload',
    category: 'Screenshots',
    title: 'Upload Screenshot Image',
    summary: 'Upload a binary screenshot file with device segregation attributes & capture type (auto / manual).',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKey',
    contentType: 'multipart/form-data',
    badgeClass: 'badge-emerald',
    hasPlayground: 'screenshot'
  },
  {
    id: 'post-notification-received',
    method: 'POST',
    path: '/api/v1/notifications/received',
    category: 'Notifications',
    title: 'Receive Device Notification',
    summary: 'Receive and store a raw device notification string strictly up to 300 characters for the device.',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: 'notification'
  },
  {
    id: 'post-contacts',
    method: 'POST',
    path: '/api/v1/contacts',
    category: 'Contacts',
    title: 'Sync / Upload Device Contacts',
    summary: 'Send single contact or bulk contacts array per deviceId with automatic duplicacy check (by externalId, normalized phone, or name+email).',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: 'contacts'
  },
  {
    id: 'post-call-logs',
    method: 'POST',
    path: '/api/v1/call-logs/sync',
    category: 'Call Logs',
    title: 'Sync / Upload Device Call Logs',
    summary: 'Sync callLogs array (or single call log) with collectedAt, timestamp & date per deviceId — deduplicates repeat syncs automatically.',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: 'call-logs'
  },
  {
    id: 'post-gallery-upload',
    method: 'POST',
    path: '/api/v1/gallery/upload',
    category: 'Gallery Media',
    title: 'Upload Gallery Photos & Videos',
    summary: 'Upload single ("file") or batch ("files") photos & videos up to 200MB each per deviceId with SHA-256 duplicacy check (skips duplicate storage).',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'multipart/form-data',
    badgeClass: 'badge-emerald',
    hasPlayground: 'gallery'
  },
  {
    id: 'post-timeline',
    method: 'POST',
    path: '/api/v1/timeline',
    category: 'Activity Timeline',
    title: 'Sync / Upload Phone Activity Timeline',
    summary: 'Ingest app activity timeline batches ({ deviceId, brand, model, collectedAt, count, events }) with automatic duplicate event deduplication.',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: 'timeline'
  },
  ...TELEMETRY_DOCS_SPECS.map((spec) => ({
    id: `post-${spec.key}`,
    method: 'POST',
    path: `/api/v1/${spec.key}/sync`,
    category: spec.category,
    title: spec.title,
    summary: spec.summary,
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json; charset=UTF-8',
    badgeClass: 'badge-emerald',
    hasPlayground: `telemetry:${spec.key}`
  })),
  {
    id: 'post-stream-frame',
    method: 'POST',
    path: '/api/v1/stream/frame',
    category: 'Live Stream',
    title: 'Upload Live Screen Frame',
    summary: 'Upload compressed JPEG live screen frames every 750ms via multipart/form-data while live stream is enabled.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'multipart/form-data',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-website-blocked-attempt',
    method: 'POST',
    path: '/api/v1/websites/blocked-attempt',
    category: 'Website Blocking',
    title: 'Report Blocked Website Attempt',
    summary: 'Log a blocked domain navigation attempt from mobile browser with domain, url, browserPackage, timestamp, and date.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json; charset=UTF-8',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-surroundings-upload',
    method: 'POST',
    path: '/api/v1/surroundings/upload',
    category: 'Surroundings Audio',
    title: 'Upload Surroundings Audio Clip',
    summary: 'Upload recorded .m4a audio clip (max 5 MB) paired with requestId from /surroundings/status, returning playable clip URL.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'multipart/form-data',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-apps-blocked-attempt',
    method: 'POST',
    path: '/api/v1/apps/blocked-attempt',
    category: 'App Blocker',
    title: 'Report Blocked App Attempt',
    summary: 'Log when a device tries to open a blacklisted application package (with duplicate detection per device + package + timestamp).',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-camera-capture',
    method: 'POST',
    path: '/api/v1/camera/capture',
    category: 'Remote Camera',
    title: 'Upload Remote Camera Photo',
    summary: 'Upload captured JPEG photo (max 10 MB) paired with requestId from /camera/status, including deviceLocked and screenOn state.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'multipart/form-data',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-camera-lock-state',
    method: 'POST',
    path: '/api/v1/camera/lock-state',
    category: 'Remote Camera',
    title: 'Report Real-Time Lock State',
    summary: 'Push latest phone locked and screenOn status on SCREEN_ON, SCREEN_OFF, USER_PRESENT, and service start.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-keylogger-batch',
    method: 'POST',
    path: '/api/v1/keylogger/batch',
    category: 'Keylogger',
    title: 'Ingest Keylogger Text Batch',
    summary: 'Append-only bulk insert (up to 50 entries, 500 KB max) of typing activity per device with 90-day retention.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-location-toggle-report',
    method: 'POST',
    path: '/api/v1/location/toggle-report',
    category: 'Location',
    title: 'Report Location Toggle Execution',
    summary: 'Device reports completion after toggling GPS/Location ON or OFF in Settings so the dashboard marks it Completed.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'post-call-recording-upload',
    method: 'POST',
    path: '/api/v1/call-recording/upload',
    category: 'Call Recordings',
    title: 'Upload Call Recording (Cellular + VoIP)',
    summary: 'Append-only upload of recorded call audio (call.m4a, max 50MB) with phoneNumberOrUser, callType (CELLULAR|VOIP), appPackage, durationMs, and timestamp.',
    auth: 'X-API-Key: ak_live_...',
    authType: 'apiKeyOrBearer',
    contentType: 'multipart/form-data',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },

  // 2. Query & Management Endpoints (Available ONLY to Super Admin)
  {
    id: 'get-screenshots',
    method: 'GET',
    path: '/api/v1/screenshots',
    category: 'Screenshots',
    title: 'List & Filter Screenshots',
    summary: 'Retrieve and paginate uploaded screenshots with optional device, package, or capture type filtering.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-screenshots'
  },
  {
    id: 'get-notifications',
    method: 'GET',
    path: '/api/v1/notifications',
    category: 'Notifications',
    title: 'List Device Notifications',
    summary: 'Retrieve historical notification records received from devices with device & package query filters.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-notifications'
  },
  {
    id: 'get-contacts',
    method: 'GET',
    path: '/api/v1/contacts',
    category: 'Contacts',
    title: 'List Device Contacts',
    summary: 'Retrieve synced contacts for a user filtered by deviceId and search query.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-contacts'
  },
  {
    id: 'get-call-logs',
    method: 'GET',
    path: '/api/v1/call-logs',
    category: 'Call Logs',
    title: 'List Device Call Logs',
    summary: 'Retrieve recorded call logs for a user filtered by deviceId, callType, and search query.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-call-logs'
  },
  {
    id: 'get-gallery',
    method: 'GET',
    path: '/api/v1/gallery',
    category: 'Gallery Media',
    title: 'List Device Gallery Photos & Videos',
    summary: 'Retrieve uploaded photos and videos for a user filtered by deviceId, mediaType (photo|video), and album.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-gallery'
  },
  {
    id: 'get-timeline',
    method: 'GET',
    path: '/api/v1/timeline',
    category: 'Activity Timeline',
    title: 'List Device Activity Timeline',
    summary: 'Retrieve recorded phone app activity timeline events for a user filtered by deviceId, eventType, packageName, search, or time range.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-timeline'
  },
  ...TELEMETRY_DOCS_SPECS.map((spec) => ({
    id: `get-${spec.key}`,
    method: 'GET',
    path: `/api/v1/${spec.key}`,
    category: spec.category,
    title: `List ${spec.category}`,
    summary: `Retrieve synced ${spec.category.toLowerCase()} filtered by deviceId, search, and pagination.`,
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: `get-${spec.key}`
  })),
  {
    id: 'delete-screenshot',
    method: 'DELETE',
    path: '/api/v1/screenshots/:id',
    category: 'Screenshots',
    title: 'Delete Screenshot',
    summary: 'Permanently remove a screenshot image file and associated database record.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-timeline',
    method: 'DELETE',
    path: '/api/v1/timeline/:id',
    category: 'Activity Timeline',
    title: 'Delete Timeline Event',
    summary: 'Permanently remove a recorded activity timeline event from device records.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-notification',
    method: 'DELETE',
    path: '/api/v1/notifications/:id',
    category: 'Notifications',
    title: 'Delete Notification',
    summary: 'Permanently remove an ingested notification entry from device records.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-contact',
    method: 'DELETE',
    path: '/api/v1/contacts/:id',
    category: 'Contacts',
    title: 'Delete Contact',
    summary: 'Permanently remove a synced contact entry from device records.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-call-log',
    method: 'DELETE',
    path: '/api/v1/call-logs/:id',
    category: 'Call Logs',
    title: 'Delete Call Log',
    summary: 'Permanently remove a recorded call log entry from device records.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-gallery',
    method: 'DELETE',
    path: '/api/v1/gallery/:id',
    category: 'Gallery Media',
    title: 'Delete Gallery Media',
    summary: 'Permanently remove a photo or video file from storage and database.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-websites-attempt',
    method: 'DELETE',
    path: '/api/v1/websites/attempts/:id',
    category: 'Website Blocking',
    title: 'Delete Blocked Website Attempt',
    summary: 'Remove a single blocked website navigation attempt log entry.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-surroundings-clip',
    method: 'DELETE',
    path: '/api/v1/surroundings/clips/:id',
    category: 'Surroundings Audio',
    title: 'Delete Surroundings Audio Clip',
    summary: 'Permanently remove a recorded surroundings audio clip from disk and database.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-apps-blocked-attempt',
    method: 'DELETE',
    path: '/api/v1/apps/blocked-attempts/:id',
    category: 'App Blocker',
    title: 'Delete Blocked App Attempt',
    summary: 'Remove a recorded blocked application launch attempt entry.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-camera-photo',
    method: 'DELETE',
    path: '/api/v1/camera/photos/:id',
    category: 'Remote Camera',
    title: 'Delete Remote Camera Photo',
    summary: 'Permanently remove a captured remote camera JPEG photo from disk and database.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'delete-keylogger-entry',
    method: 'DELETE',
    path: '/api/v1/keylogger/entries/:id',
    category: 'Keylogger',
    title: 'Delete Keylogger Entry',
    summary: 'Remove a single recorded typing activity entry from device records.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-danger',
    hasPlayground: null
  },
  {
    id: 'get-health',
    method: 'GET',
    path: '/api/v1/health',
    category: 'System',
    title: 'API Health Probe',
    summary: 'Check operational uptime and service status of the backend API.',
    auth: 'None (Public)',
    authType: 'none',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'health'
  },

  // 3. Platform Administration Endpoints (Super Admin Only)
  {
    id: 'get-admin-users',
    method: 'GET',
    path: '/api/v1/admin/users',
    category: 'Admin',
    title: 'Admin: List Users & Keys',
    summary: 'Retrieve all registered developer accounts, aggregated device counts, and active API keys.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-users'
  },
  {
    id: 'get-admin-stats',
    method: 'GET',
    path: '/api/v1/admin/stats',
    category: 'Admin',
    title: 'Admin: Platform Metrics',
    summary: 'Fetch cross-tenant platform metrics: total users, total devices, total screenshots, and disk footprint.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-stats'
  },
  {
    id: 'get-admin-screenshots',
    method: 'GET',
    path: '/api/v1/admin/screenshots',
    category: 'Admin',
    title: 'Admin: Global Screenshots Feed',
    summary: 'Global multi-tenant screenshot feed with user, device, package, and capture type filters.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-screenshots'
  },
  {
    id: 'get-admin-notifications',
    method: 'GET',
    path: '/api/v1/admin/notifications',
    category: 'Admin',
    title: 'Admin: Global Notifications Stream',
    summary: 'Global administrative stream of all notifications received from devices across all users.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-notifications'
  },
  {
    id: 'get-admin-contacts',
    method: 'GET',
    path: '/api/v1/admin/contacts',
    category: 'Admin',
    title: 'Admin: Global Contacts Directory',
    summary: 'Global administrative query of synced contacts across all users and hardware devices.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-contacts'
  },
  {
    id: 'get-admin-call-logs',
    method: 'GET',
    path: '/api/v1/admin/call-logs',
    category: 'Admin',
    title: 'Admin: Global Call Logs Stream',
    summary: 'Global administrative stream of call logs across all users and hardware devices.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-call-logs'
  },
  {
    id: 'get-admin-gallery',
    method: 'GET',
    path: '/api/v1/admin/gallery',
    category: 'Admin',
    title: 'Admin: Global Gallery Photos & Videos',
    summary: 'Global administrative feed of gallery photos and videos across all users and devices.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-gallery'
  },
  {
    id: 'get-admin-timeline',
    method: 'GET',
    path: '/api/v1/admin/timeline',
    category: 'Admin',
    title: 'Admin: Global Activity Timeline Stream',
    summary: 'Global administrative query of phone activity timeline events across all users and hardware devices.',
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-admin-timeline'
  },
  ...TELEMETRY_DOCS_SPECS.map((spec) => ({
    id: `get-admin-${spec.key}`,
    method: 'GET',
    path: `/api/v1/admin/${spec.key}`,
    category: 'Admin',
    title: `Admin: Global ${spec.category}`,
    summary: `Global administrative query for ${spec.category.toLowerCase()} across all users and devices.`,
    auth: 'Authorization: Bearer <Admin_Token>',
    authType: 'adminBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: `get-admin-${spec.key}`
  })),
  {
    id: 'get-stream-status',
    method: 'GET',
    path: '/api/v1/stream/status',
    category: 'Live Stream',
    title: 'Poll Device Live Stream Status',
    summary: 'Mobile app polls this endpoint with X-API-Key & deviceId to check { "live": true/false }.',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-stream-status'
  },
  {
    id: 'post-stream-status',
    method: 'POST',
    path: '/api/v1/stream/status',
    category: 'Live Stream',
    title: 'Toggle Live Stream Status',
    summary: 'Enable or stop live screen streaming for a device by sending { deviceId, live: true/false }.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'get-websites-blocked',
    method: 'GET',
    path: '/api/v1/websites/blocked',
    category: 'Website Blocking',
    title: 'Fetch Blacklist & Whitelist Rules',
    summary: 'Mobile app fetches { blacklist, whitelist, whitelistOnly } rules per deviceId.',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-websites-blocked'
  },
  {
    id: 'put-websites-blocked',
    method: 'PUT',
    path: '/api/v1/websites/blocked',
    category: 'Website Blocking',
    title: 'Update Blacklist & Whitelist Rules',
    summary: 'Save { deviceId, blacklist, whitelist, whitelistOnly } filtering rules for a device.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: null
  },
  {
    id: 'get-websites-attempts',
    method: 'GET',
    path: '/api/v1/websites/attempts',
    category: 'Website Blocking',
    title: 'List Blocked Website Attempts',
    summary: 'Query historical blocked website navigation attempts per deviceId.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-websites-attempts'
  },
  {
    id: 'get-surroundings-status',
    method: 'GET',
    path: '/api/v1/surroundings/status',
    category: 'Surroundings Audio',
    title: 'Poll Surroundings Recording Status',
    summary: 'Device polls every 5s with X-API-Key & deviceId to check { recording: true, durationSec, requestId } or { recording: false }.',
    auth: 'X-API-Key or Bearer Token',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-surroundings-status'
  },
  {
    id: 'post-surroundings-command',
    method: 'POST',
    path: '/api/v1/surroundings/command',
    category: 'Surroundings Audio',
    title: 'Trigger Surroundings Recording Command',
    summary: 'Queue (durationSec: 10|15|30|60) or cancel a surroundings recording request for a device.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'get-surroundings-clips',
    method: 'GET',
    path: '/api/v1/surroundings/clips',
    category: 'Surroundings Audio',
    title: 'List Surroundings Audio Clips',
    summary: 'Retrieve recorded surroundings audio clips per deviceId with playable audio URLs.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-surroundings-clips'
  },
  {
    id: 'get-apps-blocked',
    method: 'GET',
    path: '/api/v1/apps/blocked',
    category: 'App Blocker',
    title: 'Fetch Blocked Applications List',
    summary: 'App polls every 60s to fetch blockedApps package names configured per deviceId.',
    auth: 'X-API-Key: ak_live_... or Bearer',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-apps-blocked'
  },
  {
    id: 'put-apps-blocked',
    method: 'PUT',
    path: '/api/v1/apps/blocked',
    category: 'App Blocker',
    title: 'Update Blocked Applications List',
    summary: 'Configure the list of blocked application package names enforced on a target deviceId.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-amber',
    hasPlayground: null
  },
  {
    id: 'get-apps-blocked-attempts',
    method: 'GET',
    path: '/api/v1/apps/blocked-attempts',
    category: 'App Blocker',
    title: 'List Blocked App Attempts',
    summary: 'Retrieve recorded attempts by a device to launch blocked applications, ordered newest first.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-apps-blocked-attempts'
  },
  {
    id: 'get-camera-status',
    method: 'GET',
    path: '/api/v1/camera/status',
    category: 'Remote Camera',
    title: 'Poll Remote Camera Status',
    summary: 'Device polls every 5s with deviceId, locked, and screenOn booleans; updates live lock state cleanly without blocking pending captures across lock states.',
    auth: 'X-API-Key: ak_live_... or Bearer',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-camera-status'
  },
  {
    id: 'get-camera-lock-state',
    method: 'GET',
    path: '/api/v1/camera/lock-state',
    category: 'Remote Camera',
    title: 'Get Device Lock State',
    summary: 'Fetch the latest reported locked and screenOn status for a deviceId.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-camera-lock-state'
  },
  {
    id: 'post-camera-command',
    method: 'POST',
    path: '/api/v1/camera/command',
    category: 'Remote Camera',
    title: 'Trigger Remote Camera Capture',
    summary: 'Queue (lens: front|back, condition: any|unlocked|locked, quality: 1-100) or cancel a remote camera capture command.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'get-camera-photos',
    method: 'GET',
    path: '/api/v1/camera/photos',
    category: 'Remote Camera',
    title: 'List Remote Camera Photos',
    summary: 'Retrieve captured remote camera photos per deviceId with lens, resolution, deviceLocked/screenOn flags, and protected image URLs.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-camera-photos'
  },
  {
    id: 'get-keylogger-entries',
    method: 'GET',
    path: '/api/v1/keylogger/entries',
    category: 'Keylogger',
    title: 'List Keylogger Typing Entries',
    summary: 'Fetch typing activity entries ordered newest-first with formatted date field, searchable by text, app, or hint.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-keylogger-entries'
  },
  {
    id: 'get-location-toggle-status',
    method: 'GET',
    path: '/api/v1/location/toggle-status',
    category: 'Location',
    title: 'Poll Location Enabler Status',
    summary: 'Device polls every 10s with deviceId, locked, and screenOn booleans; returns enable/disable only when unlocked with screenOn=true.',
    auth: 'X-API-Key: ak_live_... or Bearer',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-location-toggle-status'
  },
  {
    id: 'post-location-toggle-command',
    method: 'POST',
    path: '/api/v1/location/toggle-command',
    category: 'Location',
    title: 'Trigger Location ON / OFF Command',
    summary: 'Queue a pending Turn Location ON ("enable"), Turn Location OFF ("disable"), or "cancel" command for a device.',
    auth: 'Authorization: Bearer <token>',
    authType: 'bearer',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: null
  },
  {
    id: 'get-call-recordings',
    method: 'GET',
    path: '/api/v1/call-recording',
    category: 'Call Recordings',
    title: 'List Call Recordings',
    summary: 'List recorded cellular and VoIP call audio clips per device with playable Range-streamable URLs.',
    auth: 'Authorization: Bearer <token> or X-API-Key',
    authType: 'apiKeyOrBearer',
    contentType: 'application/json',
    badgeClass: 'badge-cyan',
    hasPlayground: 'get-call-recordings'
  }
];

export function ApiDocs({ apiKeys, preselectedKey, onScreenshotUploaded }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  // Role-based visibility:
  // - Normal user: ONLY POST APIs are shown
  // - Super Admin: ALL APIs are shown
  const availableEndpoints = isAdmin
    ? API_ENDPOINTS
    : API_ENDPOINTS.filter((ep) => ep.method === 'POST');

  const [selectedEndpointId, setSelectedEndpointId] = useState('post-screenshot-upload');
  const [activeLang, setActiveLang] = useState('curl');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [selectedKey, setSelectedKey] = useState(preselectedKey || (apiKeys?.[0]?.key || apiKeys?.[0]?.prefix || 'ak_live_YOUR_API_KEY'));
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Sync selectedEndpointId if it falls outside availableEndpoints
  useEffect(() => {
    if (!availableEndpoints.some((ep) => ep.id === selectedEndpointId)) {
      if (availableEndpoints.length > 0) {
        setSelectedEndpointId(availableEndpoints[0].id);
      }
    }
  }, [availableEndpoints, selectedEndpointId]);

  useEffect(() => {
    if ((!selectedKey || selectedKey === 'ak_live_YOUR_API_KEY') && apiKeys && apiKeys.length > 0) {
      setSelectedKey(preselectedKey || apiKeys[0].key || apiKeys[0].prefix);
    }
  }, [apiKeys, preselectedKey, selectedKey]);

  // Playground state: Screenshots
  const [testFile, setTestFile] = useState(null);
  const [testTitle, setTestTitle] = useState('Docs Playground Test');
  const [testDeviceId, setTestDeviceId] = useState('pixel-7-pro-01');
  const [testBrand, setTestBrand] = useState('Google');
  const [testModel, setTestModel] = useState('Pixel 7 Pro');
  const [testPackageName, setTestPackageName] = useState('com.example.myapp');
  const [testScreenShotType, setTestScreenShotType] = useState('auto');
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);
  const [testError, setTestError] = useState(null);

  // Playground state: Notifications
  const [testNotificationText, setTestNotificationText] = useState('WhatsApp: Verification code 849201 received on device.');
  const [testNotifDeviceId, setTestNotifDeviceId] = useState('pixel-7-pro-01');
  const [testNotifBrand, setTestNotifBrand] = useState('Google');
  const [testNotifModel, setTestNotifModel] = useState('Pixel 7 Pro');
  const [testNotifPkg, setTestNotifPkg] = useState('com.whatsapp');
  const [notifResult, setNotifResult] = useState(null);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState(null);

  // Playground state: Exchange Secret
  const [testExchangeEmail, setTestExchangeEmail] = useState('');
  const [testExchangeCode, setTestExchangeCode] = useState('');
  const [testClientName, setTestClientName] = useState('Docs Playground Device');
  const [exchangeResult, setExchangeResult] = useState(null);
  const [exchangeLoading, setExchangeLoading] = useState(false);
  const [exchangeError, setExchangeError] = useState(null);

  useEffect(() => {
    if (user?.email && !testExchangeEmail) {
      setTestExchangeEmail(user.email);
    }
  }, [user, testExchangeEmail]);

  const handleTestExchangeSecret = async (e) => {
    e.preventDefault();
    setExchangeLoading(true);
    setExchangeError(null);
    setExchangeResult(null);

    try {
      const res = await api.exchangeSecretCode({
        email: testExchangeEmail,
        secretCode: testExchangeCode,
        clientName: testClientName
      });
      setExchangeResult(res);
      if (res?.data?.apiKey) {
        setSelectedKey(res.data.apiKey);
      }
    } catch (err) {
      setExchangeError(err.message || 'Failed to exchange secret code');
    } finally {
      setExchangeLoading(false);
    }
  };

  // Playground state: Contacts
  const [testContactDeviceId, setTestContactDeviceId] = useState('pixel-7-pro-01');
  const [testContactName, setTestContactName] = useState('Jane Doe');
  const [testContactPhone, setTestContactPhone] = useState('+1-555-0142');
  const [testContactEmail, setTestContactEmail] = useState('jane.doe@example.com');
  const [testContactCompany, setTestContactCompany] = useState('Acme Labs');
  const [contactResult, setContactResult] = useState(null);
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState(null);

  // Playground state: Call Logs
  const [testCallDeviceId, setTestCallDeviceId] = useState('pixel-7-pro-01');
  const [testCallPhone, setTestCallPhone] = useState('+1-555-0199');
  const [testCallContactName, setTestCallContactName] = useState('Alex Support');
  const [testCallType, setTestCallType] = useState('incoming');
  const [testCallDuration, setTestCallDuration] = useState('142');
  const [callResult, setCallResult] = useState(null);
  const [callLoading, setCallLoading] = useState(false);
  const [callError, setCallError] = useState(null);

  // Playground state: Gallery Media (Photos & Videos)
  const [testGalleryFile, setTestGalleryFile] = useState(null);
  const [testGalleryDeviceId, setTestGalleryDeviceId] = useState('pixel-7-pro-01');
  const [testGalleryAlbum, setTestGalleryAlbum] = useState('Camera');
  const [testGalleryTitle, setTestGalleryTitle] = useState('');
  const [galleryResult, setGalleryResult] = useState(null);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState(null);

  // Playground state: Activity Timeline
  const [testTimelineDeviceId, setTestTimelineDeviceId] = useState('a1b2c3d4e5f6g7h8');
  const [testTimelineBrand, setTestTimelineBrand] = useState('OnePlus');
  const [testTimelineModel, setTestTimelineModel] = useState('CPH2619');
  const [testTimelinePkg, setTestTimelinePkg] = useState('com.whatsapp');
  const [testTimelineAppName, setTestTimelineAppName] = useState('WhatsApp');
  const [testTimelineClass, setTestTimelineClass] = useState('com.whatsapp.HomeActivity');
  const [testTimelineType, setTestTimelineType] = useState('APP_OPENED');
  const [timelineResult, setTimelineResult] = useState(null);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [timelineError, setTimelineError] = useState(null);

  // Playground state: Generic Telemetry Sync JSON
  const [telemetryJsonBody, setTelemetryJsonBody] = useState('');
  const [telemetryPgResult, setTelemetryPgResult] = useState(null);
  const [telemetryPgLoading, setTelemetryPgLoading] = useState(false);
  const [telemetryPgError, setTelemetryPgError] = useState(null);

  // Playground state: Query GET
  const [queryDeviceId, setQueryDeviceId] = useState('');
  const [queryResult, setQueryResult] = useState(null);
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState(null);

  const displayKey = selectedKey || 'ak_live_YOUR_API_KEY';
  const displayHost = typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : 'http://localhost:5000';

  const selectedEndpoint = availableEndpoints.find((ep) => ep.id === selectedEndpointId) || availableEndpoints[0];

  // Derive unique categories from available endpoints
  const categories = ['All', ...new Set(availableEndpoints.map((ep) => ep.category))];

  // Filter endpoints by category & search query, segregated cleanly by category order
  const orderedCategoryList = categories.filter((c) => c !== 'All');
  const filteredEndpoints = availableEndpoints
    .filter((ep) => {
      const matchesCategory = categoryFilter === 'All' || ep.category === categoryFilter;
      const matchesSearch = !searchQuery.trim() ||
        ep.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ep.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ep.method.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ep.summary.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    })
    .slice()
    .sort((a, b) => orderedCategoryList.indexOf(a.category) - orderedCategoryList.indexOf(b.category));

  const groupedFilteredEndpoints = orderedCategoryList
    .map((cat) => ({
      category: cat,
      items: filteredEndpoints.filter((ep) => ep.category === cat)
    }))
    .filter((g) => g.items.length > 0);

  const generateSnippets = (ep) => {
    switch (ep.id) {
      case 'post-screenshot-upload':
        return {
          curl: `# Ingest screenshot image via multipart/form-data
curl -X POST ${displayHost}/api/v1/screenshots/upload \\
  -H "X-API-Key: ${displayKey}" \\
  -F "file=@screenshot.png" \\
  -F "deviceId=pixel-7-pro-01" \\
  -F "brand=Google" \\
  -F "model=Pixel 7 Pro" \\
  -F "packageName=com.example.myapp" \\
  -F "screenShotType=auto" \\
  -F "title=Dashboard Capture" \\
  -F "tags=qa,automated"`,

          python: `# Ingest screenshot image using Python (requests)
import requests

url = "${displayHost}/api/v1/screenshots/upload"
headers = {"X-API-Key": "${displayKey}"}

with open("screenshot.png", "rb") as img:
    files = {"file": img}
    data = {
        "deviceId": "pixel-7-pro-01",
        "brand": "Google",
        "model": "Pixel 7 Pro",
        "packageName": "com.example.myapp",
        "screenShotType": "auto",
        "title": "Dashboard Capture",
        "tags": "qa,automated"
    }
    response = requests.post(url, headers=headers, files=files, data=data)

print(response.json())`,

          node: `// Ingest screenshot image using Node.js (fetch)
import fs from 'node:fs';

const formData = new FormData();
const fileBuffer = fs.readFileSync('screenshot.png');
formData.append('file', new Blob([fileBuffer], { type: 'image/png' }), 'screenshot.png');
formData.append('deviceId', 'pixel-7-pro-01');
formData.append('brand', 'Google');
formData.append('model', 'Pixel 7 Pro');
formData.append('packageName', 'com.example.myapp');
formData.append('screenShotType', 'auto');

const response = await fetch('${displayHost}/api/v1/screenshots/upload', {
  method: 'POST',
  headers: { 'X-API-Key': '${displayKey}' },
  body: formData
});

const data = await response.json();
console.log(data);`,

          powershell: `# Ingest screenshot image using PowerShell
$headers = @{ "X-API-Key" = "${displayKey}" }
$form = @{
  file = Get-Item ".\\screenshot.png"
  deviceId = "pixel-7-pro-01"
  brand = "Google"
  model = "Pixel 7 Pro"
  packageName = "com.example.myapp"
  screenShotType = "auto"
}

$response = Invoke-RestMethod -Uri "${displayHost}/api/v1/screenshots/upload" \`
  -Method Post -Headers $headers -Form $form
Write-Host "Uploaded screenshot URL: $($response.data.url)"`
        };

      case 'post-notification-received':
        return {
          curl: `# Send device notification string (max 300 chars) via JSON
curl -X POST ${displayHost}/api/v1/notifications/received \\
  -H "X-API-Key: ${displayKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "notification": "WhatsApp: New verification code received - 482913",
    "deviceId": "pixel-7-pro-01",
    "brand": "Google",
    "model": "Pixel 7 Pro",
    "packageName": "com.whatsapp"
  }'`,

          python: `# Send device notification string using Python
import requests

url = "${displayHost}/api/v1/notifications/received"
headers = {
    "X-API-Key": "${displayKey}",
    "Content-Type": "application/json"
}
payload = {
    "notification": "WhatsApp: New verification code received - 482913",
    "deviceId": "pixel-7-pro-01",
    "brand": "Google",
    "model": "Pixel 7 Pro",
    "packageName": "com.whatsapp"
}

response = requests.post(url, headers=headers, json=payload)
print(response.json())`,

          node: `// Send device notification string using Node.js
const response = await fetch('${displayHost}/api/v1/notifications/received', {
  method: 'POST',
  headers: {
    'X-API-Key': '${displayKey}',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    notification: 'WhatsApp: New verification code received - 482913',
    deviceId: 'pixel-7-pro-01',
    brand: 'Google',
    model: 'Pixel 7 Pro',
    packageName: 'com.whatsapp'
  })
});

const data = await response.json();
console.log('Result:', data);`,

          powershell: `# Send device notification string using PowerShell
$headers = @{
  "X-API-Key" = "${displayKey}"
  "Content-Type" = "application/json"
}
$body = @{
  notification = "WhatsApp: New verification code received - 482913"
  deviceId = "pixel-7-pro-01"
  brand = "Google"
  model = "Pixel 7 Pro"
  packageName = "com.whatsapp"
} | ConvertTo-Json

$response = Invoke-RestMethod -Uri "${displayHost}/api/v1/notifications/received" \`
  -Method Post -Headers $headers -Body $body

Write-Host "Notification recorded: $($response.data.id)"`
        };

      case 'post-exchange-secret':
        return {
          curl: `# Exchange Account Email & 8-Char Alphanumeric Pairing Code for an Active API Key
curl -X POST ${displayHost}/api/v1/auth/exchange-secret \\
  -H "Content-Type: application/json" \\
  -d '{
    "email": "user@example.com",
    "secretCode": "A7B9K2M4",
    "clientName": "Companion Device"
  }'`,

          python: `# Exchange Account Email & 8-Char Pairing Code using Python
import requests

url = "${displayHost}/api/v1/auth/exchange-secret"
payload = {
    "email": "user@example.com",
    "secretCode": "A7B9K2M4",
    "clientName": "Python Client"
}

response = requests.post(url, json=payload)
data = response.json()
print("Retrieved API Key:", data["data"]["apiKey"])`,

          node: `// Exchange Account Email & 8-Char Pairing Code using Node.js
const response = await fetch('${displayHost}/api/v1/auth/exchange-secret', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'user@example.com',
    secretCode: 'A7B9K2M4',
    clientName: 'Companion App'
  })
});

const data = await response.json();
console.log('Retrieved API Key:', data.data.apiKey);`,

          powershell: `# Exchange Account Email & 8-Char Pairing Code using PowerShell
$body = @{
  email = "user@example.com"
  secretCode = "A7B9K2M4"
  clientName = "PowerShell Script"
} | ConvertTo-Json

$response = Invoke-RestMethod -Uri "${displayHost}/api/v1/auth/exchange-secret" \`
  -Method Post -ContentType "application/json" -Body $body

Write-Host "Retrieved API Key: $($response.data.apiKey)"`
        };

      case 'get-screenshots':
        return {
          curl: `# Query screenshots list filtered by device & capture type
curl -X GET "${displayHost}/api/v1/screenshots?deviceId=pixel-7-pro-01&screenShotType=auto" \\
  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,

          python: `# Query screenshots list using Python
import requests

url = "${displayHost}/api/v1/screenshots"
params = {"deviceId": "pixel-7-pro-01", "screenShotType": "auto"}
headers = {"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}

response = requests.get(url, headers=headers, params=params)
print(response.json())`,

          node: `// Query screenshots list using Node.js
const response = await fetch('${displayHost}/api/v1/screenshots?deviceId=pixel-7-pro-01&screenShotType=auto', {
  headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' }
});
const data = await response.json();
console.log(data);`,

          powershell: `# Query screenshots list using PowerShell
$headers = @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }
$response = Invoke-RestMethod -Uri "${displayHost}/api/v1/screenshots?deviceId=pixel-7-pro-01&screenShotType=auto" \`
  -Method Get -Headers $headers
Write-Host "Count: $($response.data.length)"`
        };

      case 'get-notifications':
        return {
          curl: `# Query received device notifications filtered by device
curl -X GET "${displayHost}/api/v1/notifications?deviceId=pixel-7-pro-01" \\
  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,

          python: `# Query device notifications using Python
import requests

url = "${displayHost}/api/v1/notifications"
params = {"deviceId": "pixel-7-pro-01"}
headers = {"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}

response = requests.get(url, headers=headers, params=params)
print(response.json())`,

          node: `// Query device notifications using Node.js
const response = await fetch('${displayHost}/api/v1/notifications?deviceId=pixel-7-pro-01', {
  headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' }
});
const data = await response.json();
console.log(data);`,

          powershell: `# Query device notifications using PowerShell
$headers = @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }
$response = Invoke-RestMethod -Uri "${displayHost}/api/v1/notifications?deviceId=pixel-7-pro-01" \`
  -Method Get -Headers $headers
Write-Host "Count: $($response.data.length)"`
        };

      case 'delete-screenshot':
        return {
          curl: `# Delete screenshot asset by ID
curl -X DELETE "${displayHost}/api/v1/screenshots/SCREENSHOT_ID" \\
  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,

          python: `# Delete screenshot using Python
import requests
url = "${displayHost}/api/v1/screenshots/SCREENSHOT_ID"
headers = {"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}
response = requests.delete(url, headers=headers)
print(response.json())`,

          node: `// Delete screenshot using Node.js
const response = await fetch('${displayHost}/api/v1/screenshots/SCREENSHOT_ID', {
  method: 'DELETE',
  headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' }
});
console.log(await response.json());`,

          powershell: `# Delete screenshot using PowerShell
$headers = @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }
$response = Invoke-RestMethod -Uri "${displayHost}/api/v1/screenshots/SCREENSHOT_ID" -Method Delete -Headers $headers
Write-Host "Deleted status: $($response.success)"`
        };

      case 'delete-notification':
        return {
          curl: `# Delete notification record by ID
curl -X DELETE "${displayHost}/api/v1/notifications/NOTIFICATION_ID" \\
  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,

          python: `# Delete notification using Python
import requests
url = "${displayHost}/api/v1/notifications/NOTIFICATION_ID"
headers = {"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}
response = requests.delete(url, headers=headers)
print(response.json())`,

          node: `// Delete notification using Node.js
const response = await fetch('${displayHost}/api/v1/notifications/NOTIFICATION_ID', {
  method: 'DELETE',
  headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' }
});
console.log(await response.json());`,

          powershell: `# Delete notification using PowerShell
$headers = @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }
$response = Invoke-RestMethod -Uri "${displayHost}/api/v1/notifications/NOTIFICATION_ID" -Method Delete -Headers $headers
Write-Host "Deleted: $($response.success)"`
        };

      case 'get-admin-users':
        return {
          curl: `# Super Admin: List all registered developers, keys, and device usage
curl -X GET "${displayHost}/api/v1/admin/users" \\
  -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,

          python: `# Super Admin: List all users using Python
import requests
url = "${displayHost}/api/v1/admin/users"
headers = {"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}
response = requests.get(url, headers=headers)
print(response.json())`,

          node: `// Super Admin: List all users using Node.js
const response = await fetch('${displayHost}/api/v1/admin/users', {
  headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' }
});
console.log(await response.json());`,

          powershell: `# Super Admin: List users using PowerShell
$headers = @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }
Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/users" -Method Get -Headers $headers`
        };

      case 'get-admin-stats':
        return {
          curl: `# Super Admin: Retrieve aggregate platform metrics
curl -X GET "${displayHost}/api/v1/admin/stats" \\
  -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,

          python: `# Super Admin: Platform stats using Python
import requests
url = "${displayHost}/api/v1/admin/stats"
headers = {"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}
print(requests.get(url, headers=headers).json())`,

          node: `// Super Admin: Platform stats using Node.js
const response = await fetch('${displayHost}/api/v1/admin/stats', {
  headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' }
});
console.log(await response.json());`,

          powershell: `# Super Admin: Stats using PowerShell
$headers = @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }
Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/stats" -Method Get -Headers $headers`
        };

      case 'get-admin-screenshots':
        return {
          curl: `# Super Admin: Retrieve cross-tenant screenshots live feed
curl -X GET "${displayHost}/api/v1/admin/screenshots?page=1&limit=50" \\
  -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,

          python: `# Super Admin: Global screenshots using Python
import requests
url = "${displayHost}/api/v1/admin/screenshots"
headers = {"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}
print(requests.get(url, headers=headers).json())`,

          node: `// Super Admin: Global screenshots using Node.js
const response = await fetch('${displayHost}/api/v1/admin/screenshots', {
  headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' }
});
console.log(await response.json());`,

          powershell: `# Super Admin: Global screenshots using PowerShell
$headers = @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }
Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/screenshots" -Method Get -Headers $headers`
        };

      case 'get-admin-notifications':
        return {
          curl: `# Super Admin: Retrieve cross-tenant notifications stream
curl -X GET "${displayHost}/api/v1/admin/notifications?page=1&limit=50" \\
  -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,

          python: `# Super Admin: Global notifications using Python
import requests
url = "${displayHost}/api/v1/admin/notifications"
headers = {"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}
print(requests.get(url, headers=headers).json())`,

          node: `// Super Admin: Global notifications using Node.js
const response = await fetch('${displayHost}/api/v1/admin/notifications', {
  headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' }
});
console.log(await response.json());`,

          powershell: `# Super Admin: Global notifications using PowerShell
$headers = @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }
Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/notifications" -Method Get -Headers $headers`
        };

      case 'post-contacts':
        return {
          curl: `# Sync device contacts (single object or contacts array)
curl -X POST ${displayHost}/api/v1/contacts \\
  -H "X-API-Key: ${displayKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "deviceId": "pixel-7-pro-01",
    "brand": "Google",
    "model": "Pixel 7 Pro",
    "contacts": [
      {
        "name": "Jane Doe",
        "phoneNumber": "+1-555-0142",
        "email": "jane@example.com",
        "company": "Acme Labs"
      }
    ]
  }'`,

          python: `# Sync device contacts using Python
import requests

url = "${displayHost}/api/v1/contacts"
headers = {
    "X-API-Key": "${displayKey}",
    "Content-Type": "application/json"
}
payload = {
    "deviceId": "pixel-7-pro-01",
    "brand": "Google",
    "model": "Pixel 7 Pro",
    "contacts": [
        {
            "name": "Jane Doe",
            "phoneNumber": "+1-555-0142",
            "email": "jane@example.com",
            "company": "Acme Labs"
        }
    ]
}

response = requests.post(url, headers=headers, json=payload)
print(response.json())`,

          node: `// Sync device contacts using Node.js
const response = await fetch('${displayHost}/api/v1/contacts', {
  method: 'POST',
  headers: {
    'X-API-Key': '${displayKey}',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    deviceId: 'pixel-7-pro-01',
    brand: 'Google',
    model: 'Pixel 7 Pro',
    contacts: [
      {
        name: 'Jane Doe',
        phoneNumber: '+1-555-0142',
        email: 'jane@example.com',
        company: 'Acme Labs'
      }
    ]
  })
});

console.log(await response.json());`,

          powershell: `# Sync device contacts using PowerShell
$headers = @{
  "X-API-Key" = "${displayKey}"
  "Content-Type" = "application/json"
}
$body = @{
  deviceId = "pixel-7-pro-01"
  brand = "Google"
  model = "Pixel 7 Pro"
  contacts = @(
    @{ name = "Jane Doe"; phoneNumber = "+1-555-0142"; email = "jane@example.com" }
  )
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Uri "${displayHost}/api/v1/contacts" -Method Post -Headers $headers -Body $body`
        };

      case 'post-call-logs':
        return {
          curl: `# Sync device call logs (also accepts POST ${displayHost}/api/v1/call-logs)
curl -X POST ${displayHost}/api/v1/call-logs/sync \\
  -H "X-API-Key: ${displayKey}" \\
  -H "Content-Type: application/json; charset=UTF-8" \\
  -d '{
    "deviceId": "07480d86c7153de4",
    "brand": "OnePlus",
    "model": "CPH2619",
    "collectedAt": 1796974805000,
    "callLogs": [
      {
        "phoneNumber": "+919876543210",
        "contactName": "Alex Support",
        "callType": "incoming",
        "durationSeconds": 142,
        "timestamp": 1796974600000,
        "date": "2026-12-11 13:06:40"
      }
    ]
  }'`,

          python: `# Sync device call logs using Python
import requests

url = "${displayHost}/api/v1/call-logs/sync"
headers = {
    "X-API-Key": "${displayKey}",
    "Content-Type": "application/json; charset=UTF-8"
}
payload = {
    "deviceId": "07480d86c7153de4",
    "brand": "OnePlus",
    "model": "CPH2619",
    "collectedAt": 1796974805000,
    "callLogs": [
        {
            "phoneNumber": "+919876543210",
            "contactName": "Alex Support",
            "callType": "incoming",
            "durationSeconds": 142,
            "timestamp": 1796974600000,
            "date": "2026-12-11 13:06:40"
        }
    ]
}

response = requests.post(url, headers=headers, json=payload)
print(response.json())`,

          node: `// Sync device call logs using Node.js
const response = await fetch('${displayHost}/api/v1/call-logs/sync', {
  method: 'POST',
  headers: {
    'X-API-Key': '${displayKey}',
    'Content-Type': 'application/json; charset=UTF-8'
  },
  body: JSON.stringify({
    deviceId: '07480d86c7153de4',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796974805000,
    callLogs: [
      {
        phoneNumber: '+919876543210',
        contactName: 'Alex Support',
        callType: 'incoming',
        durationSeconds: 142,
        timestamp: 1796974600000,
        date: '2026-12-11 13:06:40'
      }
    ]
  })
});

console.log(await response.json());`,

          powershell: `# Sync device call logs using PowerShell
$headers = @{
  "X-API-Key" = "${displayKey}"
  "Content-Type" = "application/json; charset=UTF-8"
}
$body = @{
  deviceId = "07480d86c7153de4"
  brand = "OnePlus"
  model = "CPH2619"
  collectedAt = 1796974805000
  callLogs = @(
    @{
      phoneNumber = "+919876543210"
      contactName = "Alex Support"
      callType = "incoming"
      durationSeconds = 142
      timestamp = 1796974600000
      date = "2026-12-11 13:06:40"
    }
  )
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Uri "${displayHost}/api/v1/call-logs/sync" -Method Post -Headers $headers -Body $body`
        };

      case 'get-contacts':
        return {
          curl: `# Query device contacts
curl -X GET "${displayHost}/api/v1/contacts?deviceId=pixel-7-pro-01" \\
  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,

          python: `import requests
headers = {"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}
print(requests.get("${displayHost}/api/v1/contacts", headers=headers, params={"deviceId": "pixel-7-pro-01"}).json())`,

          node: `const res = await fetch('${displayHost}/api/v1/contacts?deviceId=pixel-7-pro-01', {
  headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' }
});
console.log(await res.json());`,

          powershell: `$headers = @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }
Invoke-RestMethod -Uri "${displayHost}/api/v1/contacts?deviceId=pixel-7-pro-01" -Method Get -Headers $headers`
        };

      case 'get-call-logs':
        return {
          curl: `# Query device call logs
curl -X GET "${displayHost}/api/v1/call-logs?deviceId=pixel-7-pro-01&callType=incoming" \\
  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,

          python: `import requests
headers = {"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}
print(requests.get("${displayHost}/api/v1/call-logs", headers=headers, params={"deviceId": "pixel-7-pro-01"}).json())`,

          node: `const res = await fetch('${displayHost}/api/v1/call-logs?deviceId=pixel-7-pro-01', {
  headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' }
});
console.log(await res.json());`,

          powershell: `$headers = @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }
Invoke-RestMethod -Uri "${displayHost}/api/v1/call-logs?deviceId=pixel-7-pro-01" -Method Get -Headers $headers`
        };

      case 'delete-contact':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/contacts/CONTACT_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/contacts/CONTACT_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/contacts/CONTACT_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/contacts/CONTACT_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'delete-call-log':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/call-logs/CALL_LOG_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/call-logs/CALL_LOG_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/call-logs/CALL_LOG_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/call-logs/CALL_LOG_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-admin-contacts':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/admin/contacts?page=1&limit=50" -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/admin/contacts", headers={"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/admin/contacts', { headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/contacts" -Method Get -Headers @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }`
        };

      case 'get-admin-call-logs':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/admin/call-logs?page=1&limit=50" -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/admin/call-logs", headers={"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/admin/call-logs', { headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/call-logs" -Method Get -Headers @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }`
        };

      case 'post-gallery-upload':
        return {
          curl: `# Upload gallery photo or video (supports single "file" or multiple "files", up to 200MB each)
curl -X POST ${displayHost}/api/v1/gallery/upload \\
  -H "X-API-Key: ${displayKey}" \\
  -F "file=@vacation_video.mp4" \\
  -F "deviceId=pixel-7-pro-01" \\
  -F "brand=Google" \\
  -F "model=Pixel 7 Pro" \\
  -F "album=Camera" \\
  -F "durationSeconds=18"`,

          python: `# Upload gallery photo or video using Python
import requests

url = "${displayHost}/api/v1/gallery/upload"
headers = {"X-API-Key": "${displayKey}"}

with open("vacation_video.mp4", "rb") as media:
    files = {"file": media}
    data = {
        "deviceId": "pixel-7-pro-01",
        "brand": "Google",
        "model": "Pixel 7 Pro",
        "album": "Camera",
        "durationSeconds": 18
    }
    response = requests.post(url, headers=headers, files=files, data=data)

print(response.json())`,

          node: `// Upload gallery photo or video using Node.js (fetch)
import fs from 'node:fs';

const formData = new FormData();
const buffer = fs.readFileSync('photo.jpg');
formData.append('file', new Blob([buffer], { type: 'image/jpeg' }), 'photo.jpg');
formData.append('deviceId', 'pixel-7-pro-01');
formData.append('album', 'Camera');

const response = await fetch('${displayHost}/api/v1/gallery/upload', {
  method: 'POST',
  headers: { 'X-API-Key': '${displayKey}' },
  body: formData
});

console.log(await response.json());`,

          powershell: `# Upload gallery photo or video using PowerShell
$headers = @{ "X-API-Key" = "${displayKey}" }
$form = @{
  file = Get-Item ".\\photo.jpg"
  deviceId = "pixel-7-pro-01"
  album = "Camera"
}
Invoke-RestMethod -Uri "${displayHost}/api/v1/gallery/upload" -Method Post -Headers $headers -Form $form`
        };

      case 'get-gallery':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/gallery?deviceId=pixel-7-pro-01&mediaType=video" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/gallery", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "pixel-7-pro-01"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/gallery?deviceId=pixel-7-pro-01', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/gallery?deviceId=pixel-7-pro-01" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'delete-gallery':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/gallery/MEDIA_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/gallery/MEDIA_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/gallery/MEDIA_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/gallery/MEDIA_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-admin-gallery':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/admin/gallery?page=1&limit=50" -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/admin/gallery", headers={"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/admin/gallery', { headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/gallery" -Method Get -Headers @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }`
        };

      case 'post-timeline':
        return {
          curl: `# Upload device activity timeline batch
curl -X POST ${displayHost}/api/v1/timeline \\
  -H "X-API-Key: ${displayKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "deviceId": "a1b2c3d4e5f6g7h8",
    "brand": "OnePlus",
    "model": "CPH2619",
    "collectedAt": 1796896458000,
    "count": 2,
    "events": [
      {
        "packageName": "com.whatsapp",
        "appName": "WhatsApp",
        "className": "com.whatsapp.HomeActivity",
        "eventType": "APP_OPENED",
        "timestamp": 1796896400000,
        "date": "2026-12-10 15:23:20"
      },
      {
        "packageName": "com.whatsapp",
        "appName": "WhatsApp",
        "className": "com.whatsapp.HomeActivity",
        "eventType": "APP_CLOSED",
        "timestamp": 1796896450000,
        "date": "2026-12-10 15:24:10"
      }
    ]
  }'`,

          python: `# Upload device activity timeline using Python
import requests

url = "${displayHost}/api/v1/timeline"
headers = {
    "X-API-Key": "${displayKey}",
    "Content-Type": "application/json"
}
payload = {
    "deviceId": "a1b2c3d4e5f6g7h8",
    "brand": "OnePlus",
    "model": "CPH2619",
    "collectedAt": 1796896458000,
    "count": 2,
    "events": [
        {
            "packageName": "com.whatsapp",
            "appName": "WhatsApp",
            "className": "com.whatsapp.HomeActivity",
            "eventType": "APP_OPENED",
            "timestamp": 1796896400000,
            "date": "2026-12-10 15:23:20"
        },
        {
            "packageName": "com.whatsapp",
            "appName": "WhatsApp",
            "className": "com.whatsapp.HomeActivity",
            "eventType": "APP_CLOSED",
            "timestamp": 1796896450000,
            "date": "2026-12-10 15:24:10"
        }
    ]
}

response = requests.post(url, headers=headers, json=payload)
print(response.json())`,

          node: `// Upload device activity timeline using Node.js
const response = await fetch('${displayHost}/api/v1/timeline', {
  method: 'POST',
  headers: {
    'X-API-Key': '${displayKey}',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    deviceId: 'a1b2c3d4e5f6g7h8',
    brand: 'OnePlus',
    model: 'CPH2619',
    collectedAt: 1796896458000,
    count: 2,
    events: [
      {
        packageName: 'com.whatsapp',
        appName: 'WhatsApp',
        className: 'com.whatsapp.HomeActivity',
        eventType: 'APP_OPENED',
        timestamp: 1796896400000,
        date: '2026-12-10 15:23:20'
      },
      {
        packageName: 'com.whatsapp',
        appName: 'WhatsApp',
        className: 'com.whatsapp.HomeActivity',
        eventType: 'APP_CLOSED',
        timestamp: 1796896450000,
        date: '2026-12-10 15:24:10'
      }
    ]
  })
});

console.log(await response.json());`,

          powershell: `# Upload device activity timeline using PowerShell
$headers = @{
  "X-API-Key" = "${displayKey}"
  "Content-Type" = "application/json"
}
$body = @{
  deviceId = "a1b2c3d4e5f6g7h8"
  brand = "OnePlus"
  model = "CPH2619"
  collectedAt = 1796896458000
  count = 2
  events = @(
    @{ packageName = "com.whatsapp"; appName = "WhatsApp"; className = "com.whatsapp.HomeActivity"; eventType = "APP_OPENED"; timestamp = 1796896400000; date = "2026-12-10 15:23:20" }
  )
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Uri "${displayHost}/api/v1/timeline" -Method Post -Headers $headers -Body $body`
        };

      case 'get-timeline':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/timeline?deviceId=a1b2c3d4e5f6g7h8&eventType=APP_OPENED" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/timeline", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/timeline?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/timeline?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'delete-timeline':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/timeline/EVENT_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/timeline/EVENT_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/timeline/EVENT_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/timeline/EVENT_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-admin-timeline':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/admin/timeline?page=1&limit=100" -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/admin/timeline", headers={"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/admin/timeline', { headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/timeline" -Method Get -Headers @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }`
        };

      case 'post-sms':
      case 'post-location':
      case 'post-emails':
      case 'post-keywords':
      case 'post-wifi':
      case 'post-apps':
      case 'post-browser': {
        const key = ep.id.replace('post-', '');
        const sample = TELEMETRY_SAMPLE_PAYLOADS[key];
        const jsonPretty = JSON.stringify(sample, null, 2);
        return {
          curl: `# Sync ${ep.category} payload\ncurl -X POST ${displayHost}/api/v1/${key}/sync \\\n  -H "X-API-Key: ${displayKey}" \\\n  -H "Content-Type: application/json; charset=UTF-8" \\\n  -d '${jsonPretty}'`,
          python: `# Sync ${ep.category} using Python\nimport requests\n\nurl = "${displayHost}/api/v1/${key}/sync"\nheaders = {\n    "X-API-Key": "${displayKey}",\n    "Content-Type": "application/json; charset=UTF-8"\n}\npayload = ${jsonPretty.replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None')}\n\nprint(requests.post(url, headers=headers, json=payload).json())`,
          node: `// Sync ${ep.category} using Node.js\nconst response = await fetch('${displayHost}/api/v1/${key}/sync', {\n  method: 'POST',\n  headers: {\n    'X-API-Key': '${displayKey}',\n    'Content-Type': 'application/json; charset=UTF-8'\n  },\n  body: JSON.stringify(${jsonPretty})\n});\nconsole.log(await response.json());`,
          powershell: `# Sync ${ep.category} using PowerShell\n$headers = @{ "X-API-Key" = "${displayKey}"; "Content-Type" = "application/json; charset=UTF-8" }\n$body = @'\n${jsonPretty}\n'@\nInvoke-RestMethod -Uri "${displayHost}/api/v1/${key}/sync" -Method Post -Headers $headers -Body $body`
        };
      }

      case 'get-sms':
      case 'get-location':
      case 'get-emails':
      case 'get-keywords':
      case 'get-wifi':
      case 'get-apps':
      case 'get-browser': {
        const key = ep.id.replace('get-', '');
        return {
          curl: `curl -X GET "${displayHost}/api/v1/${key}?deviceId=a1b2c3d4e5f6g7h8" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/${key}", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/${key}?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/${key}?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };
      }

      case 'get-admin-sms':
      case 'get-admin-location':
      case 'get-admin-emails':
      case 'get-admin-keywords':
      case 'get-admin-wifi':
      case 'get-admin-apps':
      case 'get-admin-browser': {
        const key = ep.id.replace('get-admin-', '');
        return {
          curl: `curl -X GET "${displayHost}/api/v1/admin/${key}?page=1&limit=100" -H "Authorization: Bearer <ADMIN_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/admin/${key}", headers={"Authorization": "Bearer <ADMIN_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/admin/${key}', { headers: { 'Authorization': 'Bearer <ADMIN_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/admin/${key}" -Method Get -Headers @{ "Authorization" = "Bearer <ADMIN_SESSION_TOKEN>" }`
        };
      }

      case 'get-stream-status':
        return {
          curl: `# App polls whether live stream is active\ncurl -X GET "${displayHost}/api/v1/stream/status?deviceId=a1b2c3d4e5f6g7h8" \\\n  -H "X-API-Key: ${displayKey}"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/stream/status", headers={"X-API-Key": "${displayKey}"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/stream/status?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'X-API-Key': '${displayKey}' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/stream/status?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "X-API-Key" = "${displayKey}" }`
        };

      case 'post-stream-status':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/stream/status \\\n  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"deviceId":"a1b2c3d4e5f6g7h8","live":true}'`,
          python: `import requests\nprint(requests.post("${displayHost}/api/v1/stream/status", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, json={"deviceId": "a1b2c3d4e5f6g7h8", "live": True}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/stream/status', { method: 'POST', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>', 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', live: true }) });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/stream/status" -Method Post -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>"; "Content-Type" = "application/json" } -Body '{"deviceId":"a1b2c3d4e5f6g7h8","live":true}'`
        };

      case 'post-stream-frame':
        return {
          curl: `# App uploads compressed JPEG live stream frame\ncurl -X POST ${displayHost}/api/v1/stream/frame \\\n  -H "X-API-Key: ${displayKey}" \\\n  -F "file=@frame_1796896458000.jpg" \\\n  -F "deviceId=a1b2c3d4e5f6g7h8" \\\n  -F "brand=OnePlus" \\\n  -F "model=CPH2619" \\\n  -F "width=720" \\\n  -F "height=1600" \\\n  -F "timestamp=1796896458000"`,
          python: `import requests\nwith open("frame.jpg", "rb") as f:\n    r = requests.post("${displayHost}/api/v1/stream/frame", headers={"X-API-Key": "${displayKey}"}, files={"file": f}, data={"deviceId": "a1b2c3d4e5f6g7h8", "brand": "OnePlus", "model": "CPH2619", "width": "720", "height": "1600", "timestamp": "1796896458000"})\nprint(r.json())`,
          node: `// Upload JPEG live stream frame via multipart/form-data\nimport fs from 'node:fs';\nconst form = new FormData();\nform.append('file', new Blob([fs.readFileSync('frame.jpg')], { type: 'image/jpeg' }), 'frame.jpg');\nform.append('deviceId', 'a1b2c3d4e5f6g7h8');\nform.append('width', '720');\nform.append('height', '1600');\nform.append('timestamp', String(Date.now()));\nconst res = await fetch('${displayHost}/api/v1/stream/frame', { method: 'POST', headers: { 'X-API-Key': '${displayKey}' }, body: form });\nconsole.log(await res.json());`,
          powershell: `$form = @{ file = Get-Item ".\\frame.jpg"; deviceId = "a1b2c3d4e5f6g7h8"; width = "720"; height = "1600"; timestamp = "1796896458000" }\nInvoke-RestMethod -Uri "${displayHost}/api/v1/stream/frame" -Method Post -Headers @{ "X-API-Key" = "${displayKey}" } -Form $form`
        };

      case 'get-websites-blocked':
        return {
          curl: `# Fetch blacklist & whitelist rules for device\ncurl -X GET "${displayHost}/api/v1/websites/blocked?deviceId=a1b2c3d4e5f6g7h8" \\\n  -H "X-API-Key: ${displayKey}"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/websites/blocked", headers={"X-API-Key": "${displayKey}"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/websites/blocked?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'X-API-Key': '${displayKey}' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/websites/blocked?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "X-API-Key" = "${displayKey}" }`
        };

      case 'put-websites-blocked':
        return {
          curl: `curl -X PUT ${displayHost}/api/v1/websites/blocked \\\n  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"deviceId":"a1b2c3d4e5f6g7h8","blacklist":["pornhub.com","tinder.com","onlyfans.com"],"whitelist":["google.com","wikipedia.org"],"whitelistOnly":false}'`,
          python: `import requests\nprint(requests.put("${displayHost}/api/v1/websites/blocked", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, json={"deviceId": "a1b2c3d4e5f6g7h8", "blacklist": ["tinder.com"], "whitelist": ["google.com"], "whitelistOnly": False}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/websites/blocked', { method: 'PUT', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>', 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', blacklist: ['tinder.com'], whitelist: ['google.com'], whitelistOnly: false }) });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/websites/blocked" -Method Put -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>"; "Content-Type" = "application/json" } -Body '{"deviceId":"a1b2c3d4e5f6g7h8","blacklist":["tinder.com"],"whitelist":["google.com"],"whitelistOnly":false}'`
        };

      case 'post-website-blocked-attempt':
        return {
          curl: `# Report blocked website attempt\ncurl -X POST ${displayHost}/api/v1/websites/blocked-attempt \\\n  -H "X-API-Key: ${displayKey}" \\\n  -H "Content-Type: application/json; charset=UTF-8" \\\n  -d '{\n    "deviceId": "a1b2c3d4e5f6g7h8",\n    "brand": "OnePlus",\n    "model": "CPH2619",\n    "domain": "tinder.com",\n    "url": "https://tinder.com/",\n    "browserPackage": "com.android.chrome",\n    "timestamp": 1796896458000,\n    "date": "2026-12-10 18:11:59"\n  }'`,
          python: `import requests\npayload = {"deviceId": "a1b2c3d4e5f6g7h8", "brand": "OnePlus", "model": "CPH2619", "domain": "tinder.com", "url": "https://tinder.com/", "browserPackage": "com.android.chrome", "timestamp": 1796896458000, "date": "2026-12-10 18:11:59"}\nprint(requests.post("${displayHost}/api/v1/websites/blocked-attempt", headers={"X-API-Key": "${displayKey}"}, json=payload).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/websites/blocked-attempt', {\n  method: 'POST',\n  headers: { 'X-API-Key': '${displayKey}', 'Content-Type': 'application/json; charset=UTF-8' },\n  body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', brand: 'OnePlus', model: 'CPH2619', domain: 'tinder.com', url: 'https://tinder.com/', browserPackage: 'com.android.chrome', timestamp: 1796896458000, date: '2026-12-10 18:11:59' })\n});\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/websites/blocked-attempt" -Method Post -Headers @{ "X-API-Key" = "${displayKey}"; "Content-Type" = "application/json; charset=UTF-8" } -Body '{"deviceId":"a1b2c3d4e5f6g7h8","domain":"tinder.com","url":"https://tinder.com/","browserPackage":"com.android.chrome","timestamp":1796896458000,"date":"2026-12-10 18:11:59"}'`
        };

      case 'get-websites-attempts':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/websites/attempts?deviceId=a1b2c3d4e5f6g7h8" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/websites/attempts", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/websites/attempts?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/websites/attempts?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-surroundings-status':
        return {
          curl: `# Device polls every 5s for surroundings recording request\ncurl -X GET "${displayHost}/api/v1/surroundings/status?deviceId=a1b2c3d4e5f6g7h8" \\\n  -H "X-API-Key: ${displayKey}"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/surroundings/status", headers={"X-API-Key": "${displayKey}"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/surroundings/status?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'X-API-Key': '${displayKey}' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/surroundings/status?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "X-API-Key" = "${displayKey}" }`
        };

      case 'post-surroundings-upload':
        return {
          curl: `# Device uploads .m4a clip paired with requestId from /status\ncurl -X POST ${displayHost}/api/v1/surroundings/upload \\\n  -H "X-API-Key: ${displayKey}" \\\n  -F "file=@clip.m4a" \\\n  -F "deviceId=a1b2c3d4e5f6g7h8" \\\n  -F "requestId=srv_20261211_9f3a1c" \\\n  -F "durationMs=15000" \\\n  -F "sampleRate=44100" \\\n  -F "timestamp=1796896458000" \\\n  -F "brand=samsung" \\\n  -F "model=SM-G991B"`,
          python: `import requests\nwith open("clip.m4a", "rb") as audio:\n    r = requests.post("${displayHost}/api/v1/surroundings/upload", headers={"X-API-Key": "${displayKey}"}, files={"file": audio}, data={"deviceId": "a1b2c3d4e5f6g7h8", "requestId": "srv_20261211_9f3a1c", "durationMs": "15000", "sampleRate": "44100", "timestamp": "1796896458000", "brand": "samsung", "model": "SM-G991B"})\nprint(r.json())`,
          node: `import fs from 'node:fs';\nconst form = new FormData();\nform.append('file', new Blob([fs.readFileSync('clip.m4a')], { type: 'audio/mp4' }), 'clip.m4a');\nform.append('deviceId', 'a1b2c3d4e5f6g7h8');\nform.append('requestId', 'srv_20261211_9f3a1c');\nform.append('durationMs', '15000');\nform.append('sampleRate', '44100');\nform.append('timestamp', String(Date.now()));\nconst res = await fetch('${displayHost}/api/v1/surroundings/upload', { method: 'POST', headers: { 'X-API-Key': '${displayKey}' }, body: form });\nconsole.log(await res.json());`,
          powershell: `$form = @{ file = Get-Item ".\\clip.m4a"; deviceId = "a1b2c3d4e5f6g7h8"; requestId = "srv_20261211_9f3a1c"; durationMs = "15000"; sampleRate = "44100" }\nInvoke-RestMethod -Uri "${displayHost}/api/v1/surroundings/upload" -Method Post -Headers @{ "X-API-Key" = "${displayKey}" } -Form $form`
        };

      case 'post-surroundings-command':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/surroundings/command \\\n  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"deviceId":"a1b2c3d4e5f6g7h8","durationSec":15}'`,
          python: `import requests\nprint(requests.post("${displayHost}/api/v1/surroundings/command", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, json={"deviceId": "a1b2c3d4e5f6g7h8", "durationSec": 15}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/surroundings/command', { method: 'POST', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>', 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', durationSec: 15 }) });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/surroundings/command" -Method Post -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>"; "Content-Type" = "application/json" } -Body '{"deviceId":"a1b2c3d4e5f6g7h8","durationSec":15}'`
        };

      case 'get-surroundings-clips':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/surroundings/clips?deviceId=a1b2c3d4e5f6g7h8" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/surroundings/clips", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/surroundings/clips?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/surroundings/clips?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-apps-blocked':
        return {
          curl: `# Device polls every 60s for blocked app packages\ncurl -X GET "${displayHost}/api/v1/apps/blocked?deviceId=a1b2c3d4e5f6g7h8" \\\n  -H "X-API-Key: ${displayKey}"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/apps/blocked", headers={"X-API-Key": "${displayKey}"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/apps/blocked?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'X-API-Key': '${displayKey}' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/apps/blocked?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "X-API-Key" = "${displayKey}" }`
        };

      case 'put-apps-blocked':
        return {
          curl: `curl -X PUT ${displayHost}/api/v1/apps/blocked \\\n  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"deviceId":"a1b2c3d4e5f6g7h8","blockedApps":["com.instagram.android","com.netflix.mediaclient","com.zhiliaoapp.musically"]}'`,
          python: `import requests\npayload = {"deviceId": "a1b2c3d4e5f6g7h8", "blockedApps": ["com.instagram.android", "com.netflix.mediaclient", "com.zhiliaoapp.musically"]}\nprint(requests.put("${displayHost}/api/v1/apps/blocked", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, json=payload).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/apps/blocked', {\n  method: 'PUT',\n  headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>', 'Content-Type': 'application/json' },\n  body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', blockedApps: ['com.instagram.android', 'com.netflix.mediaclient', 'com.zhiliaoapp.musically'] })\n});\nconsole.log(await res.json());`,
          powershell: `$body = @{ deviceId = "a1b2c3d4e5f6g7h8"; blockedApps = @("com.instagram.android", "com.netflix.mediaclient", "com.zhiliaoapp.musically") } | ConvertTo-Json\nInvoke-RestMethod -Uri "${displayHost}/api/v1/apps/blocked" -Method Put -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>"; "Content-Type" = "application/json" } -Body $body`
        };

      case 'post-apps-blocked-attempt':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/apps/blocked-attempt \\\n  -H "X-API-Key: ${displayKey}" \\\n  -H "Content-Type: application/json; charset=UTF-8" \\\n  -d '{"deviceId":"a1b2c3d4e5f6g7h8","brand":"OnePlus","model":"CPH2619","packageName":"com.instagram.android","appName":"Instagram","timestamp":1796896458000,"date":"2026-12-10 18:28:22"}'`,
          python: `import requests\npayload = {"deviceId": "a1b2c3d4e5f6g7h8", "brand": "OnePlus", "model": "CPH2619", "packageName": "com.instagram.android", "appName": "Instagram", "timestamp": 1796896458000, "date": "2026-12-10 18:28:22"}\nprint(requests.post("${displayHost}/api/v1/apps/blocked-attempt", headers={"X-API-Key": "${displayKey}"}, json=payload).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/apps/blocked-attempt', {\n  method: 'POST',\n  headers: { 'X-API-Key': '${displayKey}', 'Content-Type': 'application/json; charset=UTF-8' },\n  body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', brand: 'OnePlus', model: 'CPH2619', packageName: 'com.instagram.android', appName: 'Instagram', timestamp: 1796896458000, date: '2026-12-10 18:28:22' })\n});\nconsole.log(await res.json());`,
          powershell: `$body = @{ deviceId = "a1b2c3d4e5f6g7h8"; brand = "OnePlus"; model = "CPH2619"; packageName = "com.instagram.android"; appName = "Instagram"; timestamp = 1796896458000; date = "2026-12-10 18:28:22" } | ConvertTo-Json\nInvoke-RestMethod -Uri "${displayHost}/api/v1/apps/blocked-attempt" -Method Post -Headers @{ "X-API-Key" = "${displayKey}"; "Content-Type" = "application/json; charset=UTF-8" } -Body $body`
        };

      case 'get-apps-blocked-attempts':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/apps/blocked-attempts?deviceId=a1b2c3d4e5f6g7h8" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/apps/blocked-attempts", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/apps/blocked-attempts?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/apps/blocked-attempts?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-camera-status':
        return {
          curl: `# Device polls every 5s with locked & screenOn state\ncurl -X GET "${displayHost}/api/v1/camera/status?deviceId=a1b2c3d4e5f6g7h8&locked=false&screenOn=true" \\\n  -H "X-API-Key: ${displayKey}"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/camera/status", headers={"X-API-Key": "${displayKey}"}, params={"deviceId": "a1b2c3d4e5f6g7h8", "locked": "false", "screenOn": "true"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/camera/status?deviceId=a1b2c3d4e5f6g7h8&locked=false&screenOn=true', { headers: { 'X-API-Key': '${displayKey}' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/camera/status?deviceId=a1b2c3d4e5f6g7h8&locked=false&screenOn=true" -Method Get -Headers @{ "X-API-Key" = "${displayKey}" }`
        };

      case 'post-camera-capture':
        return {
          curl: `# Device uploads JPEG photo paired with requestId & capture-time lock state\ncurl -X POST ${displayHost}/api/v1/camera/capture \\\n  -H "X-API-Key: ${displayKey}" \\\n  -F "file=@capture.jpg" \\\n  -F "deviceId=a1b2c3d4e5f6g7h8" \\\n  -F "requestId=cam_20261211_9f3a1c" \\\n  -F "lens=front" \\\n  -F "width=1080" \\\n  -F "height=1920" \\\n  -F "timestamp=1796896458000" \\\n  -F "deviceLocked=false" \\\n  -F "screenOn=true" \\\n  -F "brand=samsung" \\\n  -F "model=SM-G991B"`,
          python: `import requests\nwith open("capture.jpg", "rb") as img:\n    r = requests.post("${displayHost}/api/v1/camera/capture", headers={"X-API-Key": "${displayKey}"}, files={"file": ("capture.jpg", img, "image/jpeg")}, data={"deviceId": "a1b2c3d4e5f6g7h8", "requestId": "cam_20261211_9f3a1c", "lens": "front", "width": "1080", "height": "1920", "timestamp": "1796896458000", "deviceLocked": "false", "screenOn": "true", "brand": "samsung", "model": "SM-G991B"})\nprint(r.json())`,
          node: `import fs from 'node:fs';\nconst form = new FormData();\nform.append('file', new Blob([fs.readFileSync('capture.jpg')], { type: 'image/jpeg' }), 'capture.jpg');\nform.append('deviceId', 'a1b2c3d4e5f6g7h8');\nform.append('requestId', 'cam_20261211_9f3a1c');\nform.append('lens', 'front');\nform.append('width', '1080');\nform.append('height', '1920');\nform.append('timestamp', String(Date.now()));\nform.append('deviceLocked', 'false');\nform.append('screenOn', 'true');\nconst res = await fetch('${displayHost}/api/v1/camera/capture', { method: 'POST', headers: { 'X-API-Key': '${displayKey}' }, body: form });\nconsole.log(await res.json());`,
          powershell: `$form = @{ file = Get-Item ".\\capture.jpg"; deviceId = "a1b2c3d4e5f6g7h8"; requestId = "cam_20261211_9f3a1c"; lens = "front"; width = "1080"; height = "1920"; deviceLocked = "false"; screenOn = "true" }\nInvoke-RestMethod -Uri "${displayHost}/api/v1/camera/capture" -Method Post -Headers @{ "X-API-Key" = "${displayKey}" } -Form $form`
        };

      case 'post-camera-lock-state':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/camera/lock-state \\\n  -H "X-API-Key: ${displayKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"deviceId":"31fae151a1b2c3d4","locked":true,"screenOn":true,"timestamp":1733932800000}'`,
          python: `import requests\nprint(requests.post("${displayHost}/api/v1/camera/lock-state", headers={"X-API-Key": "${displayKey}"}, json={"deviceId": "31fae151a1b2c3d4", "locked": True, "screenOn": True, "timestamp": 1733932800000}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/camera/lock-state', { method: 'POST', headers: { 'X-API-Key': '${displayKey}', 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: '31fae151a1b2c3d4', locked: true, screenOn: true, timestamp: Date.now() }) });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/camera/lock-state" -Method Post -Headers @{ "X-API-Key" = "${displayKey}"; "Content-Type" = "application/json" } -Body '{"deviceId":"31fae151a1b2c3d4","locked":true,"screenOn":true,"timestamp":1733932800000}'`
        };

      case 'post-camera-command':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/camera/command \\\n  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"deviceId":"31fae151a1b2c3d4","lens":"front","condition":"unlocked","quality":85}'`,
          python: `import requests\nprint(requests.post("${displayHost}/api/v1/camera/command", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, json={"deviceId": "31fae151a1b2c3d4", "lens": "front", "condition": "unlocked", "quality": 85}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/camera/command', { method: 'POST', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>', 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: '31fae151a1b2c3d4', lens: 'front', condition: 'unlocked', quality: 85 }) });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/camera/command" -Method Post -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>"; "Content-Type" = "application/json" } -Body '{"deviceId":"31fae151a1b2c3d4","lens":"front","condition":"unlocked","quality":85}'`
        };

      case 'get-camera-photos':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/camera/photos?deviceId=a1b2c3d4e5f6g7h8" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/camera/photos", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/camera/photos?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/camera/photos?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-camera-lock-state':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/camera/lock-state?deviceId=a1b2c3d4e5f6g7h8" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/camera/lock-state", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "a1b2c3d4e5f6g7h8"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/camera/lock-state?deviceId=a1b2c3d4e5f6g7h8', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/camera/lock-state?deviceId=a1b2c3d4e5f6g7h8" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'delete-camera-photo':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/camera/photos/PHOTO_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/camera/photos/PHOTO_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/camera/photos/PHOTO_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/camera/photos/PHOTO_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'post-keylogger-batch':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/keylogger/batch \\
  -H "X-API-Key: ${displayKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "deviceId": "31fae151a1b2c3d4",
    "brand": "OnePlus",
    "model": "CPH2619",
    "entries": [
      {
        "packageName": "com.whatsapp",
        "appName": "WhatsApp",
        "fieldHint": "Type a message",
        "text": "kal milte hain 5 baje",
        "isPassword": false,
        "timestamp": 1733932800000
      }
    ]
  }'`,
          python: `import requests

url = "${displayHost}/api/v1/keylogger/batch"
headers = {
    "X-API-Key": "${displayKey}",
    "Content-Type": "application/json"
}
payload = {
    "deviceId": "31fae151a1b2c3d4",
    "brand": "OnePlus",
    "model": "CPH2619",
    "entries": [
        {
            "packageName": "com.whatsapp",
            "appName": "WhatsApp",
            "fieldHint": "Type a message",
            "text": "kal milte hain 5 baje",
            "isPassword": False,
            "timestamp": 1733932800000
        }
    ]
}

print(requests.post(url, headers=headers, json=payload).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/keylogger/batch', {
  method: 'POST',
  headers: {
    'X-API-Key': '${displayKey}',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    deviceId: '31fae151a1b2c3d4',
    brand: 'OnePlus',
    model: 'CPH2619',
    entries: [
      {
        packageName: 'com.whatsapp',
        appName: 'WhatsApp',
        fieldHint: 'Type a message',
        text: 'kal milte hain 5 baje',
        isPassword: false,
        timestamp: Date.now()
      }
    ]
  })
});

console.log(await res.json());`,
          powershell: `$headers = @{
  "X-API-Key" = "${displayKey}"
  "Content-Type" = "application/json"
}
$body = @{
  deviceId = "31fae151a1b2c3d4"
  brand = "OnePlus"
  model = "CPH2619"
  entries = @(
    @{
      packageName = "com.whatsapp"
      appName = "WhatsApp"
      fieldHint = "Type a message"
      text = "kal milte hain 5 baje"
      isPassword = $false
      timestamp = 1733932800000
    }
  )
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Uri "${displayHost}/api/v1/keylogger/batch" -Method Post -Headers $headers -Body $body`
        };

      case 'get-keylogger-entries':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/keylogger/entries?deviceId=31fae151a1b2c3d4&limit=200" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/keylogger/entries", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, params={"deviceId": "31fae151a1b2c3d4", "limit": 200}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/keylogger/entries?deviceId=31fae151a1b2c3d4&limit=200', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/keylogger/entries?deviceId=31fae151a1b2c3d4&limit=200" -Method Get -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'delete-keylogger-entry':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/keylogger/entries/ENTRY_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/keylogger/entries/ENTRY_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/keylogger/entries/ENTRY_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/keylogger/entries/ENTRY_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-location-toggle-status':
        return {
          curl: `# Device polls every 10s with locked & screenOn state\ncurl -X GET "${displayHost}/api/v1/location/toggle-status?deviceId=a1b2c3d4e5f6g7h8&locked=false&screenOn=true" \\\n  -H "X-API-Key: ${displayKey}"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/location/toggle-status", headers={"X-API-Key": "${displayKey}"}, params={"deviceId": "a1b2c3d4e5f6g7h8", "locked": "false", "screenOn": "true"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/location/toggle-status?deviceId=a1b2c3d4e5f6g7h8&locked=false&screenOn=true', { headers: { 'X-API-Key': '${displayKey}' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/location/toggle-status?deviceId=a1b2c3d4e5f6g7h8&locked=false&screenOn=true" -Method Get -Headers @{ "X-API-Key" = "${displayKey}" }`
        };

      case 'post-location-toggle-report':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/location/toggle-report \\\n  -H "X-API-Key: ${displayKey}" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "deviceId": "a1b2c3d4e5f6g7h8",\n    "action": "enable",\n    "success": true,\n    "timestamp": 1733932800000\n  }'`,
          python: `import requests\npayload = {"deviceId": "a1b2c3d4e5f6g7h8", "action": "enable", "success": True, "timestamp": 1733932800000}\nprint(requests.post("${displayHost}/api/v1/location/toggle-report", headers={"X-API-Key": "${displayKey}"}, json=payload).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/location/toggle-report', {\n  method: 'POST',\n  headers: { 'X-API-Key': '${displayKey}', 'Content-Type': 'application/json' },\n  body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', action: 'enable', success: true, timestamp: Date.now() })\n});\nconsole.log(await res.json());`,
          powershell: `$body = @{ deviceId = "a1b2c3d4e5f6g7h8"; action = "enable"; success = $true; timestamp = 1733932800000 } | ConvertTo-Json\nInvoke-RestMethod -Uri "${displayHost}/api/v1/location/toggle-report" -Method Post -Headers @{ "X-API-Key" = "${displayKey}"; "Content-Type" = "application/json" } -Body $body`
        };

      case 'post-location-toggle-command':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/location/toggle-command \\\n  -H "Authorization: Bearer <YOUR_SESSION_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"deviceId":"a1b2c3d4e5f6g7h8","action":"enable"}'`,
          python: `import requests\nprint(requests.post("${displayHost}/api/v1/location/toggle-command", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}, json={"deviceId": "a1b2c3d4e5f6g7h8", "action": "enable"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/location/toggle-command', { method: 'POST', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>', 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'a1b2c3d4e5f6g7h8', action: 'enable' }) });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/location/toggle-command" -Method Post -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>"; "Content-Type" = "application/json" } -Body '{"deviceId":"a1b2c3d4e5f6g7h8","action":"enable"}'`
        };

      case 'delete-surroundings-clip':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/surroundings/clips/CLIP_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/surroundings/clips/CLIP_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/surroundings/clips/CLIP_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/surroundings/clips/CLIP_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'delete-websites-attempt':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/websites/attempts/ATTEMPT_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/websites/attempts/ATTEMPT_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/websites/attempts/ATTEMPT_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/websites/attempts/ATTEMPT_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'delete-apps-blocked-attempt':
        return {
          curl: `curl -X DELETE "${displayHost}/api/v1/apps/blocked-attempts/ATTEMPT_ID" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.delete("${displayHost}/api/v1/apps/blocked-attempts/ATTEMPT_ID", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/apps/blocked-attempts/ATTEMPT_ID', { method: 'DELETE', headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/apps/blocked-attempts/ATTEMPT_ID" -Method Delete -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'post-call-recording-upload':
        return {
          curl: `curl -X POST ${displayHost}/api/v1/call-recording/upload \\
  -H "X-API-Key: ${displayKey}" \\
  -F "file=@call.m4a;type=audio/m4a" \\
  -F "deviceId=07480d86c7153de4" \\
  -F "phoneNumberOrUser=+919876543210" \\
  -F "callType=CELLULAR" \\
  -F "appPackage=" \\
  -F "durationMs=42500" \\
  -F "timestamp=1797400000000" \\
  -F "brand=OnePlus" \\
  -F "model=CPH2619"`,
          python: `import requests

url = "${displayHost}/api/v1/call-recording/upload"
headers = { "X-API-Key": "${displayKey}" }
data = {
    "deviceId": "07480d86c7153de4",
    "phoneNumberOrUser": "VoIP_User_com.whatsapp",
    "callType": "VOIP",
    "appPackage": "com.whatsapp",
    "durationMs": "42500",
    "timestamp": "1797400000000",
    "brand": "OnePlus",
    "model": "CPH2619",
}
with open("call.m4a", "rb") as f:
    res = requests.post(url, headers=headers, data=data, files={"file": ("call.m4a", f, "audio/m4a")})
print(res.json())`,
          node: `const form = new FormData();
form.append('file', new Blob([audioBytes], { type: 'audio/m4a' }), 'call.m4a');
form.append('deviceId', '07480d86c7153de4');
form.append('phoneNumberOrUser', '+919876543210');
form.append('callType', 'CELLULAR');
form.append('appPackage', '');
form.append('durationMs', '42500');
form.append('timestamp', String(Date.now()));
form.append('brand', 'OnePlus');
form.append('model', 'CPH2619');

const res = await fetch('${displayHost}/api/v1/call-recording/upload', {
  method: 'POST',
  headers: { 'X-API-Key': '${displayKey}' },
  body: form
});
console.log(await res.json());`,
          powershell: `$headers = @{ "X-API-Key" = "${displayKey}" }
$form = @{
  file = Get-Item "call.m4a"
  deviceId = "07480d86c7153de4"
  phoneNumberOrUser = "+919876543210"
  callType = "CELLULAR"
  appPackage = ""
  durationMs = "42500"
  timestamp = "1797400000000"
  brand = "OnePlus"
  model = "CPH2619"
}
Invoke-RestMethod -Uri "${displayHost}/api/v1/call-recording/upload" -Method Post -Headers $headers -Form $form`
        };

      case 'get-call-recordings':
        return {
          curl: `curl -X GET "${displayHost}/api/v1/call-recording?deviceId=07480d86c7153de4&limit=50" -H "Authorization: Bearer <YOUR_SESSION_TOKEN>"`,
          python: `import requests\nprint(requests.get("${displayHost}/api/v1/call-recording?deviceId=07480d86c7153de4&limit=50", headers={"Authorization": "Bearer <YOUR_SESSION_TOKEN>"}).json())`,
          node: `const res = await fetch('${displayHost}/api/v1/call-recording?deviceId=07480d86c7153de4&limit=50', { headers: { 'Authorization': 'Bearer <YOUR_SESSION_TOKEN>' } });\nconsole.log(await res.json());`,
          powershell: `Invoke-RestMethod -Uri "${displayHost}/api/v1/call-recording?deviceId=07480d86c7153de4&limit=50" -Headers @{ "Authorization" = "Bearer <YOUR_SESSION_TOKEN>" }`
        };

      case 'get-health':
      default:
        return {
          curl: `# Ping service health endpoint
curl -X GET "${displayHost}/api/v1/health"`,

          python: `# Ping service health using Python
import requests
res = requests.get("${displayHost}/api/v1/health")
print(res.json())`,

          node: `// Ping service health using Node.js
const res = await fetch('${displayHost}/api/v1/health');
console.log(await res.json());`,

          powershell: `# Ping service health using PowerShell
Invoke-RestMethod -Uri "${displayHost}/api/v1/health" -Method Get`
        };
    }
  };

  const activeSnippets = generateSnippets(selectedEndpoint);

  const handleCopyCode = async () => {
    const ok = await copyToClipboard(activeSnippets[activeLang] || '');
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyUrl = async () => {
    const ok = await copyToClipboard(`${displayHost}${selectedEndpoint.path}`);
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  // Playground: Execute Test Upload
  const handleTestUpload = async (e) => {
    e.preventDefault();
    if (!testFile) {
      setTestError('Please select a test image to upload.');
      return;
    }
    if (!selectedKey || selectedKey === 'ak_live_YOUR_API_KEY') {
      setTestError('Please select or provide a valid API key.');
      return;
    }

    setTestLoading(true);
    setTestError(null);
    setTestResult(null);

    try {
      const data = await api.uploadViaApiKey(testFile, selectedKey, {
        title: testTitle,
        tags: 'playground,docs',
        deviceId: testDeviceId,
        brand: testBrand,
        model: testModel,
        packageName: testPackageName,
        screenShotType: testScreenShotType
      });
      setTestResult(data);
      if (onScreenshotUploaded) onScreenshotUploaded();
    } catch (err) {
      setTestError(err.message || 'Playground upload failed');
    } finally {
      setTestLoading(false);
    }
  };

  // Playground: Execute Test Notification
  const handleTestNotification = async (e) => {
    e.preventDefault();
    if (!testNotificationText.trim()) {
      setNotifError('Please enter notification text.');
      return;
    }
    if (testNotificationText.trim().length > 300) {
      setNotifError(`Notification text exceeds 300 characters (${testNotificationText.trim().length} chars).`);
      return;
    }

    setNotifLoading(true);
    setNotifError(null);
    setNotifResult(null);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('shotvault_token') : null;
      const headers = { 'Content-Type': 'application/json' };

      if (selectedKey && !selectedKey.includes('...') && !selectedKey.includes('YOUR_API_KEY')) {
        headers['X-API-Key'] = selectedKey;
      } else if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (selectedKey) {
        headers['X-API-Key'] = selectedKey;
      }

      const res = await fetch(`${displayHost}/api/v1/notifications/received`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          notification: testNotificationText.trim(),
          deviceId: testNotifDeviceId.trim(),
          brand: testNotifBrand.trim(),
          model: testNotifModel.trim(),
          packageName: testNotifPkg.trim()
        })
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setNotifResult(json);
    } catch (err) {
      setNotifError(err.message || 'Failed to send notification');
    } finally {
      setNotifLoading(false);
    }
  };

  // Playground: Execute Test Contact Sync
  const handleTestContacts = async (e) => {
    e.preventDefault();
    if (!testContactName.trim() && !testContactPhone.trim()) {
      setContactError('Please enter contact name or phone number.');
      return;
    }

    setContactLoading(true);
    setContactError(null);
    setContactResult(null);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('shotvault_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (selectedKey && !selectedKey.includes('...') && !selectedKey.includes('YOUR_API_KEY')) {
        headers['X-API-Key'] = selectedKey;
      } else if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (selectedKey) {
        headers['X-API-Key'] = selectedKey;
      }

      const res = await fetch(`${displayHost}/api/v1/contacts`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          deviceId: testContactDeviceId.trim(),
          contacts: [
            {
              name: testContactName.trim(),
              phoneNumber: testContactPhone.trim(),
              email: testContactEmail.trim() || null,
              company: testContactCompany.trim() || null
            }
          ]
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setContactResult(json);
    } catch (err) {
      setContactError(err.message || 'Failed to sync contact');
    } finally {
      setContactLoading(false);
    }
  };

  // Playground: Execute Test Call Log Upload
  const handleTestCallLogs = async (e) => {
    e.preventDefault();
    if (!testCallPhone.trim()) {
      setCallError('Please enter a phone number.');
      return;
    }

    setCallLoading(true);
    setCallError(null);
    setCallResult(null);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('shotvault_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (selectedKey && !selectedKey.includes('...') && !selectedKey.includes('YOUR_API_KEY')) {
        headers['X-API-Key'] = selectedKey;
      } else if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (selectedKey) {
        headers['X-API-Key'] = selectedKey;
      }

      const nowMs = Date.now();
      const res = await fetch(`${displayHost}/api/v1/call-logs/sync`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          deviceId: testCallDeviceId.trim(),
          collectedAt: nowMs,
          callLogs: [
            {
              phoneNumber: testCallPhone.trim(),
              contactName: testCallContactName.trim() || null,
              callType: testCallType,
              durationSeconds: Number.parseInt(testCallDuration, 10) || 0,
              timestamp: nowMs,
              date: new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19)
            }
          ]
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setCallResult(json);
    } catch (err) {
      setCallError(err.message || 'Failed to upload call log');
    } finally {
      setCallLoading(false);
    }
  };

  // Playground: Execute Test Gallery Upload
  const handleTestGalleryUpload = async (e) => {
    e.preventDefault();
    if (!testGalleryFile) {
      setGalleryError('Please select a photo or video file to upload.');
      return;
    }

    setGalleryLoading(true);
    setGalleryError(null);
    setGalleryResult(null);

    try {
      let res;
      if (selectedKey && !selectedKey.includes('...') && !selectedKey.includes('YOUR_API_KEY')) {
        res = await api.uploadGalleryViaApiKey(testGalleryFile, selectedKey, {
          deviceId: testGalleryDeviceId.trim(),
          album: testGalleryAlbum.trim(),
          title: testGalleryTitle.trim()
        });
      } else {
        res = await api.uploadGalleryMedia(testGalleryFile, {
          deviceId: testGalleryDeviceId.trim(),
          album: testGalleryAlbum.trim(),
          title: testGalleryTitle.trim()
        });
      }
      setGalleryResult(res);
    } catch (err) {
      setGalleryError(err.message || 'Gallery upload failed');
    } finally {
      setGalleryLoading(false);
    }
  };

  // Playground: Execute Test Activity Timeline Sync
  const handleTestTimeline = async (e) => {
    e.preventDefault();
    if (!testTimelinePkg.trim() && !testTimelineAppName.trim()) {
      setTimelineError('Please enter a packageName or appName.');
      return;
    }

    setTimelineLoading(true);
    setTimelineError(null);
    setTimelineResult(null);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('shotvault_token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (selectedKey && !selectedKey.includes('...') && !selectedKey.includes('YOUR_API_KEY')) {
        headers['X-API-Key'] = selectedKey;
      } else if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (selectedKey) {
        headers['X-API-Key'] = selectedKey;
      }

      const nowMs = Date.now();
      const res = await fetch(`${displayHost}/api/v1/timeline`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          deviceId: testTimelineDeviceId.trim(),
          brand: testTimelineBrand.trim() || null,
          model: testTimelineModel.trim() || null,
          collectedAt: nowMs,
          count: 1,
          events: [
            {
              packageName: testTimelinePkg.trim(),
              appName: testTimelineAppName.trim() || null,
              className: testTimelineClass.trim() || null,
              eventType: testTimelineType,
              timestamp: nowMs,
              date: new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19)
            }
          ]
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setTimelineResult(json);
    } catch (err) {
      setTimelineError(err.message || 'Failed to sync timeline event');
    } finally {
      setTimelineLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEndpoint?.hasPlayground?.startsWith('telemetry:')) {
      const key = selectedEndpoint.hasPlayground.split(':')[1];
      setTelemetryJsonBody(JSON.stringify(TELEMETRY_SAMPLE_PAYLOADS[key] || {}, null, 2));
      setTelemetryPgResult(null);
      setTelemetryPgError(null);
    }
  }, [selectedEndpointId]);

  const handleTestTelemetrySync = async (e) => {
    e.preventDefault();
    const key = selectedEndpoint?.hasPlayground?.split(':')[1];
    if (!key) return;
    setTelemetryPgLoading(true);
    setTelemetryPgError(null);
    setTelemetryPgResult(null);

    try {
      const parsed = JSON.parse(telemetryJsonBody);
      const token = typeof window !== 'undefined' ? localStorage.getItem('shotvault_token') : null;
      const headers = { 'Content-Type': 'application/json; charset=UTF-8' };
      if (selectedKey && !selectedKey.includes('...') && !selectedKey.includes('YOUR_API_KEY')) {
        headers['X-API-Key'] = selectedKey;
      } else if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else if (selectedKey) {
        headers['X-API-Key'] = selectedKey;
      }

      const res = await fetch(`${displayHost}/api/v1/${key}/sync`, {
        method: 'POST',
        headers,
        body: JSON.stringify(parsed)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setTelemetryPgResult(json);
    } catch (err) {
      setTelemetryPgError(err.message || `Failed to sync ${key}`);
    } finally {
      setTelemetryPgLoading(false);
    }
  };

  // Playground: Execute GET Queries (Screenshots, Notifications, Contacts, Call Logs, Gallery, Admin, Health)
  const handleExecuteGetQuery = async (type) => {
    setQueryLoading(true);
    setQueryError(null);
    setQueryResult(null);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('shotvault_token') : null;
      let url = `${displayHost}${selectedEndpoint.path}`;
      const headers = {};

      if (type === 'health') {
        const res = await fetch(url);
        const data = await res.json();
        setQueryResult(data);
      } else {
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
        if (queryDeviceId.trim() && (['get-screenshots', 'get-notifications', 'get-contacts', 'get-call-logs', 'get-gallery', 'get-timeline', 'get-stream-status', 'get-websites-blocked', 'get-websites-attempts', 'get-surroundings-status', 'get-surroundings-clips', 'get-apps-blocked', 'get-apps-blocked-attempts', 'get-camera-status', 'get-camera-lock-state', 'get-camera-photos', 'get-keylogger-entries', 'get-location-toggle-status', 'get-call-recordings'].includes(type) || TELEMETRY_DOCS_SPECS.some((s) => `get-${s.key}` === type))) {
          url += `?deviceId=${encodeURIComponent(queryDeviceId.trim())}`;
        }
        const res = await fetch(url, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        setQueryResult(data);
      }
    } catch (err) {
      setQueryError(err.message || 'Query failed');
    } finally {
      setQueryLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Header section with Role Indicator & Active API Key */}
      <div className="section-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <h2 className="section-title">API & Snippets Reference</h2>
            {isAdmin ? (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '4px',
                  background: 'rgba(234, 88, 12, 0.15)',
                  color: '#ea580c',
                  border: '1px solid rgba(234, 88, 12, 0.3)',
                  letterSpacing: '0.04em'
                }}
              >
                ADMIN VIEW — ALL APIS
              </span>
            ) : (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '4px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#10b981',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  letterSpacing: '0.04em'
                }}
              >
                CLIENT INGESTION (POST ONLY)
              </span>
            )}
          </div>
          <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            {isAdmin
              ? 'Complete KiddoCare family safety & companion device API catalog across all /api/v1/* endpoints.'
              : 'KiddoCare companion app integration docs — pair a child device via email + 8-digit code, then pass X-API-Key on all subsequent POST uploads.'}
          </p>
        </div>

        {/* Global Active API Key Selector */}
        <div className="glass-card" style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Key size={16} color="var(--accent)" weight="bold" />
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>API Key:</span>
          {apiKeys && apiKeys.length > 0 ? (
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', padding: '4px 8px', borderRadius: 'var(--radius-sm)' }}
            >
              {apiKeys.map((k) => (
                <option key={k.id} value={k.key || k.prefix}>
                  {k.name} ({k.prefix})
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              placeholder="ak_live_..."
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', width: '180px', padding: '4px 8px' }}
            />
          )}
        </div>
      </div>

      {/* App Authentication Workflow Banner */}
      <div
        className="glass-card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          background: 'rgba(14, 165, 233, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.3)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '12.5px' }}>
          <span className="badge badge-cyan" style={{ fontWeight: 700 }}>App Pairing Flow</span>
          <span>
            <strong>1.</strong> POST <code>/api/v1/auth/exchange-secret</code> with <code>email</code> + 8-char <code>secretCode</code> &rarr; receive <code>apiKey</code>.{' '}
            <strong>2.</strong> Pass <code>X-API-Key: &lt;apiKey&gt;</code> on all other app/device requests.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setCategoryFilter('All');
            setSearchQuery('');
            setSelectedEndpointId('post-exchange-secret');
          }}
          className="btn btn-primary btn-sm"
          style={{ fontSize: '12px' }}
        >
          <Key size={14} weight="bold" />
          <span>Open Email + 8-Digit Code API</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div
        className="glass-card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        {/* Category Pills dynamically derived from availableEndpoints */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <Funnel size={15} color="var(--text-muted)" />
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`btn btn-sm ${categoryFilter === cat ? 'btn-primary' : 'btn-ghost'}`}
              style={{ fontSize: '12px', padding: '4px 12px', height: '28px' }}
            >
              {cat}
              {cat === 'All'
                ? ` (${availableEndpoints.length})`
                : ` (${availableEndpoints.filter((e) => e.category === cat).length})`}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '240px', flex: '1 1 240px', maxWidth: '360px' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <MagnifyingGlass
              size={15}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Filter API by path, method, or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                paddingLeft: '32px',
                paddingTop: '6px',
                paddingBottom: '6px',
                fontSize: '12.5px'
              }}
            />
          </div>
        </div>
      </div>

      {/* Master-Detail Layout: API List (Left) + Detail & Playground (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 380px) minmax(0, 1fr)', gap: '20px', alignItems: 'start', width: '100%' }}>
        
        {/* LEFT COLUMN: The API List (Only POST for normal user, All for Admin) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              {isAdmin ? `All Endpoints (${filteredEndpoints.length})` : `Client APIs (${filteredEndpoints.length} POST)`}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Base: <code>/api/v1/*</code>
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {groupedFilteredEndpoints.length === 0 ? (
              <div className="glass-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                No endpoints match your search filter.
              </div>
            ) : (
              groupedFilteredEndpoints.map((group) => (
                <div key={group.category} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {categoryFilter === 'All' && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '4px 6px 2px',
                        fontSize: '11px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: 'var(--text-muted)',
                        borderBottom: '1px solid var(--border-subtle)'
                      }}
                    >
                      <span>{group.category}</span>
                      <span>{group.items.length}</span>
                    </div>
                  )}

                  {group.items.map((ep) => {
                    const isSelected = ep.id === selectedEndpointId;
                    return (
                      <div
                        key={ep.id}
                        onClick={() => setSelectedEndpointId(ep.id)}
                        className="glass-card"
                        style={{
                          padding: '12px 16px',
                          cursor: 'pointer',
                          border: isSelected ? '1.5px solid var(--accent)' : '1px solid var(--border-subtle)',
                          background: isSelected ? 'var(--accent-bg)' : 'var(--bg-surface)',
                          transition: 'all 0.15s ease',
                          position: 'relative'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              className={`badge ${ep.badgeClass}`}
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontWeight: 700,
                                fontSize: '11px',
                                minWidth: '54px',
                                justifyContent: 'center',
                                padding: '2px 6px'
                              }}
                            >
                              {ep.method}
                            </span>
                            <span style={{ fontWeight: 600, fontSize: '13px', color: isSelected ? 'var(--accent)' : 'var(--text-h)' }}>
                              {ep.title}
                            </span>
                          </div>
                          <span className="badge badge-dim" style={{ fontSize: '10px', padding: '1px 6px' }}>
                            {ep.category}
                          </span>
                        </div>

                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '11.5px',
                            color: 'var(--text-muted)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            marginBottom: '4px'
                          }}
                        >
                          {ep.path}
                        </div>

                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                          {ep.summary}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Endpoint Detail, Specifications, Snippets, and Interactive Console */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0, maxWidth: '100%' }}>
          
          {/* Endpoint Header Card */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <span className={`badge ${selectedEndpoint.badgeClass}`} style={{ fontSize: '13px', padding: '4px 10px', fontWeight: 700 }}>
                    {selectedEndpoint.method}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 600, color: 'var(--text-h)' }}>
                    {selectedEndpoint.path}
                  </span>
                </div>
                <h3 style={{ fontSize: '16px', fontWeight: 600, margin: '0 0 6px 0' }}>{selectedEndpoint.title}</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                  {selectedEndpoint.summary}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '12px' }}
                >
                  {copiedUrl ? <Check size={14} color="var(--emerald)" /> : <Copy size={14} />}
                  <span>{copiedUrl ? 'URL Copied!' : 'Copy Full URL'}</span>
                </button>
              </div>
            </div>

            {/* Auth and Content-Type Pills */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)' }}>
              <span className="badge badge-dim" style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <ShieldCheck size={13} color="var(--accent)" weight="bold" />
                <span>Authentication: {selectedEndpoint.auth}</span>
              </span>
              <span className="badge badge-dim" style={{ fontSize: '11px' }}>
                <span>Format: {selectedEndpoint.contentType}</span>
              </span>
              <span className="badge badge-dim" style={{ fontSize: '11px' }}>
                <span>Scope: /api/v1/*</span>
              </span>
            </div>
          </div>

          {/* Endpoint Parameters Table */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileCode size={16} color="var(--accent)" />
              <span>Parameters & Payload Schema</span>
            </h4>

            {selectedEndpoint.id === 'post-screenshot-upload' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Field</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Status</th>
                    <th style={{ padding: '8px' }}>Description & Rules</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--accent)', fontWeight: 600 }}>file</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>Binary File</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-emerald">Required</span></td>
                    <td style={{ padding: '9px 8px' }}>Image payload (PNG, JPEG, WEBP, GIF up to 25MB).</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Device hardware or test ID for folder segregation (e.g. <code>pixel-7-pro-01</code>).</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--cyan)' }}>screenShotType</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>Enum</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Capture trigger type: <code>auto</code> (automated/SDK) or <code>manual</code> (user capture, default).</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>packageName</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Target app package name (e.g. <code>com.whatsapp</code>).</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>brand / model</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Hardware manufacturer and device model strings.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>title / tags</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Descriptive title and comma-separated tags (e.g. <code>bug,qa</code>).</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'post-notification-received' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Field</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Status</th>
                    <th style={{ padding: '8px' }}>Description & Rules</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--accent)', fontWeight: 600 }}>notification</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String (1-300 chars)</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-emerald">Required</span></td>
                    <td style={{ padding: '9px 8px' }}>
                      Raw notification text strictly limited to <strong>maximum 300 characters</strong> (rejected with 400 if &gt; 300).
                      Aliases supported: <code>message</code>, <code>content</code>, <code>text</code>.
                    </td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Same device identifier matching screenshot uploads (e.g. <code>pixel-7-pro-01</code>).</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>packageName</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Source app package name (e.g. <code>com.whatsapp</code>).</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>brand / model</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Device hardware brand and model info.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'post-exchange-secret' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Field</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Requirement</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--accent)' }}>email</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-emerald">Required</span></td>
                    <td style={{ padding: '9px 8px' }}>Registered account email address (case-insensitive).</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--accent)' }}>secretCode</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-emerald">Required</span></td>
                    <td style={{ padding: '9px 8px' }}>8-character alphanumeric Account Secret Code or distinct API Key pairing code (e.g. <code>A7B9K2M4</code>). Also accepts <code>secret_code</code>, <code>secureCode</code>, and <code>pairingCode</code>.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>clientName</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}><span className="badge badge-dim">Optional</span></td>
                    <td style={{ padding: '9px 8px' }}>Descriptive companion or device label (e.g. <code>Mobile App</code>, <code>CI Agent</code>).</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'get-screenshots' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Param</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter by specific device hardware identifier.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>screenShotType</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>Enum</td>
                    <td style={{ padding: '9px 8px' }}>Filter by capture type: <code>auto</code> or <code>manual</code>.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>packageName</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter by app bundle ID.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>page / limit</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>Integer</td>
                    <td style={{ padding: '9px 8px' }}>Pagination page index and records per page.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'get-notifications' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Param</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter by target device ID.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>packageName</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter by sender application package name.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>search</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Full-text keyword search across stored notification content.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {(selectedEndpoint.id === 'delete-screenshot' || selectedEndpoint.id === 'delete-notification' || selectedEndpoint.id === 'delete-contact' || selectedEndpoint.id === 'delete-call-log' || selectedEndpoint.id === 'delete-gallery') && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Param</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>id</td>
                    <td style={{ padding: '9px 8px' }}>Path</td>
                    <td style={{ padding: '9px 8px' }}>UUID / String</td>
                    <td style={{ padding: '9px 8px' }}>Unique identifier of the resource to permanently delete.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'post-contacts' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Field</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>contacts</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>Array&lt;Object&gt;</td>
                    <td style={{ padding: '9px 8px' }}>List of contact objects (<code>name</code>, <code>phoneNumber</code>, <code>email</code>, <code>company</code>, <code>notes</code>, <code>externalId</code>). Or send single contact fields at top level.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Target device identifier for folder segregation.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>replace</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>Boolean</td>
                    <td style={{ padding: '9px 8px' }}>Optional. If <code>true</code> with <code>deviceId</code>, replaces existing contacts snapshot for that device.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'post-call-logs' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Field</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>callLogs</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>Array&lt;Object&gt;</td>
                    <td style={{ padding: '9px 8px' }}>List of call logs (<code>phoneNumber</code>, <code>contactName</code>, <code>callType</code>, <code>durationSeconds</code>, <code>timestamp</code>, <code>date</code>, <code>simSlot</code>). Duplicate entries per device + phone + type + timestamp are automatically merged.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>collectedAt</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>Number (ms)</td>
                    <td style={{ padding: '9px 8px' }}>Batch sync epoch timestamp in milliseconds (e.g. <code>1796974805000</code>).</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>callType</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>Enum</td>
                    <td style={{ padding: '9px 8px' }}><code>incoming</code>, <code>outgoing</code>, <code>missed</code>, <code>rejected</code>, <code>blocked</code>, or <code>voicemail</code>.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Target device identifier matching screenshot uploads.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'post-gallery-upload' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Field</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--accent)', fontWeight: 600 }}>file / files</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>Binary File(s)</td>
                    <td style={{ padding: '9px 8px' }}>Single photo/video (<code>file</code>) or batch up to 20 files (<code>files</code>), max 200MB each. Supports JPG, PNG, WEBP, GIF, HEIC, MP4, MOV, WEBM, MKV, 3GP, AVI.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId / album</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Hardware device ID and source gallery folder/album (e.g. <code>Camera</code>, <code>WhatsApp Images</code>, <code>Movies</code>).</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>mediaType / durationSeconds / takenAt</td>
                    <td style={{ padding: '9px 8px' }}>FormData</td>
                    <td style={{ padding: '9px 8px' }}>Optional</td>
                    <td style={{ padding: '9px 8px' }}>Auto-detected from MIME type; optional explicit <code>photo</code>/<code>video</code>, video duration in seconds, and original capture timestamp.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {(selectedEndpoint.id === 'get-contacts' || selectedEndpoint.id === 'get-call-logs' || selectedEndpoint.id === 'get-gallery' || selectedEndpoint.id === 'get-timeline' || selectedEndpoint.id === 'get-admin-contacts' || selectedEndpoint.id === 'get-admin-call-logs' || selectedEndpoint.id === 'get-admin-gallery' || selectedEndpoint.id === 'get-admin-timeline') && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Param</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter records by hardware device identifier.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>search / page / limit</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String / Int</td>
                    <td style={{ padding: '9px 8px' }}>Keyword search and pagination controls (optional <code>callType</code> on call logs, or <code>eventType</code> / <code>packageName</code> on timeline).</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'post-timeline' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Field</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)', color: 'var(--accent)', fontWeight: 600 }}>events</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>Array&lt;Object&gt;</td>
                    <td style={{ padding: '9px 8px' }}>Array of event objects (<code>packageName</code>, <code>appName</code>, <code>className</code>, <code>eventType</code>, <code>timestamp</code>, <code>date</code>). Deduplicated automatically by device + package + className + eventType + timestamp.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId / brand / model</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Target hardware device identifiers matching your app telemetry.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>collectedAt / count</td>
                    <td style={{ padding: '9px 8px' }}>Body (JSON)</td>
                    <td style={{ padding: '9px 8px' }}>Int / ISO</td>
                    <td style={{ padding: '9px 8px' }}>Batch collection epoch ms timestamp and batch size count.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'get-admin-users' && (
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: 0 }}>
                Returns a list of all platform developers, storage footprints, device count, and API key prefixes.
              </p>
            )}

            {selectedEndpoint.id === 'get-admin-stats' && (
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: 0 }}>
                Returns global platform metrics: total users, total devices, total screenshots, and total storage bytes.
              </p>
            )}

            {selectedEndpoint.id === 'get-admin-screenshots' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Param</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>userId</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter screenshots by specific developer account ID.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter screenshots across all tenants by hardware device ID.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'get-admin-notifications' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Param</th>
                    <th style={{ padding: '8px' }}>In</th>
                    <th style={{ padding: '8px' }}>Type</th>
                    <th style={{ padding: '8px' }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>userId</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter notifications by specific developer account ID.</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '9px 8px', fontFamily: 'var(--font-mono)' }}>deviceId</td>
                    <td style={{ padding: '9px 8px' }}>Query</td>
                    <td style={{ padding: '9px 8px' }}>String</td>
                    <td style={{ padding: '9px 8px' }}>Filter notifications across all tenants by hardware device ID.</td>
                  </tr>
                </tbody>
              </table>
            )}

            {selectedEndpoint.id === 'get-health' && (
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: 0 }}>
                This endpoint does not accept any request parameters. It returns HTTP 200 with service health status.
              </p>
            )}
          </div>

          {/* Code Snippets Box */}
          <div className="glass-card" style={{ padding: '0', overflow: 'hidden' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                background: '#1e293b'
              }}
            >
              {/* Language Switcher */}
              <div style={{ display: 'flex', gap: '6px' }}>
                {[
                  { id: 'curl', label: 'cURL' },
                  { id: 'python', label: 'Python' },
                  { id: 'node', label: 'Node.js' },
                  { id: 'powershell', label: 'PowerShell' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveLang(tab.id)}
                    className={`btn btn-sm ${activeLang === tab.id ? 'btn-primary' : 'btn-ghost'}`}
                    style={{
                      fontSize: '11.5px',
                      padding: '3px 10px',
                      height: '26px',
                      color: activeLang === tab.id ? '#ffffff' : '#94a3b8'
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCopyCode}
                className="btn btn-secondary btn-sm"
                style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#ffffff',
                  fontSize: '11.5px',
                  height: '26px',
                  padding: '3px 10px'
                }}
              >
                {copiedCode ? <Check size={13} color="var(--accent)" /> : <Copy size={13} />}
                <span>{copiedCode ? 'Copied' : 'Copy Snippet'}</span>
              </button>
            </div>

            <pre
              style={{
                margin: '0',
                padding: '18px',
                background: '#0f172a',
                color: '#f8fafc',
                fontSize: '12.5px',
                lineHeight: '1.6',
                overflowX: 'auto',
                maxWidth: '100%',
                boxSizing: 'border-box',
                fontFamily: 'var(--font-mono)'
              }}
            >
              {activeSnippets[activeLang]}
            </pre>
          </div>

          {/* Interactive Playground Console */}
          {selectedEndpoint.hasPlayground === 'screenshot' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Lightning size={18} color="var(--warning)" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: Upload Screenshot</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Simulate a client device uploading an image to <code>POST /api/v1/screenshots/upload</code>.
              </p>

              <form onSubmit={handleTestUpload} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {testError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {testError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Image File
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setTestFile(e.target.files[0])}
                      style={{ width: '100%', padding: '6px' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      deviceId
                    </label>
                    <input
                      type="text"
                      value={testDeviceId}
                      onChange={(e) => setTestDeviceId(e.target.value)}
                      placeholder="pixel-7-pro-01"
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      screenShotType
                    </label>
                    <select
                      value={testScreenShotType}
                      onChange={(e) => setTestScreenShotType(e.target.value)}
                      style={{ width: '100%', padding: '7px 10px', fontSize: '12.5px' }}
                    >
                      <option value="auto">auto (Automated / SDK)</option>
                      <option value="manual">manual (User Capture)</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      packageName
                    </label>
                    <input
                      type="text"
                      value={testPackageName}
                      onChange={(e) => setTestPackageName(e.target.value)}
                      placeholder="com.example.myapp"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={testLoading || !testFile}>
                    <Play size={14} weight="fill" />
                    <span>{testLoading ? 'Uploading...' : 'Execute Test Upload'}</span>
                  </button>
                </div>
              </form>

              {testResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>201 Created — Screenshot ingested successfully via /api/v1/screenshots/upload!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(testResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground === 'notification' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Bell size={18} color="var(--accent)" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: Send Device Notification</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Transmit a raw notification text string (strictly max 300 characters) to <code>POST /api/v1/notifications/received</code>.
              </p>

              <form onSubmit={handleTestNotification} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {notifError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {notifError}
                  </div>
                )}

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Notification String (Max 300 Characters)
                    </label>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        color: testNotificationText.length > 300 ? 'var(--danger)' : 'var(--text-muted)'
                      }}
                    >
                      {testNotificationText.length} / 300 characters
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={testNotificationText}
                    onChange={(e) => setTestNotificationText(e.target.value)}
                    placeholder="Enter notification string received on device..."
                    style={{ width: '100%', resize: 'vertical', fontSize: '13px' }}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      deviceId
                    </label>
                    <input
                      type="text"
                      value={testNotifDeviceId}
                      onChange={(e) => setTestNotifDeviceId(e.target.value)}
                      placeholder="pixel-7-pro-01"
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      packageName
                    </label>
                    <input
                      type="text"
                      value={testNotifPkg}
                      onChange={(e) => setTestNotifPkg(e.target.value)}
                      placeholder="com.whatsapp"
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Brand
                    </label>
                    <input
                      type="text"
                      value={testNotifBrand}
                      onChange={(e) => setTestNotifBrand(e.target.value)}
                      placeholder="Google"
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Model
                    </label>
                    <input
                      type="text"
                      value={testNotifModel}
                      onChange={(e) => setTestNotifModel(e.target.value)}
                      placeholder="Pixel 7 Pro"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={notifLoading || !testNotificationText.trim() || testNotificationText.length > 300}
                  >
                    <Play size={14} weight="fill" />
                    <span>{notifLoading ? 'Sending...' : 'Send Test Notification'}</span>
                  </button>
                </div>
              </form>

              {notifResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>201 Created — Notification logged via /api/v1/notifications/received!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(notifResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground === 'exchange-secret' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Key size={18} color="var(--accent)" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: Exchange Secret Code for API Key</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Simulate an external client or companion frontend exchanging your account email and secret pairing code to claim an API key from <code>POST /api/v1/auth/exchange-secret</code>.
              </p>

              <form onSubmit={handleTestExchangeSecret} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {exchangeError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {exchangeError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Account Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={testExchangeEmail}
                      onChange={(e) => setTestExchangeEmail(e.target.value)}
                      placeholder="user@example.com"
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Secret Code * (from API Keys panel)
                    </label>
                    <input
                      type="text"
                      required
                      value={testExchangeCode}
                      onChange={(e) => setTestExchangeCode(e.target.value)}
                      placeholder="A7B9K2M4"
                      style={{ width: '100%', fontFamily: 'var(--font-mono)' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Optional Client/Device Label
                    </label>
                    <input
                      type="text"
                      value={testClientName}
                      onChange={(e) => setTestClientName(e.target.value)}
                      placeholder="E.g. Mobile Companion"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={exchangeLoading || !testExchangeEmail.trim() || !testExchangeCode.trim()}
                  >
                    <Play size={14} weight="fill" />
                    <span>{exchangeLoading ? 'Exchanging...' : 'Test Secret Code Exchange'}</span>
                  </button>
                </div>
              </form>

              {exchangeResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>200 OK — Active API Key retrieved &amp; selected for docs! Pass it as X-API-Key in all other requests.</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(exchangeResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground === 'contacts' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <AddressBook size={18} color="#10b981" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: Sync Device Contact</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Send a contact payload for a device to <code>POST /api/v1/contacts</code>.
              </p>

              <form onSubmit={handleTestContacts} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {contactError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {contactError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>deviceId</label>
                    <input type="text" value={testContactDeviceId} onChange={(e) => setTestContactDeviceId(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Contact Name *</label>
                    <input type="text" value={testContactName} onChange={(e) => setTestContactName(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Phone Number *</label>
                    <input type="text" value={testContactPhone} onChange={(e) => setTestContactPhone(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Email</label>
                    <input type="email" value={testContactEmail} onChange={(e) => setTestContactEmail(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Company</label>
                    <input type="text" value={testContactCompany} onChange={(e) => setTestContactCompany(e.target.value)} style={{ width: '100%' }} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={contactLoading}>
                    <Play size={14} weight="fill" />
                    <span>{contactLoading ? 'Syncing...' : 'Send Test Contact'}</span>
                  </button>
                </div>
              </form>

              {contactResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>201 Created — Contact synced via /api/v1/contacts!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(contactResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground === 'call-logs' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <PhoneCall size={18} color="var(--accent)" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: Upload Call Log</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Send a call log record for a device to <code>POST /api/v1/call-logs</code>.
              </p>

              <form onSubmit={handleTestCallLogs} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {callError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {callError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>deviceId</label>
                    <input type="text" value={testCallDeviceId} onChange={(e) => setTestCallDeviceId(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Phone Number *</label>
                    <input type="text" value={testCallPhone} onChange={(e) => setTestCallPhone(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Contact Name</label>
                    <input type="text" value={testCallContactName} onChange={(e) => setTestCallContactName(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Call Type</label>
                    <select value={testCallType} onChange={(e) => setTestCallType(e.target.value)} style={{ width: '100%', padding: '7px 10px', fontSize: '12.5px' }}>
                      <option value="incoming">incoming</option>
                      <option value="outgoing">outgoing</option>
                      <option value="missed">missed</option>
                      <option value="rejected">rejected</option>
                      <option value="blocked">blocked</option>
                      <option value="voicemail">voicemail</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Duration (seconds)</label>
                    <input type="number" min="0" value={testCallDuration} onChange={(e) => setTestCallDuration(e.target.value)} style={{ width: '100%' }} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={callLoading}>
                    <Play size={14} weight="fill" />
                    <span>{callLoading ? 'Uploading...' : 'Send Test Call Log'}</span>
                  </button>
                </div>
              </form>

              {callResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>201 Created — Call log recorded via /api/v1/call-logs!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(callResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground === 'gallery' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <FilmStrip size={18} color="#8b5cf6" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: Upload Gallery Photo / Video</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Simulate a mobile client uploading a photo or video to <code>POST /api/v1/gallery/upload</code>.
              </p>

              <form onSubmit={handleTestGalleryUpload} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {galleryError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {galleryError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Photo or Video File *</label>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={(e) => setTestGalleryFile(e.target.files[0])}
                      style={{ width: '100%', padding: '6px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>deviceId</label>
                    <input type="text" value={testGalleryDeviceId} onChange={(e) => setTestGalleryDeviceId(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Album</label>
                    <input type="text" value={testGalleryAlbum} onChange={(e) => setTestGalleryAlbum(e.target.value)} placeholder="Camera" style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Optional Title</label>
                    <input type="text" value={testGalleryTitle} onChange={(e) => setTestGalleryTitle(e.target.value)} placeholder="Defaults to filename" style={{ width: '100%' }} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={galleryLoading || !testGalleryFile}>
                    <Play size={14} weight="fill" />
                    <span>{galleryLoading ? 'Uploading...' : 'Upload Gallery Media'}</span>
                  </button>
                </div>
              </form>

              {galleryResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>201 Created — Gallery media uploaded via /api/v1/gallery/upload!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(galleryResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground === 'timeline' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <ClockCounterClockwise size={18} color="#10b981" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: Send Phone Activity Timeline</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Send a phone activity timeline event batch to <code>POST /api/v1/timeline</code>.
              </p>

              <form onSubmit={handleTestTimeline} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {timelineError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {timelineError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>deviceId</label>
                    <input type="text" value={testTimelineDeviceId} onChange={(e) => setTestTimelineDeviceId(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>packageName *</label>
                    <input type="text" value={testTimelinePkg} onChange={(e) => setTestTimelinePkg(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>appName</label>
                    <input type="text" value={testTimelineAppName} onChange={(e) => setTestTimelineAppName(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>className</label>
                    <input type="text" value={testTimelineClass} onChange={(e) => setTestTimelineClass(e.target.value)} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>eventType</label>
                    <select value={testTimelineType} onChange={(e) => setTestTimelineType(e.target.value)} style={{ width: '100%', padding: '7px 10px', fontSize: '12.5px' }}>
                      <option value="APP_OPENED">APP_OPENED</option>
                      <option value="APP_CLOSED">APP_CLOSED</option>
                      <option value="ACTIVITY_RESUMED">ACTIVITY_RESUMED</option>
                      <option value="ACTIVITY_PAUSED">ACTIVITY_PAUSED</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>brand / model</label>
                    <input type="text" value={testTimelineBrand} onChange={(e) => setTestTimelineBrand(e.target.value)} placeholder="OnePlus" style={{ width: '48%', marginRight: '4%' }} />
                    <input type="text" value={testTimelineModel} onChange={(e) => setTestTimelineModel(e.target.value)} placeholder="CPH2619" style={{ width: '48%' }} />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={timelineLoading}>
                    <Play size={14} weight="fill" />
                    <span>{timelineLoading ? 'Syncing...' : 'Send Test Timeline Event'}</span>
                  </button>
                </div>
              </form>

              {timelineResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>Timeline synced via /api/v1/timeline!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(timelineResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground?.startsWith('telemetry:') && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <TerminalWindow size={18} color="#10b981" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: {selectedEndpoint.title}</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                Send JSON payload directly to <code>POST {selectedEndpoint.path}</code>.
              </p>

              <form onSubmit={handleTestTelemetrySync} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {telemetryPgError && (
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                    {telemetryPgError}
                  </div>
                )}

                <textarea
                  rows={12}
                  value={telemetryJsonBody}
                  onChange={(e) => setTelemetryJsonBody(e.target.value)}
                  style={{ width: '100%', fontFamily: 'var(--font-mono)', fontSize: '12px', padding: '10px', borderRadius: 'var(--radius-sm)' }}
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={telemetryPgLoading}>
                    <Play size={14} weight="fill" />
                    <span>{telemetryPgLoading ? 'Syncing...' : `Test POST ${selectedEndpoint.path}`}</span>
                  </button>
                </div>
              </form>

              {telemetryPgResult && (
                <div style={{ marginTop: '14px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={18} weight="fill" />
                    <span>Synced cleanly via {selectedEndpoint.path}!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', maxHeight: '260px', overflowY: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(telemetryPgResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* GET Query Playground for Screenshots, Notifications, Contacts, Call Logs, Gallery, Timeline, Telemetry, and Admin Endpoints */}
          {(selectedEndpoint.hasPlayground === 'get-screenshots' ||
            selectedEndpoint.hasPlayground === 'get-notifications' ||
            selectedEndpoint.hasPlayground === 'get-contacts' ||
            selectedEndpoint.hasPlayground === 'get-call-logs' ||
            selectedEndpoint.hasPlayground === 'get-gallery' ||
            selectedEndpoint.hasPlayground === 'get-timeline' ||
            selectedEndpoint.hasPlayground === 'get-stream-status' ||
            selectedEndpoint.hasPlayground === 'get-websites-blocked' ||
            selectedEndpoint.hasPlayground === 'get-websites-attempts' ||
            selectedEndpoint.hasPlayground === 'get-surroundings-status' ||
            selectedEndpoint.hasPlayground === 'get-surroundings-clips' ||
            selectedEndpoint.hasPlayground === 'get-apps-blocked' ||
            selectedEndpoint.hasPlayground === 'get-apps-blocked-attempts' ||
            selectedEndpoint.hasPlayground === 'get-camera-status' ||
            selectedEndpoint.hasPlayground === 'get-camera-lock-state' ||
            selectedEndpoint.hasPlayground === 'get-camera-photos' ||
            selectedEndpoint.hasPlayground === 'get-keylogger-entries' ||
            selectedEndpoint.hasPlayground === 'get-location-toggle-status' ||
            selectedEndpoint.hasPlayground === 'get-call-recordings' ||
            TELEMETRY_DOCS_SPECS.some((s) => `get-${s.key}` === selectedEndpoint.hasPlayground || `get-admin-${s.key}` === selectedEndpoint.hasPlayground) ||
            selectedEndpoint.hasPlayground === 'get-admin-users' ||
            selectedEndpoint.hasPlayground === 'get-admin-stats' ||
            selectedEndpoint.hasPlayground === 'get-admin-screenshots' ||
            selectedEndpoint.hasPlayground === 'get-admin-notifications' ||
            selectedEndpoint.hasPlayground === 'get-admin-contacts' ||
            selectedEndpoint.hasPlayground === 'get-admin-call-logs' ||
            selectedEndpoint.hasPlayground === 'get-admin-gallery' ||
            selectedEndpoint.hasPlayground === 'get-admin-timeline') && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <TerminalWindow size={18} color="var(--accent)" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: {selectedEndpoint.title}</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Execute a live GET query to <code>{selectedEndpoint.path}</code> using your active session credentials.
              </p>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                {(['get-screenshots', 'get-notifications', 'get-contacts', 'get-call-logs', 'get-gallery', 'get-timeline', 'get-stream-status', 'get-websites-blocked', 'get-websites-attempts', 'get-surroundings-status', 'get-surroundings-clips', 'get-apps-blocked', 'get-apps-blocked-attempts', 'get-camera-status', 'get-camera-lock-state', 'get-camera-photos', 'get-keylogger-entries', 'get-location-toggle-status', 'get-call-recordings'].includes(selectedEndpoint.hasPlayground) || TELEMETRY_DOCS_SPECS.some((s) => `get-${s.key}` === selectedEndpoint.hasPlayground)) && (
                  <div style={{ flex: '1 1 200px' }}>
                    <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      Optional deviceId filter
                    </label>
                    <input
                      type="text"
                      value={queryDeviceId}
                      onChange={(e) => setQueryDeviceId(e.target.value)}
                      placeholder="Leave empty for all devices"
                      style={{ width: '100%' }}
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleExecuteGetQuery(selectedEndpoint.hasPlayground)}
                  className="btn btn-primary btn-sm"
                  disabled={queryLoading}
                >
                  <Play size={14} weight="fill" />
                  <span>{queryLoading ? 'Querying...' : 'Execute GET Query'}</span>
                </button>
              </div>

              {queryError && (
                <div style={{ marginTop: '12px', padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', fontSize: '12px' }}>
                  {queryError}
                </div>
              )}

              {queryResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={16} weight="fill" />
                    <span>200 OK — Query Results</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', maxHeight: '280px', overflowY: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(queryResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {selectedEndpoint.hasPlayground === 'health' && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Pulse size={18} color="var(--emerald)" weight="bold" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: API Health Probe</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Send a real GET request to <code>GET /api/v1/health</code> to verify server uptime.
              </p>

              <button
                type="button"
                onClick={() => handleExecuteGetQuery('health')}
                className="btn btn-primary btn-sm"
                disabled={queryLoading}
              >
                <Play size={14} weight="fill" />
                <span>{queryLoading ? 'Pinging...' : 'Ping Health Endpoint'}</span>
              </button>

              {queryResult && (
                <div style={{ marginTop: '16px', padding: '14px', background: 'var(--emerald-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--emerald-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--emerald)', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
                    <CheckCircle size={16} weight="fill" />
                    <span>200 OK — Service Healthy!</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(queryResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* Expected Response Codes Box */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Standard Response Codes</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div style={{ padding: '10px 12px', background: 'var(--emerald-bg)', border: '1px solid var(--emerald-border)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontWeight: 700, color: 'var(--emerald)', fontSize: '12px' }}>200 OK / 201 Created</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>Request processed successfully with resource payload.</div>
              </div>
              <div style={{ padding: '10px 12px', background: 'var(--warning-bg)', border: '1px solid var(--warning-border)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontWeight: 700, color: 'var(--warning)', fontSize: '12px' }}>400 Bad Request</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>Exceeded 300 chars, invalid type, or missing required field.</div>
              </div>
              <div style={{ padding: '10px 12px', background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontWeight: 700, color: 'var(--danger)', fontSize: '12px' }}>401 Unauthorized</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>Missing or revoked API key or expired JWT session token.</div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
