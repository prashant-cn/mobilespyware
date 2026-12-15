# KiddoCare — Family Safety & Parenting Platform

A full-stack **Parenting & Family Digital Wellbeing Platform** with companion mobile device integration, parental controls (App Blocker, Web Blocker, Remote GPS Toggle, Screen Time & Activity Timeline, Keyword Alerts, Live Safety Check-ins), and a Super Admin oversight console.

---

## 🌟 Key Features

- **Public Screenshot Ingestion API**:
  - Authenticated via user-specific API keys (`X-API-Key: ak_live_...`).
  - Accepts multipart/form-data image payloads (`PNG`, `JPEG`, `WEBP`, `GIF`, `BMP`).
  - Automatic metadata extraction (image dimensions, aspect ratio, file size, timestamp).
  - Returns direct streamable URLs and download URLs.
- **Developer Dashboard**:
  - **Overview & Bento Metrics**: Storage utilized, soft quota meter, total screenshots, upload velocity, and recent ingestion strip.
  - **Screenshots Library**: Search by title/tags/filename, filter chips, pagination, direct link copying, and download shortcuts.
  - **Fullscreen Lightbox**: High-resolution zoom toggle, metadata inspector drawer, and permanent deletion controls.
  - **Global Clipboard Paste (`Ctrl+V`)**: Press `Ctrl+V` anywhere in the app to instantly stage and upload a screenshot from your clipboard.
  - **API Key Management**: Create named keys (e.g., "CI/CD Pipeline", "Desktop Tool"), secure one-time reveal dialog, and instant revocation.
  - **Live Code Generator & Playground**: Auto-populates your active API key into cURL, Python (`requests`), Node.js (`fetch`), and PowerShell snippets with 1-click copying. Also features an interactive test upload runner directly inside the docs.

---

## 🏗️ Architecture

```
screenshots-uploader/
├── backend/                  # Node.js + Express MVC REST Service
│   ├── src/
│   │   ├── config/           # SQLite connection & schema initialization
│   │   ├── controllers/      # AuthController, ScreenshotController, ApiKeyController, StatsController
│   │   ├── middlewares/      # apiKeyAuth, authMiddleware (JWT), uploadMiddleware (Multer)
│   │   ├── models/           # User, ApiKey, Screenshot (node:sqlite)
│   │   ├── views/            # API response presenters & formatters
│   │   ├── routes/           # REST endpoints
│   │   ├── utils/            # Cryptographic key generator & image dimension reader
│   │   └── server.js         # Express app entrypoint (Port 5000)
│   └── uploads/              # Physical screenshot image files on disk
│
└── frontend/                 # React + Vite Single Page Application
    ├── src/
    │   ├── components/       # Bento cards, Gallery, Lightbox modal, Upload modal, API docs
    │   ├── services/         # API client & AuthContext session manager
    │   ├── styles/           # Anti-slop design system (Obsidian canvas, emerald accents, tactile feedback)
    │   ├── App.jsx           # Main orchestrator with global Ctrl+V listener
    │   └── main.jsx
    └── vite.config.js        # Port 5173 with backend proxy
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** v20+ (Node v22 recommended)
- **npm** v9+
- **PM2** (`npm install -g pm2`)

### 2. Start Both Backend & Frontend with PM2 (Recommended)
You can start, monitor, and manage both services together from the project root:

```bash
# Start both backend (port 5000) and frontend (port 5173)
npm start
# Or directly:
pm2 start ecosystem.config.cjs

# Check live process status & memory
npm run status
# Or: pm2 status

# Stream realtime logs from both services
npm run logs
# Or: pm2 logs

# Restart both services
npm run restart
# Or: pm2 restart ecosystem.config.cjs

# Stop both services
npm run stop
# Or: pm2 stop ecosystem.config.cjs
```

### 3. Manual Local Development (Individual Terminals)

#### Backend
```bash
cd backend
npm install
npm run dev
# Bound to 0.0.0.0:5000 (accessible locally and on your network IP)
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
# Bound to 0.0.0.0:5173
# Local:   http://localhost:5173/
# Network: http://<your-network-ip>:5173/
```

### 4. Automated Testing

All test suites and artifact screenshots are organized in dedicated `testing/` directories:

```bash
# Run backend API test suite
npm run test:backend
# Or: cd backend && npm test

