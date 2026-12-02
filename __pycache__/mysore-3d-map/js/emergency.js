/**
 * Intelligent Emergency Ambulance, Computer-Vision Gantry Detection & V2I Signal-to-Signal Green Corridor Preemption
 */
window.MysoreEmergency = (() => {
  const HOSPITALS = [
    { id: 'kr-hospital', name: 'K.R. Hospital', coords: [76.6505, 12.3140] },
    { id: 'jss-hospital', name: 'JSS Hospital (M.G. Rd)', coords: [76.6540, 12.2975] },
    { id: 'apollo-bgsh', name: 'Apollo BGS Hospital', coords: [76.6240, 12.2850] },
    { id: 'columbia-asia', name: 'Columbia Asia Hospital', coords: [76.6100, 12.3480] }
  ];

  // Fallback flagship multi-junction Mysuru corridor leading right into K.R. Hospital
  const FLAGSHIP_ORIGIN = [76.6634, 12.3066]; // East approach -> Hardinge Circle (S1) -> Chamaraja (S2) -> KR Circle (S3) -> Ayurvedic (S4) -> KR Hospital
  const FLAGSHIP_HOSPITAL = HOSPITALS[0];

  function angleDiffDeg(a, b) {
    return Math.abs(((b - a + 540) % 360) - 180);
  }

  function lerpAngle(fromDeg, toDeg, t) {
    const diff = ((toDeg - fromDeg + 540) % 360) - 180;
    return (fromDeg + diff * t + 360) % 360;
  }

  function offsetLngLat(coord, bearingDeg, meters) {
    const latRad = (coord[1] * Math.PI) / 180;
    const bRad = (bearingDeg * Math.PI) / 180;
    const dLat = (meters * Math.cos(bRad)) / 110570;
    const dLng = (meters * Math.sin(bRad)) / (111320 * Math.max(0.2, Math.cos(latRad)));
    return [coord[0] + dLng, coord[1] + dLat];
  }

  function haversine(a, b) {
    if (typeof MysoreRouting !== 'undefined' && MysoreRouting.haversineMeters) {
      return MysoreRouting.haversineMeters(a, b);
    }
    const R = 6371000;
    const dLat = ((b[1] - a[1]) * Math.PI) / 180;
    const dLon = ((b[0] - a[0]) * Math.PI) / 180;
    const lat1 = (a[1] * Math.PI) / 180;
    const lat2 = (b[1] * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function computeBearing(a, b) {
    if (typeof MysoreRouting !== 'undefined' && MysoreRouting.computeBearing) {
      return MysoreRouting.computeBearing(a, b);
    }
    const toRad = (d) => (d * Math.PI) / 180;
    const y = Math.sin(toRad(b[0] - a[0])) * Math.cos(toRad(b[1]));
    const x =
      Math.cos(toRad(a[1])) * Math.sin(toRad(b[1])) -
      Math.sin(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.cos(toRad(b[0] - a[0]));
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  function buildCumDist(coords) {
    const cum = [0];
    for (let i = 1; i < coords.length; i++) {
      cum.push(cum[i - 1] + haversine(coords[i - 1], coords[i]));
    }
    return cum;
  }

  function samplePolylineAtDist(coords, cum, dMeters) {
    if (!coords || coords.length < 2) {
      return { lng: 76.6547, lat: 12.3039, bearing: 0, progress: 0 };
    }
    const total = cum[cum.length - 1] || 1;
    const clamped = Math.max(0, Math.min(dMeters, total));
    let seg = 0;
    while (seg < cum.length - 2 && cum[seg + 1] < clamped) seg++;
    const segLen = Math.max(0.001, cum[seg + 1] - cum[seg]);
    const t = (clamped - cum[seg]) / segLen;
    const p1 = coords[seg];
    const p2 = coords[seg + 1];
    const lng = p1[0] + (p2[0] - p1[0]) * t;
    const lat = p1[1] + (p2[1] - p1[1]) * t;

    // Smooth lookahead bearing
    const lookDist = Math.min(total, clamped + 16);
    let bearing = computeBearing(p1, p2);
    if (lookDist - clamped > 2) {
      let lSeg = seg;
      while (lSeg < cum.length - 2 && cum[lSeg + 1] < lookDist) lSeg++;
      const lLen = Math.max(0.001, cum[lSeg + 1] - cum[lSeg]);
      const lt = (lookDist - cum[lSeg]) / lLen;
      const lp1 = coords[lSeg];
      const lp2 = coords[lSeg + 1];
      bearing = computeBearing([lng, lat], [
        lp1[0] + (lp2[0] - lp1[0]) * lt,
        lp1[1] + (lp2[1] - lp1[1]) * lt
      ]);
    }
    return { lng, lat, bearing, progress: clamped / total };
  }

  /**
   * Pure evaluator for Driver "Move Aside" & "Hold Crossing" alerts
   * Can be unit-tested independently of WebGL/MapLibre.
   */
  function evaluateDriverAlert({ ambPose, userPose, preemptions = [], junctionMap = null, routeSignals = [] }) {
    if (!ambPose || !userPose || !userPose.active) {
      return { type: 'none' };
    }

    const userCoord = [userPose.lng, userPose.lat];
    const ambCoord = [ambPose.lng, ambPose.lat];
    const distBetween = haversine(ambCoord, userCoord);

    // 1. Cross-Traffic Check: User approaching any preempted junction on a conflicting cross-road
    if (preemptions.length && junctionMap) {
      for (const pre of preemptions) {
        const junc = junctionMap.get(pre.junctionId);
        if (!junc || !junc.poles || !junc.poles.length) continue;
        const center = junc.poles.reduce(
          (acc, p) => [acc[0] + p.coords[0] / junc.poles.length, acc[1] + p.coords[1] / junc.poles.length],
          [0, 0]
        );
        const distUserToJunc = haversine(userCoord, center);
        if (distUserToJunc <= 240) {
          // Check whether user's route signal at this junction uses a DIFFERENT pole than ambulance's preempted pole
          const matchedUserSig = (routeSignals || []).find((s) => s.junctionId === pre.junctionId);
          let isCrossingArm = false;
          if (matchedUserSig) {
            const userPoleId = matchedUserSig.activePoleId || (matchedUserSig.activePole && matchedUserSig.activePole.id);
            if (userPoleId) {
              isCrossingArm = userPoleId !== pre.poleId;
            }
          }
          if (!matchedUserSig) {
            // Geometric bearing fallback (Street Drive mode or when user route crosses without pole match)
            const brgUserToJunc = computeBearing(userCoord, center);
            const ambPole = junc.poles.find((p) => p.id === pre.poleId);
            if (ambPole) {
              const brgAmbToJunc = computeBearing(ambPole.coords, center);
              isCrossingArm = angleDiffDeg(brgUserToJunc, brgAmbToJunc) >= 40;
            }
          }
          if (isCrossingArm) {
            return {
              type: 'cross_hold',
              distMeters: Math.round(distUserToJunc),
              junctionName: (junc.junctionName || 'Intersection').split('(')[0].trim(),
              title: 'HOLD — EMERGENCY VEHICLE CROSSING',
              detail: `${Math.round(distUserToJunc)} m · ${(junc.junctionName || 'Junction').split('(')[0].trim()}`
            };
          }
        }
      }
    }

    // 2. Same-Road Approach Check: Ambulance behind/approaching the user on the same corridor
    if (distBetween <= 340) {
      const bDiff = angleDiffDeg(ambPose.bearing || 0, userPose.bearing || 0);
      const bearingAmbToUser = computeBearing(ambCoord, userCoord);
      const aheadAlign = angleDiffDeg(ambPose.bearing || 0, bearingAmbToUser);
      // Either ambulance is directly behind user (aheadAlign <= 60 deg) or passing right beside user (<= 35 m)
      if (bDiff <= 50 && (aheadAlign <= 60 || distBetween <= 35)) {
        return {
          type: 'yield_left',
          distMeters: Math.round(distBetween),
          title: 'AMBULANCE APPROACHING — YIELD LEFT',
          detail: `${Math.round(distBetween)} m`
        };
      }
    }

    return { type: 'none' };
  }

  function createEmergencyController(map, getThreeBridge, getSimEngine, getRouteCtrl) {
    const state = {
      active: false,
      arrived: false,
      hospital: FLAGSHIP_HOSPITAL,
      coords: [],
      cumDist: [],
      totalDist: 0,
      distMeters: 0,
      speedKmh: 52,
      smoothBearing: 0,
      signals: [],
      passedJunctionIds: new Set(),
      junctionBaselineWait: new Map(), // junctionId -> sec saved once preempted
      preemptedIds: new Set(),
      timeSavedSec: 0,
      lastRelayText: '',
      cvConfidence: 0.97,
      cvDetected: false,
      lastAlertType: 'none',
      lastVoiceAlertMs: 0,
      rafId: null,
      lastTs: 0,
      lastSignalSyncMs: 0,
      arrivedHideTimeout: null,
      cameraFollow: false,
      interruptFlashUntilMs: 0,
      escortVehicles: [] // 2-lane cars & green autos that queue at red then clear road on CV interrupt!
    };

    let ambMesh = null;
    let ambMarker = null;
    let ambCvBadgeEl = null;
    let relayMarker = null;
    let relayEl = null;
    let junctionMarkers = new Map(); // junctionId -> Marker
    let layersInitialized = false;
    let userDragBound = false;

    function circlePolygon(center, radiusMeters, steps = 28) {
      const coords = [];
      for (let i = 0; i <= steps; i++) {
        coords.push(offsetLngLat(center, (i / steps) * 360, radiusMeters));
      }
      return [coords];
    }

    function ensureMapLayers() {
      if (layersInitialized || !map) return;
      try {
        if (!map.getSource('emergency-corridor-src')) {
          map.addSource('emergency-corridor-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
          map.addLayer({
            id: 'emergency-corridor-casing',
            type: 'line',
            source: 'emergency-corridor-src',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#10b981',
              'line-width': 12,
              'line-opacity': 0.24
            }
          });
          map.addLayer({
            id: 'emergency-corridor-line',
            type: 'line',
            source: 'emergency-corridor-src',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#059669',
              'line-width': 4.5,
              'line-dasharray': [2, 1.4],
              'line-opacity': 0.92
            }
          });
        }

        // Translucent green CV camera detection cone ahead of approaching ambulance
        if (!map.getSource('emergency-cv-zone-src')) {
          map.addSource('emergency-cv-zone-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
          map.addLayer({
            id: 'emergency-cv-zone-fill',
            type: 'fill',
            source: 'emergency-cv-zone-src',
            paint: {
              'fill-color': '#22c55e',
              'fill-opacity': 0.22
            }
          });
          map.addLayer({
            id: 'emergency-cv-zone-outline',
            type: 'line',
            source: 'emergency-cv-zone-src',
            paint: {
              'line-color': '#4ade80',
              'line-width': 2.2,
              'line-dasharray': [1.5, 1]
            }
          });
        }

        // Pulsing Junction Status Rings (RED when holding, GREEN when preempted / cleared for ambulance)
        if (!map.getSource('emergency-junc-rings-src')) {
          map.addSource('emergency-junc-rings-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
          map.addLayer({
            id: 'emergency-junc-rings-fill',
            type: 'fill',
            source: 'emergency-junc-rings-src',
            paint: {
              'fill-color': ['match', ['get', 'status'], 'green', '#22c55e', 'passed', '#38bdf8', '#ef4444'],
              'fill-opacity': ['match', ['get', 'status'], 'green', 0.16, 'passed', 0.08, 0.14]
            }
          });
          map.addLayer({
            id: 'emergency-junc-rings-stroke',
            type: 'line',
            source: 'emergency-junc-rings-src',
            paint: {
              'line-color': ['match', ['get', 'status'], 'green', '#22c55e', 'passed', '#38bdf8', '#ef4444'],
              'line-width': 4,
              'line-opacity': 0.92
            }
          });
        }

        if (!map.getSource('emergency-relay-src')) {
          map.addSource('emergency-relay-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
          map.addLayer({
            id: 'emergency-relay-glow',
            type: 'line',
            source: 'emergency-relay-src',
            filter: ['==', ['get', 'kind'], 'beam'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#22c55e',
              'line-width': 11,
              'line-opacity': 0.36
            }
          });
          map.addLayer({
            id: 'emergency-relay-beam',
            type: 'line',
            source: 'emergency-relay-src',
            filter: ['==', ['get', 'kind'], 'beam'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#38bdf8',
              'line-width': 3.5,
              'line-dasharray': [1.5, 1.5],
              'line-opacity': 0.95
            }
          });
          map.addLayer({
            id: 'emergency-relay-pulse',
            type: 'circle',
            source: 'emergency-relay-src',
            filter: ['==', ['get', 'kind'], 'pulse'],
            paint: {
              'circle-radius': 8.5,
              'circle-color': '#facc15',
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#0f172a'
            }
          });
        }

        if (!userDragBound && map.on) {
          userDragBound = true;
          map.on('dragstart', () => { state.cameraFollow = false; });
        }
        layersInitialized = true;
      } catch (_) {}
    }

    function pickNearestHospital(coord) {
      let best = HOSPITALS[0];
      let bestD = Infinity;
      for (const h of HOSPITALS) {
        const d = haversine(coord, h.coords);
        if (d < bestD) {
          bestD = d;
          best = h;
        }
      }
      return best;
    }

    function buildEmergencyRoute() {
      const rCtrl = getRouteCtrl ? getRouteCtrl() : null;
      const snap = rCtrl && rCtrl.getNavSnapshot ? rCtrl.getNavSnapshot() : null;
      const userPose = rCtrl && rCtrl.getUserVehiclePose ? rCtrl.getUserVehiclePose() : { active: false };
      const activeCoords = rCtrl && rCtrl.getActiveRouteCoords ? rCtrl.getActiveRouteCoords() : null;

      // If user is actively navigating along a route, try spawning ambulance on the SAME corridor behind/near them
      // so the user directly experiences YIELD LEFT + V2I signal relay ahead!
      if (snap && snap.hasRoute && snap.navActive && activeCoords && activeCoords.length >= 4 && typeof MysoreRouting !== 'undefined') {
        const userDist = userPose.active ? (userPose.distMeters || 0) : 0;
        const userCum = buildCumDist(activeCoords);
        const userTotal = userCum[userCum.length - 1] || 0;

        if (userTotal - userDist >= 350) {
          const spawnDist = Math.max(0, userDist - 200);
          const forwardEndDist = Math.min(userTotal, userDist + 1100);
          const sharedPts = [];
          const stepM = 40;
          for (let d = spawnDist; d <= forwardEndDist; d += stepM) {
            const p = samplePolylineAtDist(activeCoords, userCum, d);
            sharedPts.push([p.lng, p.lat]);
          }
          const lastShared = sharedPts[sharedPts.length - 1];
          const hosp = pickNearestHospital(lastShared);
          const toHosp = MysoreRouting.computeOfflineRoute(lastShared, hosp.coords, 'driving');

          // If user is near start (< 140m), prepend an upstream street tail ~180m behind origin so ambulance approaches from behind!
          let prefixCoords = [];
          if (userDist < 140) {
            const startBrg = samplePolylineAtDist(activeCoords, userCum, 0).bearing;
            const upstreamPt = offsetLngLat(activeCoords[0], (startBrg + 180) % 360, 190);
            const upRoute = MysoreRouting.computeOfflineRoute(upstreamPt, activeCoords[0], 'driving');
            if (upRoute && upRoute.coords && upRoute.coords.length >= 2) {
              prefixCoords = upRoute.coords.slice(0, -1);
            } else {
              prefixCoords = [upstreamPt];
            }
          }

          const combined = [...prefixCoords, ...sharedPts];
          if (toHosp && toHosp.coords && toHosp.coords.length >= 2) {
            combined.push(...toHosp.coords.slice(1));
          } else {
            combined.push(hosp.coords);
          }

          const sigs = rCtrl.identifyRouteSignals ? rCtrl.identifyRouteSignals(combined) : [];
          if (sigs && sigs.length >= 2) {
            return { coords: combined, hospital: hosp, signals: sigs, sharedWithUser: true };
          }
        }
      }

      // Flagship multi-junction Mysuru Hospital Green Corridor:
      // Hardinge Circle Approach -> Hardinge Circle (S1) -> Chamaraja Circle (S2) -> K.R. Circle (S3) -> Ayurvedic Circle (S4) -> K.R. Hospital
      let coords = [
        FLAGSHIP_ORIGIN,
        [76.660396, 12.307045], // Hardinge Circle
        [76.6557, 12.30808],    // Chamaraja Circle
        [76.653297, 12.308752], // K.R. Circle
        [76.65148, 12.314572],  // Ayurvedic Circle
        FLAGSHIP_HOSPITAL.coords
      ];
      if (typeof MysoreRouting !== 'undefined' && MysoreRouting.computeOfflineRoute) {
        const leg = MysoreRouting.computeOfflineRoute(FLAGSHIP_ORIGIN, FLAGSHIP_HOSPITAL.coords, 'driving');
        if (leg && leg.coords && leg.coords.length >= 3) {
          coords = leg.coords;
        }
      }
      const sigs = rCtrl && rCtrl.identifyRouteSignals ? rCtrl.identifyRouteSignals(coords) : [];
      return { coords, hospital: FLAGSHIP_HOSPITAL, signals: sigs || [], sharedWithUser: false };
    }

    function spawnEscortTraffic() {
      clearEscortTraffic();
      const bridge = getThreeBridge ? getThreeBridge() : null;
      if (!bridge || !bridge.createVehicleMesh || !bridge.simRoot || state.totalDist < 220) return;

      // Spawn a realistic queued traffic cluster before Signal 1 & Signal 2 (white cars + green Mysuru autos)
      // Initially queued near Signal 1's stop line; once CV detects ambulance & interrupts to GREEN, they pull aside & clear!
      const s1Dist = state.signals.length ? state.signals[0].distFromStart : 260;
      const s2Dist = state.signals.length > 1 ? state.signals[1].distFromStart : Math.round(state.totalDist * 0.55);
      const specs = [
        { dist: Math.max(55, s1Dist - 24), type: 'whitecar', laneOffsetM: 2.2, speedKmh: 28, gateDist: s1Dist },
        { dist: Math.max(45, s1Dist - 36), type: 'auto', laneOffsetM: -2.0, speedKmh: 26, gateDist: s1Dist },
        { dist: Math.max(35, s1Dist - 50), type: 'whitecar', laneOffsetM: 2.2, speedKmh: 28, gateDist: s1Dist },
        { dist: Math.max(25, s1Dist - 64), type: 'auto', laneOffsetM: -2.0, speedKmh: 26, gateDist: s1Dist },
        { dist: Math.max(120, s2Dist - 28), type: 'whitecar', laneOffsetM: 2.2, speedKmh: 30, gateDist: s2Dist },
        { dist: Math.max(105, s2Dist - 44), type: 'auto', laneOffsetM: -2.0, speedKmh: 28, gateDist: s2Dist }
      ];
      specs.forEach((sp, idx) => {
        if (sp.dist >= state.totalDist - 30) return;
        const mesh = bridge.createVehicleMesh(sp.type);
        if (!mesh) return;
        bridge.simRoot.add(mesh);
        state.escortVehicles.push({
          id: `escort-${idx}`,
          type: sp.type,
          distMeters: sp.dist,
          speedKmh: sp.speedKmh,
          baseLaneM: sp.laneOffsetM,
          lateralOffsetM: sp.laneOffsetM,
          gateDist: sp.gateDist,
          mesh
        });
      });
    }

    function clearEscortTraffic() {
      const bridge = getThreeBridge ? getThreeBridge() : null;
      state.escortVehicles.forEach((ev) => {
        if (ev.mesh && bridge && bridge.simRoot) {
          bridge.simRoot.remove(ev.mesh);
        }
      });
      state.escortVehicles = [];
    }

    function ensureVisualActors(startPose) {
      const bridge = getThreeBridge ? getThreeBridge() : null;
      if (bridge && bridge.createVehicleMesh && bridge.simRoot) {
        if (!ambMesh) {
          ambMesh = bridge.createVehicleMesh('ambulance');
          bridge.simRoot.add(ambMesh);
        }
        ambMesh.visible = true;
        const elev = bridge.getTerrainAlt(startPose.lng, startPose.lat);
        const local = bridge.lngLatToLocal(startPose.lng, startPose.lat, elev);
        ambMesh.position.set(local.x, local.y, local.z);
        ambMesh.rotation.y = (-startPose.bearing * Math.PI) / 180;
      }

      if (!ambMarker) {
        const el = document.createElement('div');
        el.className = 'ambulance-map-marker';
        el.innerHTML = `
          <div class="amb-cv-reticle hidden" id="amb-cv-reticle">
            <span class="amb-cv-badge">CV · AMBULANCE 0.97</span>
          </div>
          <div class="amb-marker-core" id="amb-marker-core">
            <span class="amb-siren-leds">
              <span class="led-red"></span>
              <span class="led-blue"></span>
            </span>
            <span class="amb-cross">+</span>
          </div>
        `;
        ambCvBadgeEl = el.querySelector('#amb-cv-reticle');
        ambMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([startPose.lng, startPose.lat])
          .addTo(map);
      } else {
        ambMarker.setLngLat([startPose.lng, startPose.lat]);
      }
    }

    function updateRelayMapVisuals(juncA, juncB, relayIdxA, relayIdxB, nowMs) {
      const src = map.getSource('emergency-relay-src');
      if (!src) return;

      if (!juncA || !juncB) {
        src.setData({ type: 'FeatureCollection', features: [] });
        if (relayMarker) {
          relayMarker.remove();
          relayMarker = null;
        }
        return;
      }

      const cA = juncA.coords;
      const cB = juncB.coords;
      // Animate a pulse packet moving from Signal A -> Signal B every 1.1s
      const t = ((nowMs % 1100) / 1100);
      const pulseCoord = [
        cA[0] + (cB[0] - cA[0]) * t,
        cA[1] + (cB[1] - cA[1]) * t
      ];

      src.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: [cA, cB] },
            properties: { kind: 'beam' }
          },
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: pulseCoord },
            properties: { kind: 'pulse' }
          }
        ]
      });

      const midCoord = [(cA[0] + cB[0]) / 2, (cA[1] + cB[1]) / 2];
      const nameA = juncA.junctionName.split('(')[0].trim();
      const nameB = juncB.junctionName.split('(')[0].trim();
      const msgText = `Signal ${relayIdxA} → Signal ${relayIdxB}: Green Corridor Preempted (${nameA} → ${nameB})`;

      if (!relayMarker) {
        relayEl = document.createElement('div');
        relayEl.className = 'v2i-relay-callout';
        relayEl.innerHTML = `<span class="v2i-dot"></span><span class="v2i-text"></span>`;
        relayMarker = new maplibregl.Marker({ element: relayEl, anchor: 'bottom', offset: [0, -14] })
          .setLngLat(midCoord)
          .addTo(map);
      } else {
        relayMarker.setLngLat(midCoord);
      }
      const txtEl = relayEl.querySelector('.v2i-text');
      if (txtEl) txtEl.textContent = msgText;
      state.lastRelayText = `Signal ${relayIdxA} → Signal ${relayIdxB} Preempted`;
    }

    function upsertJunctionPreemptMarker(sigItem, roleLabel) {
      let existing = junctionMarkers.get(sigItem.junctionId);
      if (!existing) {
        const el = document.createElement('div');
        el.className = 'emerg-junc-badge';
        const marker = new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, 12] })
          .setLngLat(sigItem.coords)
          .addTo(map);
        existing = { marker, el };
        junctionMarkers.set(sigItem.junctionId, existing);
      }
      existing.el.textContent = roleLabel;
    }

    function clearAllVisualActors() {
      const bridge = getThreeBridge ? getThreeBridge() : null;
      if (ambMesh && bridge && bridge.simRoot) {
        bridge.simRoot.remove(ambMesh);
      }
      ambMesh = null;
      ambCvBadgeEl = null;

      if (ambMarker) {
        ambMarker.remove();
        ambMarker = null;
      }
      if (relayMarker) {
        relayMarker.remove();
        relayMarker = null;
      }
      junctionMarkers.forEach(({ marker }) => marker.remove());
      junctionMarkers.clear();
      clearEscortTraffic();

      if (map) {
        for (const srcId of ['emergency-corridor-src', 'emergency-relay-src', 'emergency-cv-zone-src', 'emergency-junc-rings-src']) {
          const s = map.getSource(srcId);
          if (s) s.setData({ type: 'FeatureCollection', features: [] });
        }
      }
    }

    function syncDispatchButton() {
      const btn = document.getElementById('btn-emergency-dispatch');
      if (!btn) return;
      btn.classList.toggle('active', state.active);
      const label = btn.querySelector('.emerg-btn-text');
      if (label) {
        label.textContent = state.active ? 'Stop Emergency' : 'Dispatch Ambulance';
      }
    }

    function updateTelemetryPill(etaSec, preemptCount, nowMs = performance.now()) {
      const pill = document.getElementById('emergency-telemetry-pill');
      const hospEl = document.getElementById('emerg-hosp-eta');
      const savedEl = document.getElementById('emerg-time-saved');
      const relayStatusEl = document.getElementById('emerg-relay-status');
      const intChipEl = document.getElementById('emerg-interrupt-chip');
      const nodesEl = document.getElementById('emerg-corridor-nodes');
      if (!pill) return;

      if (!state.active && !state.arrived) {
        pill.classList.add('hidden');
        return;
      }

      pill.classList.remove('hidden');
      const mins = Math.floor(etaSec / 60);
      const secs = Math.round(etaSec % 60);
      const etaLabel = state.arrived
        ? 'Arrived'
        : mins > 0 ? `${mins}m ${secs}s` : `${Math.max(1, secs)}s`;

      if (hospEl) {
        hospEl.textContent = `${state.hospital.name} · ETA ${etaLabel}`;
      }
      if (savedEl) {
        savedEl.textContent = `+${Math.round(state.timeSavedSec)}s saved`;
      }
      if (intChipEl) {
        const isInt = nowMs < state.interruptFlashUntilMs;
        intChipEl.classList.toggle('interrupting', isInt);
        intChipEl.textContent = isInt
          ? `CV ${state.cvConfidence.toFixed(2)} · INTERRUPT`
          : state.cvDetected
          ? `CV ${state.cvConfidence.toFixed(2)} · LOCKED`
          : 'CV · SCANNING';
      }
      if (relayStatusEl) {
        const sigPart = state.arrived
          ? 'Hospital Bay Reached'
          : state.lastRelayText || `${preemptCount}/${state.signals.length} Signals Green`;
        relayStatusEl.textContent = sigPart;
      }
      if (nodesEl && state.signals.length) {
        const parts = state.signals.map((s, idx) => {
          const isPassed = state.passedJunctionIds.has(s.junctionId);
          const isPre = state.preemptedIds.has(s.junctionId);
          const cls = isPassed ? 'passed' : isPre ? 'green' : '';
          const conn = idx < state.signals.length - 1
            ? `<span class="emerg-node-link ${isPre ? 'active' : ''}">→</span>`
            : '';
          return `<span class="emerg-node ${cls}">S${idx + 1}</span>${conn}`;
        });
        nodesEl.innerHTML = parts.join('') + `<span class="emerg-node-link active">→</span><span>🏥</span>`;
      }
    }

    function updateDriverAlertBanner(alert) {
      const banner = document.getElementById('emergency-driver-alert');
      const titleEl = document.getElementById('emerg-alert-title');
      const distEl = document.getElementById('emerg-alert-dist');
      const iconEl = document.getElementById('emerg-alert-icon');
      if (!banner || !titleEl || !distEl) return;

      if (!state.active || !alert || alert.type === 'none') {
        banner.classList.add('hidden');
        banner.classList.remove('yield-mode', 'cross-mode');
        state.lastAlertType = 'none';
        return;
      }

      banner.classList.remove('hidden', 'yield-mode', 'cross-mode');
      banner.classList.add(alert.type === 'cross_hold' ? 'cross-mode' : 'yield-mode');
      if (iconEl) iconEl.textContent = alert.type === 'cross_hold' ? '🛑' : '🚨';
      titleEl.textContent = alert.title;
      distEl.textContent = alert.detail;

      if (alert.type !== state.lastAlertType) {
        state.lastAlertType = alert.type;
        const now = performance.now();
        const rCtrl = getRouteCtrl ? getRouteCtrl() : null;
        if (rCtrl && rCtrl.isVoiceEnabled && rCtrl.isVoiceEnabled() && rCtrl.speakOnce && now - state.lastVoiceAlertMs > 7000) {
          state.lastVoiceAlertMs = now;
          const voiceLine = alert.type === 'cross_hold'
            ? 'Hold. Emergency ambulance crossing ahead.'
            : `Ambulance approaching ${alert.distMeters} meters behind. Please yield left.`;
          rCtrl.speakOnce(voiceLine);
        }
      }
    }

    function tick(now) {
      if (!state.active) {
        state.rafId = null;
        return;
      }

      const realDt = Math.min((now - state.lastTs) / 1000, 0.1);
      state.lastTs = now;

      const sim = getSimEngine ? getSimEngine() : null;
      const rCtrl = getRouteCtrl ? getRouteCtrl() : null;
      const bridge = getThreeBridge ? getThreeBridge() : null;
      const tScale = (sim && sim.getTimeScale) ? sim.getTimeScale() : 2;
      const dt = realDt * tScale;
      const simNow = (sim && sim.getSimNowMs) ? sim.getSimNowMs(now) : now;

      // Advance ambulance along its hospital corridor (~58 km/h emergency response speed)
      const ambMps = (state.speedKmh || 58) / 3.6;
      state.distMeters = Math.min(state.totalDist, state.distMeters + ambMps * dt);
      const ambPose = samplePolylineAtDist(state.coords, state.cumDist, state.distMeters);
      state.smoothBearing = lerpAngle(state.smoothBearing, ambPose.bearing, Math.min(1, dt * 6));

      // Flash dual Red / Blue roof lights on 3D ambulance mesh
      if (ambMesh) {
        const elev = bridge ? bridge.getTerrainAlt(ambPose.lng, ambPose.lat) : 0;
        if (bridge) {
          const local = bridge.lngLatToLocal(ambPose.lng, ambPose.lat, elev);
          ambMesh.position.set(local.x, local.y, local.z);
          ambMesh.rotation.y = (-state.smoothBearing * Math.PI) / 180;
          ambMesh.visible = true;
        }
        const flashPhase = Math.floor(now / 180) % 2 === 0;
        if (ambMesh.userData && ambMesh.userData.lightRed && ambMesh.userData.lightBlue) {
          ambMesh.userData.lightRed.material.emissiveIntensity = flashPhase ? 1.8 : 0.15;
          ambMesh.userData.lightBlue.material.emissiveIntensity = flashPhase ? 0.15 : 1.8;
        }
      }
      if (ambMarker) {
        ambMarker.setLngLat([ambPose.lng, ambPose.lat]);
      }

      // Move & clear-road behavior for 2-lane queued cars & green autos!
      // Before Signal 1 preempts, vehicles queue calmly near the stop line; once preempted GREEN, they part left/curbside AND accelerate forward to clear the road!
      state.escortVehicles.forEach((ev) => {
        const blockedAtGate = ev.distMeters >= ev.gateDist - 38 && ev.distMeters <= ev.gateDist - 6 && !state.cvDetected;
        if (!blockedAtGate && ev.distMeters < state.totalDist - 20) {
          const speedBoost = state.cvDetected ? 1.45 : 0.7;
          ev.distMeters = Math.min(state.totalDist - 15, ev.distMeters + ((ev.speedKmh * speedBoost) / 3.6) * dt);
        }
        const aheadGap = ev.distMeters - state.distMeters;
        // Part sideways to clear central ambulance path when ambulance approaches (-30m to +180m)
        const targetOffset = (aheadGap > -30 && aheadGap < 180)
          ? (ev.baseLaneM >= 0 ? 5.2 : -5.6)
          : ev.baseLaneM;
        ev.lateralOffsetM += (targetOffset - ev.lateralOffsetM) * Math.min(1, dt * 4.5);

        const evPose = samplePolylineAtDist(state.coords, state.cumDist, ev.distMeters);
        if (ev.mesh && bridge) {
          const sideBrg = ev.lateralOffsetM >= 0
            ? (evPose.bearing + 90) % 360
            : (evPose.bearing - 90 + 360) % 360;
          const shifted = Math.abs(ev.lateralOffsetM) > 0.2
            ? offsetLngLat([evPose.lng, evPose.lat], sideBrg, Math.abs(ev.lateralOffsetM))
            : [evPose.lng, evPose.lat];
          const elev = bridge.getTerrainAlt(shifted[0], shifted[1]);
          const local = bridge.lngLatToLocal(shifted[0], shifted[1], elev);
          ev.mesh.position.set(local.x, local.y, local.z);
          ev.mesh.rotation.y = (-evPose.bearing * Math.PI) / 180;
          ev.mesh.visible = true;
        }
      });

      // === CV DETECTION + V2I SIGNAL-TO-SIGNAL PREEMPTION RELAY ===
      let upcomingIdx = state.signals.findIndex((s) => s.distFromStart >= state.distMeters - 10);
      state.cvDetected = false;
      let activeRelayPair = null;

      if (upcomingIdx >= 0 && sim && sim.preemptJunction) {
        const s1 = state.signals[upcomingIdx];
        const distToS1 = Math.max(0, s1.distFromStart - state.distMeters);

        // Once ambulance enters CV gantry detection zone (<= 300m before Junction 1)
        if (distToS1 <= 300) {
          state.cvDetected = true;

          // Record baseline un-preempted time saved once when first preempting s1
          const recordPreemptAndSavings = (sigItem, idxZero, meta) => {
            if (!state.preemptedIds.has(sigItem.junctionId) && sim.computeJunctionState) {
              const baseSt = sim.computeJunctionState(sigItem.juncObj, simNow, { ignorePreemption: true });
              const basePole = (baseSt.poles || []).find((p) => p.id === sigItem.activePole.id);
              if (basePole && basePole.phase !== 'green') {
                state.timeSavedSec += Math.max(8, Math.min(28, (basePole.waitSec || 12) + 5));
              } else {
                state.timeSavedSec += 6;
              }
              state.preemptedIds.add(sigItem.junctionId);
              state.interruptFlashUntilMs = now + 2200;
            }
            sim.preemptJunction(sigItem.junctionId, sigItem.activePole.id, meta);
            upsertJunctionPreemptMarker(
              sigItem,
              meta.relayFrom
                ? `⚡ S${idxZero + 1} · V2I PREEMPTED GREEN`
                : `📹 S${idxZero + 1} · CV 0.97 INTERRUPT GREEN`
            );
          };

          recordPreemptAndSavings(s1, upcomingIdx, {
            reason: `CV Spotter (${state.cvConfidence})`,
            expiresAtMs: simNow + 30000
          });

          // Relay priority message automatically to Junction 2 (& Junction 3 lookahead)
          const s2 = state.signals[upcomingIdx + 1];
          if (s2) {
            recordPreemptAndSavings(s2, upcomingIdx + 1, {
              reason: `V2I Relay from ${s1.junctionName}`,
              relayFrom: s1.junctionName,
              expiresAtMs: simNow + 35000
            });
            activeRelayPair = [s1, s2, upcomingIdx + 1, upcomingIdx + 2];
          }

          const s3 = state.signals[upcomingIdx + 2];
          if (s3 && s3.distFromStart - state.distMeters <= 780) {
            recordPreemptAndSavings(s3, upcomingIdx + 2, {
              reason: `V2I Cascade from ${s2 ? s2.junctionName : s1.junctionName}`,
              relayFrom: s2 ? s2.junctionName : s1.junctionName,
              expiresAtMs: simNow + 40000
            });
          }
        }
      }

      // Render translucent green CV detection cone on the tarmac when CV detects ambulance
      const cvZoneSrc = map ? map.getSource('emergency-cv-zone-src') : null;
      if (cvZoneSrc) {
        if (state.cvDetected) {
          const leftTip = offsetLngLat([ambPose.lng, ambPose.lat], (state.smoothBearing - 18 + 360) % 360, 145);
          const rightTip = offsetLngLat([ambPose.lng, ambPose.lat], (state.smoothBearing + 18) % 360, 145);
          const ambLeft = offsetLngLat([ambPose.lng, ambPose.lat], (state.smoothBearing - 90 + 360) % 360, 6);
          const ambRight = offsetLngLat([ambPose.lng, ambPose.lat], (state.smoothBearing + 90) % 360, 6);
          cvZoneSrc.setData({
            type: 'FeatureCollection',
            features: [{
              type: 'Feature',
              geometry: { type: 'Polygon', coordinates: [[ambLeft, leftTip, rightTip, ambRight, ambLeft]] }
            }]
          });
        } else {
          cvZoneSrc.setData({ type: 'FeatureCollection', features: [] });
        }
      }

      // Render glowing ground junction rings (RED before preempt, pulsing GREEN once preempted!)
      const jRingsSrc = map ? map.getSource('emergency-junc-rings-src') : null;
      if (jRingsSrc && state.signals.length) {
        const ringPulseR = 24 + 4 * Math.sin(now * 0.008);
        const ringFeatures = state.signals.map((s) => {
          const isPassed = state.passedJunctionIds.has(s.junctionId);
          const isPre = state.preemptedIds.has(s.junctionId);
          const status = isPassed ? 'passed' : isPre ? 'green' : 'red';
          return {
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: circlePolygon(s.coords, status === 'green' ? ringPulseR : 22) },
            properties: { status }
          };
        });
        jRingsSrc.setData({ type: 'FeatureCollection', features: ringFeatures });
      }

      if (state.cameraFollow && map && !(rCtrl && rCtrl.isNavActive && rCtrl.isNavActive())) {
        map.jumpTo({
          center: [ambPose.lng, ambPose.lat],
          bearing: state.smoothBearing
        });
      }

      if (ambCvBadgeEl) {
        ambCvBadgeEl.classList.toggle('hidden', !state.cvDetected);
      }

      if (activeRelayPair) {
        updateRelayMapVisuals(activeRelayPair[0], activeRelayPair[1], activeRelayPair[2], activeRelayPair[3], now);
      } else {
        updateRelayMapVisuals(null, null, 0, 0, now);
      }

      // Cleanly mark passed signals & release preemption after clearing junction by > 40m
      state.signals.forEach((s) => {
        if (s.distFromStart < state.distMeters - 45 && state.preemptedIds.has(s.junctionId) && !state.passedJunctionIds.has(s.junctionId)) {
          state.passedJunctionIds.add(s.junctionId);
          if (sim && sim.clearPreemption) sim.clearPreemption(s.junctionId);
          const jm = junctionMarkers.get(s.junctionId);
          if (jm) {
            jm.marker.remove();
            junctionMarkers.delete(s.junctionId);
          }
        }
      });

      if (sim && sim.updateSignals3D && now - state.lastSignalSyncMs > 180) {
        state.lastSignalSyncMs = now;
        sim.updateSignals3D(simNow);
      }

      // === EVALUATE DRIVER ALERTS ("YIELD LEFT" vs "HOLD CROSSING") ===
      const userPose = rCtrl && rCtrl.getUserVehiclePose ? rCtrl.getUserVehiclePose() : { active: false };
      const snap = rCtrl && rCtrl.getNavSnapshot ? rCtrl.getNavSnapshot() : null;
      const alert = evaluateDriverAlert({
        ambPose: { lng: ambPose.lng, lat: ambPose.lat, bearing: state.smoothBearing },
        userPose,
        preemptions: sim && sim.getPreemptions ? sim.getPreemptions(simNow) : [],
        junctionMap: sim && sim.getJunctionMap ? sim.getJunctionMap() : null,
        routeSignals: (snap && snap.upcomingSignals) ? snap.upcomingSignals : []
      });
      // Re-evaluate with exact active pole info if needed (match user route pole via identifyRouteSignals)
      updateDriverAlertBanner(alert);

      const remDist = Math.max(0, state.totalDist - state.distMeters);
      const etaSec = remDist / Math.max(1, ambMps);
      const activePreemptCount = sim && sim.getPreemptions ? sim.getPreemptions(simNow).length : state.preemptedIds.size;
      updateTelemetryPill(etaSec, activePreemptCount, now);

      if (state.distMeters >= state.totalDist) {
        state.arrived = true;
        state.active = false;
        state.cameraFollow = false;
        updateDriverAlertBanner({ type: 'none' });
        updateTelemetryPill(0, state.preemptedIds.size, now);
        if (sim && sim.clearAllPreemptions) sim.clearAllPreemptions();
        updateRelayMapVisuals(null, null, 0, 0, now);
        syncDispatchButton();
        const rVoice = rCtrl && rCtrl.isVoiceEnabled && rCtrl.isVoiceEnabled();
        if (rVoice && rCtrl.speakOnce) {
          rCtrl.speakOnce(`Ambulance arrived at ${state.hospital.name}. Total green corridor time saved: ${Math.round(state.timeSavedSec)} seconds.`);
        }
        state.arrivedHideTimeout = setTimeout(() => {
          if (!state.active) {
            state.arrived = false;
            clearAllVisualActors();
            updateTelemetryPill(0, 0);
          }
        }, 7000);
        return;
      }

      state.rafId = requestAnimationFrame(tick);
    }

    function start() {
      if (state.arrivedHideTimeout) {
        clearTimeout(state.arrivedHideTimeout);
        state.arrivedHideTimeout = null;
      }
      stop({ keepPill: false });
      ensureMapLayers();

      const plan = buildEmergencyRoute();
      state.coords = plan.coords;
      state.hospital = plan.hospital;
      state.signals = plan.signals;
      state.cumDist = buildCumDist(state.coords);
      state.totalDist = state.cumDist[state.cumDist.length - 1] || 1;
      state.distMeters = 0;
      state.active = true;
      state.arrived = false;
      state.passedJunctionIds.clear();
      state.preemptedIds.clear();
      state.timeSavedSec = 0;
      state.lastRelayText = '';
      state.lastAlertType = 'none';

      const startPose = samplePolylineAtDist(state.coords, state.cumDist, 0);
      state.smoothBearing = startPose.bearing;

      const corSrc = map.getSource('emergency-corridor-src');
      if (corSrc) {
        corSrc.setData({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: state.coords }
        });
      }

      ensureVisualActors(startPose);
      spawnEscortTraffic();

      const rCtrl = getRouteCtrl ? getRouteCtrl() : null;
      const userActive = rCtrl && rCtrl.isNavActive && rCtrl.isNavActive();
      const streetActive = rCtrl && rCtrl.isStreetActive && rCtrl.isStreetActive();
      state.cameraFollow = !userActive && !streetActive;
      if (state.cameraFollow && map) {
        map.flyTo({
          center: [startPose.lng, startPose.lat],
          zoom: 17.2,
          pitch: 58,
          bearing: startPose.bearing,
          duration: 900
        });
      }

      state.lastTs = performance.now();
      syncDispatchButton();
      updateTelemetryPill(state.totalDist / (state.speedKmh / 3.6), 0, state.lastTs);

      if (rCtrl && rCtrl.isVoiceEnabled && rCtrl.isVoiceEnabled() && rCtrl.speakOnce) {
        rCtrl.speakOnce(`Emergency ambulance dispatched toward ${state.hospital.name}. Green corridor preemption active.`);
      }

      state.rafId = requestAnimationFrame(tick);
      return getSnapshot();
    }

    function stop(opts = {}) {
      state.active = false;
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      const sim = getSimEngine ? getSimEngine() : null;
      if (sim && sim.clearAllPreemptions) {
        sim.clearAllPreemptions();
      }
      clearAllVisualActors();
      updateDriverAlertBanner({ type: 'none' });
      if (!opts.keepPill) {
        state.arrived = false;
        updateTelemetryPill(0, 0);
      }
      syncDispatchButton();
    }

    function toggle() {
      if (state.active) {
        stop();
        return false;
      }
      start();
      return true;
    }

    function getSnapshot() {
      const remDist = Math.max(0, state.totalDist - state.distMeters);
      const etaSec = remDist / Math.max(1, state.speedKmh / 3.6);
      return {
        active: state.active,
        arrived: state.arrived,
        hospitalName: state.hospital.name,
        totalDistMeters: Math.round(state.totalDist),
        distMeters: Math.round(state.distMeters),
        etaSec: Math.round(etaSec),
        timeSavedSec: Math.round(state.timeSavedSec),
        cvDetected: state.cvDetected,
        preemptedCount: state.preemptedIds.size,
        totalSignals: state.signals.length,
        lastRelayText: state.lastRelayText,
        lastAlertType: state.lastAlertType
      };
    }

    return {
      start,
      stop,
      toggle,
      getSnapshot
    };
  }

  return {
    createEmergencyController,
    evaluateDriverAlert,
    HOSPITALS
  };
})();
