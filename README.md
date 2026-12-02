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
- **Direction-Only HUD**: When simulating **