# Run frontend Playwright browser test suite
npm run test:frontend
# Or: cd frontend && npm test

# Run all test suites
npm run test:all
```

Test artifacts & screenshots are automatically stored in [`frontend/testing/screenshots/`](file:///c:/sveltetech/projects/prashant-cn/screenshots-uploader/frontend/testing/screenshots/).

---

## 📡 Public API Specification

### Upload Screenshot
- **Method**: `POST`
- **URL**: `http://localhost:5000/api/v1/screenshots/upload`
- **Headers**:
  - `X-API-Key: <your_api_key>` (or `Authorization: Bearer <your_api_key>`)
- **Body (`multipart/form-data`)**:
  - `file`: Image binary *(required)*
  - `deviceId`: String *(optional)* — Identifier of capture device (e.g. `pixel-7-pro-01`, `emulator-5554`)
  - `brand`: String *(optional)* — Device manufacturer brand (e.g. `Google`, `Samsung`, `Apple`)
  - `model`: String *(optional)* — Device hardware model (e.g. `Pixel 7 Pro`, `Galaxy S24`, `iPhone 15`)
  - `packageName`: String *(optional)* — Application package name / bundle ID (e.g. `com.example.myapp`)
  - `screenShotType`: String *(optional)* — Capture mechanism: `auto` or `manual` (default: `manual`)
  - `title`: String *(optional)*
  - `tags`: Comma-separated string *(optional)*

#### Example cURL
```bash
curl -X POST http://localhost:5000/api/v1/screenshots/upload \
  -H "X-API-Key: ak_live_xxxxxxxxxxxxxxxxxxxx" \
  -F "file=@screenshot.png" \
  -F "title=Frontend Error Modal" \
  -F "tags=bug,staging,chrome" \
  -F "deviceId=pixel-7-pro-01" \
  -F "brand=Google" \
  -F "model=Pixel 7 Pro" \
  -F "packageName=com.example.myapp" \
  -F "screenShotType=auto"
```

#### Example Python (`requests`)
```python
import requests

url = "http://localhost:5000/api/v1/screenshots/upload"
headers = {"X-API-Key": "ak_live_xxxxxxxxxxxxxxxxxxxx"}

with open("screenshot.png", "rb") as f:
    files = {"file": f}
    data = {
        "title": "CI Test Failure",
        "tags": "ci,playwright",
        "deviceId": "pixel-7-pro-01",
        "brand": "Google",
        "model": "Pixel 7 Pro",
        "packageName": "com.example.myapp",
        "screenShotType": "auto"
    }
    response = requests.post(url, headers=headers, files=files, data=data)

print(response.json())
```

#### Example PowerShell
```powershell
$headers = @{ "X-API-Key" = "ak_live_xxxxxxxxxxxxxxxxxxxx" }
$form = @{
  file = Get-Item ".\screenshot.png"
  title = "PowerShell Capture"
  tags = "windows,desktop"
  deviceId = "pixel-7-pro-01"
  brand = "Google"
  model = "Pixel 7 Pro"
  packageName = "com.example.myapp"
  screenShotType = "auto"
}

$res = Invoke-RestMethod -Uri "http://localhost:5000/api/v1/screenshots/upload" `
  -Method Post -Headers $headers -Form $form

