<div align="center">
  <img src="__pycache__/mysore-3d-map/assets/pathamitra-logo.jpg" alt="PathaMitra Scooter Copilot Logo" width="112" style="border-radius: 24px;" />
  <h1>PathaMitra · ಪಥಮಿತ್ರ</h1>
  <p><em>Smart City Navigation, Green-Wave Speed Pacing, Transit Corridors &amp; Multilingual Driving Copilot for Mysuru District</em></p>

  <p>
    <img src="https://img.shields.io/badge/Surface-%23F0EEE9-F0EEE9?style=flat-square&labelColor=222223" alt="Cream Surface" />
    <img src="https://img.shields.io/badge/Accent-%2300B08B-00B08B?style=flat-square&labelColor=222223" alt="Emerald Green" />
    <img src="https://img.shields.io/badge/Transit-%230085CA-0085CA?style=flat-square&labelColor=222223" alt="Transit Blue" />
    <img src="https://img.shields.io/badge/Emergency-%23F9423A-F9423A?style=flat-square&labelColor=222223" alt="Alert Coral" />
    <img src="https://img.shields.io/badge/Offline%203D-MapLibre%20%2B%20Three.js-222223?style=flat-square" alt="Offline Stack" />
  </p>
</div>

---

## A Commute Through Mysuru

Instead of dumping a static tile viewer, **PathaMitra** boots like a living civic instrument in three deliberate acts:

1. **Identity First (`#pm-splash-screen` → `#pm-login-modal`)** — Opens on the clean scooter emblem and *PathaMitra* mark, then locks the map behind role-verified access (`Citizen`, `Company / Fleet`, or `Hospital / Ambulance`).
2. **Drive the Green Wave (`routing.js` + `simulation.js`)** — Calculates real road routes across Mysuru, hides cross-street clutter so you only see the **oncoming signal in your direction of travel**, and computes live **GLOSA advisory speeds** to catch green phases without stopping.
3. **Stay Aware Without Looking Down (`companion.js`)** — Speaks directions, weather, jokes, and multi-headline daily news bulletins aloud in **English, ಕನ್ನಡ (Kannada), हिन्दी (Hindi), தமிழ் (Tamil), తెలుగు (Telugu), and മലയാളം (Malayalam)**.

---

## System Journey

```mermaid
flowchart LR
  Splash["1. Logo Intro Splash"] --> Gate["2. Role Auth Gate"]
  Gate -->|"Citizen fixed password"| Map["3D Mysuru District Map"]
  Gate -->|"Paid Company + unique Worker ID"| Map
  Gate -->|"Hospital + Ambulance No."| Map
  Map --> Nav["Green-Wave Navigation & GLOSA"]
  Map --> Bus["Bus Block (12 Routes · 72 Stops)"]
  Map --> Rail["Railway Block (10 Stations · 13 Gates)"]
  Map --> Hazard["Map-Click Hazard Detours"]
  Map --> Emer["V2I Ambulance Preemption"]
  Map --> Bot["Multilingual AI Voice Copilot"]
```

---

## Core Capabilities at a Glance

### 1. Pre-Paid Fleet & Role-Based Gatekeeper (`js/auth.js`)
| Role | Credential Rules | Security Guarantees |
| :--- | :--- | :--- |
| **Citizen** | Full Name, Mobile or Email, Fixed Password | Same fixed password enforced across reloads in `localStorage` (`pathamitra_db_v1`) |
| **Company / Fleet** | Registered Company + Worker ID + Username + Personal Password | Rejects unpaid companies with `"Not paid by the company"`, enforces unique per-worker passwords, and blocks revoked/fired IDs immediately |
| **Hospital / Ambulance** | Hospital Name + Ambulance Number + Mobile or Email | Instant dispatch clearance for emergency corridors |

---

### 2. Circle-Only Clockwise Signals & GLOSA Pacing (`js/simulation.js`, `js/routing.js`)
- **126 Signalized Junctions · 506 Signal Poles**: Pre-seeded intersections plus dynamic auto-registration for Mysuru circles (`ensureCircleSignalJunction`) so every circle runs a synchronized clockwise sequence (`Road 1..4` — free of compass N/S/E/W clutter).
- **Direction-Only HUD**: When simulating **Car**, **Bike**, **Walk**, or **Bus**, cross-street poles stay hidden; only the signal facing your approach trajectory renders with a live red/amber/green countdown.
- **Per-Circle & Global Timing**: Click any circle or junction to customize green phase timers (`2s–300s`).
- **Atmosphere & Mobile Framing**: Switch live between **Google 3D**, **Illustrated 3D**, **Satellite 3D**, and **Night 3D** styles alongside **Daylight**, **Golden Hour**, and **Night** lighting (`applyAtmosphere`). Mobile viewports (`<= 768px`) place search and destination choices cleanly at top (3 visible autocomplete options without scrolling) and compact the active navigation HUD to the bottom-left corner so the route line stays clear.

