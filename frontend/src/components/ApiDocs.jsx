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
  ChartLineUp
} from '@phosphor-icons/react';
import { api } from '../services/api';
import { useAuth } from '../services/AuthContext';

const API_ENDPOINTS = [
  // 1. POST Endpoints (Available to BOTH Normal Users and Super Admin)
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
    id: 'post-exchange-secret',
    method: 'POST',
    path: '/api/v1/auth/exchange-secret',
    category: 'Authentication',
    title: 'Exchange Secret Code for API Key',
    summary: 'Submit account email and unique secret pairing code to claim and retrieve the active API Key.',
    auth: 'None (Public with rate limit)',
    authType: 'public',
    contentType: 'application/json',
    badgeClass: 'badge-emerald',
    hasPlayground: 'exchange-secret'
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
    } catch (err) {
      setExchangeError(err.message || 'Failed to exchange secret code');
    } finally {
      setExchangeLoading(false);
    }
  };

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

  // Filter endpoints by category & search query
  const filteredEndpoints = availableEndpoints.filter((ep) => {
    const matchesCategory = categoryFilter === 'All' || ep.category === categoryFilter;
    const matchesSearch = !searchQuery.trim() ||
      ep.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ep.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ep.method.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ep.summary.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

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
          curl: `# Exchange Account Email & Secret Code for an API Key
curl -X POST ${displayHost}/api/v1/auth/exchange-secret \\
  -H "Content-Type: application/json" \\
  -d '{
    "email": "user@example.com",
    "secretCode": "sec_8f2b4c19d3e70a1f5e8b2c4d",
    "clientName": "Companion Device"
  }'`,

          python: `# Exchange Account Email & Secret Code using Python
import requests

url = "${displayHost}/api/v1/auth/exchange-secret"
payload = {
    "email": "user@example.com",
    "secretCode": "sec_8f2b4c19d3e70a1f5e8b2c4d",
    "clientName": "Python Client"
}

response = requests.post(url, json=payload)
data = response.json()
print("Retrieved API Key:", data["data"]["apiKey"])`,

          node: `// Exchange Account Email & Secret Code using Node.js
const response = await fetch('${displayHost}/api/v1/auth/exchange-secret', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'user@example.com',
    secretCode: 'sec_8f2b4c19d3e70a1f5e8b2c4d',
    clientName: 'Companion App'
  })
});

const data = await response.json();
console.log('Retrieved API Key:', data.data.apiKey);`,

          powershell: `# Exchange Account Email & Secret Code using PowerShell
$body = @{
  email = "user@example.com"
  secretCode = "sec_8f2b4c19d3e70a1f5e8b2c4d"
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

  const handleCopyCode = () => {
    navigator.clipboard.writeText(activeSnippets[activeLang] || '');
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(`${displayHost}${selectedEndpoint.path}`);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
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

  // Playground: Execute GET Queries (Screenshots, Notifications, Admin, Health)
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
        if (queryDeviceId.trim() && (type === 'get-screenshots' || type === 'get-notifications')) {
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
              ? 'Complete platform developer catalog for all /api/v1/* ingestion, query, deletion, and administrative endpoints.'
              : 'Interactive developer documentation for uploading device screenshots and transmitting raw notification strings via authenticated POST endpoints.'}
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
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 380px) 1fr', gap: '20px', alignItems: 'start' }}>
        
        {/* LEFT COLUMN: The API List (Only POST for normal user, All for Admin) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              {isAdmin ? `All Endpoints (${filteredEndpoints.length})` : `Client APIs (${filteredEndpoints.length} POST)`}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Base: <code>/api/v1/*</code>
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredEndpoints.length === 0 ? (
              <div className="glass-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                No endpoints match your search filter.
              </div>
            ) : (
              filteredEndpoints.map((ep) => {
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
              })
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Endpoint Detail, Specifications, Snippets, and Interactive Console */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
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
                    <td style={{ padding: '9px 8px' }}>Unique Account Secret Code displayed on your admin panel (e.g. <code>sec_8f2b4c...</code>). Also accepts <code>secret_code</code>.</td>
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

            {(selectedEndpoint.id === 'delete-screenshot' || selectedEndpoint.id === 'delete-notification') && (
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
                      placeholder="sec_..."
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
                    <span>200 OK — API Key claimed successfully! Frontend client can now save and use this key.</span>
                  </div>
                  <pre style={{ margin: '0', padding: '12px', background: '#0f172a', borderRadius: 'var(--radius-sm)', color: '#38bdf8', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                    {JSON.stringify(exchangeResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* GET Query Playground for Screenshots, Notifications, and Admin Endpoints */}
          {(selectedEndpoint.hasPlayground === 'get-screenshots' ||
            selectedEndpoint.hasPlayground === 'get-notifications' ||
            selectedEndpoint.hasPlayground === 'get-admin-users' ||
            selectedEndpoint.hasPlayground === 'get-admin-stats' ||
            selectedEndpoint.hasPlayground === 'get-admin-screenshots' ||
            selectedEndpoint.hasPlayground === 'get-admin-notifications') && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <TerminalWindow size={18} color="var(--accent)" weight="fill" />
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Interactive Test: {selectedEndpoint.title}</h3>
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Execute a live GET query to <code>{selectedEndpoint.path}</code> using your active session credentials.
              </p>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                {(selectedEndpoint.hasPlayground === 'get-screenshots' || selectedEndpoint.hasPlayground === 'get-notifications') && (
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
