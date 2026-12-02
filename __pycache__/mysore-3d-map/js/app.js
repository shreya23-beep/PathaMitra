/**
 * Mysuru District 3D Google Maps Application Controller
 * - MapLibre GL JS v5 + OpenFreeMap Vector Tiles + 3D OSM Extruded Buildings
 * - AWS Terrarium 3D Terrain Elevation & Dynamic Sky/Lighting
 * - Curated Mysuru District Atlas + Live OpenStreetMap Geocoding (Photon / Nominatim)
 * - Illustrated Pastel 3D, Google 3D, Satellite 3D, and Night 3D Visual Presets
 */

(() => {
  const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

  let map = null;
  let threeLayerApi = null;
  let threeBridge = null;
  let simEngine = null;
  let routeCtrl = null;
  let emergencyCtrl = null;
  let railCtrl = null;
  let hazardCtrl = null;
  let busCtrl = null;
  let authCtrl = null;
  let pendingHazardType = 'fallen_tree';
  let selectedHazardLoc = null;

  let currentPlace = null;
  let activeCategory = 'all';
  let currentVisualStyle = 'google';
  let currentTimeMode = 'day';
  let isOfflineMode = false;
  let orbitRaf = null;
  let clickPinMarker = null;
  let userLocationMarker = null;
  let curatedMarkers = [];

  // Routing UI state (defaults to user's live GPS location on load)
  let dirOrigin = null;
  let dirDest = null;
  let dirMode = 'driving';
  let mapPickMode = null; // 'origin' | 'dest' | null
  let activeDirInput = 'dest';

  // Unified searchable & map-renderable Mysuru District Atlas (~3,970 locations)
  const ALL_PLACES = (() => {
    const merged = [];
    const seen = new Set();

    const pushItem = (p) => {
      const key = `${p.name.toLowerCase()}|${p.coords[0].toFixed(3)}|${p.coords[1].toFixed(3)}`;
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(p);
    };

    // 1. Curated Flagship Places & 9 Taluks
    MYSORE_DATA.PLACES.forEach((p) => {
      pushItem({
        ...p,
        minZoom: p.category === 'taluk' ? 8.5 : p.category === 'urban' ? 12.2 : 10.5,
        priority: p.category === 'taluk' ? 100 : p.landmark3d ? 98 : 88
      });
    });

    // 2. Real OpenStreetMap Circles, Layouts, Towns, Villages & POIs
    if (typeof MYSORE_OSM_DATA !== 'undefined') {
      (MYSORE_OSM_DATA.PLACES || []).forEach((o, i) => {
        const cat = o.c === 'town' ? 'village' : o.c;
        pushItem({
          id: `osm-p-${i}`,
          name: o.n,
          subtitle: o.s || 'Mysuru District',
          category: cat,
          rawCategory: o.c,
          taluk: o.s && o.s.includes('Mysuru') ? 'Mysuru' : 'Mysuru District',
          coords: [o.x, o.y],
          camera: { zoom: o.c === 'circle' ? 17.0 : o.c === 'town' ? 14.5 : 15.8, pitch: 60, bearing: -15 },
          minZoom: o.z || 13.0,
          priority: o.p || 40,
          description: `${o.n} — ${o.s || 'Mysuru District location'}. Click Directions to navigate here in 3D.`
        });
      });

      // 3. Real OpenStreetMap Named Streets & Highways
      (MYSORE_OSM_DATA.STREETS || []).forEach((st, i) => {
        pushItem({
          id: `osm-s-${i}`,
          name: st.n,
          subtitle: st.s || 'Mysuru Street',
          category: 'road',
          rawCategory: 'road',
          taluk: 'Mysuru',
          coords: [st.x, st.y],
          camera: { zoom: 16.5, pitch: 62, bearing: -15 },
          minZoom: 15.0,
          priority: st.p || 35,
          description: `${st.n} (${st.s || 'Road'}) in Mysuru District.`
        });
      });
    }

    // 4. All 206 Multi-Pole Traffic Signals across Mysuru City & District
    if (typeof MYSORE_SIGNALS !== 'undefined') {
      MYSORE_SIGNALS.forEach((sig) => {
        merged.push({
          id: sig.id,
          name: sig.name,
          subtitle: `${sig.area} · Live Automated Signal`,
          category: 'signal',
          rawCategory: 'signal',
          taluk: sig.area.includes('Taluk') ? sig.area : 'Mysuru',
          coords: sig.coords,
          camera: { zoom: 18.0, pitch: 66, bearing: -15 },
          minZoom: 15.2,
          priority: 62,
          phaseOffset: sig.phaseOffset || 0,
          description: `3D Traffic Signal Pole at ${sig.name} (${sig.area}). Cycles Green / Amber / Red in real time.`
        });
      });
    }

    return merged;
  })();

  // === INITIALIZE MAPLIBRE 3D MAP (Online OSM + Automatic 100% Offline 3D Fallback) ===
  async function detectStyleSource() {
    if (!navigator.onLine || location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
      isOfflineMode = true;
      return MysoreOfflineWorld.buildOfflineStyle('google');
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 800);
    try {
      const res = await fetch(DEFAULT_STYLE_URL, { signal: ctrl.signal });
      if (!res.ok) throw new Error('Style unavailable');
      const styleJson = await res.json();
      isOfflineMode = false;
      return styleJson;
    } catch (_) {
      isOfflineMode = true;
      return MysoreOfflineWorld.buildOfflineStyle('google');
    } finally {
      clearTimeout(timer);
    }
  }

  async function initMap() {
    const initialStyle = await detectStyleSource();

    map = new maplibregl.Map({
      container: 'map',
      style: initialStyle,
      center: MYSORE_DATA.DISTRICT_CENTER,
      zoom: 14.4,
      pitch: 60,
      bearing: -18,
      maxPitch: 84,
      canvasContextAttributes: { antialias: true }
    });

    map.on('load', onMapLoad);
    map.on('error', () => {
      hideLoader();
    });

    // Live cursor coordinates & elevation telemetry
    map.on('mousemove', (e) => {
      const lng = e.lngLat.lng;
      const lat = e.lngLat.lat;
      const elev = map.getTerrain()
        ? map.queryTerrainElevation([lng, lat])
        : (threeBridge ? 760 + threeBridge.getTerrainAlt(lng, lat) : 760);
      const elevText = Number.isFinite(elev) ? `${Math.round(elev)} m` : '760 m';
      const modeTag = isOfflineMode ? 'Offline 3D' : 'Live 3D';
      document.getElementById('telem-cursor').textContent =
        `${modeTag} · Elev: ${elevText} · ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
    });

    map.on('click', onMapClick);
  }

  function hideLoader() {
    const loader = document.getElementById('loading-overlay');
    if (loader) {
      loader.classList.add('fade-out');
      setTimeout(() => loader.classList.add('hidden'), 420);
    }
  }

  function onMapLoad() {
    if (!isOfflineMode) {
      setupTerrainAndSky();
    }
    setupDistrictAndTaluks();
    if (!isOfflineMode) {
      setupSatelliteAnd3DBuildings();
    }
    setupThreeAndSimulation();
    setupCuratedMarkers();
    applyVisualPreset('google');
    applyAtmosphere('day');
    hideLoader();

    if (isOfflineMode) {
      document.getElementById('telem-cursor').textContent =
        'Offline 3D Ready · Elev: 763 m · 12.3039°N, 76.6547°E';
    }

    // Gentle intro fly-over from District view or Palace
    setTimeout(() => {
      if (threeBridge) threeBridge.updateAllLandmarkPositions();
    }, 1500);

    // Default starting point to user's current GPS location automatically on load
    useCurrentLocationAsOrigin({ silent: true, flyTo: true });
  }

  function setupTerrainAndSky() {
    if (!map.getSource('terrarium-dem')) {
      map.addSource('terrarium-dem', {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 14
      });
    }

    map.setTerrain({ source: 'terrarium-dem', exaggeration: 1.6 });

    // Subtle topographic hillshade for hills like Chamundi & Bettadapura
    const firstSymbol = findFirstSymbolLayer();
    if (!map.getLayer('mysore-hillshade')) {
      map.addLayer({
        id: 'mysore-hillshade',
        type: 'hillshade',
        source: 'terrarium-dem',
        paint: {
          'hillshade-exaggeration': 0.35,
          'hillshade-shadow-color': '#334155',
          'hillshade-highlight-color': '#ffffff'
        }
      }, firstSymbol);
    }
  }

  function findFirstSymbolLayer() {
    const layers = map.getStyle().layers || [];
    for (const l of layers) {
      if (l.type === 'symbol' && l.layout && l.layout['text-field']) {
        return l.id;
      }
    }
    return undefined;
  }

  function findOpenMapTilesSourceId() {
    const sources = map.getStyle().sources || {};
    for (const [id, src] of Object.entries(sources)) {
      if (src.type === 'vector') return id;
    }
    return null;
  }

  function setupDistrictAndTaluks() {
    map.addSource('mysore-district', {
      type: 'geojson',
      data: MYSORE_DATA.DISTRICT_BOUNDARY
    });

    map.addLayer({
      id: 'mysore-district-outline',
      type: 'line',
      source: 'mysore-district',
      paint: {
        'line-color': '#1d4ed8',
        'line-width': 3.5,
        'line-dasharray': [3, 2],
        'line-opacity': 0.85
      }
    });

    map.addSource('mysore-taluks', {
      type: 'geojson',
      data: MYSORE_DATA.TALUKS_GEOJSON
    });

    map.addLayer({
      id: 'mysore-taluks-fill',
      type: 'fill',
      source: 'mysore-taluks',
      paint: {
        'fill-color': ['get', 'color'],
        'fill-opacity': 0.08
      }
    });

    map.addLayer({
      id: 'mysore-taluks-line',
      type: 'line',
      source: 'mysore-taluks',
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 1.8,
        'line-opacity': 0.55
      }
    });
  }

  function setupSatelliteAnd3DBuildings() {
    const layers = map.getStyle().layers || [];
    const firstSymbol = findFirstSymbolLayer();

    // ESRI Satellite Raster Source (hidden unless Satellite 3D preset selected)
    map.addSource('esri-satellite', {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{x}/{y}'
      ],
      tileSize: 256,
      attribution: 'Esri World Imagery'
    });

    // Place satellite right above background/landcover or at bottom
    const insertBeforeRoad = layers.find((l) => l.id.includes('road') || l.id.includes('highway'))?.id || firstSymbol;
    map.addLayer({
      id: 'satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
      layout: { visibility: 'none' },
      paint: { 'raster-opacity': 0.92 }
    }, insertBeforeRoad);

    // Ensure crisp 3D OSM Buildings layer using vector source
    const vecSourceId = findOpenMapTilesSourceId();
    if (vecSourceId) {
      // Hide any existing flat/3d building layer from base style to replace with our themed 3D layer
      layers.forEach((l) => {
        if (l['source-layer'] === 'building' && l.id !== 'mysore-3d-buildings') {
          try {
            map.setLayoutProperty(l.id, 'visibility', 'none');
          } catch (_) {}
        }
      });

      map.addLayer({
        id: 'mysore-3d-buildings',
        type: 'fill-extrusion',
        source: vecSourceId,
        'source-layer': 'building',
        minzoom: 13.5,
        paint: {
          'fill-extrusion-color': [
            'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10],
            0, '#e2e8f0',
            15, '#cbd5e1',
            40, '#94a3b8'
          ],
          'fill-extrusion-height': [
            'interpolate', ['linear'], ['zoom'],
            13.5, 0,
            14.2, ['coalesce', ['get', 'render_height'], 10]
          ],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.9
        }
      }, firstSymbol);
    }
  }

  function setupThreeAndSimulation() {
    threeLayerApi = MysoreLandmarks3D.createUnifiedThreeLayer({
      onReady: (bridge) => {
        threeBridge = bridge;
        simEngine = MysoreSimulation.createSimulationEngine(map, bridge);
        simEngine.start();
        if (typeof MysoreRailway !== 'undefined') {
          railCtrl = MysoreRailway.createRailwayController(map, () => threeBridge, () => simEngine);
          railCtrl.start();
        }
        if (typeof MysoreHazards !== 'undefined') {
          hazardCtrl = MysoreHazards.createHazardController(map, () => threeBridge, () => routeCtrl, (entry, info) => {
            showToast(`Road blocked (${entry.label}) · Direction changed to alternate route!`, 4200);
          });
          hazardCtrl.start();
        }
      }
    });

    map.addLayer(threeLayerApi.customLayer);
    routeCtrl = MysoreRouting.createController(map, () => threeBridge, () => simEngine);
    if (typeof MysoreEmergency !== 'undefined') {
      emergencyCtrl = MysoreEmergency.createEmergencyController(
        map,
        () => threeBridge,
        () => simEngine,
        () => routeCtrl
      );
    }
    if (typeof MysoreBus !== 'undefined') {
      busCtrl = MysoreBus.createBusController(map, (stop) => {
        openDirections({ id: stop.id, name: stop.name, coords: stop.coords });
      });
    }
  }

  // === GOOGLE MAPS SMART VIEWPORT LABELS + GPU POI DOTS ===
  function setupCuratedMarkers() {
    // Include all Mysuru District places on the map as crisp interactive dots
    const dotFeatures = ALL_PLACES
      .filter((p) => p.category !== 'road' && p.category !== 'signal')
      .map((p) => ({
        type: 'Feature',
        properties: {
          id: p.id,
          name: p.name,
          category: p.category,
          minZoom: p.minZoom || 13
        },
        geometry: { type: 'Point', coordinates: p.coords }
      }));

    if (!map.getSource('all-places-dots')) {
      map.addSource('all-places-dots', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: dotFeatures }
      });

      map.addLayer({
        id: 'all-places-dots-layer',
        type: 'circle',
        source: 'all-places-dots',
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['zoom'],
            10, ['match', ['get', 'category'], 'taluk', 5, 'heritage', 4, 2],
            14, ['match', ['get', 'category'], 'circle', 6, 'taluk', 7, 'heritage', 6, 4],
            17, 7
          ],
          'circle-color': [
            'match', ['get', 'category'],
            'circle', '#ea580c',
            'taluk', '#1d4ed8',
            'heritage', '#d97706',
            'lake', '#0284c7',
            'nature', '#15803d',
            'poi', '#0891b2',
            'urban', '#475569',
            '#7c3aed'
          ],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': [
            'step', ['zoom'],
            ['case', ['<=', ['get', 'minZoom'], 11], 0.95, 0],
            12, ['case', ['<=', ['get', 'minZoom'], 13.0], 0.9, 0],
            13.5, 0.9
          ]
        }
      });

      map.on('click', 'all-places-dots-layer', (e) => {
        if (!e.features || !e.features.length) return;
        const id = e.features[0].properties.id;
        const found = ALL_PLACES.find((p) => p.id === id);
        if (found) {
          if (mapPickMode) handleMapPick(found.coords, found.name);
          else selectPlace(found, false);
        }
      });

      map.on('mouseenter', 'all-places-dots-layer', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'all-places-dots-layer', () => {
        map.getCanvas().style.cursor = '';
      });
    }

    // Clicking a native 3D Traffic Signal extrusion on the map inspects that junction
    map.on('click', 'mysore-3d-signals', (e) => {
      if (!e.features || !e.features.length) return;
      const props = e.features[0].properties;
      const found = ALL_PLACES.find((p) => p.id === props.id);
      if (found) {
        if (mapPickMode) handleMapPick(found.coords, found.name);
        else selectPlace(found, false);
      }
    });
    map.on('mouseenter', 'mysore-3d-signals', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'mysore-3d-signals', () => { map.getCanvas().style.cursor = ''; });

    map.on('moveend', renderMarkers);
    map.on('zoomend', renderMarkers);
    renderMarkers();
  }

  function renderMarkers() {
    curatedMarkers.forEach((m) => m.remove());
    curatedMarkers = [];

    if (!map) return;
    const zoom = map.getZoom();
    const bounds = map.getBounds();
    const w = bounds.getWest();
    const e = bounds.getEast();
    const s = bounds.getSouth();
    const n = bounds.getNorth();

    // Filter places inside current viewport + zoom threshold + active category
    const candidates = ALL_PLACES.filter((p) => {
      const lng = p.coords[0];
      const lat = p.coords[1];
      if (lng < w || lng > e || lat < s || lat > n) return false;

      if (activeCategory !== 'all') {
        if (activeCategory === 'village') {
          return p.category === 'village' || p.rawCategory === 'town';
        }
        return p.category === activeCategory;
      }

      if (p.category === 'road') return zoom >= 15.4;
      return zoom >= (p.minZoom || 12.5);
    });

    // Sort highest priority first (Taluks, Hero Landmarks, Famous Circles, Layouts, POIs)
    candidates.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    // Screen-space collision decluttering (Google Maps style)
    const placedBoxes = [];
    const maxLabels = activeCategory === 'all' ? 56 : 65;

    for (const place of candidates) {
      if (curatedMarkers.length >= maxLabels) break;

      const pt = map.project(place.coords);
      const labelText = place.name.split('(')[0].trim();
      const boxW = Math.min(180, labelText.length * 7 + 22);
      const boxH = 26;
      const box = {
        x1: pt.x - boxW / 2,
        x2: pt.x + boxW / 2,
        y1: pt.y - boxH - 8,
        y2: pt.y + 4
      };

      const collides = placedBoxes.some(
        (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
      );
      if (collides) continue;
      placedBoxes.push(box);

      const el = document.createElement('div');
      el.className = 'mysore-pin';
      el.innerHTML = `
        <div class="mysore-pin-badge ${place.category}">
          <span>${labelText}</span>
        </div>
        <div class="mysore-pin-stem"></div>
        <div class="mysore-pin-dot"></div>
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (mapPickMode) {
          handleMapPick(place.coords, place.name);
          return;
        }
        selectPlace(place);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(place.coords)
        .addTo(map);
      curatedMarkers.push(marker);
    }
  }

  // === VISUAL PRESETS (Google 3D / Illustrated 3D Pastel / Satellite 3D / Night 3D) ===
  function applyVisualPreset(styleKey) {
    currentVisualStyle = styleKey;
    document.querySelectorAll('.style-card').forEach((c) => {
      c.classList.toggle('active', c.dataset.style === styleKey);
    });

    const isSat = styleKey === 'satellite';
    if (map.getLayer('satellite-layer')) {
      map.setLayoutProperty('satellite-layer', 'visibility', isSat ? 'visible' : 'none');
    }

    const layers = map.getStyle().layers || [];
    const presets = {
      google: {
        bg: '#eef2f6',
        water: '#93c5fd',
        park: '#bbf7d0',
        roadMajor: '#fde68a',
        roadMinor: '#ffffff',
        building: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#e2e8f0', 20, '#cbd5e1', 50, '#94a3b8'],
        buildingOpacity: 0.9
      },
      // Inspired directly by the user's warm illustrated 3D screenshot!
      pastel: {
        bg: '#f5efe6',
        water: '#7fd4c6',
        park: '#8ccf7e',
        roadMajor: '#e59a7e',
        roadMinor: '#f3b79f',
        building: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#f3d5c0', 15, '#e2a392', 35, '#c299a9'],
        buildingOpacity: 0.94
      },
      satellite: {
        bg: '#0f172a',
        water: '#1e3a8a',
        park: '#14532d',
        roadMajor: '#facc15',
        roadMinor: '#e2e8f0',
        building: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#f1f5f9', 25, '#cbd5e1'],
        buildingOpacity: 0.72
      },
      night: {
        bg: '#0f172a',
        water: '#172554',
        park: '#064e3b',
        roadMajor: '#f59e0b',
        roadMinor: '#334155',
        building: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#1e293b', 20, '#334155', 50, '#475569'],
        buildingOpacity: 0.92
      }
    };

    const p = presets[styleKey] || presets.google;

    layers.forEach((l) => {
      const id = l.id.toLowerCase();
      try {
        if (l.type === 'background') {
          map.setPaintProperty(l.id, 'background-color', p.bg);
        } else if (id === 'offline-lakes-fill') {
          map.setPaintProperty(l.id, 'fill-color', p.water);
        } else if (id === 'offline-rivers-line') {
          map.setPaintProperty(l.id, 'line-color', p.water);
        } else if (id === 'offline-forests-fill') {
          map.setPaintProperty(l.id, 'fill-color', p.park);
        } else if (id === 'offline-hills-3d') {
          map.setPaintProperty(l.id, 'fill-extrusion-color', styleKey === 'night' ? '#1e293b' : (styleKey === 'pastel' ? '#d9c7b2' : '#cbd5e1'));
        } else if (id === 'offline-roads-fill') {
          map.setPaintProperty(l.id, 'line-color', ['match', ['get', 'kind'], 'major', p.roadMajor, p.roadMinor]);
        } else if (l.type === 'fill' && (id.includes('water') || l['source-layer'] === 'water')) {
          map.setPaintProperty(l.id, 'fill-color', p.water);
          map.setPaintProperty(l.id, 'fill-opacity', isSat ? 0.35 : 1);
        } else if (l.type === 'line' && (id.includes('waterway') || l['source-layer'] === 'waterway')) {
          map.setPaintProperty(l.id, 'line-color', p.water);
        } else if (l.type === 'fill' && (id.includes('park') || id.includes('wood') || id.includes('grass') || id.includes('green') || id.includes('landcover'))) {
          map.setPaintProperty(l.id, 'fill-color', p.park);
          map.setPaintProperty(l.id, 'fill-opacity', isSat ? 0.15 : 0.85);
        } else if (l.type === 'line' && (id.includes('road') || id.includes('highway') || id.includes('motorway') || id.includes('trunk') || id.includes('primary') || id.includes('street'))) {
          const isMajor = id.includes('motorway') || id.includes('trunk') || id.includes('primary') || id.includes('major');
          if (!id.includes('casing')) {
            map.setPaintProperty(l.id, 'line-color', isMajor ? p.roadMajor : p.roadMinor);
            map.setPaintProperty(l.id, 'line-opacity', isSat ? 0.72 : 1);
          }
        }
      } catch (_) {}
    });

    if (map.getLayer('mysore-3d-buildings')) {
      map.setPaintProperty('mysore-3d-buildings', 'fill-extrusion-color', p.building);
      map.setPaintProperty('mysore-3d-buildings', 'fill-extrusion-opacity', p.buildingOpacity);
    }

    if (styleKey === 'night') {
      applyAtmosphere('night');
    } else if (currentTimeMode === 'night') {
      applyAtmosphere('day');
    }
  }

  function applyAtmosphere(mode) {
    currentTimeMode = mode;
    document.querySelectorAll('.time-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.time === mode);
    });

    const mapEl = document.getElementById('map');
    if (mapEl && mapEl.classList) {
      mapEl.classList.remove('pm-atmo-day', 'pm-atmo-sunset', 'pm-atmo-night');
      mapEl.classList.add(mode === 'sunset' ? 'pm-atmo-sunset' : (mode === 'night' ? 'pm-atmo-night' : 'pm-atmo-day'));
    }

    if (typeof map.setSky === 'function') {
      try {
        if (mode === 'sunset') {
          map.setSky({
            'sky-color': '#fb923c',
            'sky-horizon-blend': 0.55,
            'horizon-color': '#fde68a',
            'horizon-fog-blend': 0.5,
            'fog-color': '#fed7aa',
            'fog-ground-blend': 0.35
          });
        } else if (mode === 'night') {
          map.setSky({
            'sky-color': '#020617',
            'sky-horizon-blend': 0.5,
            'horizon-color': '#1e293b',
            'horizon-fog-blend': 0.6,
            'fog-color': '#0f172a',
            'fog-ground-blend': 0.45
          });
        } else {
          map.setSky({
            'sky-color': '#38bdf8',
            'sky-horizon-blend': 0.5,
            'horizon-color': '#e0f2fe',
            'horizon-fog-blend': 0.4,
            'fog-color': '#f1f5f9',
            'fog-ground-blend': 0.25
          });
        }
      } catch (_) {}
    }

    // Apply vivid atmosphere ground/road/water/3D building tints so Daylight, Golden Hour & Night always visibly switch
    const atmoPalette = mode === 'night'
      ? {
          bg: '#0b1324',
          water: '#172554',
          park: '#064e3b',
          hill: '#1e293b',
          roadMajor: '#f59e0b',
          roadMinor: '#334155',
          building: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#1e293b', 20, '#334155', 50, '#475569'],
          buildingOpacity: 0.94
        }
      : (mode === 'sunset'
        ? {
            bg: '#faebd7',
            water: '#7dd3fc',
            park: '#a3be67',
            hill: '#e2c5a6',
            roadMajor: '#f59e0b',
            roadMinor: '#fff7ed',
            building: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#fde68a', 20, '#fdba74', 50, '#fb923c'],
            buildingOpacity: 0.94
          }
        : {
            bg: '#eef2f6',
            water: '#93c5fd',
            park: '#bbf7d0',
            hill: '#cbd5e1',
            roadMajor: '#fde68a',
            roadMinor: '#ffffff',
            building: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#e2e8f0', 20, '#cbd5e1', 50, '#94a3b8'],
            buildingOpacity: 0.9
          });

    const layers = (map.getStyle && map.getStyle().layers) || [];
    layers.forEach((l) => {
      const id = (l.id || '').toLowerCase();
      try {
        if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', atmoPalette.bg);
        else if (id === 'offline-lakes-fill') map.setPaintProperty(l.id, 'fill-color', atmoPalette.water);
        else if (id === 'offline-rivers-line') map.setPaintProperty(l.id, 'line-color', atmoPalette.water);
        else if (id === 'offline-forests-fill') map.setPaintProperty(l.id, 'fill-color', atmoPalette.park);
        else if (id === 'offline-hills-3d') map.setPaintProperty(l.id, 'fill-extrusion-color', atmoPalette.hill);
        else if (id === 'offline-roads-fill') map.setPaintProperty(l.id, 'line-color', ['match', ['get', 'kind'], 'major', atmoPalette.roadMajor, atmoPalette.roadMinor]);
      } catch (_) {}
    });
    if (map.getLayer && map.getLayer('mysore-3d-buildings')) {
      try {
        map.setPaintProperty('mysore-3d-buildings', 'fill-extrusion-color', atmoPalette.building);
        map.setPaintProperty('mysore-3d-buildings', 'fill-extrusion-opacity', atmoPalette.buildingOpacity);
      } catch (_) {}
    }

    if (typeof map.setLight === 'function') {
      try {
        if (mode === 'sunset') {
          map.setLight({ anchor: 'viewport', color: '#fdba74', intensity: 0.78, position: [1.5, 240, 20] });
        } else if (mode === 'night') {
          map.setLight({ anchor: 'viewport', color: '#93c5fd', intensity: 0.35, position: [1.2, 120, 60] });
        } else {
          map.setLight({ anchor: 'viewport', color: '#ffffff', intensity: 0.5, position: [1.15, 195, 45] });
        }
      } catch (_) {}
    }

    if (threeLayerApi) threeLayerApi.setAtmosphereLight(mode);
  }

  // === PLACE SELECTION & CAMERA NAVIGATION ===
  function stopOrbit() {
    if (orbitRaf) {
      cancelAnimationFrame(orbitRaf);
      orbitRaf = null;
    }
  }

  let signalUiTimer = null;
  let activeJunctionId = null;
  let activeSignalPoleId = null;
  let inspectedSignalMarker = null;

  function stripCompassLabel(str, fallbackIdx = 0) {
    const cleaned = String(str || '')
      .replace(/\b(North-East|North-West|South-East|South-West|North|South|East|West)\b/gi, `Road ${fallbackIdx + 1}`)
      .replace(/\s{2,}/g, ' ')
      .trim();
    return cleaned || `Road ${fallbackIdx + 1}`;
  }

  function findSignalJunctionForPlace(place) {
    if (!place || typeof MYSORE_SIGNALS === 'undefined') return null;
    if (place.category === 'signal') {
      const s = MYSORE_SIGNALS.find((x) => x.id === place.id);
      return s ? s.junctionId : null;
    }
    // Signal sequence panel must appear ONLY for Circles / Junctions — never for landmarks like Mysore Palace
    const isCircleOrJunction = place.category === 'circle'
      || /\b(circle|junction|roundabout|chowk|signal)\b/i.test(place.name || '');
    if (!isCircleOrJunction) return null;

    const placeNameLower = (place.name || '').toLowerCase();
    for (const s of MYSORE_SIGNALS) {
      if (s.junctionName && (
        placeNameLower.includes(s.junctionName.toLowerCase()) ||
        s.junctionName.toLowerCase().includes(placeNameLower.split('(')[0].trim())
      )) {
        return s.junctionId;
      }
    }
    let best = null;
    let minD = 240;
    for (const s of MYSORE_SIGNALS) {
      const center = s.junctionCenter || s.coords;
      const d = MysoreRouting.haversineMeters(place.coords, center);
      if (d < minD) {
        minD = d;
        best = s.junctionId;
      }
    }
    if (!best && simEngine && simEngine.ensureCircleSignalJunction) {
      return simEngine.ensureCircleSignalJunction(place);
    }
    return best;
  }

  function stopSignalUiRefresh() {
    if (signalUiTimer) {
      clearInterval(signalUiTimer);
      signalUiTimer = null;
    }
    if (inspectedSignalMarker) {
      inspectedSignalMarker.remove();
      inspectedSignalMarker = null;
    }
  }

  function updateInspectedSignalMarker(st, targetPoleId) {
    if (!st || !st.poles || !st.poles.length || !map) return;
    const p = (targetPoleId && st.poles.find((x) => x.id === targetPoleId)) || st.poles[st.activeIndex || 0] || st.poles[0];
    if (!p) return;

    const rawSignal = (typeof MYSORE_SIGNALS !== 'undefined' && MYSORE_SIGNALS.find((x) => x.id === p.id)) || p;
    const coords = rawSignal.coords || rawSignal.junctionCenter || (currentPlace && currentPlace.coords);
    if (!coords) return;

    const phase = p.phase;
    const remSec = p.remainingSec;
    const waitSec = p.waitSec !== undefined ? p.waitSec : remSec;
    const labelText = phase === 'green'
      ? `GREEN ${remSec}s`
      : phase === 'amber'
      ? `AMBER ${remSec}s`
      : `RED ${waitSec}s`;

    if (!inspectedSignalMarker) {
      const wrap = document.createElement('div');
      wrap.className = 'signal-callout-anchor';
      const el = document.createElement('div');
      el.className = `route-signal-callout ${phase}`;
      el.id = 'inspected-signal-callout';
      el.innerHTML = `
        <span class="signal-tag-dot ${phase}"></span>
        <span class="signal-tag-name">${st.junctionName.split('(')[0].trim()}</span>
        <span class="signal-tag-timer">${labelText}</span>
      `;
      wrap.appendChild(el);
      inspectedSignalMarker = new maplibregl.Marker({
        element: wrap,
        anchor: 'bottom',
        offset: [0, -24]
      })
      .setLngLat(coords)
      .addTo(map);
    } else {
      inspectedSignalMarker.setLngLat(coords);
      const wrap = inspectedSignalMarker.getElement();
      const el = wrap.querySelector('.route-signal-callout') || wrap;
      el.className = `route-signal-callout ${phase}`;
      const dot = el.querySelector('.signal-tag-dot');
      if (dot) dot.className = `signal-tag-dot ${phase}`;
      const nameEl = el.querySelector('.signal-tag-name');
      if (nameEl) nameEl.textContent = st.junctionName.split('(')[0].trim();
      const timerEl = el.querySelector('.signal-tag-timer');
      if (timerEl) timerEl.textContent = labelText;
    }
  }

  function refreshSignalControlLive() {
    if (!activeJunctionId || !simEngine) return;
    const st = simEngine.getJunctionState(activeJunctionId);
    if (!st || !st.poles) return;

    const metaEl = document.getElementById('signal-cycle-meta');
    if (metaEl) {
      metaEl.textContent = `1 Green at a time · Clockwise · ${st.totalCycle}s cycle`;
    }

    st.poles.forEach((p) => {
      const row = document.querySelector(`.signal-pole-row[data-sig-id="${p.id}"]`);
      if (!row) return;
      row.classList.toggle('is-active', p.phase === 'green');
      row.classList.toggle('is-amber', p.phase === 'amber');

      const dot = row.querySelector('.signal-dot');
      if (dot) dot.className = `signal-dot ${p.phase}`;

      const statusEl = row.querySelector('.signal-pole-status');
      if (statusEl) {
        statusEl.textContent =
          p.phase === 'green' ? `GREEN · ${p.remainingSec}s left` :
          p.phase === 'amber' ? `AMBER · ${p.remainingSec}s -> next` :
          `RED · Green in ${p.waitSec}s`;
      }
    });

    updateInspectedSignalMarker(st, activeSignalPoleId);
  }

  function renderSignalControlBox(place) {
    stopSignalUiRefresh();
    const box = document.getElementById('signal-control-box');
    const rowsEl = document.getElementById('signal-junction-rows');
    const jId = findSignalJunctionForPlace(place);

    if (!jId || !simEngine) {
      activeJunctionId = null;
      box.classList.add('hidden');
      rowsEl.innerHTML = '';
      return;
    }

    activeJunctionId = jId;
    activeSignalPoleId = place.category === 'signal' ? place.id : null;
    const st = simEngine.getJunctionState(jId);
    if (!st) {
      box.classList.add('hidden');
      return;
    }

    box.classList.remove('hidden');
    rowsEl.innerHTML = st.poles
      .map(
        (p) => `
      <div class="signal-pole-row ${p.phase === 'green' ? 'is-active' : p.phase === 'amber' ? 'is-amber' : ''}" data-sig-id="${p.id}">
        <span class="signal-dot ${p.phase}"></span>
        <div class="signal-pole-info">
          <div class="signal-pole-name">${p.cwIndex + 1}. ${stripCompassLabel(p.armLabel, p.cwIndex)}</div>
          <div class="signal-pole-status">${
            p.phase === 'green' ? `GREEN · ${p.remainingSec}s left` :
            p.phase === 'amber' ? `AMBER · ${p.remainingSec}s -> next` :
            `RED · Green in ${p.waitSec}s`
          }</div>
        </div>
        <input type="number" class="signal-sec-input" data-sig-id="${p.id}" min="2" max="300" value="${p.timerSec}" title="Timer in seconds for this pole" />
        <span class="signal-sec-unit">s</span>
      </div>
    `
      )
      .join('');

    rowsEl.querySelectorAll('.signal-sec-input').forEach((inp) => {
      inp.addEventListener('change', () => {
        const val = Math.max(2, Math.min(300, Math.round(Number(inp.value) || 10)));
        inp.value = val;
        simEngine.setSignalTimer(inp.dataset.sigId, val);
        refreshSignalControlLive();
      });
    });

    rowsEl.querySelectorAll('.signal-pole-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.tagName === 'INPUT') return;
        activeSignalPoleId = row.dataset.sigId;
        refreshSignalControlLive();
      });
    });

    refreshSignalControlLive();
    signalUiTimer = setInterval(refreshSignalControlLive, 450);
  }

  function syncHazardSelectedLocationUI() {
    const locBox = document.getElementById('hazard-picked-loc');
    const reportSelBtn = document.getElementById('btn-report-selected');
    if (selectedHazardLoc && selectedHazardLoc.coords) {
      if (locBox) {
        locBox.classList.remove('hidden');
        locBox.textContent = `📍 Selected spot: ${selectedHazardLoc.name} (${selectedHazardLoc.coords[1].toFixed(4)}, ${selectedHazardLoc.coords[0].toFixed(4)})`;
      }
      if (reportSelBtn) reportSelBtn.classList.remove('hidden');
    } else {
      if (locBox) locBox.classList.add('hidden');
      if (reportSelBtn) reportSelBtn.classList.add('hidden');
    }
  }

  function enterHazardMapPickMode() {
    mapPickMode = 'hazard';
    if (map && map.getCanvas) {
      map.getCanvas().style.cursor = 'crosshair';
    }
    const hazardPop = document.getElementById('hazard-popover');
    if (hazardPop) hazardPop.classList.add('hidden');
    showToast('📍 Click directly on the location/road on the map to report hazard & block it (Esc to cancel)', 0);
  }

  function selectPlace(place, fly = true) {
    stopOrbit();
    currentPlace = place;
    if (place && place.coords) {
      selectedHazardLoc = { name: place.name, coords: place.coords };
      syncHazardSelectedLocationUI();
    }

    if (fly) {
      const cam = place.camera || { zoom: 16.0, pitch: 60, bearing: -15 };
      map.flyTo({
        center: place.coords,
        zoom: cam.zoom,
        pitch: cam.pitch,
        bearing: cam.bearing,
        duration: 1400,
        essential: true
      });
    }

    showPanelView('place-detail-view');
    const hero = document.getElementById('place-hero');
    hero.className = `place-hero ${place.category || 'urban'}`;
    document.getElementById('place-category-badge').textContent = (place.category || 'Location').toUpperCase();
    document.getElementById('place-title').textContent = place.name;
    document.getElementById('place-subtitle').textContent = place.subtitle || 'Mysuru District';
    document.getElementById('place-taluk').textContent = place.taluk || 'Mysuru';
    const liveElev = map.getTerrain() ? map.queryTerrainElevation(place.coords) : null;
    const elevDisplay = Number.isFinite(liveElev) ? Math.round(liveElev) : (place.elevation || 760);
    document.getElementById('place-elev').textContent = `${elevDisplay} m`;
    document.getElementById('place-coords').textContent = `${place.coords[1].toFixed(4)}, ${place.coords[0].toFixed(4)}`;
    document.getElementById('place-desc').textContent =
      place.description || 'Explore this Mysuru District location in full 3D terrain and OpenStreetMap detail.';

    renderSignalControlBox(place);
  }

  async function onMapClick(e) {
    if (routeCtrl && routeCtrl.isStreetActive()) return;
    const coords = [e.lngLat.lng, e.lngLat.lat];

    if (mapPickMode) {
      handleMapPick(coords, `Pin (${coords[1].toFixed(4)}, ${coords[0].toFixed(4)})`);
      return;
    }

    if (clickPinMarker) clickPinMarker.remove();
    clickPinMarker = new maplibregl.Marker({ color: '#e5534b' }).setLngLat(coords).addTo(map);

    const elev = map.getTerrain() ? Math.round(map.queryTerrainElevation(coords) || 760) : 760;
    const nearest = findNearestCurated(coords);
    const fallbackPlace = {
      id: 'dropped-pin',
      name: `Location near ${nearest.name}`,
      subtitle: `${nearest.taluk} Taluk · Dropped Pin`,
      category: 'urban',
      taluk: nearest.taluk,
      coords,
      elevation: elev,
      description: `Selected point in Mysuru District (${coords[1].toFixed(5)}°N, ${coords[0].toFixed(5)}°E). Click Directions to route here or Street Drive to explore in first-person.`
    };
    selectPlace(fallbackPlace, false);

    // Try reverse geocoding via Nominatim when online
    if (isOfflineMode || !navigator.onLine) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords[1]}&lon=${coords[0]}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name && currentPlace && currentPlace.id === 'dropped-pin') {
          const shortName = data.name || data.display_name.split(',').slice(0, 2).join(', ');
          currentPlace.name = shortName;
          currentPlace.subtitle = data.display_name.split(',').slice(1, 4).join(', ');
          document.getElementById('place-title').textContent = currentPlace.name;
          document.getElementById('place-subtitle').textContent = currentPlace.subtitle;
        }
      }
    } catch (_) {}
  }

  function findNearestCurated(coords) {
    const genericNames = /^(health center|health centre|garden|park|temple|shrine|clinic|hospital|school|shop|atm)$/i;
    let best = ALL_PLACES[0];
    let bestScore = Infinity;

    for (const p of ALL_PLACES) {
      if (p.category === 'road' || p.category === 'signal') continue;
      const d = MysoreRouting.haversineMeters(coords, p.coords);
      const prio = p.priority || 40;
      const isGeneric = genericNames.test((p.name || '').trim());
      // Prefer major named landmarks/colleges/layouts within ~250m over generic OSM POIs
      const penalty = isGeneric ? 450 : (prio >= 85 ? -180 : prio >= 70 ? -80 : 0);
      const effectiveDist = Math.max(0, d + penalty);
      if (effectiveDist < bestScore) {
        bestScore = effectiveDist;
        best = p;
      }
    }
    return best;
  }

  // === SEARCH & AUTOCOMPLETE (4,000+ Offline Places/Circles/Streets/Villages + Live OSM Photon/Nominatim) ===
  let searchDebounce = null;

  function normalizeSearchText(str) {
    return (str || '')
      .toLowerCase()
      .replace(/mysore/g, 'mysuru')
      .replace(/talkad/g, 'talakadu')
      .replace(/somanathapura/g, 'somnathpur')
      .replace(/narsipura/g, 'narasipura')
      .replace(/ilavala/g, 'yelwala')
      .replace(/krishnaraja\s*nagara?/g, 'krnagar')
      .replace(/heggadadevanakote/g, 'hdkote')
      .replace(/['’.,()/\\-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function compactSearchText(str) {
    return normalizeSearchText(str).replace(/\s+/g, '');
  }

  function searchLocal(query) {
    const rawQ = query.trim().toLowerCase();
    if (!rawQ) {
      return ALL_PLACES.filter((p) => p.priority >= 85).slice(0, 12);
    }

    const normQ = normalizeSearchText(rawQ);
    const compQ = normQ.replace(/\s+/g, '');
    const tokens = normQ.split(' ').filter((t) => t.length > 0);

    const scored = [];
    for (const p of ALL_PLACES) {
      if (!p._normName) {
        p._normName = normalizeSearchText(p.name);
        p._compName = p._normName.replace(/\s+/g, '');
        p._normSub = normalizeSearchText(`${p.subtitle || ''} ${p.taluk || ''} ${p.category || ''}`);
        p._normAll = `${p._normName} ${p._normSub} ${normalizeSearchText(p.description || '')}`;
        p._compAll = p._normAll.replace(/\s+/g, '');
      }

      const nl = p.name.toLowerCase();
      const matchedDirect = p._normName.includes(normQ) || p._compName.includes(compQ) || p._normSub.includes(normQ);
      const matchedTokens = tokens.length > 0 && tokens.every((t) => p._normAll.includes(t) || p._compAll.includes(t));

      if (matchedDirect || matchedTokens) {
        let score = p.priority || 30;
        if (nl === rawQ || p._normName === normQ || p._compName === compQ) score += 500;
        else if (p._normName.startsWith(normQ) || p._compName.startsWith(compQ)) score += 260;
        else if (p._normName.includes(normQ) || p._compName.includes(compQ)) score += 150;
        else if (p._normSub.includes(normQ)) score += 75;
        else score += 45;

        if (p.category === 'taluk') score += 90;
        if (p.category === 'circle') score += 85;
        if (p.category === 'heritage') score += 65;
        if (p.category === 'signal') score += 55;
        if (p.category === 'village' || p.category === 'urban' || p.category === 'poi') score += 40;
        scored.push({ p, score });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 25).map((s) => s.p);
  }

  async function searchOSM(query) {
    if (!navigator.onLine || !query || query.trim().length < 3) return [];
    const results = [];
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1800);
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query + ' Mysuru Karnataka')}&lat=12.3039&lon=76.6547&limit=10`;
      const res = await fetch(url, { signal: ctrl.signal });
      if (res.ok) {
        const data = await res.json();
        (data.features || []).forEach((f) => {
          const [lng, lat] = f.geometry.coordinates;
          if (lng < 75.7 || lng > 77.3 || lat < 11.5 || lat > 12.8) return;
          const props = f.properties || {};
          const name = props.name || props.street || 'Mysuru Location';
          const sub = [props.street, props.city || props.county || props.state].filter(Boolean).join(', ');
          results.push({
            id: `osm-${lng.toFixed(4)}-${lat.toFixed(4)}`,
            name,
            subtitle: sub || 'OpenStreetMap Result · Mysuru',
            category: 'urban',
            taluk: props.county || 'Mysuru',
            coords: [lng, lat],
            camera: { zoom: 16.5, pitch: 60, bearing: -15 },
            isOSM: true,
            description: `OpenStreetMap location: ${name} (${sub}).`
          });
        });
      }
    } catch (_) {} finally {
      clearTimeout(timer);
    }

    if (results.length < 3) {
      const ctrl2 = new AbortController();
      const timer2 = setTimeout(() => ctrl2.abort(), 1800);
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&viewbox=75.85,12.68,77.18,11.65&bounded=1&limit=8`;
        const res = await fetch(nomUrl, { signal: ctrl2.signal });
        if (res.ok) {
          const list = await res.json();
          list.forEach((item) => {
            const lng = parseFloat(item.lon);
            const lat = parseFloat(item.lat);
            const shortName = item.name || item.display_name.split(',')[0];
            results.push({
              id: `nom-${item.place_id}`,
              name: shortName,
              subtitle: item.display_name.split(',').slice(1, 3).join(', '),
              category: 'urban',
              taluk: 'Mysuru',
              coords: [lng, lat],
              camera: { zoom: 16.5, pitch: 60, bearing: -15 },
              isOSM: true,
              description: item.display_name
            });
          });
        }
      } catch (_) {} finally {
        clearTimeout(timer2);
      }
    }

    return results;
  }

  function renderSearchDropdown(container, items, onPick) {
    if (!items.length) {
      container.classList.add('hidden');
      return;
    }
    container.innerHTML = items
      .map(
        (item, idx) => `
      <div class="search-item" data-idx="${idx}">
        <div class="search-item-icon ${item.isOSM ? 'osm' : ''}">${item.isOSM ? 'OSM' : '3D'}</div>
        <div class="search-item-body">
          <div class="search-item-title">${item.name}</div>
          <div class="search-item-sub">${item.subtitle || item.taluk}</div>
        </div>
      </div>
    `
      )
      .join('');

    container.querySelectorAll('.search-item').forEach((el) => {
      el.addEventListener('click', () => {
        const picked = items[Number(el.dataset.idx)];
        onPick(picked);
      });
    });
    container.classList.remove('hidden');
  }

  // === SIDE PANEL HELPERS ===
  function refreshBusRailwayLiveStrip() {
    const el = document.getElementById('pm-rail-live-strip');
    if (!el) return;
    if (railCtrl && railCtrl.getLiveSummary) {
      const sum = railCtrl.getLiveSummary();
      const soon = [...(sum.gates || [])]
        .sort((a, b) => (a.isClosed ? -1 : a.closesInSec) - (b.isClosed ? -1 : b.closesInSec))
        .slice(0, 2);
      const railTxt = soon.map((g) => (
        g.isClosed
          ? `🚫 ${g.name.split('(')[0].trim()}: CLOSED (opens ${g.opensAtStr})`
          : `🟢 ${g.name.split('(')[0].trim()}: OPEN (closes ${g.closesAtStr})`
      )).join(' · ');
      el.textContent = railTxt
        ? `🚂 Railway Gates: ${railTxt}`
        : '🚂 Mysuru Railway Crossings & Live Train Gates Active';
    } else {
      el.textContent = '🚂 Mysuru Railway Crossings & Live Gate Schedule Ready';
    }
  }

  function showPanelView(viewId) {
    const panel = document.getElementById('side-panel');
    panel.classList.remove('hidden');
    ['place-detail-view', 'directions-view', 'directory-view', 'bus-view', 'railway-view'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', id !== viewId);
    });
    if (busCtrl && busCtrl.setActive) {
      busCtrl.setActive(viewId === 'bus-view');
    }
    if (viewId === 'railway-view') {
      refreshBusRailwayLiveStrip();
      if (typeof renderRailwayDirectoryView === 'function') renderRailwayDirectoryView();
    }
  }

  function hidePanel() {
    stopSignalUiRefresh();
    if (busCtrl && busCtrl.setActive) busCtrl.setActive(false);
    document.getElementById('side-panel').classList.add('hidden');
  }

  function openDirectory(cat) {
    const filtered = ALL_PLACES.filter((p) => {
      if (cat === 'all') return p.category !== 'road';
      if (cat === 'village') return p.category === 'village' || p.rawCategory === 'town';
      return p.category === cat;
    });
    const list = filtered.slice(0, 220);
    const titles = {
      all: 'Top Mysuru District Locations',
      signal: 'Mysuru City & District Traffic Signals',
      circle: 'Mysuru City Circles & Junctions',
      taluk: 'All 9 Taluk Headquarters',
      heritage: 'Palaces, Temples & Heritage',
      lake: 'Lakes, Dams & Waterfalls',
      nature: 'Hills, Zoo & Wildlife Reserves',
      urban: 'Mysuru City Layouts & Neighborhoods',
      poi: 'Hospitals, Colleges, Markets & Malls',
      transport: 'Tech Campuses & Transit Hubs',
      village: 'Towns, Hoblis & Villages'
    };
    document.getElementById('directory-title').textContent = `${titles[cat] || 'Locations'} (${filtered.length})`;
    document.getElementById('signal-bulk-bar').classList.toggle('hidden', cat !== 'signal');

    const container = document.getElementById('directory-items');
    container.innerHTML = list
      .map((p) => {
        let tag = p.category;
        if (p.category === 'signal' && typeof MYSORE_SIGNALS !== 'undefined') {
          const s = MYSORE_SIGNALS.find((x) => x.id === p.id);
          tag = `${s ? s.timerSec : 10}s`;
        }
        return `
      <div class="dir-place-card" data-id="${p.id}">
        <div>
          <div class="dir-place-name">${p.name}</div>
          <div class="dir-place-sub">${p.subtitle}</div>
        </div>
        <span class="dir-place-tag">${tag}</span>
      </div>
    `;
      })
      .join('');

    container.querySelectorAll('.dir-place-card').forEach((el) => {
      el.addEventListener('click', () => {
        const found = ALL_PLACES.find((x) => x.id === el.dataset.id);
        if (found) selectPlace(found);
      });
    });
    showPanelView('directory-view');
  }

  function showToast(msg, durationMs = 3200) {
    const toast = document.getElementById('toast-banner');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    if (durationMs > 0) {
      showToast._timer = setTimeout(() => toast.classList.add('hidden'), durationMs);
    }
  }

  function useCurrentLocationAsOrigin(opts = {}) {
    const silent = !!opts.silent;
    const flyTo = opts.flyTo !== undefined ? opts.flyTo : true;
    const origInput = document.getElementById('dir-origin-input');

    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        if (!dirOrigin) {
          dirOrigin = { name: 'Mysore Palace (Amba Vilas)', coords: [76.6547, 12.3039] };
          if (origInput && !origInput.value) origInput.value = dirOrigin.name;
        }
        if (!silent) showToast('GPS Geolocation is not supported in this browser. Click Pin to pick on map.');
        resolve({ ok: false, reason: 'GPS geolocation is not supported in this browser.' });
        return;
      }

      if (origInput && !origInput.value) {
        origInput.placeholder = 'Detecting current location...';
      }
      if (!silent) showToast('Detecting your current location...', 5000);

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lng = pos.coords.longitude;
          const lat = pos.coords.latitude;
          const coords = [lng, lat];
          const nearest = findNearestCurated(coords);
          const distToNearest = MysoreRouting.haversineMeters(coords, nearest.coords);
          const distFromMysuru = MysoreRouting.haversineMeters(coords, MYSORE_DATA.DISTRICT_CENTER);
          let label = distFromMysuru <= 65000
            ? (distToNearest <= 250
              ? `Current Location (${nearest.name})`
              : `Current Location (near ${nearest.name})`)
            : `Current Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

          if (navigator.onLine && distToNearest > 200) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 1600);
            try {
              const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, { signal: ctrl.signal });
              if (res.ok) {
                const data = await res.json();
                if (data && (data.name || data.display_name)) {
                  const shortName = data.name || data.display_name.split(',').slice(0, 2).join(', ');
                  label = `My Location · ${shortName}`;
                }
              }
            } catch (_) {} finally {
              clearTimeout(timer);
            }
          }

          if (routeCtrl && routeCtrl.isNavActive && routeCtrl.isNavActive()) {
            routeCtrl.stopNavigation();
          }
          dirOrigin = { name: label, coords };
          if (origInput) {
            origInput.value = label;
            origInput.placeholder = 'Choose pickup / starting point...';
          }

          if (map) {
            if (userLocationMarker) userLocationMarker.remove();
            const locEl = document.createElement('div');
            locEl.style.cssText = 'width:14px;height:14px;border-radius:50%;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 5px rgba(37,99,235,0.28)';
            locEl.title = label;
            userLocationMarker = new maplibregl.Marker({ element: locEl }).setLngLat(coords).addTo(map);
            if (flyTo && distFromMysuru <= 65000) {
              map.flyTo({ center: coords, zoom: Math.max(15, map.getZoom()), pitch: 55, duration: 900 });
            }
          }

          if (dirOrigin && dirDest) {
            await calculateAndShowRoute();
          }
          if (!silent) showToast(`Starting point set to ${label}`);
          resolve({ ok: true, label, coords });
        },
        (err) => {
          if (origInput) origInput.placeholder = 'Choose pickup / starting point...';
          if (!dirOrigin) {
            dirOrigin = { name: 'Mysore Palace (Amba Vilas)', coords: [76.6547, 12.3039] };
            if (origInput && !origInput.value) origInput.value = dirOrigin.name;
          }
          const msg = err && err.code === 1
            ? 'Location permission denied. Using Mysore Palace or click Pin to pick on map.'
            : 'Unable to detect current GPS location. Using Mysore Palace or click Pin.';
          if (!silent) showToast(msg, 4200);
          resolve({ ok: false, reason: msg });
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
      );
    });
  }

  async function reverseTravelDirection() {
    if (!dirOrigin && !dirDest) {
      showToast('Choose starting point and destination first.');
      return false;
    }
    if (routeCtrl && routeCtrl.isNavActive && routeCtrl.isNavActive()) {
      routeCtrl.stopNavigation();
    }
    const tmp = dirOrigin;
    dirOrigin = dirDest;
    dirDest = tmp;
    document.getElementById('dir-origin-input').value = dirOrigin ? dirOrigin.name : '';
    document.getElementById('dir-dest-input').value = dirDest ? dirDest.name : '';
    if (dirOrigin && dirDest) {
      await calculateAndShowRoute();
      showToast(`Direction changed: ${dirOrigin.name} → ${dirDest.name}`);
      return true;
    }
    return false;
  }

  // === DIRECTIONS A-TO-B ===
  function exitNavigationAndClearRoute() {
    if (routeCtrl && routeCtrl.clearRoute) {
      routeCtrl.clearRoute();
    }
    dirDest = null;
    const destInput = document.getElementById('dir-dest-input');
    if (destInput) destInput.value = '';
    const summaryCard = document.getElementById('route-summary-card');
    if (summaryCard) summaryCard.classList.add('hidden');
    const railsCard = document.getElementById('route-rails-card');
    if (railsCard) railsCard.classList.add('hidden');
    const stepsEl = document.getElementById('route-steps-list');
    if (stepsEl) stepsEl.innerHTML = '';
    if (clickPinMarker) {
      clickPinMarker.remove();
      clickPinMarker = null;
    }
    const floatExitBtn = document.getElementById('btn-exit-nav-floating');
    if (floatExitBtn) floatExitBtn.classList.add('hidden');
    const sideExitBtn = document.getElementById('btn-exit-nav-side');
    if (sideExitBtn) sideExitBtn.classList.add('hidden');
    showToast('Exited navigation & cleared active route.', 2600);
  }

  function openDirections(destPlace) {
    showPanelView('directions-view');
    if (destPlace) {
      dirDest = { name: destPlace.name, coords: destPlace.coords };
      document.getElementById('dir-dest-input').value = destPlace.name;
    }
    if (dirOrigin) {
      document.getElementById('dir-origin-input').value = dirOrigin.name;
    } else {
      useCurrentLocationAsOrigin({ silent: true, flyTo: false });
    }
    if (dirOrigin && dirDest) {
      calculateAndShowRoute();
    }
  }

  async function calculateAndShowRoute() {
    if (!dirOrigin || !dirDest || !routeCtrl) return null;
    const summaryCard = document.getElementById('route-summary-card');
    summaryCard.classList.remove('hidden');
    document.getElementById('route-duration').textContent = 'Calculating...';
    document.getElementById('route-distance').textContent = 'Finding best road route...';
    document.getElementById('route-steps-list').innerHTML = '';

    const route = await routeCtrl.fetchRoute(dirOrigin.coords, dirDest.coords, dirMode);
    routeCtrl.drawRoute(route, dirOrigin.coords, dirDest.coords, dirMode);

    document.getElementById('route-duration').textContent = routeCtrl.formatDuration(route.duration);
    document.getElementById('route-distance').textContent =
      `${routeCtrl.formatDistance(route.distance)} · via ${route.source}`;

    const stepsEl = document.getElementById('route-steps-list');
    stepsEl.innerHTML = route.steps
      .map(
        (st, idx) => `
      <div class="route-step-item" data-idx="${idx}">
        <div class="step-arrow">${st.icon}</div>
        <div>
          <div>${st.instruction}</div>
          <div class="step-meta">${routeCtrl.formatDistance(st.distance)}</div>
        </div>
      </div>
    `
      )
      .join('');

    stepsEl.querySelectorAll('.route-step-item').forEach((el) => {
      el.addEventListener('click', () => {
        const st = route.steps[Number(el.dataset.idx)];
        if (st && st.coords) {
          map.flyTo({ center: st.coords, zoom: 16.5, pitch: 60, duration: 800 });
        }
      });
    });
    return route;
  }

  function handleMapPick(coords, label) {
    if (map && map.getCanvas) {
      map.getCanvas().style.cursor = '';
    }
    if (mapPickMode === 'hazard') {
      mapPickMode = null;
      document.getElementById('toast-banner').classList.add('hidden');
      if (clickPinMarker) {
        clickPinMarker.remove();
        clickPinMarker = null;
      }
      selectedHazardLoc = { name: label, coords };
      syncHazardSelectedLocationUI();
      if (hazardCtrl) {
        const res = hazardCtrl.reportHazard(coords, pendingHazardType);
        const hazardPop = document.getElementById('hazard-popover');
        if (hazardPop) hazardPop.classList.remove('hidden');
        showToast(
          res.rerouted
            ? `Govt notified (${res.entry.ticketId}). Clicked road blocked — changing direction!`
            : `Govt notified (${res.entry.ticketId}). "${res.entry.roadName}" marked BLOCKED at clicked spot.`,
          4500
        );
      }
      return;
    }
    if (mapPickMode === 'origin') {
      dirOrigin = { name: label, coords };
      document.getElementById('dir-origin-input').value = label;
    } else if (mapPickMode === 'dest') {
      dirDest = { name: label, coords };
      document.getElementById('dir-dest-input').value = label;
    }
    mapPickMode = null;
    document.getElementById('btn-pick-origin').classList.remove('active');
    document.getElementById('btn-pick-dest').classList.remove('active');
    document.getElementById('toast-banner').classList.add('hidden');
    if (dirOrigin && dirDest) calculateAndShowRoute();
  }

  // === BIND ALL UI EVENTS ===
  function bindUI() {
    const searchInput = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');
    const clearBtn = document.getElementById('btn-clear-search');

    searchInput.addEventListener('input', () => {
      const q = searchInput.value;
      clearBtn.classList.toggle('hidden', !q);
      const localMatches = searchLocal(q);
      renderSearchDropdown(searchResults, localMatches, (picked) => {
        searchInput.value = picked.name;
        searchResults.classList.add('hidden');
        selectPlace(picked);
      });

      clearTimeout(searchDebounce);
      if (q.trim().length >= 3 && navigator.onLine && !isOfflineMode) {
        searchDebounce = setTimeout(async () => {
          const osmMatches = await searchOSM(q);
          if (searchInput.value === q && osmMatches.length) {
            const combined = [...localMatches.slice(0, 5), ...osmMatches];
            renderSearchDropdown(searchResults, combined, (picked) => {
              searchInput.value = picked.name;
              searchResults.classList.add('hidden');
              selectPlace(picked);
            });
          }
        }, 320);
      }
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const matches = searchLocal(searchInput.value);
        if (matches.length) {
          searchInput.value = matches[0].name;
          searchResults.classList.add('hidden');
          selectPlace(matches[0]);
        }
      }
    });

    searchInput.addEventListener('focus', () => {
      const items = searchLocal(searchInput.value);
      renderSearchDropdown(searchResults, items, (picked) => {
        searchInput.value = picked.name;
        searchResults.classList.add('hidden');
        selectPlace(picked);
      });
    });

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.classList.add('hidden');
      searchResults.classList.add('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!document.getElementById('top-left-stack').contains(e.target)) {
        searchResults.classList.add('hidden');
      }
    });

    // District Home / Fit Entire District
    const flyDistrict = () => {
      stopOrbit();
      map.fitBounds(MYSORE_DATA.DISTRICT_BOUNDS, {
        padding: 40,
        pitch: 42,
        bearing: 0,
        duration: 1400
      });
    };
    document.getElementById('btn-district-home').addEventListener('click', flyDistrict);
    document.getElementById('btn-district-fit').addEventListener('click', flyDistrict);

    // Category Chips
    document.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        activeCategory = chip.dataset.cat;

        if (map.getLayer('all-places-dots-layer')) {
          if (activeCategory === 'all') {
            map.setFilter('all-places-dots-layer', null);
          } else {
            map.setFilter('all-places-dots-layer', ['==', ['get', 'category'], activeCategory]);
          }
        }

        if ((activeCategory === 'circle' || activeCategory === 'signal') && map.getZoom() < 13.0) {
          map.flyTo({ center: [76.654, 12.308], zoom: 14.2, pitch: 60, duration: 900 });
        }

        renderMarkers();
        if (activeCategory === 'all') hidePanel();
        else openDirectory(activeCategory);
      });
    });

    // Place Card Actions
    document.getElementById('btn-close-place').addEventListener('click', () => {
      stopOrbit();
      hidePanel();
    });
    document.getElementById('btn-close-directory').addEventListener('click', hidePanel);
    document.getElementById('btn-place-directions').addEventListener('click', () => {
      if (currentPlace) openDirections(currentPlace);
    });
    document.getElementById('btn-set-as-origin').addEventListener('click', () => {
      if (currentPlace) {
        dirOrigin = { name: currentPlace.name, coords: currentPlace.coords };
        openDirections(null);
      }
    });
    // Focus Signal / 3D Orbit — fly in and slowly orbit around the selected place
    document.getElementById('btn-place-orbit').addEventListener('click', () => {
      if (orbitRaf) {
        stopOrbit();
        return;
      }
      if (currentPlace) {
        map.flyTo({ center: currentPlace.coords, pitch: 65, zoom: 17.5, duration: 800 });
      }
      const spin = () => {
        map.setBearing((map.getBearing() + 0.35) % 360);
        orbitRaf = requestAnimationFrame(spin);
      };
      orbitRaf = requestAnimationFrame(spin);
    });

    // Directions Panel (minimize/expand instead of disappearing)
    document.getElementById('btn-open-directions').addEventListener('click', () => {
      document.getElementById('directions-view').classList.remove('minimized');
      const closeBtn = document.getElementById('btn-close-directions');
      if (closeBtn) closeBtn.innerHTML = '&minus;';
      openDirections(currentPlace);
    });
    document.getElementById('btn-close-directions').addEventListener('click', () => {
      const dirView = document.getElementById('directions-view');
      const closeBtn = document.getElementById('btn-close-directions');
      const isMin = dirView.classList.toggle('minimized');
      if (closeBtn) closeBtn.innerHTML = isMin ? '+' : '&minus;';
    });

    document.querySelectorAll('.mode-btn[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn[data-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        dirMode = btn.dataset.mode;
        if (dirOrigin && dirDest) calculateAndShowRoute();
      });
    });

    const openBusBtn = document.getElementById('btn-open-bus-col');
    if (openBusBtn) {
      openBusBtn.addEventListener('click', () => {
        showPanelView('bus-view');
      });
    }
    const busBackBtn = document.getElementById('btn-bus-back');
    if (busBackBtn) {
      busBackBtn.addEventListener('click', () => {
        showPanelView('directions-view');
      });
    }
    let currentRailKind = 'all';
    const renderRailwayDirectoryView = () => {
      const listEl = document.getElementById('railway-items-list');
      if (!listEl || typeof MysoreRailway === 'undefined') return;
      const searchEl = document.getElementById('input-rail-search');
      const q = (searchEl ? searchEl.value : '').toLowerCase().trim();
      const stations = (MysoreRailway.RAIL_STATIONS || []).filter((s) => !q || `${s.name} ${s.code} ${s.area}`.toLowerCase().includes(q));
      const sum = railCtrl && railCtrl.getLiveSummary ? railCtrl.getLiveSummary() : { gates: [] };
      const gates = (sum.gates || MysoreRailway.RAIL_CROSSINGS || []).filter((g) => !q || `${g.name} ${g.roadName || ''}`.toLowerCase().includes(q));

      listEl.innerHTML = '';
      const addSectionHeader = (title) => {
        const hdr = document.createElement('div');
        hdr.className = 'pm-db-sec-title';
        hdr.style.margin = '6px 0 4px';
        hdr.textContent = title;
        listEl.appendChild(hdr);
      };

      if (currentRailKind === 'all' || currentRailKind === 'stations') {
        addSectionHeader(`🚉 Mysuru Railway Stations (${stations.length})`);
        stations.forEach((stn) => {
          const card = document.createElement('div');
          card.className = 'bus-stop-card';
          card.innerHTML = `
            <div class="bus-stop-head">
              <strong>🚂 ${stn.name}</strong>
              <span class="bus-kind-pill main">${stn.code}</span>
            </div>
            <div class="bus-stop-sub">${stn.area}</div>
            <div class="bus-stop-sub">${stn.note}</div>
          `;
          card.addEventListener('click', () => {
            map.flyTo({ center: stn.coords, zoom: 16.5, pitch: 58, duration: 900 });
            showToast(`🚂 ${stn.name}`, 2400);
          });
          listEl.appendChild(card);
        });
      }

      if (currentRailKind === 'all' || currentRailKind === 'gates') {
        addSectionHeader(`🚧 Live Railway Crossing Gates (${gates.length})`);
        gates.forEach((g) => {
          const card = document.createElement('div');
          card.className = 'bus-stop-card';
          const statusTxt = g.isClosed !== undefined
            ? (g.isClosed ? `🚫 CLOSED · opens ${g.opensAtStr}` : `🟢 OPEN · closes ${g.closesAtStr}`)
            : '🟢 Live Gate Tracked';
          card.innerHTML = `
            <div class="bus-stop-head">
              <strong>🚧 ${g.name}</strong>
              <span class="bus-kind-pill ${g.isClosed ? 'roadend' : 'main'}">${g.isClosed ? 'CLOSED' : 'OPEN'}</span>
            </div>
            <div class="bus-stop-sub">${g.roadName || ''} · ${statusTxt}</div>
          `;
          card.addEventListener('click', () => {
            const rawGate = (MysoreRailway.RAIL_CROSSINGS || []).find((x) => x.id === g.gateId || x.name === g.name);
            if (rawGate && rawGate.coords) {
              map.flyTo({ center: rawGate.coords, zoom: 16.8, pitch: 58, duration: 900 });
              showToast(`🚧 ${g.name} · ${statusTxt}`, 2600);
            }
          });
          listEl.appendChild(card);
        });
      }
    };

    // Dedicated Bus View Listeners
    document.querySelectorAll('.bus-filter-btn[data-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.bus-filter-btn[data-kind]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (busCtrl) busCtrl.setFilterKind(btn.dataset.kind || 'all');
      });
    });
    const busSearchInput = document.getElementById('input-bus-search');
    if (busSearchInput) {
      busSearchInput.addEventListener('input', () => {
        if (busCtrl) busCtrl.setSearchQuery(busSearchInput.value);
      });
    }

    // Separate Dedicated Railway View Listeners
    const railBackBtn = document.getElementById('btn-rail-back');
    if (railBackBtn) {
      railBackBtn.addEventListener('click', () => showPanelView('directions-view'));
    }
    document.querySelectorAll('.rail-filter-btn[data-rkind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.rail-filter-btn[data-rkind]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentRailKind = btn.dataset.rkind || 'all';
        renderRailwayDirectoryView();
      });
    });
    const railSearchInput = document.getElementById('input-rail-search');
    if (railSearchInput) {
      railSearchInput.addEventListener('input', renderRailwayDirectoryView);
    }
    const busPinsChk = document.getElementById('chk-bus-map-pins');
    if (busPinsChk) {
      busPinsChk.addEventListener('change', () => {
        if (busCtrl) busCtrl.setMapPinsVisible(busPinsChk.checked);
      });
    }

    document.getElementById('btn-swap-route').addEventListener('click', () => {
      reverseTravelDirection();
    });

    const reverseDirBtn = document.getElementById('btn-reverse-dir');
    if (reverseDirBtn) {
      reverseDirBtn.addEventListener('click', () => {
        reverseTravelDirection();
      });
    }

    const gpsBtn = document.getElementById('btn-use-current-loc');
    if (gpsBtn) {
      gpsBtn.addEventListener('click', () => {
        useCurrentLocationAsOrigin();
      });
    }

    // Autocomplete inside Directions inputs
    const dirAuto = document.getElementById('dir-autocomplete');
    ['dir-origin-input', 'dir-dest-input'].forEach((inputId) => {
      const el = document.getElementById(inputId);
      el.addEventListener('focus', () => {
        activeDirInput = inputId === 'dir-origin-input' ? 'origin' : 'dest';
        const q = el.value || '';
        const local = searchLocal(q);
        const list = activeDirInput === 'origin'
          ? [{ id: '__my-gps__', name: '📍 Use My Current Location (GPS)', subtitle: 'Auto-detect starting point', isGPS: true, coords: [0, 0] }, ...local]
          : local;
        renderSearchDropdown(dirAuto, list, (picked) => {
          dirAuto.classList.add('hidden');
          if (picked.isGPS) {
            useCurrentLocationAsOrigin();
            return;
          }
          el.value = picked.name;
          if (activeDirInput === 'origin') dirOrigin = { name: picked.name, coords: picked.coords };
          else dirDest = { name: picked.name, coords: picked.coords };
          if (dirOrigin && dirDest) calculateAndShowRoute();
        });
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const matches = searchLocal(el.value);
          if (matches.length) {
            const picked = matches[0];
            el.value = picked.name;
            dirAuto.classList.add('hidden');
            if (activeDirInput === 'origin') dirOrigin = { name: picked.name, coords: picked.coords };
            else dirDest = { name: picked.name, coords: picked.coords };
            if (dirOrigin && dirDest) calculateAndShowRoute();
          }
        }
      });
      el.addEventListener('input', async () => {
        activeDirInput = inputId === 'dir-origin-input' ? 'origin' : 'dest';
        const q = el.value;
        const local = searchLocal(q);
        renderSearchDropdown(dirAuto, local, (picked) => {
          el.value = picked.name;
          dirAuto.classList.add('hidden');
          if (activeDirInput === 'origin') dirOrigin = { name: picked.name, coords: picked.coords };
          else dirDest = { name: picked.name, coords: picked.coords };
          if (dirOrigin && dirDest) calculateAndShowRoute();
        });
        if (q.trim().length >= 3 && navigator.onLine && !isOfflineMode) {
          const osm = await searchOSM(q);
          if (osm.length && el.value === q) {
            renderSearchDropdown(dirAuto, [...local.slice(0, 3), ...osm], (picked) => {
              el.value = picked.name;
              dirAuto.classList.add('hidden');
              if (activeDirInput === 'origin') dirOrigin = { name: picked.name, coords: picked.coords };
              else dirDest = { name: picked.name, coords: picked.coords };
              if (dirOrigin && dirDest) calculateAndShowRoute();
            });
          }
        }
      });
    });

    document.getElementById('btn-pick-origin').addEventListener('click', () => {
      mapPickMode = 'origin';
      document.getElementById('btn-pick-origin').classList.add('active');
      document.getElementById('btn-pick-dest').classList.remove('active');
      const toast = document.getElementById('toast-banner');
      toast.textContent = 'Click anywhere on the 3D map to set Starting Point';
      toast.classList.remove('hidden');
    });

    document.getElementById('btn-pick-dest').addEventListener('click', () => {
      mapPickMode = 'dest';
      document.getElementById('btn-pick-dest').classList.add('active');
      document.getElementById('btn-pick-origin').classList.remove('active');
      const toast = document.getElementById('toast-banner');
      toast.textContent = 'Click anywhere on the 3D map to set Destination';
      toast.classList.remove('hidden');
    });

    document.querySelectorAll('.preset-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const fromP = ALL_PLACES.find((p) => p.id === pill.dataset.from) || MYSORE_DATA.PLACES.find((p) => p.id === pill.dataset.from);
        const toP = ALL_PLACES.find((p) => p.id === pill.dataset.to) || MYSORE_DATA.PLACES.find((p) => p.id === pill.dataset.to);
        if (fromP && toP) {
          dirOrigin = { name: fromP.name, coords: fromP.coords };
          dirDest = { name: toP.name, coords: toP.coords };
          document.getElementById('dir-origin-input').value = fromP.name;
          document.getElementById('dir-dest-input').value = toP.name;
          calculateAndShowRoute();
        }
      });
    });

    document.getElementById('btn-start-nav').addEventListener('click', () => {
      if (routeCtrl.isNavActive && routeCtrl.isNavActive()) {
        routeCtrl.toggleNavPlayPause();
      } else {
        routeCtrl.startNavigation();
      }
    });
    const stopNavSideBtn = document.getElementById('btn-stop-nav-side');
    if (stopNavSideBtn) {
      stopNavSideBtn.addEventListener('click', () => routeCtrl.stopNavigation());
    }
    const exitNavSideBtn = document.getElementById('btn-exit-nav-side');
    if (exitNavSideBtn) {
      exitNavSideBtn.addEventListener('click', exitNavigationAndClearRoute);
    }
    const exitNavFloatBtn = document.getElementById('btn-exit-nav-floating');
    if (exitNavFloatBtn) {
      exitNavFloatBtn.addEventListener('click', exitNavigationAndClearRoute);
    }
    const ppNavBtn = document.getElementById('btn-nav-playpause');
    if (ppNavBtn) ppNavBtn.addEventListener('click', () => routeCtrl.toggleNavPlayPause());
    const spdNavBtn = document.getElementById('btn-nav-speed');
    if (spdNavBtn) spdNavBtn.addEventListener('click', () => routeCtrl.cycleNavSpeed());
    const camNavBtn = document.getElementById('btn-nav-cam');
    if (camNavBtn) camNavBtn.addEventListener('click', () => routeCtrl.cycleNavCamera());
    const stopNavBtn = document.getElementById('btn-nav-stop');
    if (stopNavBtn) stopNavBtn.addEventListener('click', exitNavigationAndClearRoute);

    const kmhInput = document.getElementById('input-nav-kmh');
    const applyKmhFromInput = () => {
      if (!kmhInput) return;
      const val = Number(kmhInput.value);
      if (Number.isFinite(val) && val >= 5 && val <= 80) {
        routeCtrl.setTargetSpeedKmh(val);
      }
    };
    if (kmhInput) {
      kmhInput.addEventListener('input', applyKmhFromInput);
      kmhInput.addEventListener('change', () => {
        kmhInput.value = routeCtrl.setTargetSpeedKmh(kmhInput.value);
      });
      kmhInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          kmhInput.value = routeCtrl.setTargetSpeedKmh(kmhInput.value);
          kmhInput.blur();
        }
      });
    }

    const voiceBtn = document.getElementById('btn-nav-voice');
    const voiceChk = document.getElementById('chk-voice-tips');
    const cbChk = document.getElementById('chk-colorblind-palette');

    const syncVoiceUI = (isEnabled) => {
      if (voiceBtn) {
        voiceBtn.textContent = isEnabled ? '🔊 Voice ON' : '🔇 Voice OFF';
        voiceBtn.classList.toggle('active', isEnabled);
      }
      if (voiceChk) {
        voiceChk.checked = isEnabled;
      }
    };

    if (voiceBtn) {
      voiceBtn.addEventListener('click', () => {
        const isEnabled = routeCtrl.toggleVoice();
        syncVoiceUI(isEnabled);
      });
    }

    if (voiceChk) {
      voiceChk.addEventListener('change', () => {
        const isEnabled = routeCtrl.setVoiceEnabled ? routeCtrl.setVoiceEnabled(voiceChk.checked) : voiceChk.checked;
        syncVoiceUI(isEnabled);
      });
    }

    if (cbChk) {
      cbChk.addEventListener('change', () => {
        document.body.classList.toggle('cb-palette', cbChk.checked);
      });
    }

    const askBtn = document.getElementById('btn-nav-ask');
    if (askBtn) {
      askBtn.addEventListener('click', () => {
        openChatbotAndAsk('Next signal status');
      });
    }

    const applyRecommendedNavSpeed = () => {
      const speedTextEl = document.getElementById('v1-advisory-speed');
      const applyBtnEl = document.getElementById('btn-v1-apply-speed');
      const fromBtn = applyBtnEl && applyBtnEl.dataset ? Number(applyBtnEl.dataset.kmh) : NaN;
      const parsed = Number.isFinite(fromBtn) && fromBtn > 0
        ? fromBtn
        : (speedTextEl ? parseInt(speedTextEl.textContent, 10) : NaN);
      if (Number.isFinite(parsed) && parsed > 0) {
        const applied = routeCtrl.setTargetSpeedKmh(parsed);
        if (kmhInput) {
          kmhInput.value = String(applied);
          kmhInput.focus();
        }
      }
    };

    const v1ApplyBtn = document.getElementById('btn-v1-apply-speed');
    if (v1ApplyBtn) {
      v1ApplyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyRecommendedNavSpeed();
      });
    }
    const v1AdvBoxEl = document.getElementById('v1-advisory-box');
    if (v1AdvBoxEl) {
      v1AdvBoxEl.addEventListener('click', applyRecommendedNavSpeed);
    }

    const emergencyDispatchBtn = document.getElementById('btn-emergency-dispatch');
    if (emergencyDispatchBtn) {
      emergencyDispatchBtn.addEventListener('click', () => {
        if (emergencyCtrl) {
          emergencyCtrl.toggle();
        }
      });
    }

    // Citizen-to-Government Hazard Reporting Controls
    const hazardPop = document.getElementById('hazard-popover');
    const hazardToggleBtn = document.getElementById('btn-hazard-toggle');
    const hazardCloseBtn = document.getElementById('btn-hazard-close');
    if (hazardToggleBtn && hazardPop) {
      hazardToggleBtn.addEventListener('click', () => {
        syncHazardSelectedLocationUI();
        hazardPop.classList.toggle('hidden');
      });
    }
    if (hazardCloseBtn && hazardPop) {
      hazardCloseBtn.addEventListener('click', () => hazardPop.classList.add('hidden'));
    }
    const placeReportBtn = document.getElementById('btn-place-report-hazard');
    if (placeReportBtn) {
      placeReportBtn.addEventListener('click', () => {
        if (currentPlace && currentPlace.coords) {
          selectedHazardLoc = { name: currentPlace.name, coords: currentPlace.coords };
          syncHazardSelectedLocationUI();
        }
        if (hazardPop) hazardPop.classList.remove('hidden');
      });
    }
    document.querySelectorAll('.hz-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.hz-type-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        pendingHazardType = btn.dataset.type || 'fallen_tree';
      });
    });
    const reportSelectedBtn = document.getElementById('btn-report-selected');
    if (reportSelectedBtn) {
      reportSelectedBtn.addEventListener('click', () => {
        if (!selectedHazardLoc || !selectedHazardLoc.coords) {
          enterHazardMapPickMode();
          return;
        }
        if (clickPinMarker) {
          clickPinMarker.remove();
          clickPinMarker = null;
        }
        if (hazardCtrl) {
          const res = hazardCtrl.reportHazard(selectedHazardLoc.coords, pendingHazardType);
          showToast(
            res.rerouted
              ? `Govt notified (${res.entry.ticketId}). Road blocked — changing direction!`
              : `Govt notified (${res.entry.ticketId}). "${res.entry.roadName}" marked BLOCKED!`,
            4200
          );
        }
      });
    }
    const reportAheadBtn = document.getElementById('btn-report-ahead');
    if (reportAheadBtn) {
      reportAheadBtn.addEventListener('click', () => {
        const snap = routeCtrl && routeCtrl.getNavSnapshot ? routeCtrl.getNavSnapshot() : null;
        if (!snap || !snap.hasRoute) {
          enterHazardMapPickMode();
          return;
        }
        if (hazardCtrl) {
          const res = hazardCtrl.reportAheadOnRoute(pendingHazardType);
          showToast(
            res.rerouted
              ? `Reported to ${res.entry.department} (${res.entry.ticketId}). Road blocked — changing direction!`
              : `Reported to ${res.entry.department} (${res.entry.ticketId}). Road marked BLOCKED!`,
            4200
          );
        }
      });
    }
    const reportPickBtn = document.getElementById('btn-report-pick');
    if (reportPickBtn) {
      reportPickBtn.addEventListener('click', enterHazardMapPickMode);
    }
    const clearHazardsBtn = document.getElementById('btn-clear-hazards');
    if (clearHazardsBtn) {
      clearHazardsBtn.addEventListener('click', () => {
        if (hazardCtrl) hazardCtrl.clearAll();
        showToast('All reported road blocks cleared.');
      });
    }
    const closeHzAlertBtn = document.getElementById('btn-close-hazard-alert');
    if (closeHzAlertBtn) {
      closeHzAlertBtn.addEventListener('click', () => {
        const b = document.getElementById('hazard-road-alert');
        if (b) b.classList.add('hidden');
      });
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mapPickMode) {
        mapPickMode = null;
        if (map && map.getCanvas) map.getCanvas().style.cursor = '';
        document.getElementById('toast-banner').classList.add('hidden');
        document.getElementById('btn-pick-origin').classList.remove('active');
        document.getElementById('btn-pick-dest').classList.remove('active');
        return;
      }
      if (e.key === 'v' || e.key === 'V') {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        openChatbotAndAsk('Next signal status');
      }
    });

    // Layers & Simulation Dock
    const layersPop = document.getElementById('layers-popover');
    document.getElementById('btn-layers-toggle').addEventListener('click', () => {
      layersPop.classList.toggle('hidden');
    });

    document.querySelectorAll('.style-card').forEach((card) => {
      card.addEventListener('click', () => applyVisualPreset(card.dataset.style));
    });

    document.querySelectorAll('.time-pill').forEach((pill) => {
      pill.addEventListener('click', () => applyAtmosphere(pill.dataset.time));
    });

    document.getElementById('chk-buildings').addEventListener('change', (e) => {
      if (map.getLayer('mysore-3d-buildings')) {
        map.setLayoutProperty('mysore-3d-buildings', 'visibility', e.target.checked ? 'visible' : 'none');
      }
    });

    document.getElementById('chk-terrain').addEventListener('change', (e) => {
      const exag = Number(document.getElementById('slider-terrain').value);
      if (isOfflineMode) {
        if (map.getLayer('offline-hills-3d')) {
          map.setLayoutProperty('offline-hills-3d', 'visibility', e.target.checked ? 'visible' : 'none');
        }
      } else if (e.target.checked) {
        map.setTerrain({ source: 'terrarium-dem', exaggeration: exag });
      } else {
        map.setTerrain(null);
      }
      setTimeout(() => threeBridge && threeBridge.updateAllLandmarkPositions(), 250);
    });

    document.getElementById('slider-terrain').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      document.getElementById('terrain-exag-val').textContent = `${val.toFixed(1)}x`;
      if (document.getElementById('chk-terrain').checked) {
        if (isOfflineMode) {
          if (map.getLayer('offline-hills-3d')) {
            map.setPaintProperty('offline-hills-3d', 'fill-extrusion-height', ['*', ['get', 'h'], val / 1.6]);
          }
        } else {
          map.setTerrain({ source: 'terrarium-dem', exaggeration: val });
        }
        setTimeout(() => threeBridge && threeBridge.updateAllLandmarkPositions(), 120);
      }
    });

    document.getElementById('chk-landmarks').addEventListener('change', (e) => {
      if (threeLayerApi) threeLayerApi.setLandmarksVisible(e.target.checked);
    });

    document.getElementById('chk-simulation').addEventListener('change', (e) => {
      if (simEngine) simEngine.setEnabled(e.target.checked);
    });

    document.getElementById('chk-signals').addEventListener('change', (e) => {
      if (simEngine) simEngine.setSignalsEnabled(e.target.checked);
    });

    document.getElementById('btn-apply-junction-sec').addEventListener('click', () => {
      if (!activeJunctionId || !simEngine) return;
      const inp = document.getElementById('input-junction-all-sec');
      const sec = Math.max(2, Math.min(300, Math.round(Number(inp.value) || 10)));
      inp.value = sec;
      simEngine.setJunctionTimers(activeJunctionId, sec);
      document.querySelectorAll('#signal-junction-rows .signal-sec-input').forEach((el) => {
        el.value = sec;
      });
      refreshSignalControlLive();
    });

    document.getElementById('btn-apply-global-signal-sec').addEventListener('click', () => {
      if (!simEngine) return;
      const inp = document.getElementById('input-global-signal-sec');
      const sec = Math.max(2, Math.min(300, Math.round(Number(inp.value) || 10)));
      inp.value = sec;
      simEngine.setAllSignalsTimer(sec);
      if (activeCategory === 'signal') openDirectory('signal');
      refreshSignalControlLive();
    });

    document.getElementById('chk-taluks').addEventListener('change', (e) => {
      const vis = e.target.checked ? 'visible' : 'none';
      ['mysore-district-outline', 'mysore-taluks-fill', 'mysore-taluks-line'].forEach((id) => {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
      });
    });

    // Bottom-right Map Controls
    const btn3d = document.getElementById('btn-toggle-3d');
    const btnNorth = document.getElementById('btn-reset-north');
    if (btn3d) {
      btn3d.addEventListener('click', () => {
        stopOrbit();
        if (routeCtrl && routeCtrl.isStreetActive && routeCtrl.isStreetActive()) {
          routeCtrl.exitStreetMode();
          return;
        }
        const is3D = map.getPitch() > 20;
        map.easeTo({ pitch: is3D ? 0 : 62, duration: 500 });
        btn3d.textContent = is3D ? '2D' : '3D';
      });
    }
    if (btnNorth) {
      btnNorth.addEventListener('click', () => {
        stopOrbit();
        if (routeCtrl && routeCtrl.resetStreetNorth) {
          routeCtrl.resetStreetNorth();
        } else {
          map.easeTo({ bearing: 0, duration: 500 });
        }
        showToast('🧭 Compass Reset to North', 1600);
      });
    }
    if (map && map.on) {
      map.on('rotate', () => {
        if (btnNorth) {
          const deg = Math.round(map.getBearing() || 0);
          btnNorth.style.transform = `rotate(${-deg}deg)`;
          btnNorth.style.color = Math.abs(deg) > 4 ? '#0085CA' : '';
        }
      });
      map.on('pitch', () => {
        if (btn3d && !(routeCtrl && routeCtrl.isStreetActive && routeCtrl.isStreetActive())) {
          btn3d.textContent = map.getPitch() > 20 ? '3D' : '2D';
        }
      });
    }
    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      map.setZoom(Math.min(20, map.getZoom() + 0.8));
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      map.setZoom(Math.max(9, map.getZoom() - 0.8));
    });

    const navBannerEl = document.getElementById('nav-banner');
    const navMoreBtn = document.getElementById('btn-nav-mobile-more');
    if (navBannerEl && typeof window !== 'undefined' && window.innerWidth <= 768) {
      navBannerEl.classList.add('nav-mobile-compact');
      if (navMoreBtn) navMoreBtn.textContent = '▾ More';
    }
    if (navMoreBtn && navBannerEl) {
      navMoreBtn.addEventListener('click', () => {
        const compact = navBannerEl.classList.toggle('nav-mobile-compact');
        navMoreBtn.textContent = compact ? '▾ More' : '▴ Less';
      });
    }

    initChatbot();
  }

  // === ASK ME CHATBOT (Single-Reply, Zero-Loop Assistant) ===
  let chatbotVoiceReply = true;
  let chatbotBusy = false;
  let chatbotRecognition = null;

  function appendChatMessage(role, text, options = [], embed = null) {
    const box = document.getElementById('chatbot-messages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = `chat-msg ${role}`;
    const txtSpan = document.createElement('div');
    txtSpan.textContent = text;
    div.appendChild(txtSpan);

    if (embed && embed.url) {
      const iframe = document.createElement('iframe');
      iframe.className = 'chat-inline-embed';
      iframe.src = embed.url;
      iframe.height = embed.kind === 'youtube' ? '155' : '152';
      iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
      iframe.loading = 'lazy';
      div.appendChild(iframe);
    }

    if (Array.isArray(options) && options.length) {
      const list = document.createElement('div');
      list.className = 'chat-options-list';
      options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chat-option-pill';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = opt.label || `${idx + 1}. ${opt.place ? opt.place.name : 'Open'}`;
        const rightWrap = document.createElement('span');
        rightWrap.className = 'chat-option-right';
        const distSpan = document.createElement('span');
        distSpan.className = 'chat-option-dist';
        distSpan.textContent = opt.distText || '';
        const navBadge = document.createElement('span');
        navBadge.className = 'chat-option-nav';
        navBadge.textContent = opt.badgeText || (opt.href ? 'Open ↗' : 'Navigate →');
        rightWrap.appendChild(distSpan);
        rightWrap.appendChild(navBadge);
        btn.appendChild(nameSpan);
        btn.appendChild(rightWrap);
        btn.addEventListener('click', () => {
          if (typeof opt.onSelect === 'function') {
            opt.onSelect();
          } else if (opt.href && typeof window !== 'undefined' && window.open) {
            if (opt.musicLink && typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.openMusicExternalTab) {
              PathaMitraCompanion.openMusicExternalTab(opt.href, opt.label);
            } else {
              window.open(opt.href, '_blank', 'noopener,noreferrer');
            }
          } else if (opt.place) {
            openDirections(opt.place);
          }
        });
        list.appendChild(btn);
      });
      div.appendChild(list);
    }

    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  async function triggerStopMusicOnly() {
    if (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.stopAllMusicPlayback) {
      const res = await PathaMitraCompanion.stopAllMusicPlayback();
      if (typeof showToast === 'function') {
        showToast('⏹️ Music Playback Stopped (Traffic Signal Voice stays ON)', 2800);
      }
      return res;
    }
    return null;
  }

  function stopChatVoice() {
    if (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.stopVoiceMakeover) {
      PathaMitraCompanion.stopVoiceMakeover();
    }
    if (routeCtrl && routeCtrl.stopSpeech) {
      routeCtrl.stopSpeech();
    }
  }

  function speakChatOnce(text, langOverride, forceSpeak = false, fallbackEnglishText = '') {
    if ((!chatbotVoiceReply && !forceSpeak) || !text) return;
    const langCode = langOverride || (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.getLanguage ? PathaMitraCompanion.getLanguage() : 'en');
    if (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.speakWithVoiceMakeover) {
      const ok = PathaMitraCompanion.speakWithVoiceMakeover(text, langCode, (cleaned) => {
        if (routeCtrl && routeCtrl.speakOnce) routeCtrl.speakOnce(cleaned);
      }, fallbackEnglishText);
      if (ok) return;
    }
    if (routeCtrl && routeCtrl.speakOnce) {
      routeCtrl.speakOnce(text);
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 0.96;
        u.pitch = 1.04;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function findJunctionMatch(qNorm) {
    if (!simEngine) return null;
    const jMap = simEngine.getJunctionMap ? simEngine.getJunctionMap() : null;
    if (!jMap) return null;
    let best = null;
    let bestLen = 0;
    jMap.forEach((junc) => {
      const clean = normalizeSearchText(junc.junctionName);
      const shortClean = normalizeSearchText(junc.junctionName.split('(')[0]);
      if ((clean && qNorm.includes(clean)) || (shortClean && shortClean.length >= 4 && qNorm.includes(shortClean))) {
        if (clean.length > bestLen) {
          best = junc;
          bestLen = clean.length;
        }
      }
    });
    return best;
  }

  function normalizeChatQuery(str) {
    return normalizeSearchText(str)
      .replace(/\bupcomming\b/g, 'upcoming')
      .replace(/\btravell\b/g, 'travel')
      .replace(/\bneary\b|\bnear\s+by\b/g, 'nearby')
      .replace(/\brestaurents?\b|\bresturant?s?\b|\brestaurants\b/g, 'restaurant')
      .replace(/\bcafes\b/g, 'cafe')
      .replace(/\bhospitals\b/g, 'hospital')
      .replace(/\bclinics\b/g, 'clinic')
      .replace(/\bautomobiles\b|\bauto\s+shops?\b|\bauto\s+repairs?\b/g, 'automobile')
      .replace(/\bgarages\b/g, 'garage')
      .replace(/\bworkshops\b/g, 'workshop')
      .replace(/\bshowrooms\b/g, 'showroom')
      .replace(/\bmalls\b/g, 'mall')
      .replace(/\bhotels\b/g, 'hotel')
      .replace(/\bresorts\b/g, 'resort')
      .replace(/\bshops\b/g, 'shop')
      .replace(/\bstores\b/g, 'store')
      .replace(/\bpharmacies\b|\bmedical\s+shops?\b|\bmedical\s+stores?\b/g, 'pharmacy')
      .replace(/\bbakeries\b/g, 'bakery')
      .replace(/\bsupermarkets\b/g, 'supermarket')
      .replace(/\bbookstores\b|\bbookshops\b|\bbook\s+shops?\b/g, 'bookstore')
      .replace(/\bsingals?\b/g, 'signal')
      .replace(/\bsignals\b/g, 'signal')
      .replace(/\blights\b/g, 'light')
      .replace(/\bdireciton\b/g, 'direction')
      .replace(/\bdestinaton\b/g, 'destination')
      .replace(/\blocaton\b/g, 'location')
      .replace(/\btaluks\b/g, 'taluk')
      .replace(/\bjunctions\b/g, 'junction')
      .replace(/\bcircles\b/g, 'circle');
  }

  const POI_CATEGORY_RULES = [
    { key: 'restaurant', label: 'restaurants & cafes', trigger: /\b(restaurant|cafe|food|eat|dining|lunch|dinner|breakfast|dosa|biryani|pizzeria|tiffin|eatery)\b/, match: (txt) => /\b(restaurant|cafe|dosa|pulao|pizzeria|buffet|tiffin|eatery|dining|food|ice cream)\b/.test(txt) },
    { key: 'automobile', label: 'automobile shops & workshops', trigger: /\b(automobile|car service|car repair|bike service|bike repair|mechanic|garage|workshop|spare parts|spares|tyre|tire|petrol|fuel|diesel|ev charging|car wash)\b/, match: (txt) => /\b(automobile|workshop|garage|car service|bike service|spares|tyre|petrol|fuel|ev charging|car wash|maruti|hyundai|toyota|tata motors|honda|royal enfield)\b/.test(txt) },
    { key: 'hospital', label: 'hospitals & clinics', trigger: /\b(hospital|clinic|doctor|emergency|medical care)\b/, match: (txt) => /\b(hospital|clinic|health center|dental|medical college|narayana|apollo bgs|manipal|jayadeva)\b/.test(txt) && !/\bpharmacy\b/.test(txt) },
    { key: 'pharmacy', label: 'pharmacies & medical shops', trigger: /\b(pharmacy|chemist|medicine|medical)\b/, match: (txt) => /\b(pharmacy|medical store|chemist)\b/.test(txt) },
    { key: 'mall', label: 'shopping malls', trigger: /\b(mall|shopping mall|shopping center|shopping centre)\b/, match: (txt, p) => /\bmall\b/.test(normalizeChatQuery(p.name)) || (/\bmall\b/.test(txt) && !/\b(restaurant|electronics|coffee|cafe)\b/.test(txt)) },
    { key: 'hotel', label: 'hotels & stays', trigger: /\b(hotel|resort|lodge|stay|accommodation|room)\b/, match: (txt, p) => /\b(hotel|resort|suites|palace hotel|radisson|mercure|southern star|sandesh|pai vista)\b/.test(txt) && !/\b(restaurant|dosa|pulao|tiffin|biryani|circle)\b/.test(txt) && p.category !== 'circle' },
    { key: 'supermarket', label: 'supermarkets & grocery stores', trigger: /\b(supermarket|hypermarket|grocery|dmart|mart)\b/, match: (txt) => /\b(supermarket|hypermarket|dmart|grocery|loyal world|more supermarket)\b/.test(txt) },
    { key: 'bookstore', label: 'bookstores & stationery shops', trigger: /\b(bookstore|book|stationery)\b/, match: (txt) => /\b(book|stationery|sapna|geetha)\b/.test(txt) },
    { key: 'electronics', label: 'electronics & gadget shops', trigger: /\b(electronics|gadget|laptop|mobile)\b/, match: (txt) => /\b(electronics|croma|reliance digital|gadget)\b/.test(txt) },
    { key: 'bakery', label: 'bakeries & sweet shops', trigger: /\b(bakery|sweet|cake|snacks|ice cream)\b/, match: (txt) => /\b(bakery|sweet|ice cream|cake|snacks)\b/.test(txt) },
    { key: 'sports', label: 'sports shops', trigger: /\b(sports|decathlon|bicycle|cycle)\b/, match: (txt) => /\b(sports|decathlon|bicycle)\b/.test(txt) },
    { key: 'hardware', label: 'hardware & electrical shops', trigger: /\b(hardware|electrical|plumbing)\b/, match: (txt) => /\b(hardware|electrical|plumbing)\b/.test(txt) },
    { key: 'shop', label: 'shops & stores', trigger: /\b(shop|store|shopping|market|emporium|silk|saree)\b/, match: (txt) => /\b(shop|store|mall|supermarket|pharmacy|bakery|book|electronics|hardware|emporium|silk|market|showroom)\b/.test(txt) }
  ];

  function getChatbotReferencePoint(rawQuery) {
    // Strip trailing punctuation before checking "near <place>"
    const cleaned = (rawQuery || '').replace(/[?!.,]+$/g, '').trim();
    const anchorMatch = cleaned.match(/\b(?:near|around|in|at|close to)\s+([a-z0-9 .'-]{2,40})$/i);
    if (anchorMatch) {
      const anchorPhrase = anchorMatch[1].trim();
      if (!/^(me|my location|current location|here|mysuru|mysore)$/i.test(anchorPhrase)) {
        const hits = searchLocal(anchorPhrase);
        if (hits.length) {
          return { coords: hits[0].coords, label: hits[0].name };
        }
      }
    }
    if (dirOrigin && dirOrigin.coords) {
      return { coords: dirOrigin.coords, label: dirOrigin.name };
    }
    if (map) {
      const c = map.getCenter();
      return { coords: [c.lng, c.lat], label: 'map center' };
    }
    return { coords: MYSORE_DATA.DISTRICT_CENTER, label: 'Mysuru Center' };
  }

  function findNearbyCategoryPlaces(rule, refCoords) {
    const matches = [];
    for (const p of ALL_PLACES) {
      if (p.category === 'road' || p.category === 'signal') continue;
      const txt = normalizeChatQuery(`${p.name} ${p.subtitle || ''} ${p.description || ''}`);
      if (!rule.match(txt, p)) continue;
      const dist = MysoreRouting.haversineMeters(refCoords, p.coords);
      // Skip vague generic "Health Center" label if we're listing hospitals unless very few exist
      const isVague = /^(health center|health centre|garden)$/i.test((p.name || '').trim());
      matches.push({ place: p, dist, isVague });
    }
    matches.sort((a, b) => {
      if (a.isVague !== b.isVague && Math.abs(a.dist - b.dist) < 1200) {
        return a.isVague ? 1 : -1;
      }
      return a.dist - b.dist;
    });
    return matches;
  }

  function buildTravelContextSummary() {
    const snap = routeCtrl ? routeCtrl.getNavSnapshot() : null;
    const originName = dirOrigin ? dirOrigin.name : 'Not set';
    const destName = dirDest ? dirDest.name : 'Not set';
    const modeLabel = dirMode === 'cycling' ? 'Bike' : dirMode === 'walking' ? 'Walk' : 'Car';
    return { snap, originName, destName, modeLabel };
  }

  function cleanChatPlacePhrase(raw) {
    return (raw || '')
      .replace(/[?!.]+.*$/g, '')
      .replace(/\b(?:tell\s+me|give\s+me|show\s+me)\s+(?:the\s+)?(?:bus\s+)?(?:routes?|numbers?|directions?|way|timings?)\b.*$/i, '')
      .replace(/\b(?:using|by|via)\s+(?:public\s+transport(?:\s+vehicles?)?|bus|car|bike|walk|walking|driving|auto)\b/gi, '')
      .replace(/\b(?:from\s+(?:my\s+current\s+location|current\s+location|my\s+location|here|gps))\b/gi, '')
      .replace(/^(?:to|toward|towards|for|at|the|a|an)\s+/i, '')
      .replace(/[?!.,;:]+$/g, '')
      .trim();
  }

  function expandChatPlaceAliases(phrase) {
    return normalizeChatQuery(phrase)
      .replace(/\bgsss?\s+college\b/g, 'gsss institute engineering')
      .replace(/\bgss\b/g, 'gsss')
      .replace(/\bvvce\b/g, 'vidyavardhaka')
      .replace(/\bjce\b/g, 'sjce')
      .replace(/\bksrtc\b/g, 'suburban bus stand')
      .replace(/\bmall\s+of\s+mysuru\b/g, 'mall of mysore')
      .trim();
  }

  async function resolvePlaceCandidate(rawPhrase) {
    const cleaned = cleanChatPlacePhrase(rawPhrase);
    if (!cleaned || cleaned.length < 2) return null;
    const expanded = expandChatPlaceAliases(cleaned);

    let hits = expanded ? searchLocal(expanded) : [];
    if (!hits.length) hits = searchLocal(cleaned);
    if (hits.length) {
      // Prefer landmark/college/circle/heritage/hub over bare road segment when matched
      const preferred = hits.find((p) => p.category !== 'road' && p.category !== 'signal');
      return preferred || hits[0];
    }

    if (typeof MysoreBus !== 'undefined' && Array.isArray(MysoreBus.BUS_STOPS)) {
      const normP = normalizeSearchText(expanded || cleaned);
      const busHit = MysoreBus.BUS_STOPS.find((s) => {
        const sn = normalizeSearchText(`${s.name} ${s.area || ''}`);
        return sn.includes(normP) || normP.split(' ').every((t) => t.length >= 2 && sn.includes(t));
      });
      if (busHit) {
        return {
          id: busHit.id,
          name: busHit.name,
          subtitle: busHit.area || 'Mysuru Bus Stop',
          category: 'poi',
          taluk: 'Mysuru',
          coords: busHit.coords
        };
      }
    }

    if (typeof navigator !== 'undefined' && navigator.onLine && cleaned.length >= 3) {
      try {
        const osmHits = await searchOSM(cleaned);
        if (osmHits.length) return osmHits[0];
      } catch (_) {}
    }
    return null;
  }

  async function ensureChatbotOrigin(forceGps = false) {
    if (forceGps || !dirOrigin || !dirOrigin.coords) {
      await useCurrentLocationAsOrigin({ silent: true, flyTo: false });
    }
    if (!dirOrigin || !dirOrigin.coords) {
      dirOrigin = { name: 'Mysore Palace (Amba Vilas)', coords: [76.6547, 12.3039] };
      const origInput = document.getElementById('dir-origin-input');
      if (origInput) origInput.value = dirOrigin.name;
    }
    return dirOrigin;
  }

  function formatTurnStepsForChat(steps, maxSteps = 5) {
    if (!Array.isArray(steps) || !steps.length) return [];
    const compact = steps.filter((st, idx) => idx === 0 || idx === steps.length - 1 || (st.distance || 0) >= 40);
    const chosen = (compact.length ? compact : steps).slice(0, maxSteps);
    return chosen.map((st, idx) => {
      const distTxt = st.distance >= 25 ? ` (${MysoreRouting.formatDistance(st.distance)})` : '';
      return `${idx + 1}. ${st.icon || '↑'} ${st.instruction}${distTxt}`;
    });
  }

  function isGenericCategoryPhrase(phrase) {
    const pNorm = normalizeChatQuery(cleanChatPlacePhrase(phrase));
    if (!pNorm) return false;
    if (/\b(nearest|nearby|any|closest)\b/.test(pNorm)) return true;
    return POI_CATEGORY_RULES.some((r) => {
      const stripped = pNorm.replace(/\b(a|an|the|good|best)\b/g, '').trim();
      return r.trigger.test(stripped) && stripped.split(' ').length <= 2;
    });
  }

  function parseChatDirectionRequest(q, qNorm) {
    const wantsBus = /\b(bus|bus route|ksrtc)\b/.test(qNorm) && !/\bbusy\b/.test(qNorm);
    const mentionsCurrentLoc = /\b(my location|current location|gps|from here)\b/.test(qNorm);

    // Don't hijack explicit emergency/railway/hazard/signal-count commands unless user explicitly asks for route/directions to a place
    const isDomainCommand = /\b(ambulance|emergency|siren|preempt|railway|rail|train|level crossing|crossing gate|tree|fallen tree|broken tree|pipe|leak|leakage|dam|flood|hazard|report)\b/.test(qNorm)
      || (/\b(how many|count|next|upcoming|red|green|amber|status)\b/.test(qNorm) && /\b(signal|light)\b/.test(qNorm));
    if (isDomainCommand && !/\b(directions?|route|go to|want to go|bus route)\b/.test(qNorm)) {
      return null;
    }

    // 1. Explicit "from <origin> to <dest>"
    const explicitFromTo = q.match(/(?:route|directions?|navigate|travel|go|way|distance|bus(?:\s+route)?)\s+from\s+(.+?)\s+to\s+([^.?!;]+)/i);
    if (explicitFromTo) {
      const fromText = explicitFromTo[1].trim();
      const toText = explicitFromTo[2].trim();
      if (!isGenericCategoryPhrase(toText)) {
        return { originText: fromText, toText, wantsBus, mentionsCurrentLoc };
      }
    }

    // 2. "<A> to <B>" where A isn't "i want / how / need"
    const bareFromTo = q.match(/^(?:directions?|route|bus(?:\s+route)?|way|distance)\s+(.+?)\s+to\s+([^.?!;]+)/i);
    if (bareFromTo && !/\b(want|need|how|tell|give|show|me)\b/i.test(bareFromTo[1])) {
      const toText = bareFromTo[2].trim();
      if (!isGenericCategoryPhrase(toText)) {
        return { originText: bareFromTo[1].trim(), toText, wantsBus, mentionsCurrentLoc };
      }
    }

    // 3. Extract optional trailing "from <origin>"
    const trailingFromMatch = q.match(/\bfrom\s+(my current location|current location|my location|here|[a-z0-9 .'-]{2,40}?)(?:[.?!,;]|$)/i);
    const originFromEnd = trailingFromMatch ? trailingFromMatch[1].trim() : '';

    // 4. Destination patterns: "I want to go [to] X", "tell me direction to X", "bus route to X", "which bus goes to X"
    const destPatterns = [
      /(?:i\s+want\s+to|want\s+to|need\s+to|how\s+(?:do\s+i|can\s+i|to))\s+(?:go|get|reach|travel|head)\s+(?:to\s+)?([^.?!,;]+)/i,
      /(?:which|what)\s+bus(?:\s+route)?\s+(?:goes?|is\s+there|can\s+i\s+take)\s+(?:to|for|toward|towards)\s+([^.?!,;]+)/i,
      /(?:change\s+destination\s+to|set\s+destination\s+to|bus(?:\s+route)?\s+(?:to|for)|directions?\s+(?:to|for)|route\s+(?:to|for)|way\s+to|navigate\s+to|take\s+me\s+to|go\s+to)\s+([^.?!,;]+)/i
    ];
    for (const rx of destPatterns) {
      const m = q.match(rx);
      if (m && m[1]) {
        const cleaned = cleanChatPlacePhrase(m[1]);
        const isModeOnly = /^(?:my current location|current location|my location|here|there|somewhere|using\b.*|public\s+transport.*|bus(?:es)?|bus\s+routes?|bus\s+numbers?)$/i.test(cleaned);
        if (cleaned && !isModeOnly && !isGenericCategoryPhrase(cleaned)) {
          return { originText: originFromEnd, toText: cleaned, wantsBus, mentionsCurrentLoc };
        }
      }
    }

    // 5. Follow-up or open request for directions / bus route / public transport / bus number (even without repeating destination!)
    const asksPublicTransportBus = /\b(bus routes?|bus numbers?|bus nos?|which bus|what bus|public transport|by bus|take a bus|get a bus|bus connections?|bus timings?)\b/.test(qNorm)
      || (wantsBus && !/\b(bus stops?|bus stands?|road end|open bus|show bus|all bus|list bus)\b/.test(qNorm));
    if ((mentionsCurrentLoc && /\b(direction|route|navigate|way|bus|go)\b/.test(qNorm)) || asksPublicTransportBus) {
      return { originText: 'current location', toText: '', wantsBus: wantsBus || asksPublicTransportBus, mentionsCurrentLoc: true, noDestNamed: true };
    }

    return null;
  }

  async function executeChatDirectionRequest(req) {
    const modeLabel = dirMode === 'cycling' ? 'Bike' : dirMode === 'walking' ? 'Walk' : 'Car';
    if (req.originText && !/^(my location|current location|my current location|here|gps|gps location|live location)$/i.test(req.originText)) {
      const origPlace = await resolvePlaceCandidate(req.originText);
      if (!origPlace) {
        return `I could not find starting point "${req.originText}" in Mysuru District.`;
      }
      dirOrigin = { name: origPlace.name, coords: origPlace.coords };
      const origInput = document.getElementById('dir-origin-input');
      if (origInput) origInput.value = dirOrigin.name;
    } else {
      await ensureChatbotOrigin(req.mentionsCurrentLoc && !dirOrigin);
    }

    if (!req.toText) {
      if (dirDest && dirDest.coords) {
        // Calculate directions (and bus plan if requested) from current location to the already-selected destination!
        req.toText = dirDest.name;
      } else {
        const quickIds = ['gsss-ietc', 'mysore-palace', 'chamundi-hill', 'mysuru-railway-stn'];
        const quickPlaces = quickIds
          .map((id) => ALL_PLACES.find((p) => p.id === id))
          .filter(Boolean)
          .slice(0, 4);
        let nearbyBusSummary = '';
        if (req.wantsBus && typeof MysoreBus !== 'undefined' && Array.isArray(MysoreBus.BUS_STOPS)) {
          const nearStops = MysoreBus.BUS_STOPS
            .map((s) => ({ s, d: MysoreRouting.haversineMeters(dirOrigin.coords, s.coords) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, 2)
            .map(({ s, d }) => {
              const tt = MysoreBus.getStopTimetable(s, Date.now());
              const buses = tt.map((x) => `#${x.routeNo} (${x.arrivesAtStr})`).join(', ');
              return `• ${s.name} (${MysoreRouting.formatDistance(d)}): ${buses}`;
            });
          if (nearStops.length) {
            nearbyBusSummary = `\n\n🚌 Nearest bus stops from your location:\n${nearStops.join('\n')}`;
          }
        }
        return {
          text: `📍 Starting from: ${dirOrigin.name}${nearbyBusSummary}\n\nTell me your destination (for example: "Bus route to GSS college" or "Direction to Mysore Palace"), or click a destination below:`,
          speech: `Your starting point is ${dirOrigin.name}. Please tell me your destination.`,
          options: quickPlaces.map((p) => ({
            place: p,
            distText: MysoreRouting.formatDistance(MysoreRouting.haversineMeters(dirOrigin.coords, p.coords)),
            badgeText: req.wantsBus ? '🚌 Bus Route →' : 'Directions →',
            onSelect: async () => {
              await handleChatbotQuery(`${req.wantsBus ? 'Bus route' : 'Direction'} from current location to ${p.name}`);
            }
          }))
        };
      }
    }

    const destPlace = req.toText === (dirDest && dirDest.name)
      ? dirDest
      : await resolvePlaceCandidate(req.toText);

    if (!destPlace) {
      return null; // Allow downstream search/OSM handler to try as fallback
    }

    dirDest = { name: destPlace.name, coords: destPlace.coords };
    const destInput = document.getElementById('dir-dest-input');
    if (destInput) destInput.value = dirDest.name;
    const origInput = document.getElementById('dir-origin-input');
    if (origInput) origInput.value = dirOrigin.name;

    showPanelView('directions-view');
    const route = (await calculateAndShowRoute())
      || (typeof MysoreRouting !== 'undefined' && MysoreRouting.fetchRoute
        ? await MysoreRouting.fetchRoute(dirOrigin.coords, dirDest.coords, dirMode)
        : null);
    const newSnap = routeCtrl ? routeCtrl.getNavSnapshot() : null;

    const distStr = MysoreRouting.formatDistance(route ? route.distance : (newSnap ? newSnap.totalDist : 0));
    const durStr = MysoreRouting.formatDuration(route ? route.duration : (newSnap ? newSnap.remainingSec : 0));
    const sigCount = newSnap ? newSnap.upcomingCount : 0;

    const lines = [
      `📍 From: ${dirOrigin.name}`,
      `🏁 To: ${dirDest.name}`,
      `📏 ${distStr} · ⏱️ ~${durStr} (${modeLabel}) · 🚦 ${sigCount} signal(s) on route`
    ];

    if (newSnap && newSnap.upcomingGates && newSnap.upcomingGates.length) {
      const g = newSnap.upcomingGates[0];
      if (g.gateState) {
        lines.push(
          g.gateState.isClosed
            ? `🚂 Railway Gate: ${g.name} is CLOSED (opens in ${g.gateState.opensInSec}s at ${g.gateState.opensAtStr})`
            : `🚂 Railway Gate: ${g.name} is OPEN (closes at ${g.gateState.closesAtStr})`
        );
      }
    }

    let speechText = `Directions from ${dirOrigin.name} to ${dirDest.name}, ${distStr}, about ${durStr}.`;

    if (req.wantsBus && typeof MysoreBus !== 'undefined' && MysoreBus.planBusTrip) {
      const plan = MysoreBus.planBusTrip(dirOrigin.coords, dirDest.coords);
      if (plan) {
        lines.push('');
        lines.push('🚌 Bus Route Plan:');
        const bKind = plan.boardStop.kind === 'informal' ? 'Road-End Halt' : 'Main Stop';
        const aKind = plan.alightStop ? (plan.alightStop.kind === 'informal' ? 'Road-End Halt' : 'Main Stop') : '';
        if (plan.mode === 'walk') {
          lines.push(`• Short walk (${MysoreRouting.formatDistance(plan.directWalkMeters)}) directly to ${dirDest.name} — no bus needed.`);
          speechText = `${dirDest.name} is only ${MysoreRouting.formatDistance(plan.directWalkMeters)} away from ${dirOrigin.name}, walkable without a bus.`;
        } else if (plan.mode === 'direct') {
          const sched = plan.boardSchedule;
          const timeNote = sched ? ` · next at ${sched.arrivesAtStr} (${sched.etaLabel})` : '';
          lines.push(`1. Walk ${MysoreRouting.formatDistance(plan.boardDistMeters)} to ${plan.boardStop.name} (${bKind}).`);
          lines.push(`2. Board Bus #${plan.routeNo} (${plan.routeName})${timeNote}.`);
          lines.push(`3. Get off at ${plan.alightStop.name} (${aKind}, ${MysoreRouting.formatDistance(plan.alightDistMeters)} to destination).`);
          speechText = `From ${dirOrigin.name}, walk to ${plan.boardStop.name}, board Bus ${plan.routeNo}${sched ? ` arriving ${sched.etaLabel}` : ''}, and get off at ${plan.alightStop.name}.`;
        } else if (plan.mode === 'transfer') {
          const s1 = plan.firstSchedule;
          const s2 = plan.secondSchedule;
          lines.push(`1. Walk ${MysoreRouting.formatDistance(plan.boardDistMeters)} to ${plan.boardStop.name} (${bKind}).`);
          lines.push(`2. Board Bus #${plan.firstRouteNo} toward ${plan.transferStop.name}${s1 ? ` · next at ${s1.arrivesAtStr} (${s1.etaLabel})` : ''}.`);
          lines.push(`3. Transfer at ${plan.transferStop.name} to Bus #${plan.secondRouteNo} (every ${s2 ? s2.headwayMin : 8} min).`);
          lines.push(`4. Get off at ${plan.alightStop.name} (${aKind}, ${MysoreRouting.formatDistance(plan.alightDistMeters)} to destination).`);
          if (plan.directAlt) {
            lines.push(`💡 Direct option: Bus #${plan.directAlt.routeNo} from ${plan.directAlt.boardStop.name} (${MysoreRouting.formatDistance(plan.directAlt.boardDistMeters)} away).`);
          }
          speechText = `Walk to ${plan.boardStop.name}, take Bus ${plan.firstRouteNo} to ${plan.transferStop.name}, change to Bus ${plan.secondRouteNo}, and alight at ${plan.alightStop.name}.`;
        } else {
          const bSched = plan.boardSchedule;
          lines.push(`1. Nearest boarding stop: ${plan.boardStop.name} (${MysoreRouting.formatDistance(plan.boardDistMeters)}${bSched ? `, Bus #${bSched.routeNo} at ${bSched.arrivesAtStr}` : ''}).`);
          if (plan.alightStop) {
            lines.push(`2. Nearest destination stop: ${plan.alightStop.name} (${MysoreRouting.formatDistance(plan.alightDistMeters)} from ${dirDest.name}).`);
          }
        }
      }
    }

    const roadSteps = formatTurnStepsForChat(route ? route.steps : [], req.wantsBus ? 4 : 5);
    if (roadSteps.length) {
      lines.push('');
      lines.push('🧭 Road Directions:');
      roadSteps.forEach((s) => lines.push(s));
    }

    const opts = [
      {
        place: destPlace,
        distText: distStr,
        badgeText: 'Start Drive ▶',
        onSelect: () => {
          if (routeCtrl && routeCtrl.startNavigation) routeCtrl.startNavigation();
        }
      }
    ];
    if (req.wantsBus) {
      opts.push({
        place: destPlace,
        distText: 'All Bus Stops',
        badgeText: 'Bus Column →',
        onSelect: () => showPanelView('bus-view')
      });
    } else if (typeof MysoreBus !== 'undefined') {
      opts.push({
        place: destPlace,
        distText: 'Public Bus No.',
        badgeText: '🚌 Bus Route →',
        onSelect: () => handleChatbotQuery(`Bus route from current location to ${destPlace.name}`)
      });
    }

    return {
      text: lines.join('\n'),
      speech: speechText,
      options: opts
    };
  }

  async function resolveChatbotAnswer(rawQuery) {
    const q = (rawQuery || '').trim();
    const qNorm = normalizeChatQuery(q);
    if (!qNorm) return 'Please type or speak a question about your route, signals, speed, or places in Mysuru.';

    const { snap, originName, destName, modeLabel } = buildTravelContextSummary();

    // 1. Greeting / Conversational Acknowledgments / Help
    if (/^(hi|hello|hey|help|what can you do|menu|commands)\b/.test(qNorm)) {
      const routeNote = snap && snap.hasRoute
        ? ` Active route: ${originName} to ${destName} (${snap.upcomingCount} upcoming signals).`
        : '';
      return `I know your live route, signals, speed, and all Mysuru places.${routeNote} Ask me: "direction to GSS college", "bus route to Palace", "how many upcoming signals", "my travel details", or "change direction".`;
    }
    if (/^(yes|yeah|yep|ok|okay|sure|thanks|thank you|got it|cool|fine|alright)\b/.test(qNorm)) {
      return 'Got it! Ask me about directions from your current location, bus routes, nearby places, or your route and signals.';
    }

    // 2. Voice / Text Actions: Set Current Location as Starting Point (only when NOT asking for a route/direction/bus)
    const dirIntent = parseChatDirectionRequest(q, qNorm);
    if (!dirIntent && /\b(my location|current location|gps location|use gps|live location|start from here)\b/.test(qNorm)) {
      const res = await useCurrentLocationAsOrigin();
      if (res.ok) {
        return `Starting point updated to ${res.label}.${dirDest ? ` Route recalculated to ${dirDest.name}.` : ''}`;
      }
      return res.reason || 'Could not detect your current GPS location.';
    }

    // 3. Voice / Text Actions: Change / Reverse Direction
    if (/\b(reverse direction|change direction|flip direction|swap route|swap direction|opposite direction|turn around|go back)\b/.test(qNorm)) {
      if (!dirOrigin || !dirDest) {
        return 'Please select both a starting point and a destination first so I can reverse the travel direction.';
      }
      await reverseTravelDirection();
      const updated = routeCtrl ? routeCtrl.getNavSnapshot() : null;
      return `Direction reversed! Now traveling from ${dirOrigin.name} to ${dirDest.name} (${updated ? updated.upcomingCount : 0} oncoming travel-direction signals).`;
    }

    // 4. Voice / Text Actions: Start / Pause / Resume / Stop Simulation
    if (/\b(start simulation|start navigation|begin simulation|start drive)\b/.test(qNorm)) {
      if (!snap || !snap.hasRoute) return 'Select a starting point and destination first to start the simulation.';
      routeCtrl.startNavigation();
      return `Simulation started from ${originName} to ${destName} at ${snap.targetKmh} km/h.`;
    }
    if (/\b(pause simulation|pause navigation|pause drive)\b/.test(qNorm)) {
      if (!snap || !snap.navActive) return 'Simulation is not currently running.';
      if (!snap.paused) routeCtrl.toggleNavPlayPause();
      return 'Simulation paused. Say "resume simulation" or click Resume anytime.';
    }
    if (/\b(resume simulation|continue simulation|unpause)\b/.test(qNorm)) {
      if (!snap || !snap.navActive) return 'Simulation is not active. Say "start simulation" to begin.';
      if (snap.paused) routeCtrl.toggleNavPlayPause();
      return 'Simulation resumed.';
    }
    if (/\b(exit navigation|clear route|cancel route|remove route|end navigation)\b/.test(qNorm)) {
      exitNavigationAndClearRoute();
      return 'Navigation exited and active route cleared from the map.';
    }
    if (/\b(stop simulation|exit simulation|end simulation|stop navigation)\b/.test(qNorm)) {
      if (!snap || !snap.navActive) {
        if (snap && snap.hasRoute) {
          exitNavigationAndClearRoute();
          return 'Exited navigation and cleared active route from the map.';
        }
        return 'Simulation is already stopped.';
      }
      routeCtrl.stopNavigation();
      return 'Simulation stopped. Say "exit navigation" to clear the route line.';
    }

    // 5. Directions & Bus Routes from Current Location (or named Origin) to Any Destination
    if (dirIntent) {
      const dirReply = await executeChatDirectionRequest(dirIntent);
      if (dirReply) return dirReply;
    }

    // 5b. PathaMitra Personal AI Companion (Weather, Music, Websites, News, Discoveries, Feelings, Chat)
    if (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.handlePersonalQuery) {
      const compRes = await PathaMitraCompanion.handlePersonalQuery(q, qNorm, {
        getSession: () => (authCtrl && authCtrl.getSession ? authCtrl.getSession() : null),
        askAgain: (txt) => handleChatbotQuery(txt),
        notify: (msg) => showToast(msg, 3000),
        speak: (txt, lang, fallbackEn) => speakChatOnce(txt, lang, true, fallbackEn),
        stopSpeech: () => stopChatVoice(),
        stopMusic: () => triggerStopMusicOnly()
      });
      if (compRes) return compRes;
    }

    const changeOrigMatch = q.match(/^(?:change starting point to|set starting point to|start from)\s+(.+)/i);
    if (changeOrigMatch) {
      const origPlace = await resolvePlaceCandidate(changeOrigMatch[1].trim());
      if (origPlace) {
        dirOrigin = { name: origPlace.name, coords: origPlace.coords };
        document.getElementById('dir-origin-input').value = dirOrigin.name;
        showPanelView('directions-view');
        if (dirDest) await calculateAndShowRoute();
        return `Starting point updated to ${dirOrigin.name}.`;
      }
    }

    // 6. Specific junction signal status if user names a junction
    const namedJunc = findJunctionMatch(qNorm);
    if (namedJunc && /\b(signal|light|green|red|amber|status|timer|cycle|wait)\b/.test(qNorm)) {
      const st = simEngine.getJunctionState(namedJunc.junctionId);
      if (st && st.poles && st.poles.length) {
        const activePole = st.poles.find((p) => p.phase === 'green' || p.phase === 'amber') || st.poles[0];
        return `${st.junctionName.split('(')[0].trim()}: ${activePole.armLabel} is currently ${activePole.phase.toUpperCase()} (${activePole.remainingSec}s left in ${st.totalCycle}s clockwise cycle).`;
      }
    }

    // 7. Full Travel / Trip Context Summary
    if (/\b(travel detail|trip|journey|my route|where am i|current route|starting point|origin|status|summary|progress)\b/.test(qNorm) && !/\bsignal\b/.test(qNorm)) {
      if (!snap || !snap.hasRoute) {
        return `Current starting point: ${originName}. No destination route is active yet. Choose a destination or ask "route from ${originName} to Chamundi Hill".`;
      }
      const stateTxt = snap.navActive
        ? (snap.waitingAtRed ? 'Stopped at red signal' : snap.paused ? 'Paused' : `Moving at ${snap.targetKmh} km/h (${snap.progressPct}% done)`)
        : 'Ready to start simulation';
      const nextSigTxt = snap.nextSignal
        ? ` Next signal: ${snap.nextSignal.junctionName} (${snap.nextSignal.distMeters} m ahead, ${snap.nextSignal.phase.toUpperCase()}).`
        : ' All signals passed.';
      return `Trip (${modeLabel}): ${originName} → ${destName}. Remaining: ${MysoreRouting.formatDistance(snap.remainingDist)} (${MysoreRouting.formatDuration(snap.remainingSec)}). Status: ${stateTxt}. Signals: ${snap.upcomingCount} upcoming, ${snap.passedSignalsCount} passed.${nextSigTxt}`;
    }

    // 7b. Emergency Ambulance & Green Corridor status / control
    if (/\b(ambulance|emergency|preempt|green corridor|siren)\b/.test(qNorm)) {
      if (!emergencyCtrl) {
        return 'Emergency Green Corridor module is initializing. Please try again in a moment.';
      }
      if (/\b(stop|cancel|end|clear)\b/.test(qNorm)) {
        emergencyCtrl.stop();
        return 'Emergency ambulance dispatch stopped and normal signal cycles restored.';
      }
      if (/\b(dispatch|start|send|launch|trigger|activate)\b/.test(qNorm)) {
        const es = emergencyCtrl.start();
        return `Emergency Ambulance dispatched to ${es.hospitalName}! V2I Green Corridor preemption is active across ${es.totalSignals} junctions (ETA ~${es.etaSec}s).`;
      }
      const es = emergencyCtrl.getSnapshot();
      if (!es.active) {
        return 'No ambulance run is active right now. Click "Dispatch Ambulance" or ask me to "dispatch ambulance" to activate the V2I Green Corridor.';
      }
      return `Ambulance heading to ${es.hospitalName} (ETA ${es.etaSec}s · +${es.timeSavedSec}s saved via Green Corridor). ${es.lastRelayText || `${es.preemptedCount}/${es.totalSignals} signals preempted`}.`;
    }

    // 7c. Railway Traffic & Level Crossing Gate Schedule (Close / Open Times)
    if (/\b(railway|rail|train|level crossing|crossing gate|lc gate)\b/.test(qNorm)) {
      if (snap && snap.hasRoute && snap.upcomingGates && snap.upcomingGates.length) {
        const listStr = snap.upcomingGates.map((g, idx) => {
          const st = g.gateState;
          if (!st) return `${idx + 1}) ${g.name} (${g.distMeters} m)`;
          return st.isClosed
            ? `${idx + 1}) ${g.name} (${g.distMeters} m ahead): CLOSED for ${st.trainName}, opens in ${st.opensInSec}s (at ${st.opensAtStr})`
            : `${idx + 1}) ${g.name} (${g.distMeters} m ahead): OPEN now, closes in ${st.closesInSec}s (at ${st.closesAtStr}) and opens at ${st.opensAtStr}`;
        }).join('; ');
        return `Found ${snap.upcomingGates.length} railway crossing(s) on your route from ${originName} to ${destName}: ${listStr}.`;
      }
      if (railCtrl && railCtrl.getLiveSummary) {
        const sum = railCtrl.getLiveSummary();
        const closedNow = sum.gates.filter((g) => g.isClosed);
        const soonest = [...sum.gates].sort((a, b) => a.closesInSec - b.closesInSec).slice(0, 3);
        const gateSummary = (closedNow.length ? closedNow : soonest)
          .map((g) => g.isClosed
            ? `${g.name}: CLOSED (opens in ${g.opensInSec}s at ${g.opensAtStr})`
            : `${g.name}: OPEN (closes in ${g.closesInSec}s at ${g.closesAtStr}, opens ${g.opensAtStr})`)
          .join('; ');
        const trainSummary = sum.trains.map((t) => t.trainName).join(', ');
        return `Live Mysuru Railway Traffic (${trainSummary} running). Crossings: ${gateSummary}.${snap && snap.hasRoute ? ' Your active route has 0 railway gates.' : ' Set a route crossing KRS Rd, Ashokapuram, Kadakola, or Bannimantap to track gate closures along your path.'}`;
      }
      return 'Mysuru District railway lines and crossing gates are active on the 3D map.';
    }

    // 7d. Civic Road Hazards (Fallen Trees, Pipe Burst / Leakage, Monsoon Flooding, Dam Breach)
    if (/\b(tree|fallen tree|broken tree|branch|pipe|leak|leakage|burst|dam|flood|waterlog|rain|monsoon|hazard|blocked road|road block|govt|government)\b/.test(qNorm)) {
      if (!hazardCtrl) {
        return 'Road Hazard & Government Reporting module is initializing.';
      }
      if (/\b(clear|remove|resolve|reset)\b/.test(qNorm)) {
        hazardCtrl.clearAll();
        return 'All reported road blocks have been marked cleared and roads are reopened.';
      }
      if (/\b(report|log|inform|broken|fallen|fell|burst|leak|leakage|breach|flood|overflow)\b/.test(qNorm)) {
        let hType = 'fallen_tree';
        if (/\b(dam|bund)\b/.test(qNorm)) hType = 'dam_break';
        else if (/\b(pipe|leak|leakage|burst)\b/.test(qNorm)) hType = 'pipe_leak';
        else if (/\b(flood|waterlog|rain|monsoon)\b/.test(qNorm)) hType = 'waterlogging';

        // Check if user named a specific place in Mysuru
        const placeMatch = searchLocal(q);
        const namedCoords = (placeMatch && placeMatch.length && /\b(at|near|on|in)\b/.test(qNorm))
          ? placeMatch[0].coords
          : null;
        const res = namedCoords
          ? hazardCtrl.reportHazard(namedCoords, hType)
          : hazardCtrl.reportAheadOnRoute(hType);

        const e = res.entry;
        return `${e.icon} Reported ${e.label} on ${e.roadName} to ${e.department} (Ref: ${e.ticketId}). That road is now marked BLOCKED — do not go on that road.${res.rerouted ? ' Route direction has been automatically changed to an alternate road!' : ''}`;
      }
      const list = hazardCtrl.getHazards();
      if (!list.length) {
        return 'No active fallen trees, pipe leaks, or flood road blocks reported right now. Click "Report Hazard" or tell me "report fallen tree ahead" to alert the government & block a road.';
      }
      const txt = list.map((h, i) => `${i + 1}) ${h.icon} ${h.label} on ${h.roadName} (Ref ${h.ticketId} · BLOCKED)`).join('; ');
      return `${list.length} active road block(s) reported to government: ${txt}. Routes automatically detour around them.`;
    }

    // 7e. Dedicated Bus Stops & Demo Timings
    if (/\b(bus|bus stop|bus stand|ksrtc|timing|arrives)\b/.test(qNorm) && !/\bbusy\b/.test(qNorm)) {
      if (busCtrl && typeof MysoreBus !== 'undefined') {
        showPanelView('bus-view');
        const stops = MysoreBus.BUS_STOPS.slice(0, 4).map((s) => {
          const tt = busCtrl.getStopTimetable(s.id);
          const soon = tt[0];
          const typeLbl = s.kind === 'informal' ? 'Road-End Halt' : 'Main Stop';
          return `${s.name} (${typeLbl}) → #${soon.routeNo} at ${soon.arrivesAtStr} (${soon.etaLabel})`;
        }).join('; ');
        return `Opened the Bus Stops & Timings column! It lists both Main Bus Stands and Road-End/Corner Halts. Live examples: ${stops}.`;
      }
    }

    // 8. Upcoming Signals Count, List, Red/Green filtering, or Next Signal
    if (/\b(how many|count|number of|list|all|which|what|next|upcoming|remaining|passed|signal|traffic light|green|red|amber|countdown)\b/.test(qNorm) && /\b(signal|light|green|red|amber|countdown|upcoming)\b/.test(qNorm)) {
      if (!snap || !snap.hasRoute) {
        return 'No route is active yet. Select a starting point and destination first so I can check your travel-direction traffic signals.';
      }

      if (/\b(how many|count|number of|list|all|which)\b/.test(qNorm) && !/\bnext signal\b/.test(qNorm)) {
        if (!snap.upcomingCount) {
          return `There are 0 upcoming signals left on your route from ${originName} to ${destName} (${snap.passedSignalsCount} passed).`;
        }
        let filtered = snap.upcomingSignals;
        let filterLabel = 'upcoming';
        if (/\bred\b/.test(qNorm) && !/\bgreen\b/.test(qNorm)) {
          filtered = filtered.filter((s) => s.phase === 'red' || s.phase === 'amber');
          filterLabel = 'red';
        } else if (/\bgreen\b/.test(qNorm) && !/\bred\b/.test(qNorm)) {
          filtered = filtered.filter((s) => s.phase === 'green');
          filterLabel = 'green';
        }
        if (!filtered.length) {
          return `None of the ${snap.upcomingCount} upcoming signals on your route are ${filterLabel} right now.`;
        }
        const listText = filtered
          .map((s, idx) => `${idx + 1}) ${s.junctionName} (${s.distMeters}m, ${s.phase === 'green' ? `GREEN ${s.remainingSec}s` : `RED ${s.waitSec}s`})`)
          .join('; ');
        return `You have ${filtered.length} ${filterLabel} signal(s) on your route from ${originName} to ${destName}${snap.passedSignalsCount ? ` (${snap.passedSignalsCount} already passed)` : ''}: ${listText}.`;
      }

      if (!snap.nextSignal) {
        return `All ${snap.totalRouteSignalsCount} traffic signals on your route to ${destName} have been passed!`;
      }
      const ns = snap.nextSignal;
      const phaseTxt = ns.phase === 'green'
        ? `GREEN for ${ns.remainingSec}s`
        : ns.phase === 'amber'
        ? `AMBER (${ns.remainingSec}s)`
        : `RED (turns green in ${ns.waitSec}s)`;
      return `Next signal on your route to ${destName}: ${ns.junctionName} (${ns.distMeters} m ahead) is ${phaseTxt}. ${ns.advisory ? ns.advisory.text : ''} (${snap.upcomingCount} upcoming, ${snap.passedSignalsCount} passed).`;
    }

    // 9. Speed / Advisory / GLOSA
    if (/\b(speed|fast|slow|advisory|glosa|kmh|km\/h|limit)\b/.test(qNorm)) {
      if (!snap || !snap.hasRoute || !snap.nextSignal) {
        const curKmh = snap ? snap.targetKmh : 10;
        return `Current simulation speed is ${curKmh} km/h. Start a route to get live Green-Wave advisory speeds.`;
      }
      const ns = snap.nextSignal;
      return `Your speed is ${snap.targetKmh} km/h on the route to ${destName}. Recommended speed for ${ns.junctionName}: ${ns.advisory.kmh || 20} km/h (${ns.advisory.text}).`;
    }

    // 10. ETA / Distance / Remaining time / Destination
    if (/\b(eta|time|how long|how far|distance|remaining|arrive|destination)\b/.test(qNorm)) {
      if (!snap || !snap.hasRoute) {
        return 'No active route right now. Pick a starting point and destination to calculate distance and ETA.';
      }
      return `Route from ${originName} to ${destName}: ${MysoreRouting.formatDistance(snap.remainingDist)} remaining, ETA ${MysoreRouting.formatDuration(snap.remainingSec)}, with ${snap.upcomingCount} signal(s) ahead.`;
    }

    // 11. Nearby / Category Search: Restaurants, Hospitals, Automobile Shops, Malls, Hotels, Specific Shops
    const wantsRouteToNearby = /\b(route|directions?|navigate|take me|go)\s+to\b/.test(qNorm);
    const matchedRule = POI_CATEGORY_RULES.find((r) => r.trigger.test(qNorm));
    if (matchedRule && !/\bsignal\b/.test(qNorm)) {
      const ref = getChatbotReferencePoint(q);
      const matches = findNearbyCategoryPlaces(matchedRule, ref.coords);
      if (matches.length) {
        const topList = matches.slice(0, 6);
        const best = topList[0].place;
        if (wantsRouteToNearby) {
          openDirections(best);
        }
        const options = topList.map((m) => ({
          place: m.place,
          distText: MysoreRouting.formatDistance(m.dist)
        }));
        const summaryNames = topList
          .slice(0, 3)
          .map((m) => `${m.place.name} (${MysoreRouting.formatDistance(m.dist)})`)
          .join(', ');
        return {
          text: `Found ${topList.length} ${matchedRule.label} near ${ref.label}. Click any option below to navigate:`,
          speech: `Found ${topList.length} ${matchedRule.label} near ${ref.label}. Closest are ${summaryNames}.`,
          options
        };
      }
    }

    // 12. 9 Taluks / District overview
    if (/\b(taluk|district|how many place|all place)\b/.test(qNorm)) {
      return `Mysuru District has 9 Taluks: Mysuru, Nanjangud, Hunsur, Periyapatna, K.R. Nagar, H.D. Kote, T. Narasipura, Sargur, and Saligrama — with ${ALL_PLACES.length} searchable places and 206 live signals mapped.`;
    }

    // 13. Specific Place / Shop Search / Info (+ online fallback if needed, stays inside chat)
    const cleanedPlaceQuery = q
      .replace(/^(?:where\s+is|tell\s+me\s+about|about|show\s+me|show|find|search|locate|nearest|nearby|any|what\s+is|info\s+(?:on|about))\s+/i, '')
      .replace(/\b(?:near\s+me|nearby|around\s+here)\b/gi, '')
      .replace(/[?!.]+$/, '')
      .trim();
    const hits = searchLocal(cleanedPlaceQuery || q);
    if (hits.length) {
      const ref = getChatbotReferencePoint(q);
      const ranked = [...hits].map((p) => ({
        place: p,
        dist: MysoreRouting.haversineMeters(ref.coords, p.coords)
      })).sort((a, b) => a.dist - b.dist);
      const topList = ranked.slice(0, 6);
      const top = topList[0].place;
      if (wantsRouteToNearby) {
        openDirections(top);
      }
      const options = topList.map((m) => ({
        place: m.place,
        distText: MysoreRouting.formatDistance(m.dist)
      }));
      if (topList.length > 1) {
        return {
          text: `Found ${topList.length} matching places near ${ref.label}. Click any option to navigate:`,
          speech: `Found ${topList.length} matches. Closest is ${top.name}, ${MysoreRouting.formatDistance(topList[0].dist)} away.`,
          options
        };
      }
      const distStr = MysoreRouting.formatDistance(topList[0].dist);
      return {
        text: `${top.name} (${distStr} from ${ref.label}) — ${top.subtitle || top.category}. ${top.description || ''}`,
        speech: `${top.name} is ${distStr} from ${ref.label}.`,
        options
      };
    }

    if (navigator.onLine && (cleanedPlaceQuery || q).length >= 3) {
      try {
        const osmHits = await searchOSM(cleanedPlaceQuery || q);
        if (osmHits.length) {
          const ref = getChatbotReferencePoint(q);
          const topList = osmHits
            .map((p) => ({ place: p, dist: MysoreRouting.haversineMeters(ref.coords, p.coords) }))
            .sort((a, b) => a.dist - b.dist)
            .slice(0, 6);
          if (wantsRouteToNearby) {
            openDirections(topList[0].place);
          }
          return {
            text: `Found ${topList.length} places on OpenStreetMap near ${ref.label}. Click any option to navigate:`,
            speech: `Found ${topList.length} places. Closest is ${topList[0].place.name}.`,
            options: topList.map((m) => ({ place: m.place, distText: MysoreRouting.formatDistance(m.dist) }))
          };
        }
      } catch (_) {}
    }

    if (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.buildConversationalFallback) {
      return PathaMitraCompanion.buildConversationalFallback(q, {
        getSession: () => (authCtrl && authCtrl.getSession ? authCtrl.getSession() : null),
        askAgain: (txt) => handleChatbotQuery(txt)
      });
    }

    return `I couldn't find "${q}". You can ask for nearby restaurants, hospitals, automobile shops, malls, hotels, pharmacies, supermarkets, bookstores, or your trip & signals.`;
  }

  async function handleChatbotQuery(rawQuery) {
    const q = (rawQuery || '').trim();
    if (!q || chatbotBusy) return;
    chatbotBusy = true;
    try {
      appendChatMessage('user', q);
      let res = await resolveChatbotAnswer(q);
      if (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.getLanguage && PathaMitraCompanion.getLanguage() !== 'en') {
        res = await PathaMitraCompanion.translateReplyForActiveLanguage(res);
      }
      if (res && typeof res === 'object') {
        appendChatMessage('bot', res.text, res.options || [], res.embed || null);
        speakChatOnce(res.speech || res.text, res.speechLang, false, res.fallbackSpeech || '');
      } else {
        appendChatMessage('bot', res);
        speakChatOnce(res);
      }
    } catch (err) {
      const fallbackMsg = 'Sorry, I ran into an issue checking that. Please try asking again.';
      appendChatMessage('bot', fallbackMsg);
      if (typeof console !== 'undefined' && console.error) console.error('Chatbot error:', err);
    } finally {
      chatbotBusy = false;
    }
  }

  function openChatbotAndAsk(prefillQuery) {
    const panel = document.getElementById('chatbot-panel');
    if (panel) panel.classList.remove('hidden');
    if (prefillQuery) {
      handleChatbotQuery(prefillQuery);
    }
  }

  function initChatbot() {
    const closeBtn = document.getElementById('btn-chatbot-close');
    const muteBtn = document.getElementById('btn-chatbot-mute');
    const langSelect = document.getElementById('chatbot-lang-select');
    const panel = document.getElementById('chatbot-panel');
    const form = document.getElementById('chatbot-form');
    const input = document.getElementById('chatbot-input');
    const micBtn = document.getElementById('btn-chatbot-mic');

    if (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.setLanguage) {
      try {
        const savedLang = localStorage.getItem('pathamitra_chat_lang');
        if (savedLang && PathaMitraCompanion.LANGUAGES && PathaMitraCompanion.LANGUAGES[savedLang]) {
          PathaMitraCompanion.setLanguage(savedLang);
        }
      } catch (_) {}
      PathaMitraCompanion.applyLanguageUI(document);
    }

    if (langSelect) {
      langSelect.addEventListener('change', () => {
        if (typeof PathaMitraCompanion === 'undefined' || !PathaMitraCompanion.setLanguage) return;
        const cfg = PathaMitraCompanion.setLanguage(langSelect.value);
        PathaMitraCompanion.applyLanguageUI(document);
        appendChatMessage('bot', cfg.switchedText, [
          {
            label: cfg.chips ? cfg.chips.news : '🔊 Read News',
            distText: cfg.nativeName,
            badgeText: 'News ▶',
            onSelect: () => handleChatbotQuery("Read today's daily news aloud")
          },
          {
            label: cfg.chips ? cfg.chips.kannada : '🗣️ Kannada Phrase',
            distText: 'Translate',
            badgeText: 'Phrases →',
            onSelect: () => handleChatbotQuery('Translate where is the bus stop to Kannada')
          }
        ]);
        speakChatOnce(cfg.switchedSpeech, cfg.code);
      });
    }

    if (!panel) return;

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        panel.classList.add('hidden');
        stopChatVoice();
      });
    }

    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        chatbotVoiceReply = !chatbotVoiceReply;
        muteBtn.textContent = chatbotVoiceReply ? '🔊' : '🔇';
        muteBtn.title = chatbotVoiceReply
          ? 'Signal & Voice Reply ON (does not affect music)'
          : 'Signal & Voice Reply OFF (does not affect music)';
        if (!chatbotVoiceReply) {
          stopChatVoice();
        }
      });
    }

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        handleChatbotQuery(text);
      });
    }

    document.querySelectorAll('#chatbot-quick-chips .chat-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        handleChatbotQuery(chip.dataset.q || chip.textContent);
      });
    });

    if (micBtn) {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        micBtn.title = 'Voice input unavailable in this browser — type your query';
        micBtn.addEventListener('click', () => {
          appendChatMessage('bot', 'Voice microphone is unavailable in this browser. Please type your question below.');
        });
      } else {
        micBtn.addEventListener('click', () => {
          if (chatbotRecognition) {
            try { chatbotRecognition.stop(); } catch (_) {}
            chatbotRecognition = null;
            micBtn.classList.remove('listening');
            return;
          }
          stopChatVoice();
          const rec = new SpeechRec();
          const activeLangCfg = (typeof PathaMitraCompanion !== 'undefined' && PathaMitraCompanion.LANGUAGES && PathaMitraCompanion.getLanguage)
            ? PathaMitraCompanion.LANGUAGES[PathaMitraCompanion.getLanguage()]
            : null;
          rec.lang = activeLangCfg ? activeLangCfg.bcp47 : 'en-IN';
          rec.continuous = false;
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          let handledResult = false;
          chatbotRecognition = rec;
          micBtn.classList.add('listening');
          const origPlaceholder = input ? input.placeholder : '';
          if (input) input.placeholder = 'Listening... speak your question';

          rec.onresult = (ev) => {
            if (handledResult) return;
            handledResult = true;
            const transcript = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
            try { rec.stop(); } catch (_) {}
            if (transcript.trim()) {
              handleChatbotQuery(transcript.trim());
            }
          };
          rec.onerror = (ev) => {
            micBtn.classList.remove('listening');
            if (input) input.placeholder = origPlaceholder;
            chatbotRecognition = null;
            if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) {
              appendChatMessage('bot', 'Microphone access was blocked. Allow microphone permission in the browser bar to ask by voice.');
            }
          };
          rec.onend = () => {
            micBtn.classList.remove('listening');
            if (input) input.placeholder = origPlaceholder;
            chatbotRecognition = null;
          };
          rec.start();
        });
      }
    }
  }

  function initPathaMitraNavAndAuth() {
    // 1. Pure Logo + PathaMitra Intro -> Login Page -> 3D Website sequence
    const splashEl = document.getElementById('pm-splash-screen');
    const dismissSplash = () => {
      if (!splashEl || splashEl.classList.contains('hidden')) return;
      splashEl.classList.add('pm-splash-fade');
      setTimeout(() => splashEl.classList.add('hidden'), 350);
    };
    if (splashEl) {
      splashEl.addEventListener('click', dismissSplash);
      setTimeout(dismissSplash, 1700);
    }

    const setActiveNavPill = (viewKey) => {
      document.querySelectorAll('.pm-nav-pill[data-view]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === viewKey);
      });
    };

    if (typeof PathaMitraAuth !== 'undefined' && PathaMitraAuth.createAuthController) {
      authCtrl = PathaMitraAuth.createAuthController((sess) => {
        if (sess && typeof showToast === 'function') {
          showToast(`PathaMitra signed in: ${sess.displayLabel}`, 3200);
          setActiveNavPill('map');
          if (map && map.resize) {
            setTimeout(() => map.resize(), 120);
          }
        } else {
          setActiveNavPill('login');
        }
      });
      setActiveNavPill(authCtrl.getSession() ? 'map' : 'login');
    }

    const requireLoginFirst = () => {
      if (authCtrl && !authCtrl.getSession()) {
        authCtrl.openModal();
        showToast('Please Sign In or Create an Account first to continue.', 2800);
        return false;
      }
      return true;
    };

    const brandHome = document.getElementById('pm-brand-home');
    if (brandHome) {
      brandHome.addEventListener('click', () => {
        if (!requireLoginFirst()) return;
        setActiveNavPill('');
        if (authCtrl) authCtrl.closeModal();
        const hzPop = document.getElementById('hazard-popover');
        if (hzPop) hzPop.classList.add('hidden');
        const chatPanel = document.getElementById('chatbot-panel');
        if (chatPanel) chatPanel.classList.add('hidden');
        showPanelView('directions-view');
      });
    }

    const busNavBtn = document.getElementById('pm-nav-bus');
    if (busNavBtn) {
      busNavBtn.addEventListener('click', () => {
        if (!requireLoginFirst()) return;
        setActiveNavPill('bus');
        if (authCtrl) authCtrl.closeModal();
        showPanelView('bus-view');
      });
    }

    const railNavBtn = document.getElementById('pm-nav-railway');
    if (railNavBtn) {
      railNavBtn.addEventListener('click', () => {
        if (!requireLoginFirst()) return;
        setActiveNavPill('railway');
        if (authCtrl) authCtrl.closeModal();
        showPanelView('railway-view');
      });
    }

    const hazardBtn = document.getElementById('pm-nav-hazard');
    if (hazardBtn) {
      hazardBtn.addEventListener('click', () => {
        if (!requireLoginFirst()) return;
        setActiveNavPill('hazard');
        if (authCtrl) authCtrl.closeModal();
        syncHazardSelectedLocationUI();
        const hzPop = document.getElementById('hazard-popover');
        if (hzPop) hzPop.classList.toggle('hidden');
      });
    }

    const chatNavBtn = document.getElementById('pm-nav-chatbot');
    if (chatNavBtn) {
      chatNavBtn.addEventListener('click', () => {
        if (!requireLoginFirst()) return;
        setActiveNavPill('chatbot');
        if (authCtrl) authCtrl.closeModal();
        const chatPanel = document.getElementById('chatbot-panel');
        const chatInput = document.getElementById('chatbot-input');
        if (chatPanel) {
          chatPanel.classList.toggle('hidden');
          if (!chatPanel.classList.contains('hidden') && chatInput) chatInput.focus();
        }
      });
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    initMap();
    bindUI();
    initPathaMitraNavAndAuth();
  });
})();