---

### 3. Separate Bus & Railway Corridors (`js/bus.js`, `js/railway.js`)
- **`🚌 Bus` Block**: Dedicated schedule browser across **12 demo Mysuru routes**, **42 main stops**, and **30 informal road-end / corner halts** with live headways, ETAs, and map pin toggles.
- **`🚂 Railway` Block**: Independent directory tracking **3 bidirectional Mysuru rail corridors** (Bengaluru, Hassan/KRS, Nanjangud), **10 district railway stations** (`MYS`, `CMJ`, `AP`, `KDO`, `NTW`, `NHY`, `BLGA`, `SKTE`, `KRNR`, `S`), and **13 live level-crossing gates** with animated trains and route close/open predictions.

---

### 4. Civic Hazards & Emergency Green Corridor (`js/hazards.js`, `js/emergency.js`)
- **Tap-on-Map Hazard Reporting**: Select a category, click the exact blocked road spot on the map, generate a government ticket, and automatically trigger detour routing around the blocked zone:

| Hazard Type | Ticket Prefix | Dispatch Cell | Exclusion Radius |
| :--- | :--- | :--- | :--- |
| Fallen Tree | `MYS-TREE` | MCC Urban Forestry & Disaster Cell | `48 m` |
| Broken Pipe / Water Leak | `MYS-WTR` | Vani Vilas Water Works / KUWSDB | `45 m` |
| Rain Waterlogging / Flood | `MYS-RAIN` | MCC Monsoon Emergency Control | `68 m` |
| Dam / Bund Breach Flood | `MYS-DAM` | Cauvery Neeravari / District Collector | `115 m` |

- **Emergency Ambulance V2I Preemption**: Dispatches across Mysuru (`K.R. Hospital`, `JSS Hospital`, `Apollo BGS Hospital`, `Columbia Asia Hospital`) with simulated CV gantry detection and signal-to-signal green preemption.

---

### 5. Voice Copilot, News Bulletin & Regional Translation (`js/companion.js`)
- **Spoken Travel News & Jokes**: `"Read today's daily news aloud"` pulls live headlines when online (`rss2json` Google News India feed) or curated regional bulletins offline, reading every headline smoothly in the selected language.
- **6-Language Switcher (`EN`, `ಕನ್ನಡ`, `हिन्दी`, `தமிழ்`, `తెలుగు`, `മലയാളം`)**: Localizes quick chips, translates responses (`PHRASEBOOK` + Google Translate GTX when online), and pairs `SpeechSynthesis` voice matching with audio TTS fallback (`playGoogleTtsChunks`).
- **Command-Driven Media & Places**: Supports `"Play relaxing music on Spotify"`, YouTube links/mixes with **`⏹️ Stop Playing Music`** (stops audio/embeds/managed tabs without muting traffic signal voice guidance), weather check-ins, domain facts, and Mysuru landmark/service lookup.

---

## Launch Locally (`100%` Offline-Capable)

The repository serves cleanly via Python's built-in HTTP server with automatic port detection (starting at `8000`) and zero npm build steps:

```powershell
python .\__pycache__\app.py
```

Once started, your default browser opens `http://127.0.0.1:8000` (all vendor libraries — `maplibre-gl.js`, `maplibre-gl.css`, `three.min.js` — are bundled locally inside `vendor/`).

---

## Atlas Structure

```text
Traffic_Signal/
├── README.md
└── __pycache__/
    ├── app.py                        # Local ThreadingHTTPServer launcher (port 8000+)
    └── mysore-3d-map/
        ├── index.html                # Splash gate, login portal, navbar & responsive HUD
        ├── css/styles.css            # Brand palette, 3D overlays & mobile layout rules
        ├── assets/pathamitra-logo.jpg
        ├── vendor/                   # Local MapLibre GL JS v5 + Three.js
        └── js/
            ├── mysore-data.js        # Mysuru landmarks, circles, wards & POIs
            ├── mysore-osm-data.js    # Bundled offline OSM roads & buildings
            ├── mysore-signals.js     # Pre-registered clockwise traffic signal junctions
            ├── offline-world.js      # Offline lakes, forests, terrain & road layers
            ├── landmarks-3d.js       # Three.js landmarks, vehicles & atmosphere lights
            ├── auth.js               # Citizen / Paid Company / Hospital auth store
            ├── simulation.js         # Clockwise multi-pole signal engine
            ├── routing.js            # Road routing, GLOSA advisor & signal HUD
            ├── hazards.js            # Hazard tickets & automatic road-block detours
            ├── bus.js                # 12 bus routes, main stops & road-end halts
            ├── railway.js            # 3 rail lines, 10 stations & 13 crossing gates
            ├── emergency.js          # Ambulance corridor & V2I signal preemption
            ├── companion.js          # Multilingual AI copilot, voice engine & media
            └── app.js                # App orchestrator & UI event bindings
```