Write-Host "Uploaded screenshot URL: $($res.data.url)"
```

---

## 🔔 Notifications Received API (`POST /api/v1/notifications/received`)

Along with screenshots, client applications and background monitors can send raw text notifications (strings up to 300 characters) for the same devices capturing screenshots. All endpoints strictly follow the `/api/v1/*` path structure.

- **Endpoint**: `POST http://localhost:5000/api/v1/notifications/received`
- **Authentication**: `X-API-Key: ak_live_...` header (or `Authorization: Bearer <JWT>`)
- **Content-Type**: `application/json`
- **Constraint**: The notification string must be **at most 300 characters** in length. Strings exceeding 300 characters are strictly rejected with `400 Bad Request`.

### Request Parameters (JSON)

| Field | Type | Required | Description |
|---|---|---|---|
| `notification` | String (1-300 chars) | **Yes** | The raw notification string (aliases accepted: `message`, `content`, `text`). |
| `deviceId` | String | Optional | The unique hardware device identifier matching the screenshot captures. |
| `brand` | String | Optional | Device brand (e.g. `OnePlus`, `Google`, `Apple`). |
| `model` | String | Optional | Device hardware model (e.g. `CPH2619`, `Pixel 7 Pro`). |
| `packageName` | String | Optional | Bundle identifier / app package name generating the notification (e.g. `com.whatsapp`, `com.slack`). |

### Examples

#### Example cURL
```bash
curl -X POST http://localhost:5000/api/v1/notifications/received \
  -H "X-API-Key: ak_live_xxxxxxxxxxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{
    "deviceId": "07480d86c7153de4",
    "brand": "OnePlus",
    "model": "CPH2619",
    "packageName": "com.whatsapp",
    "notification": "WhatsApp: New verification code received - 482913"
  }'
```

#### Example Python (`requests`)
```python
import requests

url = "http://localhost:5000/api/v1/notifications/received"
headers = {
    "X-API-Key": "ak_live_xxxxxxxxxxxxxxxxxxxx",
    "Content-Type": "application/json"
}
payload = {
    "deviceId": "07480d86c7153de4",
    "brand": "OnePlus",
    "model": "CPH2619",
    "packageName": "com.slack",
    "notification": "Slack: #deployments - Staging build v2.4.1 completed successfully"
}

response = requests.post(url, headers=headers, json=payload)
print(response.status_code, response.json())
```

#### Example Node.js (`fetch`)
```javascript
const response = await fetch('http://localhost:5000/api/v1/notifications/received', {
  method: 'POST',
  headers: {
    'X-API-Key': 'ak_live_xxxxxxxxxxxxxxxxxxxx',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    deviceId: '07480d86c7153de4',
    packageName: 'com.example.banking',
    notification: 'Bank Alert: Transaction approved for $120.00 at Apple Store'
  })
});

const data = await response.json();
console.log('Result:', data);
```

#### Example PowerShell
```powershell
$headers = @{
  "X-API-Key" = "ak_live_xxxxxxxxxxxxxxxxxxxx"
  "Content-Type" = "application/json"
}
$body = @{
  deviceId = "07480d86c7153de4"
  packageName = "com.slack"
  notification = "Slack: Urgent bug report logged for mobile checkout flow"
} | ConvertTo-Json

$res = Invoke-RestMethod -Uri "http://localhost:5000/api/v1/notifications/received" `
  -Method Post -Headers $headers -Body $body

Write-Host "Notification recorded with ID: $($res.data.id)"
```

### Dashboard UI Features
1. **API & Snippets API List Catalog**: Master-detail catalog listing all `/api/v1/*` endpoints (`POST /screenshots/upload`, `POST /notifications/received`, `GET /screenshots`, `GET /notifications`, `DELETE`, `GET /health`) with instant search, category filters, code snippets in 4 languages, and interactive consoles.
2. **Device Folder Sub-Tabs**: Inside any device directory (e.g. `OnePlus CPH2619`), developers can toggle between **Screenshots** and **Notifications Received**.
3. **Dedicated Tab-Specific Filters**:
   - **Screenshots Tab**: Features segmented buttons `[All | ⚡ Auto | Manual]` to easily filter automatic vs manual screenshot captures, along with screenshot keyword search and unique package name selectors.
   - **Notifications Received Tab**: Strictly segregated from screenshot filters. Features notification-tailored filters including notification message search, dynamic notification app dropdown (`All Notification Apps`), clear filter shortcut, and live count badge.
4. **Instant Search & Package Badges**: Filter notifications by content or package name in real-time.
5. **Character Limit Indicators**: Displays precise character usage pill (`X / 300 chars`) with warning colors when approaching the limit.
6. **Copy & Purge Actions**: One-click clipboard copying and safe permanent deletion using accessible modern modal dialogs.
7. **Super Admin Monitoring**: Super Admin can drill down into any user's device (Level 3) to inspect all notifications received across the system.
8. **Interactive Playground**: Test sending 300-char notifications right from the **API & Snippets** documentation tab.
9. **URL Navigation & Browser History**: Real-time synchronization between current view and the browser address bar path, supporting back/forward navigation, deep-linking, direct bookmarking, and page refreshes.

---

## 🧭 Frontend URL Routing & Browser History

KiddoCare implements full HTML5 History API routing (`pushState`, `replaceState`, and `popstate`) so that **every view, tab, and folder drilldown reflects in the browser address bar**.

### Route Mapping

| View / Feature | Path & Query Parameters | Accessible Roles | Document Title |
|---|---|---|---|
| **Sign In** | `/login` | Public / Unauth | `KiddoCare - Sign In` |
| **Create Account** | `/register` | Public / Unauth | `KiddoCare - Create Account` |
| **Overview & Storage** | `/overview` | Parent User | `KiddoCare - Family Overview & Storage` |
| **Device Directories** | `/screenshots` | Parent User | `KiddoCare - Child Devices & Screenshots Library` |
| **Device Folder** | `/screenshots?deviceId=<id>` | Parent User | `KiddoCare - Child Devices & Screenshots Library` |
| **Device Notifications** | `/screenshots?deviceId=<id>&tab=notifications` | Parent User | `KiddoCare - Child Devices & Screenshots Library` |
| **API Keys Management** | `/keys` | Parent User | `KiddoCare - Device Pairing & API Key Access` |
| **Companion App Docs** | `/docs` | Parent User | `KiddoCare - Companion App API Docs` |
| **Admin: Users & Keys** | `/admin/users` | Super Admin | `KiddoCare Admin - Parents & Pairing Keys` |
| **Admin: Level 1 Users** | `/admin/devices` | Super Admin | `KiddoCare Admin - Family Devices` |
| **Admin: Level 2 Devices** | `/admin/devices?userId=<id>` | Super Admin | `KiddoCare Admin - Family Devices` |
| **Admin: Level 3 Captures**| `/admin/devices?userId=<id>&deviceId=<id>` | Super Admin | `KiddoCare Admin - Family Devices` |
| **Admin: Level 3 Notifs** | `/admin/devices?userId=<id>&deviceId=<id>&tab=notifications` | Super Admin | `KiddoCare Admin - Family Devices` |
| **Admin: Global Uploads** | `/admin/screenshots` | Super Admin | `KiddoCare Admin - Global Activity` |
| **Admin: Platform Metrics**| `/admin/metrics` | Super Admin | `KiddoCare Admin - Platform Metrics` |
| **Admin: Full API Catalog**| `/admin/docs` | Super Admin | `KiddoCare Admin - API Reference & Docs` |

### Key Navigation Behaviors
- **Browser Back & Forward**: Clicking browser Back/Forward triggers the `popstate` listener to seamlessly step through view history without page reloads.
- **Direct Bookmarking & Refresh (`F5`)**: Visiting any route directly immediately loads the targeted component state.
- **Role Guards**: Normal users attempting to access `/admin/*` are automatically redirected to `/overview`. Super Admins accessing root or normal user routes are automatically redirected to `/admin/users`. Unauthenticated users are redirected to `/login`.

---

## 🔑 Accounts & Credentials

### Super Admin (Cross-Tenant Monitoring & Platform Management)
- **Email**: `admin@shotvault.com`
- **Password**: `admin123`
- **Privileges**: Full access to the **Super Admin Cockpit**, all users' activity & storage metrics, and global uploads monitor across every developer on the platform.

### Standard Developer Accounts
- **User 1**: `jimmymalltrail@svt.com` / `password123` (350+ existing screenshots, OnePlus CPH2619 captures)
- **User 2**: `test@example.com` / `password123` (Demo developer account)
