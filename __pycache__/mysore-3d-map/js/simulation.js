/**
 * Live Mysuru District Traffic, Waterway & Clockwise 3D Signal Simulation
 * - Animates KSRTC buses, cars, Mysuru auto-rickshaws, and river boats
 * - Native MapLibre fill-extrusion 3D Traffic Signals built directly into the map
 * - Strict Clockwise Single-Green-At-A-Time Junction Scheduler with per-signal timer inputs (seconds)
 */

window.MysoreSimulation = (() => {
  const STORAGE_KEY = 'mysore_signal_timers_v1';

  function haversineMetersSim(a, b) {
    const R = 6371000;
    const dLat = ((b[1] - a[1]) * Math.PI) / 180;
    const dLon = ((b[0] - a[0]) * Math.PI) / 180;
    const lat1 = (a[1] * Math.PI) / 180;
    const lat2 = (b[1] * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function buildArcPath(coords) {
    const cum = [0];
    for (let i = 1; i < coords.length; i++) {
      cum.push(cum[i - 1] + haversineMetersSim(coords[i - 1], coords[i]));
    }
    return { coords, cum, totalDist: cum[cum.length - 1] };
  }

  function interpolatePathByDist(arcPath, distMeters) {
    const coords = arcPath.coords;
    const cum = arcPath.cum;
    if (!coords || coords.length < 2) return { lng: 76.6547, lat: 12.3039, bearing: 0 };
    const clamped = Math.max(0, Math.min(distMeters, arcPath.totalDist));
    let idx = 0;
    while (idx < cum.length - 2 && cum[idx + 1] < clamped) idx++;
    const segLen = Math.max(0.001, cum[idx + 1] - cum[idx]);
    const localT = (clamped - cum[idx]) / segLen;
    const p1 = coords[idx];
    const p2 = coords[idx + 1];
    const lng = p1[0] + (p2[0] - p1[0]) * localT;
    const lat = p1[1] + (p2[1] - p1[1]) * localT;
    const dlng = (p2[0] - p1[0]) * Math.cos((lat * Math.PI) / 180);
    const dlat = p2[1] - p1[1];
    const bearing = (Math.atan2(dlng, dlat) * 180) / Math.PI;
    return { lng, lat, bearing };
  }

  function rectPoly(lng, lat, halfWidthM, halfDepthM) {
    const dLng = halfWidthM / (111320 * Math.cos((lat * Math.PI) / 180));
    const dLat = halfDepthM / 110570;
    return [[
      [lng - dLng, lat - dLat],
      [lng + dLng, lat - dLat],
      [lng + dLng, lat + dLat],
      [lng - dLng, lat + dLat],
      [lng - dLng, lat - dLat]
    ]];
  }

  function findFirstSymbolLayer(map) {
    const layers = (map.getStyle() && map.getStyle().layers) || [];
    for (const l of layers) {
      if (l.type === 'symbol' && l.layout && l.layout['text-field']) return l.id;
    }
    return undefined;
  }

  function loadSavedTimers() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveTimers(signals) {
    try {
      if (typeof localStorage === 'undefined') return;
      const mapObj = {};
      signals.forEach((s) => {
        if (s.timerSec !== 10) mapObj[s.id] = s.timerSec;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mapObj));
    } catch (_) {}
  }

  function createSimulationEngine(map, threeBridge) {
    let enabled = true;
    let signalsEnabled = true;
    let rafId = null;
    let timeScale = 2; // Brisk 2x default demo clock so vehicles & signal countdowns stay synced
    let lastTime = performance.now();
    let simNowMs = lastTime;
    let lastSimRealMs = lastTime;
    let lastSignalSync = -1000;
    const agents = [];

    function getSimNowMs(realNowMs = performance.now()) {
      const realDtMs = Math.max(0, Math.min(realNowMs - lastSimRealMs, 100));
      lastSimRealMs = realNowMs;
      simNowMs += realDtMs * timeScale;
      return simNowMs;
    }

    function setTimeScale(mult) {
      const clamped = Math.max(0.5, Math.min(8, Number(mult) || 1));
      getSimNowMs();
      timeScale = clamped;
      return timeScale;
    }

    // Group all traffic signals by junctionId in strict clockwise order
    const signalsList = typeof MYSORE_SIGNALS !== 'undefined' ? MYSORE_SIGNALS : [];
    const savedTimers = loadSavedTimers();
    const signalById = new Map();
    const junctionMap = new Map();

    signalsList.forEach((s) => {
      if (savedTimers[s.id] && Number.isFinite(Number(savedTimers[s.id]))) {
        s.timerSec = Math.max(2, Math.min(300, Math.round(Number(savedTimers[s.id]))));
      } else if (!Number.isFinite(s.timerSec)) {
        s.timerSec = 10;
      }
      signalById.set(s.id, s);

      const jId = s.junctionId || s.id;
      if (!junctionMap.has(jId)) {
        junctionMap.set(jId, {
          junctionId: jId,
          junctionName: s.junctionName || s.name,
          phaseStart: s.phaseStart || 0,
          poles: []
        });
      }
      junctionMap.get(jId).poles.push(s);
    });

    junctionMap.forEach((junc) => {
      junc.poles.sort((a, b) => (a.cwIndex || 0) - (b.cwIndex || 0));
    });

    // Precompute static 3D signal extrusion geometries (pole, housing, red, amber, green)
    const signalTemplates = [];
    signalsList.forEach((s) => {
      const [lng, lat] = s.coords;
      const poleGeom = { type: 'Polygon', coordinates: rectPoly(lng, lat, 0.45, 0.45) };
      const boxGeom = { type: 'Polygon', coordinates: rectPoly(lng, lat, 0.95, 0.95) };
      const lensGeom = { type: 'Polygon', coordinates: rectPoly(lng, lat, 1.1, 1.1) };

      signalTemplates.push(
        { sig: s, role: 'pole', base: 0, height: 7.5, geometry: poleGeom },
        { sig: s, role: 'housing', base: 4.4, height: 8.8, geometry: boxGeom },
        { sig: s, role: 'red', base: 7.4, height: 8.5, geometry: lensGeom },
        { sig: s, role: 'amber', base: 6.0, height: 7.1, geometry: lensGeom },
        { sig: s, role: 'green', base: 4.6, height: 5.7, geometry: lensGeom }
      );
    });

    // Strict clockwise single-green-at-a-time evaluator with V2I Emergency Preemption override
    const preemptions = new Map();

    function preemptJunction(junctionId, poleId, meta = {}) {
      if (!junctionId || !poleId) return false;
      const now = getSimNowMs();
      preemptions.set(junctionId, {
        junctionId,
        poleId,
        reason: meta.reason || 'Emergency Ambulance Green Corridor',
        relayFrom: meta.relayFrom || null,
        expiresAtMs: meta.expiresAtMs || (now + 26000),
        updatedAtMs: now
      });
      return true;
    }

    function clearPreemption(junctionId) {
      return preemptions.delete(junctionId);
    }

    function clearAllPreemptions() {
      preemptions.clear();
      updateSignals3D(getSimNowMs());
    }

    function getPreemptions(nowMs = getSimNowMs()) {
      const list = [];
      preemptions.forEach((v, k) => {
        if (v.expiresAtMs <= nowMs) {
          preemptions.delete(k);
        } else {
          list.push(v);
        }
      });
      return list;
    }

    function computeJunctionState(junc, nowMs = getSimNowMs(), options = {}) {
      const poles = junc.poles;
      const totalCycle = poles.reduce((sum, p) => sum + Math.max(2, p.timerSec || 10), 0);

      function cleanArmLabel(rawLabel, idx, total) {
        const cleaned = String(rawLabel || '')
          .replace(/\b(North-East|North-West|South-East|South-West|North|South|East|West)\b/gi, `Road ${idx + 1}`)
          .replace(/\s{2,}/g, ' ')
          .trim();
        return cleaned || `Road ${idx + 1} (${idx + 1}/${total})`;
      }

      // Check active V2I emergency preemption unless caller explicitly requests baseline un-preempted state
      const pre = !options.ignorePreemption ? preemptions.get(junc.junctionId) : null;
      if (pre && pre.expiresAtMs > nowMs && poles.length > 0) {
        let activeIdx = poles.findIndex((p) => p.id === pre.poleId);
        if (activeIdx < 0) activeIdx = 0;
        const remPreempt = Math.max(1, Math.ceil((pre.expiresAtMs - nowMs) / 1000));
        const poleStates = poles.map((p, idx) => {
          const dur = Math.max(2, p.timerSec || 10);
          if (idx === activeIdx) {
            return {
              id: p.id,
              name: p.name,
              armLabel: cleanArmLabel(p.armLabel, idx, poles.length),
              cwIndex: idx,
              timerSec: dur,
              phase: 'green',
              remainingSec: remPreempt,
              waitSec: 0,
              preempted: true
            };
          }
          return {
            id: p.id,
            name: p.name,
            armLabel: cleanArmLabel(p.armLabel, idx, poles.length),
            cwIndex: idx,
            timerSec: dur,
            phase: 'red',
            remainingSec: remPreempt,
            waitSec: remPreempt,
            preempted: true
          };
        });
        return {
          junctionId: junc.junctionId,
          junctionName: junc.junctionName,
          activeIndex: activeIdx,
          totalCycle,
          preempted: true,
          preemptPoleId: poles[activeIdx].id,
          preemptReason: pre.reason,
          relayFrom: pre.relayFrom,
          poles: poleStates,
          poleStates: poleStates
        };
      } else if (pre && pre.expiresAtMs <= nowMs) {
        preemptions.delete(junc.junctionId);
      }

      const elapsed = (((nowMs / 1000 + (junc.phaseStart || 0)) % totalCycle) + totalCycle) % totalCycle;

      let activeIdx = 0;
      let acc = 0;
      let remInActive = 0;

      for (let i = 0; i < poles.length; i++) {
        const dur = Math.max(2, poles[i].timerSec || 10);
        if (elapsed < acc + dur) {
          activeIdx = i;
          remInActive = acc + dur - elapsed;
          break;
        }
        acc += dur;
      }

      const activeDur = Math.max(2, poles[activeIdx].timerSec || 10);
      const amberWindow = activeDur >= 5 ? 2 : activeDur >= 3 ? 1 : 0;

      const poleStates = poles.map((p, idx) => {
        const dur = Math.max(2, p.timerSec || 10);
        if (idx === activeIdx) {
          const phase = remInActive <= amberWindow ? 'amber' : 'green';
          return {
            id: p.id,
            name: p.name,
            armLabel: cleanArmLabel(p.armLabel, idx, poles.length),
            cwIndex: idx,
            timerSec: dur,
            phase,
            remainingSec: Math.ceil(remInActive),
            waitSec: 0
          };
        }

        // Compute clockwise wait time until this pole turns GREEN
        let wait = remInActive;
        let k = (activeIdx + 1) % poles.length;
        while (k !== idx) {
          wait += Math.max(2, poles[k].timerSec || 10);
          k = (k + 1) % poles.length;
        }

        return {
          id: p.id,
          name: p.name,
          armLabel: cleanArmLabel(p.armLabel, idx, poles.length),
          cwIndex: idx,
          timerSec: dur,
          phase: 'red',
          remainingSec: Math.ceil(wait),
          waitSec: Math.ceil(wait)
        };
      });

      return {
        junctionId: junc.junctionId,
        junctionName: junc.junctionName,
        activeIndex: activeIdx,
        totalCycle,
        poles: poleStates,
        poleStates: poleStates
      };
    }

    function getPhaseMap(nowMs) {
      const phases = new Map();
      junctionMap.forEach((junc) => {
        const st = computeJunctionState(junc, nowMs);
        st.poles.forEach((ps) => phases.set(ps.id, ps.phase));
      });
      return phases;
    }

    function getJunctionState(junctionIdOrSignalId, nowMs = performance.now()) {
      const sig = signalById.get(junctionIdOrSignalId);
      const jId = sig ? sig.junctionId : junctionIdOrSignalId;
      const junc = junctionMap.get(jId);
      if (!junc) return null;
      return computeJunctionState(junc, nowMs);
    }

    function setSignalTimer(signalId, seconds) {
      const sig = signalById.get(signalId);
      if (!sig) return false;
      const clamped = Math.max(2, Math.min(300, Math.round(Number(seconds) || 10)));
      sig.timerSec = clamped;
      saveTimers(signalsList);
      updateSignals3D(performance.now());
      return true;
    }

    function setJunctionTimers(junctionId, seconds) {
      const junc = junctionMap.get(junctionId);
      if (!junc) return false;
      const clamped = Math.max(2, Math.min(300, Math.round(Number(seconds) || 10)));
      junc.poles.forEach((p) => { p.timerSec = clamped; });
      saveTimers(signalsList);
      updateSignals3D(performance.now());
      return true;
    }

    function setAllSignalsTimer(seconds) {
      const clamped = Math.max(2, Math.min(300, Math.round(Number(seconds) || 10)));
      signalsList.forEach((s) => { s.timerSec = clamped; });
      saveTimers(signalsList);
      updateSignals3D(performance.now());
    }

    function ensureCircleSignalJunction(place) {
      if (!place || !place.coords || !Number.isFinite(place.coords[0]) || !Number.isFinite(place.coords[1])) return null;
      let nearestId = null;
      let bestD = 240;
      junctionMap.forEach((junc) => {
        const refPole = junc.poles[0];
        if (!refPole) return;
        const ctr = refPole.junctionCenter || refPole.coords;
        const d = haversineMetersSim(place.coords, ctr);
        if (d < bestD) {
          bestD = d;
          nearestId = junc.junctionId;
        }
      });
      if (nearestId) return nearestId;

      const jId = `junc-dyn-${junctionMap.size + 1}`;
      const jName = place.name || 'Mysuru Circle';
      const armOffsets = [
        { cwIndex: 0, label: 'Road 1 (1/4)', dir: 'Signal 1', dx: 0.00018, dy: 0 },
        { cwIndex: 1, label: 'Road 2 (2/4)', dir: 'Signal 2', dx: 0, dy: -0.00018 },
        { cwIndex: 2, label: 'Road 3 (3/4)', dir: 'Signal 3', dx: -0.00018, dy: 0 },
        { cwIndex: 3, label: 'Road 4 (4/4)', dir: 'Signal 4', dx: 0, dy: 0.00018 }
      ];
      const poles = armOffsets.map((a, idx) => {
        const id = `${jId}-cw-${idx + 1}`;
        const sec = savedTimers[id] && Number.isFinite(Number(savedTimers[id]))
          ? Math.max(2, Math.min(300, Math.round(Number(savedTimers[id]))))
          : 10;
        const sig = {
          id,
          junctionId: jId,
          junctionName: jName,
          junctionCenter: [place.coords[0], place.coords[1]],
          cwIndex: a.cwIndex,
          armLabel: a.label,
          name: `${jName} · ${a.dir} Signal #${idx + 1}`,
          area: place.subtitle || 'Mysuru Circle',
          coords: [place.coords[0] + a.dx, place.coords[1] + a.dy],
          type: 'circle-dyn',
          timerSec: sec,
          phaseStart: 0
        };
        signalsList.push(sig);
        signalById.set(sig.id, sig);
        const [lng, lat] = sig.coords;
        signalTemplates.push(
          { sig, role: 'pole', base: 0, height: 7.5, geometry: { type: 'Polygon', coordinates: rectPoly(lng, lat, 0.45, 0.45) } },
          { sig, role: 'housing', base: 4.4, height: 8.8, geometry: { type: 'Polygon', coordinates: rectPoly(lng, lat, 0.95, 0.95) } },
          { sig, role: 'red', base: 7.4, height: 8.5, geometry: { type: 'Polygon', coordinates: rectPoly(lng, lat, 1.1, 1.1) } },
          { sig, role: 'amber', base: 6.0, height: 7.1, geometry: { type: 'Polygon', coordinates: rectPoly(lng, lat, 1.1, 1.1) } },
          { sig, role: 'green', base: 4.6, height: 5.7, geometry: { type: 'Polygon', coordinates: rectPoly(lng, lat, 1.1, 1.1) } }
        );
        return sig;
      });
      junctionMap.set(jId, {
        junctionId: jId,
        junctionName: jName,
        phaseStart: 0,
        poles
      });
      updateCountsUI();
      updateSignals3D(performance.now());
      return jId;
    }

    // Build background traffic agents strictly on real rendered OSM roads (inside the parallel road lines)
    const osmRoads = [];
    if (typeof MYSORE_OSM_DATA !== 'undefined' && MYSORE_OSM_DATA.ROADS_GEOJSON && MYSORE_OSM_DATA.ROADS_GEOJSON.features) {
      MYSORE_OSM_DATA.ROADS_GEOJSON.features.forEach((f, idx) => {
        const coords = f.geometry && f.geometry.coordinates;
        const kind = f.properties && f.properties.k;
        if (!coords || coords.length < 2) return;
        if (kind !== 'major' && kind !== 'secondary' && kind !== 'tertiary') return;
        const mid = coords[Math.floor(coords.length / 2)];
        // Keep within Mysuru city road network
        if (mid[0] < 76.58 || mid[0] > 76.72 || mid[1] < 12.25 || mid[1] > 12.37) return;
        const arc = buildArcPath(coords);
        if (arc.totalDist >= 320) {
          osmRoads.push({
            id: `osm-road-${idx}`,
            name: (f.properties && f.properties.n) || 'Mysuru Road',
            kind,
            arc
          });
        }
      });
    }

    if (osmRoads.length > 0) {
      // Pick up to 24 well-spaced city road corridors
      const step = Math.max(1, Math.floor(osmRoads.length / 24));
      const vehicleTypes = ['car', 'auto', 'car', 'bus'];
      let picked = 0;
      for (let rIdx = 0; rIdx < osmRoads.length && picked < 24; rIdx += step) {
        const road = osmRoads[rIdx];
        const vType = vehicleTypes[picked % vehicleTypes.length];
        const speedMps = vType === 'bus' ? 12.5 : vType === 'auto' ? 13.5 : 16.0; // Lively city vehicle flow
        const mesh = threeBridge ? threeBridge.createVehicleMesh(vType) : null;
        if (mesh && threeBridge.simRoot) {
          threeBridge.simRoot.add(mesh);
        }
        agents.push({
          id: `${road.id}-${picked}`,
          type: vType,
          routeName: road.name,
          arcPath: road.arc,
          distMeters: (picked * 0.37 % 1) * road.arc.totalDist,
          speedMps: speedMps * (0.88 + Math.random() * 0.24),
          direction: picked % 2 === 0 ? 1 : -1,
          mesh
        });
        picked++;
      }
    } else {
      MYSORE_DATA.SIMULATION_ROUTES.forEach((route) => {
        if (route.type === 'boat') return;
        const arc = buildArcPath(route.path);
        const speedMps = route.type === 'bus' ? 12.5 : route.type === 'auto' ? 13.5 : 16.0;
        for (let i = 0; i < 2; i++) {
          const mesh = threeBridge ? threeBridge.createVehicleMesh(route.type) : null;
          if (mesh && threeBridge.simRoot) {
            threeBridge.simRoot.add(mesh);
          }
          agents.push({
            id: `${route.id}-${i}`,
            type: route.type,
            routeName: route.name,
            arcPath: arc,
            distMeters: (i / 2) * arc.totalDist,
            speedMps: speedMps * (0.88 + Math.random() * 0.24),
            direction: i % 2 === 0 ? 1 : -1,
            mesh
          });
        }
      });
    }

    function initMapLayer() {
      if (false && !map.getSource('sim-agents')) {
        map.addSource('sim-agents', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });

        map.addLayer({
          id: 'sim-agents-glow',
          type: 'circle',
          source: 'sim-agents',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 7, 18, 9],
            'circle-color': [
              'match', ['get', 'type'],
              'bus', '#ef4444',
              'auto', '#facc15',
              'boat', '#06b6d4',
              '#3b82f6'
            ],
            'circle-stroke-width': 1.8,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.92
          }
        });
      }

      // Native MapLibre 3D Extruded Traffic Signals directly in the map layer stack (just like 3D buildings)
      if (!map.getSource('mysore-3d-signals-src') && signalTemplates.length) {
        map.addSource('mysore-3d-signals-src', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });

        const beforeLayer = findFirstSymbolLayer(map);
        map.addLayer({
          id: 'mysore-3d-signals',
          type: 'fill-extrusion',
          source: 'mysore-3d-signals-src',
          minzoom: 12.5,
          paint: {
            'fill-extrusion-color': [
              'match', ['get', 'role'],
              'pole', '#475569',
              'housing', '#0f172a',
              'red', ['case', ['==', ['get', 'phase'], 'red'], '#ff2e2e', '#3f0d0d'],
              'amber', ['case', ['==', ['get', 'phase'], 'amber'], '#fbbf24', '#3b2504'],
              'green', ['case', ['==', ['get', 'phase'], 'green'], '#22c55e', '#052e16'],
              '#0f172a'
            ],
            'fill-extrusion-height': ['get', 'h'],
            'fill-extrusion-base': ['get', 'b'],
            'fill-extrusion-opacity': 0.96
          }
        }, beforeLayer);

        updateSignals3D(performance.now());
      }
    }

    let routeSignalFilter = null; // Set of allowed signal IDs along active route
    let routeJunctionSet = null;  // Set of junction IDs that have a filtered signal

    function setRouteSignalFilter(allowedPoleIds) {
      if (allowedPoleIds && allowedPoleIds.size > 0) {
        routeSignalFilter = new Set(allowedPoleIds);
        routeJunctionSet = new Set();
        signalsList.forEach((s) => {
          if (routeSignalFilter.has(s.id)) {
            routeJunctionSet.add(s.junctionId || s.id);
          }
        });
      } else {
        routeSignalFilter = null;
        routeJunctionSet = null;
      }
      updateSignals3D(performance.now());
    }

    function updateSignals3D(now) {
      const src = map.getSource('mysore-3d-signals-src');
      if (!src || !signalTemplates.length) return;
      const phaseMap = getPhaseMap(now);

      let templatesToRender = signalTemplates;
      if (routeSignalFilter && routeJunctionSet) {
        templatesToRender = signalTemplates.filter((t) => {
          const jId = t.sig.junctionId || t.sig.id;
          // If junction is on active route, ONLY show the single incoming travel-direction signal!
          if (routeJunctionSet.has(jId)) {
            return routeSignalFilter.has(t.sig.id);
          }
          return true;
        });
      }

      const features = templatesToRender.map((t) => ({
        type: 'Feature',
        geometry: t.geometry,
        properties: {
          id: t.sig.id,
          junctionId: t.sig.junctionId,
          name: t.sig.name,
          area: t.sig.area,
          role: t.role,
          b: t.base,
          h: t.height,
          phase: phaseMap.get(t.sig.id) || 'red'
        }
      }));
      src.setData({ type: 'FeatureCollection', features });
    }

    function tick(now) {
      const realDt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const dt = realDt * timeScale;
      const simNow = getSimNowMs(now);

      if (enabled) {
        const features = [];

        for (let i = 0; i < agents.length; i++) {
          const a = agents[i];
          a.distMeters += a.speedMps * a.direction * dt;
          if (a.distMeters >= a.arcPath.totalDist) {
            a.distMeters = a.arcPath.totalDist;
            a.direction = -1;
          } else if (a.distMeters <= 0) {
            a.distMeters = 0;
            a.direction = 1;
          }
          const pos = interpolatePathByDist(a.arcPath, a.distMeters);
          const heading = a.direction >= 0 ? pos.bearing : (pos.bearing + 180) % 360;

          if (a.mesh && threeBridge) {
            a.mesh.visible = true;
            const elev = threeBridge.getTerrainAlt(pos.lng, pos.lat);
            const local = threeBridge.lngLatToLocal(pos.lng, pos.lat, elev);
            a.mesh.position.set(local.x, local.y, local.z);
            a.mesh.rotation.y = (-heading * Math.PI) / 180;
          }

          features.push({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [pos.lng, pos.lat] },
            properties: {
              id: a.id,
              type: a.type,
              route: a.routeName
            }
          });
        }

        const src = map.getSource('sim-agents');
        if (src) {
          src.setData({ type: 'FeatureCollection', features });
        }
      }

      if (signalsEnabled && now - lastSignalSync > 180) {
        lastSignalSync = now;
        updateSignals3D(simNow);
      }

      rafId = requestAnimationFrame(tick);
    }

    function start() {
      initMapLayer();
      lastTime = performance.now();
      if (!rafId) rafId = requestAnimationFrame(tick);
      updateCountsUI();
    }

    function setEnabled(val) {
      enabled = Boolean(val);
      agents.forEach((a) => {
        if (a.mesh) a.mesh.visible = enabled;
      });
      if (map.getLayer('sim-agents-glow')) {
        map.setLayoutProperty('sim-agents-glow', 'visibility', enabled ? 'visible' : 'none');
      }
      updateCountsUI();
    }

    function setSignalsEnabled(val) {
      signalsEnabled = Boolean(val);
      if (map.getLayer('mysore-3d-signals')) {
        map.setLayoutProperty('mysore-3d-signals', 'visibility', signalsEnabled ? 'visible' : 'none');
      }
      updateCountsUI();
    }

    function updateCountsUI() {
      const el = document.getElementById('telem-sim-counts');
      if (!el) return;
      if (!enabled) {
        el.textContent = 'Simulation Paused';
        return;
      }
      const sigCount = signalsEnabled ? signalsList.length : 0;
      const juncCount = junctionMap ? junctionMap.size : 0;
      el.textContent = sigCount
        ? `Live: ${sigCount} Traffic Signals · ${juncCount} Junctions`
        : `Simulation Active`;
    }

    return {
      start,
      setEnabled,
      setSignalsEnabled,
      getJunctionState,
      setSignalTimer,
      setJunctionTimers,
      setAllSignalsTimer,
      ensureCircleSignalJunction,
      setRouteSignalFilter,
      getJunctionMap: () => junctionMap,
      getSignalById: (id) => signalById.get(id),
      computeJunctionState,
      preemptJunction,
      clearPreemption,
      clearAllPreemptions,
      getPreemptions,
      updateSignals3D,
      getSimNowMs,
      setTimeScale,
      getTimeScale: () => timeScale,
      signalsList
    };
  }

  return { createSimulationEngine };
})();
