/**
 * Civic Road Hazard Reporting, Government Dispatch & Dynamic Road-Block Avoidance
 * Handles Fallen Trees, Broken Pipes / Water Leaks, Rain Waterlogging, and Dam / Bund Breaches
 */
window.MysoreHazards = (() => {
  const STORAGE_KEY = 'mysore_govt_hazards_v1';

  const HAZARD_TYPES = {
    fallen_tree: {
      type: 'fallen_tree',
      label: 'Fallen Tree',
      icon: '🌳',
      prefix: 'MYS-TREE',
      department: 'MCC Urban Forestry & Disaster Cell',
      radiusMeters: 48
    },
    pipe_leak: {
      type: 'pipe_leak',
      label: 'Broken Pipe / Water Leak',
      icon: '🚰',
      prefix: 'MYS-WTR',
      department: 'Vani Vilas Water Works / KUWSDB',
      radiusMeters: 45
    },
    waterlogging: {
      type: 'waterlogging',
      label: 'Rain Waterlogging / Flood',
      icon: '🌊',
      prefix: 'MYS-RAIN',
      department: 'MCC Monsoon Emergency Control',
      radiusMeters: 68
    },
    dam_break: {
      type: 'dam_break',
      label: 'Dam / Bund Breach Flood',
      icon: '⚠️',
      prefix: 'MYS-DAM',
      department: 'Cauvery Neeravari / District Collector',
      radiusMeters: 115
    }
  };

  function haversineMeters(a, b) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b[1] - a[1]);
    const dLon = toRad(b[0] - a[0]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function offsetLngLat(coord, bearingDeg, meters) {
    const latRad = (coord[1] * Math.PI) / 180;
    const bRad = (bearingDeg * Math.PI) / 180;
    const dLat = (meters * Math.cos(bRad)) / 110570;
    const dLng = (meters * Math.sin(bRad)) / (111320 * Math.max(0.2, Math.cos(latRad)));
    return [coord[0] + dLng, coord[1] + dLat];
  }

  function circlePolygon(center, radiusMeters, steps = 28) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(offsetLngLat(center, (i / steps) * 360, radiusMeters));
    }
    return [pts];
  }

  function resolveRoadName(coords) {
    let bestName = 'Mysuru City Road';
    let bestD = Infinity;
    if (typeof MYSORE_OSM_DATA !== 'undefined' && MYSORE_OSM_DATA.ROADS_GEOJSON && MYSORE_OSM_DATA.ROADS_GEOJSON.features) {
      for (const f of MYSORE_OSM_DATA.ROADS_GEOJSON.features) {
        const name = f.properties && f.properties.n;
        const pts = f.geometry && f.geometry.coordinates;
        if (!name || !pts || !pts.length) continue;
        for (let i = 0; i < pts.length; i += Math.max(1, Math.floor(pts.length / 4))) {
          const d = haversineMeters(coords, pts[i]);
          if (d < bestD) {
            bestD = d;
            bestName = name;
          }
        }
      }
    }
    if (bestD > 350 && typeof MYSORE_DATA !== 'undefined' && MYSORE_DATA.PLACES) {
      let nearestP = null;
      let minPD = Infinity;
      for (const p of MYSORE_DATA.PLACES) {
        const d = haversineMeters(coords, p.coords);
        if (d < minPD) {
          minPD = d;
          nearestP = p;
        }
      }
      if (nearestP) return `Road near ${nearestP.name}`;
    }
    return bestName;
  }

  const LEGACY_RADIUS_MAP = {
    fallen_tree: { old: 95, next: 48 },
    pipe_leak: { old: 85, next: 45 },
    waterlogging: { old: 115, next: 68 },
    dam_break: { old: 150, next: 115 }
  };

  function loadStoredHazards() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.map((h) => {
        const fix = h && LEGACY_RADIUS_MAP[h.type];
        if (fix && h.radiusMeters === fix.old) {
          return { ...h, radiusMeters: fix.next };
        }
        return h;
      });
    } catch (_) {
      return [];
    }
  }

  function saveHazards(list) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      }
    } catch (_) {}
  }

  function createHazardController(map, getThreeBridge, getRouteCtrl, onRouteDetoured) {
    let hazards = loadStoredHazards();
    let layersReady = false;
    const markers = new Map();
    const meshes = new Map();
    let alertHideTimer = null;

    if (typeof MysoreRouting !== 'undefined' && MysoreRouting.setBlockedHazards) {
      MysoreRouting.setBlockedHazards(hazards);
    }

    function ensureLayers() {
      if (layersReady || !map) return;
      layersReady = true;
      try {
        if (!map.getSource('mysore-hazards-src')) {
          map.addSource('mysore-hazards-src', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
          map.addLayer({
            id: 'mysore-hazards-fill',
            type: 'fill',
            source: 'mysore-hazards-src',
            paint: {
              'fill-color': ['match', ['get', 'type'], 'fallen_tree', '#ea580c', 'pipe_leak', '#0284c7', 'dam_break', '#b91c1c', '#dc2626'],
              'fill-opacity': 0.28
            }
          });
          map.addLayer({
            id: 'mysore-hazards-stroke',
            type: 'line',
            source: 'mysore-hazards-src',
            paint: {
              'line-color': '#dc2626',
              'line-width': 3.2,
              'line-dasharray': [2, 1]
            }
          });
        }
      } catch (_) {}
    }

    function syncVisuals() {
      ensureLayers();

      if (typeof MysoreRouting !== 'undefined' && MysoreRouting.setBlockedHazards) {
        MysoreRouting.setBlockedHazards(hazards);
      }

      const src = map ? map.getSource('mysore-hazards-src') : null;
      if (src) {
        const features = hazards.map((h) => ({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: circlePolygon(h.coords, h.radiusMeters || 95) },
          properties: { id: h.id, type: h.type, ticketId: h.ticketId }
        }));
        src.setData({ type: 'FeatureCollection', features });
      }

      const activeIds = new Set(hazards.map((h) => h.id));
      const bridge = getThreeBridge ? getThreeBridge() : null;

      // Remove stale markers & 3D meshes
      markers.forEach((m, id) => {
        if (!activeIds.has(id)) {
          m.remove();
          markers.delete(id);
        }
      });
      meshes.forEach((mesh, id) => {
        if (!activeIds.has(id)) {
          if (bridge && bridge.simRoot) bridge.simRoot.remove(mesh);
          meshes.delete(id);
        }
      });

      // Add missing markers & 3D meshes
      hazards.forEach((h) => {
        if (!markers.has(h.id) && map && typeof maplibregl !== 'undefined') {
          const el = document.createElement('div');
          el.className = `hazard-map-badge ${h.type}`;
          el.innerHTML = `<span class="hz-badge-txt">${h.icon} ROAD BLOCKED · Do Not Enter</span>`;
          el.title = `${h.label} on ${h.roadName} · Reported to ${h.department} (${h.ticketId})`;
          const m = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -10] })
            .setLngLat(h.coords)
            .addTo(map);
          markers.set(h.id, m);
        }
        if (!meshes.has(h.id) && bridge && bridge.createHazardMesh && bridge.simRoot) {
          const mesh = bridge.createHazardMesh(h.type);
          const elev = bridge.getTerrainAlt(h.coords[0], h.coords[1]);
          const local = bridge.lngLatToLocal(h.coords[0], h.coords[1], elev);
          mesh.position.set(local.x, local.y, local.z);
          bridge.simRoot.add(mesh);
          meshes.set(h.id, mesh);
        }
      });

      renderHazardListUI();
    }

    function showRoadBlockedBanner(entry, rerouted) {
      const banner = document.getElementById('hazard-road-alert');
      const titleEl = document.getElementById('hazard-alert-title');
      const subEl = document.getElementById('hazard-alert-sub');
      if (!banner || !titleEl || !subEl) return;

      banner.classList.remove('hidden');
      titleEl.textContent = rerouted
        ? `${entry.icon} ROAD BLOCKED (${entry.label}) — DO NOT GO ON THIS ROAD · DIRECTION CHANGED`
        : `${entry.icon} ROAD BLOCKED (${entry.label}) ON ${entry.roadName.toUpperCase()} — DO NOT ENTER`;
      subEl.textContent = `Govt Report ${entry.ticketId} forwarded to ${entry.department}`;

      if (alertHideTimer) clearTimeout(alertHideTimer);
      alertHideTimer = setTimeout(() => {
        banner.classList.add('hidden');
      }, 11000);
    }

    function renderHazardListUI() {
      const listEl = document.getElementById('hazard-active-list');
      const countBadge = document.getElementById('hazard-count-badge');
      if (countBadge) {
        countBadge.textContent = hazards.length ? String(hazards.length) : '';
        countBadge.classList.toggle('hidden', hazards.length === 0);
      }
      if (!listEl) return;

      if (!hazards.length) {
        listEl.innerHTML = '<div class="hz-empty-msg">No active road blocks reported.</div>';
        return;
      }

      listEl.innerHTML = hazards.map((h) => `
        <div class="hz-item-card" data-hz-id="${h.id}">
          <div class="hz-item-head">
            <span>${h.icon} <strong>${h.label}</strong></span>
            <span class="hz-ticket-pill">${h.ticketId}</span>
          </div>
          <div class="hz-item-road">🚫 ${h.roadName} · Blocked</div>
          <div class="hz-item-dept">Sent to: ${h.department} (${h.reportedAtStr})</div>
          <div class="hz-item-actions">
            <button type="button" class="hz-mini-btn hz-focus-btn" data-hz-id="${h.id}">View</button>
            <button type="button" class="hz-mini-btn hz-clear-btn" data-hz-id="${h.id}">Mark Cleared</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('.hz-focus-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = hazards.find((x) => x.id === btn.dataset.hzId);
          if (found && map) {
            map.flyTo({ center: found.coords, zoom: 17.5, pitch: 56, duration: 900 });
          }
        });
      });

      listEl.querySelectorAll('.hz-clear-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          removeHazard(btn.dataset.hzId);
        });
      });
    }

    function reportHazard(coords, type = 'fallen_tree', note = '') {
      const meta = HAZARD_TYPES[type] || HAZARD_TYPES.fallen_tree;
      const roadName = resolveRoadName(coords);
      const codeNum = Math.floor(1000 + (Date.now() % 9000));
      let reportedAtStr = '--:--';
      try {
        reportedAtStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch (_) {}

      const entry = {
        id: `hz-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ticketId: `${meta.prefix}-${codeNum}`,
        type: meta.type,
        label: meta.label,
        icon: meta.icon,
        department: meta.department,
        radiusMeters: meta.radiusMeters,
        coords: [coords[0], coords[1]],
        roadName,
        note: note || `${meta.label} obstructing carriageway`,
        reportedAtStr,
        status: 'Road Blocked · Govt Notified'
      };

      hazards.push(entry);
      saveHazards(hazards);
      syncVisuals();

      const rcEl = document.getElementById('hazard-gov-receipt');
      if (rcEl) {
        rcEl.classList.remove('hidden');
        rcEl.textContent = `✓ Govt Alert ${entry.ticketId} sent to ${entry.department} · "${roadName}" marked BLOCKED.`;
      }

      const rCtrl = getRouteCtrl ? getRouteCtrl() : null;
      let rerouteInfo = { rerouted: false, blockedOnRoute: false };
      if (rCtrl && rCtrl.rerouteAvoidingHazards) {
        rerouteInfo = rCtrl.rerouteAvoidingHazards(hazards, entry);
        if (rerouteInfo.rerouted && typeof onRouteDetoured === 'function') {
          onRouteDetoured(entry, rerouteInfo);
        }
      }

      showRoadBlockedBanner(entry, !!rerouteInfo.rerouted);
      return { entry, ...rerouteInfo };
    }

    function reportAheadOnRoute(type = 'fallen_tree') {
      const rCtrl = getRouteCtrl ? getRouteCtrl() : null;
      let coords = rCtrl && rCtrl.sampleAheadCoords ? rCtrl.sampleAheadCoords(260) : null;
      if (!coords && map && map.getCenter) {
        const c = map.getCenter();
        coords = [c.lng, c.lat];
      }
      if (!coords) coords = [76.6547, 12.3039];
      return reportHazard(coords, type);
    }

    function removeHazard(id) {
      hazards = hazards.filter((h) => h.id !== id);
      saveHazards(hazards);
      syncVisuals();
    }

    function clearAll() {
      hazards = [];
      saveHazards(hazards);
      syncVisuals();
      const banner = document.getElementById('hazard-road-alert');
      if (banner) banner.classList.add('hidden');
      const rcEl = document.getElementById('hazard-gov-receipt');
      if (rcEl) rcEl.classList.add('hidden');
    }

    function start() {
      syncVisuals();
    }

    return {
      start,
      reportHazard,
      reportAheadOnRoute,
      removeHazard,
      clearAll,
      getHazards: () => hazards.slice(),
      HAZARD_TYPES
    };
  }

  return {
    createHazardController,
    HAZARD_TYPES
  };
})();
