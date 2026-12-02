/**
 * Live Mysuru District Railway Traffic, 3D Trains & Road-Rail Level Crossing Gate Schedule Predictor
 */
window.MysoreRailway = (() => {
  function haversineMeters(a, b) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b[1] - a[1]);
    const dLon = toRad(b[0] - a[0]);
    const lat1 = toRad(a[1]);
    const lat2 = toRad(b[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function computeBearing(a, b) {
    const toRad = (d) => (d * Math.PI) / 180;
    const y = Math.sin(toRad(b[0] - a[0])) * Math.cos(toRad(b[1]));
    const x =
      Math.cos(toRad(a[1])) * Math.sin(toRad(b[1])) -
      Math.sin(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.cos(toRad(b[0] - a[0]));
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  function buildTrackArc(coords) {
    const cum = [0];
    for (let i = 1; i < coords.length; i++) {
      cum.push(cum[i - 1] + haversineMeters(coords[i - 1], coords[i]));
    }
    return { coords, cum, totalDist: cum[cum.length - 1] || 1 };
  }

  function sampleTrackAtDist(arc, distMeters) {
    const total = arc.totalDist;
    const clamped = Math.max(0, Math.min(distMeters, total));
    let seg = 0;
    while (seg < arc.cum.length - 2 && arc.cum[seg + 1] < clamped) seg++;
    const segLen = Math.max(0.001, arc.cum[seg + 1] - arc.cum[seg]);
    const t = (clamped - arc.cum[seg]) / segLen;
    const p1 = arc.coords[seg];
    const p2 = arc.coords[seg + 1];
    return {
      lng: p1[0] + (p2[0] - p1[0]) * t,
      lat: p1[1] + (p2[1] - p1[1]) * t,
      bearing: computeBearing(p1, p2)
    };
  }

  function formatClockTime(epochMs) {
    try {
      return new Date(epochMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (_) {
      return '--:--:--';
    }
  }

  // Real Mysuru District Railway Corridors & Active Bidirectional Train Services
  const RAIL_LINES = [
    {
      id: 'line-bengaluru',
      name: 'Mysuru – Bengaluru Rail Line',
      trainName: '12614 Tippu Express',
      returnTrainName: '06255 Mysuru – KSR Bengaluru MEMU',
      speedMps: 22,
      phaseOffsetM: 600,
      coords: [
        [76.6451, 12.3168], // Mysuru Junction
        [76.6525, 12.3280],
        [76.65912, 12.34465], // Bannimantap / Bangalore Rd Gate
        [76.6702, 12.34794], // Ring Rd NE Gate
        [76.6880, 12.3690]   // Naganahalli Rail Corridor
      ]
    },
    {
      id: 'line-hassan',
      name: 'Mysuru – Hassan / K.R. Nagar Line',
      trainName: '16516 Karwar – Mysuru Express',
      returnTrainName: '07332 Hassan – Mysuru Passenger',
      speedMps: 20,
      phaseOffsetM: 450,
      coords: [
        [76.6451, 12.3168], // Mysuru Junction
        [76.64254, 12.31862], // KRS Rd / Rail Museum Gate
        [76.63658, 12.32654], // Yadavagiri / Paramahamsa Gate
        [76.61853, 12.35412], // Hebbal / Metagalli Ring Rd Gate
        [76.58559, 12.38479]  // Belagola / KRS Rd Gate
      ]
    },
    {
      id: 'line-nanjangud',
      name: 'Mysuru – Nanjangud – Chamarajanagar Line',
      trainName: '07326 Chamarajanagar DEMU',
      returnTrainName: '06230 Nanjangud Town Shuttle',
      speedMps: 20,
      phaseOffsetM: 900,
      coords: [
        [76.6451, 12.3168], // Mysuru Junction
        [76.6420, 12.3095],
        [76.63931, 12.30112], // Chamarajapuram Gate
        [76.64057, 12.29056], // Ashokapuram Gate
        [76.64791, 12.28010], // JP Nagar 20th Cross Gate
        [76.64868, 12.26738], // ORR South Link Gate
        [76.66593, 12.19201]  // Kadakola NH-766 Gate
      ]
    }
  ];

  // All Mysuru District Railway Stations across all 3 corridors
  const RAIL_STATIONS = [
    { id: 'stn-mys', code: 'MYS', name: 'Mysuru Junction Railway Station (MYS)', lineId: 'line-bengaluru', area: 'Sayyaji Rao Road / Yadavagiri', coords: [76.6451, 12.3168], note: 'Major 6-platform terminus (Bengaluru, Hassan, Nanjangud & Chennai lines)' },
    { id: 'stn-cmj', code: 'CMJ', name: 'Chamarajapuram Railway Station (CMJ)', lineId: 'line-nanjangud', area: 'Chamarajapuram / KG Koppal', coords: [76.6393, 12.3016], note: 'Suburban halt near Krishnaraja Boulevard & Ballal Circle' },
    { id: 'stn-ap', code: 'AP', name: 'Ashokapuram Railway Station (AP)', lineId: 'line-nanjangud', area: 'Ashokapuram / Jayanagar', coords: [76.6410, 12.2889], note: 'South-city commuter station & railway workshop hub' },
    { id: 'stn-kdo', code: 'KDO', name: 'Kadakola Railway Station (KDO)', lineId: 'line-nanjangud', area: 'Kadakola · NH-766', coords: [76.6664, 12.1928], note: 'Industrial & airport corridor rail station south of Mysuru' },
    { id: 'stn-ntw', code: 'NTW', name: 'Nanjangud Town Railway Station (NTW)', lineId: 'line-nanjangud', area: 'Nanjangud Taluk', coords: [76.6816, 12.1179], note: 'Key junction station toward Chamarajanagar' },
    { id: 'stn-nhy', code: 'NHY', name: 'Naganahalli Railway Station (NHY)', lineId: 'line-bengaluru', area: 'Naganahalli · Bengaluru Hwy', coords: [76.6968, 12.3821], note: 'First halt on Mysuru – Bengaluru main line' },
    { id: 'stn-blga', code: 'BLGA', name: 'Belagola Railway Station (BLGA)', lineId: 'line-hassan', area: 'Belagola · KRS Industrial Belt', coords: [76.5835, 12.3858], note: 'KRS & Metagalli industrial corridor rail station' },
    { id: 'stn-skte', code: 'SKTE', name: 'Sagarakatte Railway Station (SKTE)', lineId: 'line-hassan', area: 'Sagarakatte · Backwaters', coords: [76.4694, 12.4239], note: 'Scenic Cauvery backwater bridge rail station' },
    { id: 'stn-krnr', code: 'KRNR', name: 'Krishnarajanagara Railway Station (KRNR)', lineId: 'line-hassan', area: 'K.R. Nagar Taluk', coords: [76.3828, 12.4418], note: 'Taluk headquarters rail station toward Hassan & Arsikere' },
    { id: 'stn-srpt', code: 'S', name: 'Srirangapatna Railway Station (S)', lineId: 'line-bengaluru', area: 'Srirangapatna Corridor', coords: [76.6945, 12.4234], note: 'Historic fort corridor station on Bengaluru line' }
  ];

  // Railway Level Crossings (LC Gates) snapped cleanly onto Mysuru OSM roads
  const RAIL_CROSSINGS = [
    { id: 'lc-krs-museum', name: 'KRS Rd / Rail Museum Gate', roadName: 'Krishnaraja Sagara Road', lineId: 'line-hassan', coords: [76.64254, 12.31862] },
    { id: 'lc-yadavagiri', name: 'Yadavagiri Railway Gate', roadName: 'Paramahamsa Road', lineId: 'line-hassan', coords: [76.63658, 12.32654] },
    { id: 'lc-hebbal-orr', name: 'Hebbal – Metagalli ORR Gate', roadName: 'Ring Road (North)', lineId: 'line-hassan', coords: [76.61853, 12.35412] },
    { id: 'lc-belagola', name: 'Belagola KRS Railway Gate', roadName: 'Krishnaraja Sagara Road', lineId: 'line-hassan', coords: [76.58559, 12.38479] },
    { id: 'lc-sagarakatte', name: 'Sagarakatte Railway Gate', roadName: 'Sagarakatte Bridge Rd', lineId: 'line-hassan', coords: [76.46832, 12.42350] },
    { id: 'lc-bannimantap', name: 'Bannimantap Railway Gate', roadName: 'Bangalore Road', lineId: 'line-bengaluru', coords: [76.65912, 12.34465] },
    { id: 'lc-ring-ne', name: 'Ring Road NE Railway Gate', roadName: 'Outer Ring Road NE', lineId: 'line-bengaluru', coords: [76.67020, 12.34794] },
    { id: 'lc-chamarajapuram', name: 'Chamarajapuram Railway Gate', roadName: 'Krishnaraja Boulevard', lineId: 'line-nanjangud', coords: [76.63931, 12.30112] },
    { id: 'lc-ashokapuram', name: 'Ashokapuram Railway Gate', roadName: 'Ashokapuram 2nd Cross Rd', lineId: 'line-nanjangud', coords: [76.64057, 12.29056] },
    { id: 'lc-jpnagar', name: 'JP Nagar Railway Gate', roadName: '20th Cross Road', lineId: 'line-nanjangud', coords: [76.64791, 12.28010] },
    { id: 'lc-orr-south', name: 'ORR South Railway Gate', roadName: 'Link Road (South ORR)', lineId: 'line-nanjangud', coords: [76.64868, 12.26738] },
    { id: 'lc-kadakola', name: 'Kadakola NH-766 Railway Gate', roadName: 'Kozhikode – Kollegal Hwy', lineId: 'line-nanjangud', coords: [76.66593, 12.19201] },
    { id: 'lc-nanjangud', name: 'Nanjangud Bypass Gate', roadName: 'Nanjangud Bypass', lineId: 'line-nanjangud', coords: [76.68553, 12.12365] }
  ];

  // Precompute track arcs and each gate's exact distance along its line
  const compiledLines = new Map();
  RAIL_LINES.forEach((line) => {
    compiledLines.set(line.id, { ...line, arc: buildTrackArc(line.coords) });
  });

  const compiledCrossings = RAIL_CROSSINGS.map((gate) => {
    const line = compiledLines.get(gate.lineId);
    let bestD = Infinity;
    let trackDist = 0;
    if (line) {
      const coords = line.arc.coords;
      for (let i = 0; i < coords.length; i++) {
        const d = haversineMeters(coords[i], gate.coords);
        if (d < bestD) {
          bestD = d;
          trackDist = line.arc.cum[i];
        }
      }
    }
    return {
      ...gate,
      lineName: line ? line.name : 'Mysuru Rail Line',
      trainName: line ? line.trainName : 'Express Train',
      trackDistMeters: trackDist
    };
  });

  function getTrainPosition(lineObj, simNowMs) {
    const L = lineObj.arc.totalDist;
    const roundTrip = 2 * L;
    const traveled = (((simNowMs / 1000) * lineObj.speedMps + (lineObj.phaseOffsetM || 0)) % roundTrip + roundTrip) % roundTrip;
    const dir = traveled <= L ? 1 : -1;
    const dist = dir === 1 ? traveled : roundTrip - traveled;
    const pose = sampleTrackAtDist(lineObj.arc, dist);
    const heading = dir === 1 ? pose.bearing : (pose.bearing + 180) % 360;
    return { lng: pose.lng, lat: pose.lat, heading, distMeters: dist, dir };
  }

  // Gate closes when train is within [440m approaching -> 140m cleared]
  const CLOSE_APPROACH_M = 440;
  const CLEAR_PAST_M = 140;

  function isDistBlockedForGate(trainDist, trainDir, gateDist) {
    if (trainDir === 1) {
      return trainDist >= gateDist - CLOSE_APPROACH_M && trainDist <= gateDist + CLEAR_PAST_M;
    }
    return trainDist <= gateDist + CLOSE_APPROACH_M && trainDist >= gateDist - CLEAR_PAST_M;
  }

  /**
   * Computes current gate status + exact simulation & wall-clock close/open times
   */
  function computeGateState(gate, simNowMs = performance.now(), timeScale = 1, realNowMs = Date.now()) {
    const line = compiledLines.get(gate.lineId);
    if (!line) {
      return {
        gateId: gate.id,
        name: gate.name,
        roadName: gate.roadName,
        lineName: gate.lineName,
        trainName: gate.trainName,
        status: 'open',
        isClosed: false,
        closesInSec: 60,
        opensInSec: 0,
        closesAtStr: formatClockTime(realNowMs + 60000),
        opensAtStr: formatClockTime(realNowMs + 85000),
        trainDistMeters: 1500
      };
    }

    const L = line.arc.totalDist;
    const v = line.speedMps;
    const roundTrip = 2 * L;
    const curTraveled = (((simNowMs / 1000) * v + (line.phaseOffsetM || 0)) % roundTrip + roundTrip) % roundTrip;
    const curDir = curTraveled <= L ? 1 : -1;
    const curTrainDist = curDir === 1 ? curTraveled : roundTrip - curTraveled;
    const gD = gate.trackDistMeters;
    const currentlyClosed = isDistBlockedForGate(curTrainDist, curDir, gD);

    // Compute exact sim-seconds ahead to next open / close transition (stepping cleanly along 1s steps up to 600s)
    const maxHorizonSimSec = Math.ceil(roundTrip / v) + 5;
    let closesInSimSec = null;
    let opensInSimSec = null;
    let durationClosedSimSec = Math.round((CLOSE_APPROACH_M + CLEAR_PAST_M) / v);

    let prevClosed = currentlyClosed;
    for (let s = 1; s <= maxHorizonSimSec; s++) {
      const futTraveled = (curTraveled + s * v) % roundTrip;
      const futDir = futTraveled <= L ? 1 : -1;
      const futDist = futDir === 1 ? futTraveled : roundTrip - futTraveled;
      const futClosed = isDistBlockedForGate(futDist, futDir, gD);

      if (!prevClosed && futClosed && closesInSimSec === null) {
        closesInSimSec = s;
      }
      if (prevClosed && !futClosed) {
        if (opensInSimSec === null) {
          opensInSimSec = s;
        }
        if (closesInSimSec !== null && s > closesInSimSec) {
          durationClosedSimSec = s - closesInSimSec;
          break;
        }
      }
      prevClosed = futClosed;
    }

    const safeScale = Math.max(0.5, Number(timeScale) || 1);
    const closesInRealSec = closesInSimSec !== null ? Math.max(1, Math.round(closesInSimSec / safeScale)) : 120;
    const opensInRealSec = currentlyClosed
      ? (opensInSimSec !== null ? Math.max(1, Math.round(opensInSimSec / safeScale)) : 20)
      : 0;
    const nextOpenAfterCloseRealSec = closesInRealSec + Math.max(8, Math.round(durationClosedSimSec / safeScale));

    const closesAtMs = realNowMs + (currentlyClosed ? 0 : closesInRealSec * 1000);
    const opensAtMs = realNowMs + (currentlyClosed ? opensInRealSec * 1000 : nextOpenAfterCloseRealSec * 1000);

    let status = 'open';
    if (currentlyClosed) status = 'closed';
    else if (closesInRealSec <= 20) status = 'closing_soon';

    return {
      gateId: gate.id,
      name: gate.name,
      roadName: gate.roadName,
      lineName: gate.lineName,
      trainName: gate.trainName,
      status,
      isClosed: currentlyClosed,
      closesInSec: currentlyClosed ? 0 : closesInRealSec,
      opensInSec: currentlyClosed ? opensInRealSec : nextOpenAfterCloseRealSec,
      closureDurSec: Math.max(8, Math.round(durationClosedSimSec / safeScale)),
      closesAtStr: currentlyClosed ? 'Now' : formatClockTime(closesAtMs),
      opensAtStr: formatClockTime(opensAtMs),
      trainDistMeters: Math.round(Math.abs(curTrainDist - gD))
    };
  }

  function segmentIntersection(a, b, c, d) {
    const det = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    if (Math.abs(det) < 1e-12) return null;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / det;
    const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / det;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return {
        pt: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])],
        t,
        u
      };
    }
    return null;
  }

  function pointToSegmentDistMeters(pt, a, b) {
    const ax = a[0]; const ay = a[1];
    const bx = b[0]; const by = b[1];
    const dx = bx - ax; const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, ((pt[0] - ax) * dx + (pt[1] - ay) * dy) / lenSq));
    }
    const proj = [ax + t * dx, ay + t * dy];
    return { dist: haversineMeters(pt, proj), t };
  }

  /**
   * Matches named railway level crossings AND geometric route-to-track intersections
   */
  function identifyRouteGates(routeCoords) {
    if (!routeCoords || routeCoords.length < 2) return [];
    const matched = [];
    const seenIds = new Set();

    const cumRoute = [0];
    for (let i = 1; i < routeCoords.length; i++) {
      cumRoute.push(cumRoute[i - 1] + haversineMeters(routeCoords[i - 1], routeCoords[i]));
    }

    // 1. Named crossings along or within 90m of any route segment
    compiledCrossings.forEach((gate) => {
      let minD = Infinity;
      let bestDistFromStart = 0;
      let bestIdx = 0;
      for (let i = 0; i < routeCoords.length - 1; i++) {
        const res = pointToSegmentDistMeters(gate.coords, routeCoords[i], routeCoords[i + 1]);
        if (res.dist < minD) {
          minD = res.dist;
          bestIdx = i;
          bestDistFromStart = cumRoute[i] + res.t * (cumRoute[i + 1] - cumRoute[i]);
        }
      }
      if (minD <= 90 && !seenIds.has(gate.id)) {
        seenIds.add(gate.id);
        matched.push({
          ...gate,
          distFromStart: bestDistFromStart,
          routeIndex: bestIdx
        });
      }
    });

    // 2. Geometric segment intersections for highway/ring-road rail crossings not near a named pin
    compiledLines.forEach((line) => {
      for (let i = 0; i < routeCoords.length - 1; i++) {
        for (let j = 0; j < line.arc.coords.length - 1; j++) {
          const hit = segmentIntersection(
            routeCoords[i], routeCoords[i + 1],
            line.arc.coords[j], line.arc.coords[j + 1]
          );
          if (!hit) continue;
          const distFromStart = cumRoute[i] + hit.t * (cumRoute[i + 1] - cumRoute[i]);
          const tooClose = matched.some(
            (m) => Math.abs(m.distFromStart - distFromStart) < 220 || haversineMeters(m.coords, hit.pt) < 220
          );
          if (tooClose) continue;

          const trackDist = line.arc.cum[j] + hit.u * (line.arc.cum[j + 1] - line.arc.cum[j]);
          matched.push({
            id: `lc-geo-${line.id}-${Math.round(distFromStart)}`,
            name: `${line.name.split('Rail')[0].trim()} Crossing`,
            roadName: 'Level Crossing',
            lineId: line.id,
            lineName: line.name,
            trainName: line.trainName,
            coords: hit.pt,
            trackDistMeters: trackDist,
            distFromStart,
            routeIndex: i
          });
        }
      }
    });

    matched.sort((a, b) => a.distFromStart - b.distFromStart);
    return matched;
  }

  function createRailwayController(map, getThreeBridge, getSimEngine) {
    let initialized = false;
    let rafId = null;
    const trainActors = [];
    const gateMarkers = [];
    let lastDomSyncMs = -1000;

    function initLayersAndActors() {
      if (initialized || !map) return;
      initialized = true;

      const trackFeatures = Array.from(compiledLines.values()).map((line) => ({
        type: 'Feature',
        properties: { id: line.id, name: line.name },
        geometry: { type: 'LineString', coordinates: line.coords }
      }));

      try {
        if (!map.getSource('mysore-railway-tracks-src')) {
          map.addSource('mysore-railway-tracks-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: trackFeatures }
          });

          map.addLayer({
            id: 'mysore-rail-bed',
            type: 'line',
            source: 'mysore-railway-tracks-src',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#334155',
              'line-width': 6,
              'line-opacity': 0.85
            }
          });

          map.addLayer({
            id: 'mysore-rail-ties',
            type: 'line',
            source: 'mysore-railway-tracks-src',
            layout: { 'line-cap': 'butt', 'line-join': 'round' },
            paint: {
              'line-color': '#e2e8f0',
              'line-width': 3.2,
              'line-dasharray': [1.2, 1.4],
              'line-opacity': 0.92
            }
          });
        }

        // Level crossing gate rings on the road
        if (!map.getSource('mysore-rail-gates-src')) {
          map.addSource('mysore-rail-gates-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
          map.addLayer({
            id: 'mysore-rail-gates-layer',
            type: 'circle',
            source: 'mysore-rail-gates-src',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 14, 7.5, 17, 10],
              'circle-color': ['match', ['get', 'status'], 'closed', '#dc2626', 'closing_soon', '#f59e0b', '#16a34a'],
              'circle-stroke-width': 2.2,
              'circle-stroke-color': '#ffffff'
            }
          });
        }
      } catch (_) {}

      const bridge = getThreeBridge ? getThreeBridge() : null;
      compiledLines.forEach((line) => {
        let mesh = null;
        if (bridge && bridge.createVehicleMesh && bridge.simRoot) {
          mesh = bridge.createVehicleMesh('train');
          bridge.simRoot.add(mesh);
        }
        const el = document.createElement('div');
        el.className = 'rail-train-callout';
        el.innerHTML = `<span class="rail-train-dot"></span><span>🚂 ${line.trainName}</span>`;
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -14] })
          .setLngLat(line.coords[0])
          .addTo(map);
        trainActors.push({ line, mesh, marker, el });
      });

      compiledCrossings.forEach((gate) => {
        const el = document.createElement('div');
        el.className = 'rail-gate-badge open';
        el.innerHTML = `<span class="rail-gate-dot"></span><span class="rail-gate-label">--</span>`;
        const marker = new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, 10] })
          .setLngLat(gate.coords)
          .addTo(map);
        gateMarkers.push({ gate, marker, el, labelEl: el.querySelector('.rail-gate-label') });
      });
    }

    function updateFrame(nowMs = performance.now()) {
      const sim = getSimEngine ? getSimEngine() : null;
      const simNow = sim && sim.getSimNowMs ? sim.getSimNowMs(nowMs) : nowMs;
      const tScale = sim && sim.getTimeScale ? sim.getTimeScale() : 2;
      const realNow = Date.now();
      const bridge = getThreeBridge ? getThreeBridge() : null;

      trainActors.forEach((actor) => {
        const pose = getTrainPosition(actor.line, simNow);
        if (actor.mesh && bridge) {
          const elev = bridge.getTerrainAlt(pose.lng, pose.lat);
          const local = bridge.lngLatToLocal(pose.lng, pose.lat, elev);
          actor.mesh.position.set(local.x, local.y, local.z);
          actor.mesh.rotation.y = (-pose.heading * Math.PI) / 180;
          actor.mesh.visible = true;
        } else if (!actor.mesh && bridge && bridge.createVehicleMesh && bridge.simRoot) {
          actor.mesh = bridge.createVehicleMesh('train');
          bridge.simRoot.add(actor.mesh);
        }
        if (actor.marker) {
          actor.marker.setLngLat([pose.lng, pose.lat]);
        }
      });

      if (nowMs - lastDomSyncMs >= 450) {
        lastDomSyncMs = nowMs;
        const zoom = map && map.getZoom ? map.getZoom() : 14;
        const gateFeatures = [];
        gateMarkers.forEach((gm) => {
          const st = computeGateState(gm.gate, simNow, tScale, realNow);
          gateFeatures.push({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: gm.gate.coords },
            properties: { id: gm.gate.id, status: st.status, name: gm.gate.name }
          });
          if (gm.el && gm.labelEl) {
            gm.el.style.display = zoom >= 13.4 ? '' : 'none';
            gm.el.className = `rail-gate-badge ${st.status}`;
            gm.labelEl.textContent = st.isClosed
              ? `🚧 ${gm.gate.name.split('(')[0].trim()} · CLOSED (${st.opensInSec}s)`
              : st.status === 'closing_soon'
              ? `⚠️ ${gm.gate.name.split('(')[0].trim()} · Closes ${st.closesInSec}s`
              : `🚂 ${gm.gate.name.split('(')[0].trim()} · Open (${st.closesInSec}s)`;
          }
        });
        const gSrc = map ? map.getSource('mysore-rail-gates-src') : null;
        if (gSrc) {
          gSrc.setData({ type: 'FeatureCollection', features: gateFeatures });
        }
      }
    }

    function tick(now) {
      updateFrame(now);
      rafId = requestAnimationFrame(tick);
    }

    function start() {
      initLayersAndActors();
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function getLiveSummary() {
      const sim = getSimEngine ? getSimEngine() : null;
      const simNow = sim && sim.getSimNowMs ? sim.getSimNowMs(performance.now()) : performance.now();
      const tScale = sim && sim.getTimeScale ? sim.getTimeScale() : 2;
      const realNow = Date.now();
      const gates = compiledCrossings.map((g) => computeGateState(g, simNow, tScale, realNow));
      const trains = Array.from(compiledLines.values()).map((line) => ({
        lineName: line.name,
        trainName: line.trainName,
        ...getTrainPosition(line, simNow)
      }));
      return { trains, gates };
    }

    return {
      start,
      updateFrame,
      getLiveSummary,
      RAIL_CROSSINGS: compiledCrossings,
      RAIL_STATIONS
    };
  }

  return {
    createRailwayController,
    identifyRouteGates,
    computeGateState,
    RAIL_LINES,
    RAIL_CROSSINGS: compiledCrossings,
    RAIL_STATIONS
  };
})();
