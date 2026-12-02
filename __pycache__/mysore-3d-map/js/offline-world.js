/**
 * 100% Offline 3D Base Map Generator for Mysuru District
 * Uses real OpenStreetMap roads (1,761 segments), 110 Mysuru City circles,
 * Kaveri/Kabini rivers, lakes, forests, 3D stepped hills, and extruded 3D city blocks
 * with ZERO external URLs or network dependencies.
 */

window.MysoreOfflineWorld = (() => {
  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function circlePoly(centerLng, centerLat, radiusKmLng, radiusKmLat, steps = 20) {
    const dLng = radiusKmLng / (111.32 * Math.cos((centerLat * Math.PI) / 180));
    const dLat = radiusKmLat / 110.57;
    const ring = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ring.push([
        Number((centerLng + Math.cos(a) * dLng).toFixed(5)),
        Number((centerLat + Math.sin(a) * dLat).toFixed(5))
      ]);
    }
    return [ring];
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

  // Generate dense 3D building blocks across Mysuru neighbourhoods, circles & all 9 taluks
  function buildOfflineBuildings() {
    const rand = mulberry32(20261126);
    const features = [];

    const urbanHubs = [
      { lng: 76.6547, lat: 12.3080, count: 140, spread: 0.022, minH: 10, maxH: 36 }, // Mysuru Core
      { lng: 76.6320, lat: 12.3020, count: 80, spread: 0.018, minH: 8, maxH: 25 },  // Saraswathipuram / Kuvempunagar
      { lng: 76.6220, lat: 12.3280, count: 70, spread: 0.016, minH: 8, maxH: 24 },  // Gokulam / Yadavagiri
      { lng: 76.6050, lat: 12.3560, count: 60, spread: 0.016, minH: 12, maxH: 38 }, // Hebbal / Infosys
      { lng: 76.6820, lat: 12.3040, count: 60, spread: 0.015, minH: 8, maxH: 22 },  // Nazarbad / Siddhartha
      { lng: 76.6120, lat: 12.3320, count: 60, spread: 0.015, minH: 8, maxH: 24 },  // Vijayanagar
      { lng: 76.6480, lat: 12.2800, count: 55, spread: 0.015, minH: 8, maxH: 22 },  // Chamundipuram / JP Nagar / Vidyaranyapuram
      { lng: 76.6780, lat: 12.3320, count: 50, spread: 0.014, minH: 8, maxH: 22 },  // Udayagiri / NR Mohalla / Kalyanagiri
      { lng: 76.6840, lat: 12.1176, count: 48, spread: 0.012, minH: 7, maxH: 20 },  // Nanjangud
      { lng: 76.2928, lat: 12.3036, count: 40, spread: 0.011, minH: 7, maxH: 18 },  // Hunsur
      { lng: 76.0988, lat: 12.3372, count: 32, spread: 0.010, minH: 6, maxH: 16 },  // Periyapatna
      { lng: 76.3900, lat: 12.4600, count: 36, spread: 0.010, minH: 7, maxH: 18 },  // K.R. Nagar
      { lng: 76.3280, lat: 11.9980, count: 28, spread: 0.009, minH: 6, maxH: 15 },  // H.D. Kote
      { lng: 76.9036, lat: 12.2125, count: 36, spread: 0.010, minH: 7, maxH: 18 },  // T. Narasipura
      { lng: 76.3970, lat: 11.9970, count: 24, spread: 0.008, minH: 6, maxH: 14 },  // Sargur
      { lng: 76.2700, lat: 12.5700, count: 24, spread: 0.008, minH: 6, maxH: 14 }   // Saligrama
    ];

    urbanHubs.forEach((hub) => {
      for (let i = 0; i < hub.count; i++) {
        const gx = Math.round(((rand() - 0.5) * 2 * hub.spread) / 0.00065) * 0.00065;
        const gy = Math.round(((rand() - 0.5) * 2 * hub.spread) / 0.00065) * 0.00065;
        const lng = hub.lng + gx;
        const lat = hub.lat + gy;
        const w = 13 + rand() * 22;
        const d = 13 + rand() * 22;
        const h = Math.round(hub.minH + rand() * (hub.maxH - hub.minH));

        features.push({
          type: 'Feature',
          properties: { render_height: h, render_min_height: 0 },
          geometry: { type: 'Polygon', coordinates: rectPoly(lng, lat, w, d) }
        });
      }
    });

    return { type: 'FeatureCollection', features };
  }

  const OFFLINE_RIVERS = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'River Kaveri' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [76.22, 12.52], [76.298, 12.5025], [76.390, 12.460], [76.480, 12.440],
            [76.5761, 12.4261], [76.605, 12.4044], [76.6567, 12.4244], [76.740, 12.390],
            [76.815, 12.320], [76.842, 12.238], [76.9036, 12.2125], [76.970, 12.205],
            [77.030, 12.220], [77.110, 12.240]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'River Kabini (Kapila)' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [76.220, 11.930], [76.280, 11.950], [76.3528, 11.9735], [76.430, 12.010],
            [76.530, 12.060], [76.620, 12.100], [76.6836, 12.1195], [76.770, 12.145],
            [76.845, 12.180], [76.9036, 12.2125]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'River Lakshmana Tirtha' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [76.165, 12.155], [76.238, 12.212], [76.2928, 12.3036],
            [76.345, 12.380], [76.390, 12.460]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Nugu River' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [76.4472, 11.900], [76.4472, 11.9461], [76.475, 12.020], [76.530, 12.060]
          ]
        }
      }
    ]
  };

  const OFFLINE_LAKES = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { name: 'KRS Reservoir' }, geometry: { type: 'Polygon', coordinates: circlePoly(76.535, 12.435, 4.8, 2.6) } },
      { type: 'Feature', properties: { name: 'Kabini Reservoir' }, geometry: { type: 'Polygon', coordinates: circlePoly(76.305, 11.958, 4.6, 2.2) } },
      { type: 'Feature', properties: { name: 'Nugu Reservoir' }, geometry: { type: 'Polygon', coordinates: circlePoly(76.4472, 11.9461, 1.8, 1.4) } },
      { type: 'Feature', properties: { name: 'Karanji Lake' }, geometry: { type: 'Polygon', coordinates: circlePoly(76.6745, 12.3031, 0.45, 0.35) } },
      { type: 'Feature', properties: { name: 'Kukkarahalli Lake' }, geometry: { type: 'Polygon', coordinates: circlePoly(76.6305, 12.3106, 0.48, 0.36) } },
      { type: 'Feature', properties: { name: 'Lingambudhi Lake' }, geometry: { type: 'Polygon', coordinates: circlePoly(76.6095, 12.2682, 0.55, 0.38) } }
    ]
  };

  const OFFLINE_FORESTS = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Nagarahole & Kabini Forest Reserve' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [76.08, 12.22], [76.22, 12.20], [76.26, 11.98], [76.30, 11.82],
            [76.14, 11.86], [76.06, 12.04], [76.08, 12.22]
          ]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Bandipur Southern Forest' },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [76.34, 11.84], [76.68, 11.86], [76.72, 11.66], [76.30, 11.70], [76.34, 11.84]
          ]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Mysuru Zoo & Racecourse Green' },
        geometry: { type: 'Polygon', coordinates: circlePoly(76.666, 12.300, 0.7, 0.55) }
      },
      {
        type: 'Feature',
        properties: { name: 'Manasagangotri Campus Greens' },
        geometry: { type: 'Polygon', coordinates: circlePoly(76.620, 12.312, 0.75, 0.6) }
      }
    ]
  };

  const OFFLINE_HILLS_3D = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { h: 75 }, geometry: { type: 'Polygon', coordinates: circlePoly(76.6706, 12.2725, 2.3, 1.8) } },
      { type: 'Feature', properties: { h: 155 }, geometry: { type: 'Polygon', coordinates: circlePoly(76.6706, 12.2725, 1.5, 1.2) } },
      { type: 'Feature', properties: { h: 245 }, geometry: { type: 'Polygon', coordinates: circlePoly(76.6706, 12.2725, 0.85, 0.7) } },
      { type: 'Feature', properties: { h: 300 }, geometry: { type: 'Polygon', coordinates: circlePoly(76.6706, 12.2725, 0.38, 0.32) } },
      { type: 'Feature', properties: { h: 90 }, geometry: { type: 'Polygon', coordinates: circlePoly(76.0910, 12.4660, 1.9, 1.6) } },
      { type: 'Feature', properties: { h: 190 }, geometry: { type: 'Polygon', coordinates: circlePoly(76.0910, 12.4660, 0.95, 0.85) } }
    ]
  };

  function getOfflineRoads() {
    if (typeof MYSORE_OSM_DATA !== 'undefined' && MYSORE_OSM_DATA.ROADS_GEOJSON) {
      return MYSORE_OSM_DATA.ROADS_GEOJSON;
    }
    const features = [];
    const byId = {};
    MYSORE_DATA.PLACES.forEach((p) => (byId[p.id] = p));
    MYSORE_DATA.OFFLINE_EDGES.forEach(([u, v]) => {
      if (byId[u] && byId[v]) {
        features.push({
          type: 'Feature',
          properties: { k: 'major', n: '' },
          geometry: { type: 'LineString', coordinates: [byId[u].coords, byId[v].coords] }
        });
      }
    });
    return { type: 'FeatureCollection', features };
  }

  const OFFLINE_BUILDINGS = buildOfflineBuildings();

  function buildOfflineStyle(visualKey = 'google') {
    const palettes = {
      google: {
        bg: '#eef2f6',
        forest: '#bbf7d0',
        hill: '#cbd5e1',
        water: '#93c5fd',
        roadMajor: '#fde68a',
        roadSecondary: '#fef3c7',
        roadStreet: '#ffffff',
        building: ['interpolate', ['linear'], ['get', 'render_height'], 0, '#e2e8f0', 20, '#cbd5e1', 40, '#94a3b8']
      },
      pastel: {
        bg: '#f5efe6',
        forest: '#8ccf7e',
        hill: '#d9c7b2',
        water: '#7fd4c6',
        roadMajor: '#e59a7e',
        roadSecondary: '#eda88e',
        roadStreet: '#f6cab8',
        building: ['interpolate', ['linear'], ['get', 'render_height'], 0, '#f3d5c0', 18, '#e2a392', 36, '#c299a9']
      },
      satellite: {
        bg: '#1b2e1f',
        forest: '#14532d',
        hill: '#365314',
        water: '#1e3a8a',
        roadMajor: '#facc15',
        roadSecondary: '#fde047',
        roadStreet: '#e2e8f0',
        building: ['interpolate', ['linear'], ['get', 'render_height'], 0, '#e2e8f0', 25, '#cbd5e1']
      },
      night: {
        bg: '#0f172a',
        forest: '#064e3b',
        hill: '#1e293b',
        water: '#172554',
        roadMajor: '#f59e0b',
        roadSecondary: '#b45309',
        roadStreet: '#334155',
        building: ['interpolate', ['linear'], ['get', 'render_height'], 0, '#1e293b', 20, '#334155', 40, '#475569']
      }
    };

    const p = palettes[visualKey] || palettes.google;

    return {
      version: 8,
      name: 'Mysuru Offline 3D',
      sources: {
        'offline-forests': { type: 'geojson', data: OFFLINE_FORESTS },
        'offline-lakes': { type: 'geojson', data: OFFLINE_LAKES },
        'offline-rivers': { type: 'geojson', data: OFFLINE_RIVERS },
        'offline-hills': { type: 'geojson', data: OFFLINE_HILLS_3D },
        'offline-roads': { type: 'geojson', data: getOfflineRoads() },
        'offline-buildings': { type: 'geojson', data: OFFLINE_BUILDINGS }
      },
      layers: [
        {
          id: 'offline-bg',
          type: 'background',
          paint: { 'background-color': p.bg }
        },
        {
          id: 'offline-forests-fill',
          type: 'fill',
          source: 'offline-forests',
          paint: { 'fill-color': p.forest, 'fill-opacity': 0.8 }
        },
        {
          id: 'offline-hills-3d',
          type: 'fill-extrusion',
          source: 'offline-hills',
          paint: {
            'fill-extrusion-color': p.hill,
            'fill-extrusion-height': ['get', 'h'],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.52
          }
        },
        {
          id: 'offline-lakes-fill',
          type: 'fill',
          source: 'offline-lakes',
          paint: { 'fill-color': p.water, 'fill-opacity': 0.95 }
        },
        {
          id: 'offline-rivers-line',
          type: 'line',
          source: 'offline-rivers',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': p.water,
            'line-width': ['interpolate', ['linear'], ['zoom'], 9, 3, 14, 12, 17, 22]
          }
        },
        {
          id: 'offline-roads-casing',
          type: 'line',
          source: 'offline-roads',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': 'rgba(15,23,42,0.2)',
            'line-width': [
              'interpolate', ['linear'], ['zoom'],
              9, ['match', ['get', 'k'], 'major', 3.5, 'secondary', 2, 0.5],
              14, ['match', ['get', 'k'], 'major', 10, 'secondary', 7.5, 'tertiary', 6, 4.5],
              17, ['match', ['get', 'k'], 'major', 20, 'secondary', 15, 'tertiary', 12, 9]
            ]
          }
        },
        {
          id: 'offline-roads-fill',
          type: 'line',
          source: 'offline-roads',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': [
              'match', ['get', 'k'],
              'major', p.roadMajor,
              'secondary', p.roadSecondary,
              p.roadStreet
            ],
            'line-width': [
              'interpolate', ['linear'], ['zoom'],
              9, ['match', ['get', 'k'], 'major', 2, 'secondary', 1.2, 0.2],
              14, ['match', ['get', 'k'], 'major', 7.5, 'secondary', 5.5, 'tertiary', 4.2, 3],
              17, ['match', ['get', 'k'], 'major', 16, 'secondary', 12, 'tertiary', 9.5, 7]
            ]
          }
        },
        {
          id: 'mysore-3d-buildings',
          type: 'fill-extrusion',
          source: 'offline-buildings',
          paint: {
            'fill-extrusion-color': p.building,
            'fill-extrusion-height': ['get', 'render_height'],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.9
          }
        }
      ]
    };
  }

  return {
    buildOfflineStyle,
    OFFLINE_HILLS_3D,
    OFFLINE_BUILDINGS
  };
})();
