/**
 * Mysuru District A-to-B Routing, Turn-by-Turn 3D Navigation & First-Person Street Drive Mode
 */

window.MysoreRouting = (() => {
  function haversineMeters(a, b) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b[1] - a[1]);
    const dLon = toRad(b[0] - a[0]);
    const lat1 = toRad(a[1]);
    const lat2 = toRad(b[1]);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function computeBearing(a, b) {
    const toRad = (d) => (d * Math.PI) / 180;
    const toDeg = (r) => (r * 180) / Math.PI;
    const dLon = toRad(b[0] - a[0]);
    const lat1 = toRad(a[1]);
    const lat2 = toRad(b[1]);
    const y = Math.sin(dLon) * Math.cos(lat2);
    const x =
      Math.cos(lat1) * Math.sin(lat2) -
      Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  function formatDistance(meters) {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(1)} km`;
  }

  function formatDuration(seconds) {
    const mins = Math.max(1, Math.round(seconds / 60));
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h} hr ${m} min` : `${h} hr`;
  }

  function maneuverIcon(type, modifier) {
    if (type === 'arrive') return '★';
    if (type === 'depart') return '↑';
    if (modifier && modifier.includes('left')) return '↰';
    if (modifier && modifier.includes('right')) return '↱';
    if (type === 'roundabout') return '↻';
    return '↑';
  }

  function formatManeuverText(step) {
    const m = step.maneuver || {};
    const road = step.name ? ` onto ${step.name}` : '';
    if (m.type === 'depart') return `Head ${m.modifier || 'forward'}${road}`;
    if (m.type === 'arrive') return 'Arrive at your destination';
    if (m.type === 'roundabout') return `Enter roundabout${road}`;
    if (m.modifier) {
      const action = m.type === 'turn' ? 'Turn' : 'Keep';
      return `${action} ${m.modifier}${road}`;
    }
    return `Continue${road}`;
  }

  function lerpAngle(fromDeg, toDeg, t) {
    const diff = ((toDeg - fromDeg + 540) % 360) - 180;
    return (fromDeg + diff * t + 360) % 360;
  }

  // Smooth out sharp micro-zigzags / duplicate points on a route polyline
  function cleanAndSmoothRoute(coords) {
    if (!coords || coords.length < 3) return coords;
    // 1. Remove near-duplicate points (< 3 meters apart)
    const dedup = [coords[0]];
    for (let i = 1; i < coords.length - 1; i++) {
      if (haversineMeters(dedup[dedup.length - 1], coords[i]) >= 3) {
        dedup.push(coords[i]);
      }
    }
    dedup.push(coords[coords.length - 1]);
    if (dedup.length < 3) return dedup;

    // 2. Remove sharp spike reversals (>145 deg back-and-forth within 25m)
    const despiked = [dedup[0]];
    for (let i = 1; i < dedup.length - 1; i++) {
      const prev = despiked[despiked.length - 1];
      const curr = dedup[i];
      const next = dedup[i + 1];
      const b1 = computeBearing(prev, curr);
      const b2 = computeBearing(curr, next);
      const turn = Math.abs(((b2 - b1 + 540) % 360) - 180);
      if (turn > 145 && haversineMeters(prev, next) < 40) {
        continue; // skip zig-zag spike
      }
      despiked.push(curr);
    }
    despiked.push(dedup[dedup.length - 1]);
    return despiked;
  }

  // Active reported road hazards (fallen trees, pipe bursts, rain floods, dam breaks)
  let blockedHazardsList = [];

  function setBlockedHazards(hazards) {
    blockedHazardsList = Array.isArray(hazards) ? hazards.slice() : [];
  }

  function getBlockedHazards() {
    return blockedHazardsList;
  }

  function projectPointOnSeg(pt, a, b) {
    const ax = a[0]; const ay = a[1];
    const bx = b[0]; const by = b[1];
    const dx = bx - ax; const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, ((pt[0] - ax) * dx + (pt[1] - ay) * dy) / lenSq));
    }
    const proj = [ax + t * dx, ay + t * dy];
    return { t, proj, dist: haversineMeters(pt, proj) };
  }

  function pointToSegDistMeters(pt, a, b) {
    return projectPointOnSeg(pt, a, b).dist;
  }

  function getHazardBlockRadius(h) {
    return Math.max(38, (h && h.radiusMeters) || 48);
  }

  function findHazardsOnRoute(coords, hazards = blockedHazardsList) {
    if (!coords || coords.length < 2 || !hazards || !hazards.length) return [];
    const hits = [];
    for (const h of hazards) {
      const r = getHazardBlockRadius(h);
      let minD = Infinity;
      for (let i = 0; i < coords.length - 1; i++) {
        const d = pointToSegDistMeters(h.coords, coords[i], coords[i + 1]);
        if (d < minD) minD = d;
      }
      if (minD <= r) {
        hits.push(h);
      }
    }
    return hits;
  }

  // Lazy-built Offline OSM Street + Highway Graph (T-junction & X-crossing repaired)
  let osmGraphCache = null;

  function segIntersect2D(a, b, c, d) {
    const x1 = a[0], y1 = a[1], x2 = b[0], y2 = b[1];
    const x3 = c[0], y3 = c[1], x4 = d[0], y4 = d[1];
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-12) return null;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const u = ((x1 - x3) * (y1 - y2) - (y1 - y3) * (x1 - x2)) / denom;
    if (t > 0.001 && t < 0.999 && u > 0.001 && u < 0.999) {
      return { t, u, pt: [x1 + t * (x2 - x1), y1 + t * (y2 - y1)] };
    }
    return null;
  }

  function getOsmRoadGraph() {
    if (osmGraphCache) return osmGraphCache;
    if (typeof MYSORE_OSM_DATA === 'undefined' || !MYSORE_OSM_DATA.ROADS_GEOJSON) return null;

    const M_PER_LNG = 108764;
    const M_PER_LAT = 110570;
    const approxDistM = (a, b) => Math.hypot((b[0] - a[0]) * M_PER_LNG, (b[1] - a[1]) * M_PER_LAT);
    const segs = [];
    const features = MYSORE_OSM_DATA.ROADS_GEOJSON.features;

    features.forEach((f, fIdx) => {
      const c = f.geometry.coordinates;
      const name = (f.properties && f.properties.n) || 'Mysuru Road';
      for (let i = 0; i < c.length - 1; i++) {
        if (approxDistM(c[i], c[i + 1]) < 0.3) continue;
        segs.push({ fIdx, name, a: c[i], b: c[i + 1], splits: [] });
      }
    });

    const CELL = 0.001;
    const segGrid = new Map();
    const indexBox = (gridMap, itemIdx, a, b) => {
      const minX = Math.floor(Math.min(a[0], b[0]) / CELL);
      const maxX = Math.floor(Math.max(a[0], b[0]) / CELL);
      const minY = Math.floor(Math.min(a[1], b[1]) / CELL);
      const maxY = Math.floor(Math.max(a[1], b[1]) / CELL);
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gy = minY; gy <= maxY; gy++) {
          const k = `${gx}_${gy}`;
          if (!gridMap.has(k)) gridMap.set(k, []);
          gridMap.get(k).push(itemIdx);
        }
      }
    };
    segs.forEach((s, idx) => indexBox(segGrid, idx, s.a, s.b));

    const queryGrid = (gridMap, pt, padDeg) => {
      const minX = Math.floor((pt[0] - padDeg) / CELL);
      const maxX = Math.floor((pt[0] + padDeg) / CELL);
      const minY = Math.floor((pt[1] - padDeg) / CELL);
      const maxY = Math.floor((pt[1] + padDeg) / CELL);
      const out = new Set();
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gy = minY; gy <= maxY; gy++) {
          const arr = gridMap.get(`${gx}_${gy}`);
          if (arr) for (const idx of arr) out.add(idx);
        }
      }
      return out;
    };

    // 1. Split 2D X-crossings between distinct road polylines
    for (let i = 0; i < segs.length; i++) {
      const s1 = segs[i];
      const minX = Math.floor(Math.min(s1.a[0], s1.b[0]) / CELL);
      const maxX = Math.floor(Math.max(s1.a[0], s1.b[0]) / CELL);
      const minY = Math.floor(Math.min(s1.a[1], s1.b[1]) / CELL);
      const maxY = Math.floor(Math.max(s1.a[1], s1.b[1]) / CELL);
      const cand = new Set();
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gy = minY; gy <= maxY; gy++) {
          const arr = segGrid.get(`${gx}_${gy}`);
          if (arr) for (const j of arr) if (j > i) cand.add(j);
        }
      }
      for (const j of cand) {
        const s2 = segs[j];
        if (s1.fIdx === s2.fIdx) continue;
        const hit = segIntersect2D(s1.a, s1.b, s2.a, s2.b);
        if (hit) {
          s1.splits.push({ t: hit.t, pt: hit.pt });
          s2.splits.push({ t: hit.u, pt: hit.pt });
        }
      }
    }

    // 2. Snap feature endpoints (T-junctions & small digitizing gaps <= 25m) to nearby segments
    const bridges = [];
    features.forEach((f, fIdx) => {
      const c = f.geometry.coordinates;
      if (c.length < 2) return;
      const roadName = (f.properties && f.properties.n) || 'Mysuru Road';
      for (const endPt of [c[0], c[c.length - 1]]) {
        const cand = queryGrid(segGrid, endPt, 0.00032);
        let bestD = 25;
        let bestSeg = -1;
        let bestT = 0;
        let bestProj = null;
        for (const sIdx of cand) {
          const s = segs[sIdx];
          if (s.fIdx === fIdx) continue;
          const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
          const l2 = dx * dx + dy * dy;
          const t = l2 > 0 ? Math.max(0, Math.min(1, ((endPt[0] - s.a[0]) * dx + (endPt[1] - s.a[1]) * dy) / l2)) : 0;
          const proj = [s.a[0] + t * dx, s.a[1] + t * dy];
          const d = approxDistM(endPt, proj);
          if (d < bestD) {
            bestD = d;
            bestSeg = sIdx;
            bestT = t;
            bestProj = proj;
          }
        }
        if (bestSeg >= 0) {
          const s = segs[bestSeg];
          let snapPt = bestProj;
          if (approxDistM(bestProj, s.a) < 1.5) snapPt = s.a;
          else if (approxDistM(bestProj, s.b) < 1.5) snapPt = s.b;
          else s.splits.push({ t: bestT, pt: bestProj });
          if (approxDistM(endPt, snapPt) > 0.3) {
            bridges.push({ a: endPt, b: snapPt, name: roadName || s.name });
          }
        }
      }
    });

    const nodes = new Map();
    const adj = new Map();
    const edgeList = [];
    const edgeSeen = new Set();
    const snap = (lng, lat) => `${Math.round(lng * 100000)}_${Math.round(lat * 100000)}`;

    const addEdge = (p1, p2, name) => {
      const k1 = snap(p1[0], p1[1]);
      const k2 = snap(p2[0], p2[1]);
      if (k1 === k2) return;
      const pairKey = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
      if (edgeSeen.has(pairKey)) return;
      edgeSeen.add(pairKey);
      if (!nodes.has(k1)) { nodes.set(k1, p1); adj.set(k1, []); }
      if (!nodes.has(k2)) { nodes.set(k2, p2); adj.set(k2, []); }
      const w = haversineMeters(p1, p2);
      adj.get(k1).push({ to: k2, w, name });
      adj.get(k2).push({ to: k1, w, name });
      edgeList.push({ k1, k2, p1: nodes.get(k1), p2: nodes.get(k2), name });
    };

    for (const s of segs) {
      if (!s.splits.length) {
        addEdge(s.a, s.b, s.name);
      } else {
        s.splits.sort((x, y) => x.t - y.t);
        let prev = s.a;
        for (const sp of s.splits) {
          addEdge(prev, sp.pt, s.name);
          prev = sp.pt;
        }
        addEdge(prev, s.b, s.name);
      }
    }
    for (const br of bridges) {
      addEdge(br.a, br.b, br.name);
    }

    const edgeGrid = new Map();
    edgeList.forEach((e, idx) => indexBox(edgeGrid, idx, e.p1, e.p2));

    osmGraphCache = { nodes, adj, allKeys: Array.from(nodes.keys()), edgeList, edgeGrid, cellSize: CELL };
    return osmGraphCache;
  }

  function aStarOsmRoute(originCoords, destCoords, mode, hazards = blockedHazardsList) {
    const g = getOsmRoadGraph();
    if (!g || g.allKeys.length === 0) return null;

    const activeHazards = Array.isArray(hazards) ? hazards : [];
    const getSegHazardPenalty = (p1, p2) => {
      if (!activeHazards.length || !p1 || !p2) return 0;
      const mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      // Do not trap vehicle if exact destination is inside the hazard
      if (haversineMeters(mid, destCoords) < 30) return 0;
      for (const h of activeHazards) {
        const rad = getHazardBlockRadius(h);
        if (haversineMeters(mid, h.coords) <= rad || pointToSegDistMeters(h.coords, p1, p2) <= rad) {
          return 250000; // Effectively blocks road unless zero alternate streets exist
        }
      }
      return 0;
    };

    const getEdgeHazardPenalty = (k1, k2) => {
      if (!activeHazards.length) return 0;
      return getSegHazardPenalty(g.nodes.get(k1), g.nodes.get(k2));
    };

    // Snap target point directly to nearby road segments using edgeGrid (never cuts through buildings!)
    const findNearestEdges = (target, count = 1, maxMeters = 4000, preferUnblocked = false) => {
      const scored = [];
      const padSteps = [0.0025, 0.008, 0.036];
      const seenIdx = new Set();
      for (const padDeg of padSteps) {
        const minX = Math.floor((target[0] - padDeg) / g.cellSize);
        const maxX = Math.floor((target[0] + padDeg) / g.cellSize);
        const minY = Math.floor((target[1] - padDeg) / g.cellSize);
        const maxY = Math.floor((target[1] + padDeg) / g.cellSize);
        for (let gx = minX; gx <= maxX; gx++) {
          for (let gy = minY; gy <= maxY; gy++) {
            const arr = g.edgeGrid.get(`${gx}_${gy}`);
            if (!arr) continue;
            for (const eIdx of arr) {
              if (seenIdx.has(eIdx)) continue;
              seenIdx.add(eIdx);
              const e = g.edgeList[eIdx];
              const res = projectPointOnSeg(target, e.p1, e.p2);
              if (res.dist > maxMeters) continue;
              const pen = preferUnblocked ? getSegHazardPenalty(e.p1, e.p2) : 0;
              scored.push({
                eIdx,
                k1: e.k1,
                k2: e.k2,
                p1: e.p1,
                p2: e.p2,
                name: e.name,
                proj: res.proj,
                meters: res.dist,
                score: res.dist + pen
              });
            }
          }
        }
        if (scored.length >= count) break;
      }
      scored.sort((a, b) => a.score - b.score);
      return scored.slice(0, count);
    };

    const startCandidates = findNearestEdges(originCoords, activeHazards.length ? 8 : 1, 4000, activeHazards.length > 0);
    const eEdge = findNearestEdges(destCoords, 1, 4000, false)[0];
    if (!startCandidates.length || !eEdge) return null;

    const runAStar = (startEdges) => {
      const START_KEY = '__START__';
      const END_KEY = '__END__';
      const endCoord = eEdge.proj;
      const gScore = new Map();
      const cameFrom = new Map();
      const cameRoad = new Map();
      const closed = new Set();
      const heap = [];

      const pushHeap = (item) => {
        heap.push(item);
        let i = heap.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p].f <= heap[i].f) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      };
      const popHeap = () => {
        const top = heap[0];
        const last = heap.pop();
        if (heap.length > 0) {
          heap[0] = last;
          let i = 0;
          while (true) {
            let l = i * 2 + 1, r = l + 1, min = i;
            if (l < heap.length && heap[l].f < heap[min].f) min = l;
            if (r < heap.length && heap[r].f < heap[min].f) min = r;
            if (min === i) break;
            [heap[i], heap[min]] = [heap[min], heap[i]];
            i = min;
          }
        }
        return top;
      };

      // Seed from chosen start edge(s)
      startEdges.forEach((se, sIdx) => {
        const snapCost = startEdges.length > 1 ? se.meters : 0;
        const projKey = `__START_PROJ_${sIdx}__`;
        gScore.set(projKey, snapCost);
        cameFrom.set(projKey, START_KEY);
        cameRoad.set(projKey, se.name);
        pushHeap({ k: projKey, pos: se.proj, se, f: snapCost + haversineMeters(se.proj, endCoord) });
      });

      const nodePosMap = new Map();
      startEdges.forEach((se, sIdx) => nodePosMap.set(`__START_PROJ_${sIdx}__`, se.proj));
      nodePosMap.set(END_KEY, endCoord);

      let found = false;
      let ops = 0;
      while (heap.length > 0 && ops < 120000) {
        const cur = popHeap();
        if (cur.k === END_KEY) { found = true; break; }
        if (closed.has(cur.k)) continue;
        closed.add(cur.k);
        ops++;

        const curG = gScore.get(cur.k);
        let neighbors;
        if (cur.se) {
          const se = cur.se;
          neighbors = [
            { to: se.k1, w: haversineMeters(se.proj, se.p1) + getSegHazardPenalty(se.proj, se.p1), name: se.name },
            { to: se.k2, w: haversineMeters(se.proj, se.p2) + getSegHazardPenalty(se.proj, se.p2), name: se.name }
          ];
          if ((se.k1 === eEdge.k1 && se.k2 === eEdge.k2) || (se.k1 === eEdge.k2 && se.k2 === eEdge.k1)) {
            neighbors.push({
              to: END_KEY,
              w: haversineMeters(se.proj, endCoord) + getSegHazardPenalty(se.proj, endCoord),
              name: se.name
            });
          }
        } else {
          const pCur = g.nodes.get(cur.k);
          neighbors = g.adj.get(cur.k).map((edge) => ({
            to: edge.to,
            w: edge.w + getEdgeHazardPenalty(cur.k, edge.to),
            name: edge.name
          }));
          if (cur.k === eEdge.k1 || cur.k === eEdge.k2) {
            neighbors.push({
              to: END_KEY,
              w: haversineMeters(pCur, endCoord) + getSegHazardPenalty(pCur, endCoord),
              name: eEdge.name
            });
          }
        }

        for (const edge of neighbors) {
          if (closed.has(edge.to)) continue;
          const ng = curG + edge.w;
          if (ng < (gScore.get(edge.to) ?? Infinity)) {
            gScore.set(edge.to, ng);
            cameFrom.set(edge.to, cur.k);
            cameRoad.set(edge.to, edge.name);
            const nextPos = nodePosMap.get(edge.to) || g.nodes.get(edge.to);
            pushHeap({ k: edge.to, f: ng + haversineMeters(nextPos, endCoord) });
          }
        }
      }

      if (!found) return null;
      return { totalCost: gScore.get(END_KEY), cameFrom, cameRoad, nodePosMap };
    };

    // Pass 1: Strict snap to nearest unblocked street next to origin
    let bestRun = runAStar([startCandidates[0]]);
    // Pass 2: Only if nearest street is trapped in a blocked cul-de-sac / micro-island, try alternate exits within 650m
    if ((!bestRun || bestRun.totalCost >= 250000) && startCandidates.length > 1) {
      const altStarts = startCandidates.filter((sc) => sc.meters <= 650 && sc.score < 250000);
      if (altStarts.length > 0) {
        const altRun = runAStar(altStarts);
        if (altRun && (!bestRun || altRun.totalCost < bestRun.totalCost)) {
          bestRun = altRun;
        }
      }
    }
    if (!bestRun) return null;

    const rawPts = [];
    const rawNames = [];
    let u = '__END__';
    while (u && u !== '__START__') {
      const pos = bestRun.nodePosMap.get(u) || g.nodes.get(u);
      if (pos) {
        rawPts.unshift(pos);
        rawNames.unshift(bestRun.cameRoad.get(u) || 'Mysuru Road');
      }
      u = bestRun.cameFrom.get(u);
    }

    const coords = [originCoords];
    const roadNames = [rawNames[0] || 'Mysuru Road'];
    for (let i = 0; i < rawPts.length; i++) {
      if (haversineMeters(coords[coords.length - 1], rawPts[i]) >= 1.5) {
        coords.push(rawPts[i]);
        roadNames.push(rawNames[i] || roadNames[roadNames.length - 1]);
      }
    }
    if (haversineMeters(coords[coords.length - 1], destCoords) >= 1.5) {
      coords.push(destCoords);
      roadNames.push(roadNames[roadNames.length - 1] || 'Mysuru Road');
    }

    let totalDist = 0;
    const steps = [];
    let curRoad = null;
    let accDist = 0;
    let stepStart = coords[0];

    for (let i = 0; i < coords.length - 1; i++) {
      const segD = haversineMeters(coords[i], coords[i + 1]);
      totalDist += segD;
      const rName = i < roadNames.length ? roadNames[i] : curRoad;
      if (curRoad === null) {
        curRoad = rName;
        accDist = segD;
        stepStart = coords[i];
      } else if (rName === curRoad) {
        accDist += segD;
      } else {
        steps.push({
          instruction: `Turn onto ${curRoad}`,
          icon: '↑',
          distance: accDist,
          coords: stepStart
        });
        curRoad = rName;
        accDist = segD;
        stepStart = coords[i];
      }
    }
    if (curRoad) {
      steps.push({ instruction: `Continue on ${curRoad}`, icon: '↑', distance: accDist, coords: stepStart });
    }
    steps.push({ instruction: 'Arrive at destination', icon: '★', distance: 0, coords: destCoords });

    const speedMps = mode === 'walking' ? 1.4 : mode === 'cycling' ? 7.5 : 11.5;
    return {
      coords,
      distance: totalDist,
      duration: totalDist / speedMps,
      steps,
      source: 'Offline OSM Street Network'
    };
  }

  // Offline A* fallback over Mysore OSM Streets + District Place Graph
  function computeOfflineRoute(originCoords, destCoords, mode, hazards = blockedHazardsList) {
    const osmRes = aStarOsmRoute(originCoords, destCoords, mode, hazards);
    if (osmRes) {
      if (hazards && hazards.length) {
        osmRes.detour = true;
      }
      return osmRes;
    }

    const places = MYSORE_DATA.PLACES;
    const byId = {};
    const adj = {};
    places.forEach((p) => {
      byId[p.id] = p;
      adj[p.id] = [];
    });
    MYSORE_DATA.OFFLINE_EDGES.forEach(([u, v]) => {
      if (byId[u] && byId[v]) {
        const w = haversineMeters(byId[u].coords, byId[v].coords);
        adj[u].push({ id: v, w });
        adj[v].push({ id: u, w });
      }
    });

    function nearestNode(coords) {
      let best = places[0];
      let bestD = Infinity;
      places.forEach((p) => {
        if (!adj[p.id] || adj[p.id].length === 0) return;
        const d = haversineMeters(coords, p.coords);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      });
      return best.id;
    }

    const startId = nearestNode(originCoords);
    const endId = nearestNode(destCoords);

    // Dijkstra
    const dist = {};
    const prev = {};
    const visited = new Set();
    places.forEach((p) => (dist[p.id] = Infinity));
    dist[startId] = 0;

    while (true) {
      let curr = null;
      let minD = Infinity;
      for (const p of places) {
        if (!visited.has(p.id) && dist[p.id] < minD) {
          minD = dist[p.id];
          curr = p.id;
        }
      }
      if (!curr || curr === endId) break;
      visited.add(curr);
      for (const edge of adj[curr]) {
        const alt = dist[curr] + edge.w;
        if (alt < dist[edge.id]) {
          dist[edge.id] = alt;
          prev[edge.id] = curr;
        }
      }
    }

    const nodePath = [];
    let u = endId;
    while (u) {
      nodePath.unshift(byId[u]);
      u = prev[u];
    }

    const coords = [originCoords, ...nodePath.map((p) => p.coords), destCoords];
    let totalDist = 0;
    const steps = [];
    for (let i = 0; i < coords.length - 1; i++) {
      const segD = haversineMeters(coords[i], coords[i + 1]);
      totalDist += segD;
      const targetName = i < nodePath.length ? nodePath[i].name : 'Destination';
      steps.push({
        instruction: i === coords.length - 2 ? 'Arrive at destination' : `Proceed via ${targetName}`,
        icon: i === coords.length - 2 ? '★' : '↑',
        distance: segD,
        coords: coords[i]
      });
    }

    const speedMps = mode === 'walking' ? 1.4 : mode === 'cycling' ? 7.5 : 8.3;
    // Add realistic delay for traffic signals along route (~25s average wait per signal)
    const signalCount = Math.max(0, Math.floor(totalDist / 450)); // Approx 1 signal per 450m in city
    const signalDelay = signalCount * 25; // ~25s average wait at each red light
    return {
      coords,
      distance: totalDist,
      duration: (totalDist / speedMps) + signalDelay,
      steps,
      source: 'Offline District Graph'
    };
  }

  async function fetchRoute(originCoords, destCoords, mode = 'driving') {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return computeOfflineRoute(originCoords, destCoords, mode);
    }
    const url = `https://router.project-osrm.org/route/v1/driving/${originCoords[0]},${originCoords[1]};${destCoords[0]},${destCoords[1]}?overview=full&geometries=geojson&steps=true`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('OSRM failed');
      const data = await res.json();
      if (!data.routes || !data.routes.length) throw new Error('No routes');

      const r = data.routes[0];
      const coords = r.geometry.coordinates;
      const steps = [];
      (r.legs || []).forEach((leg) => {
        (leg.steps || []).forEach((st) => {
          steps.push({
            instruction: formatManeuverText(st),
            icon: maneuverIcon(st.maneuver?.type, st.maneuver?.modifier),
            distance: st.distance || 0,
            coords: st.maneuver?.location || coords[0]
          });
        });
      });

      let duration = r.duration;
      if (mode === 'cycling') duration = r.distance / 8.0;
      if (mode === 'walking') duration = r.distance / 1.45;

      const onlineRoute = {
        coords,
        distance: r.distance,
        duration,
        steps,
        source: 'Real OSM Roads (OSRM)'
      };
      if (blockedHazardsList.length && findHazardsOnRoute(coords, blockedHazardsList).length > 0) {
        const detour = computeOfflineRoute(originCoords, destCoords, mode, blockedHazardsList);
        if (detour && findHazardsOnRoute(detour.coords, blockedHazardsList).length === 0) {
          detour.source = 'Detour · Avoiding Blocked Road';
          detour.avoidedHazards = true;
          return detour;
        }
      }
      return onlineRoute;
    } catch (err) {
      return computeOfflineRoute(originCoords, destCoords, mode);
    } finally {
      clearTimeout(timeout);
    }
  }

  function createController(map, getThreeBridge, getSimEngine) {
    let currentRoute = null;
    let lastOriginCoords = null;
    let lastDestCoords = null;
    let lastRouteMode = 'driving';
    let routeSignals = [];          // Matched directional approach signals along route
    let routeGates = [];            // Matched railway level crossings along route
    let routeSignalMarkers = [];    // Live floating countdown callout markers on map
    let announcedGateIds = new Set();
    let routeSignalTimer = null;    // Live UI tick interval
    let navState = {
      active: false,
      paused: false,
      waitingAtRed: false,
      currentStepInstr: '',
      targetKmh: 30, // Responsive default city demo speed in km/h
      speedMult: 2,  // Brisk 2x default synced simulation clock multiplier
      camMode: 'overhead', // 'overhead' (Top-down) | 'chase' | 'firstperson' | 'overview'
      distMeters: 0,
      cumDist: [],
      smoothBearing: 0,
      lastUpcomingCount: -1,
      rafId: null,
      lastTs: 0
    };

    let navVehicleMarker = null;
    let navVehicleSvgEl = null;

    function ensureNavVehicleMarker(lng, lat, bearing) {
      if (!navVehicleMarker) {
        const wrap = document.createElement('div');
        wrap.className = 'nav-car-marker-wrap';
        wrap.innerHTML = `
          <svg class="nav-car-marker-svg" viewBox="0 0 36 52" xmlns="http://www.w3.org/2000/svg">
            <polygon points="8,8 12,1 16,8" fill="#fef08a" opacity="0.78"/>
            <polygon points="20,8 24,1 28,8" fill="#fef08a" opacity="0.78"/>
            <rect x="6" y="7" width="24" height="39" rx="7" fill="#dc2626" stroke="#ffffff" stroke-width="2.2"/>
            <rect x="9" y="13" width="18" height="10" rx="3" fill="#0f172a"/>
            <rect x="10" y="23" width="16" height="12" rx="3" fill="#f8fafc"/>
            <rect x="10" y="36" width="16" height="6" rx="2" fill="#1e293b"/>
            <rect x="8" y="44" width="6" height="3" rx="1" fill="#fca5a5"/>
            <rect x="22" y="44" width="6" height="3" rx="1" fill="#fca5a5"/>
          </svg>
        `;
        navVehicleSvgEl = wrap.querySelector('.nav-car-marker-svg');
        navVehicleMarker = new maplibregl.Marker({
          element: wrap,
          anchor: 'center',
          rotationAlignment: 'map',
          pitchAlignment: 'map'
        })
          .setLngLat([lng, lat])
          .setRotation(bearing)
          .addTo(map);
      } else {
        navVehicleMarker.setLngLat([lng, lat]);
        navVehicleMarker.setRotation(bearing);
      }
      const el = navVehicleMarker.getElement();
      if (el) {
        el.style.display = navState.camMode === 'firstperson' ? 'none' : '';
      }
    }

    function removeNavVehicleMarker() {
      if (navVehicleMarker) {
        navVehicleMarker.remove();
        navVehicleMarker = null;
        navVehicleSvgEl = null;
      }
    }

    function syncSideSimButtons() {
      const startBtn = document.getElementById('btn-start-nav');
      const stopSideBtn = document.getElementById('btn-stop-nav-side');
      if (!startBtn) return;

      if (!navState.active) {
        startBtn.textContent = 'Start Simulation';
        startBtn.classList.remove('is-running');
        if (stopSideBtn) stopSideBtn.classList.add('hidden');
        return;
      }

      const totalDist = navState.cumDist && navState.cumDist.length ? navState.cumDist[navState.cumDist.length - 1] : 0;
      if (totalDist > 0 && navState.distMeters >= totalDist) {
        startBtn.textContent = 'Replay';
        startBtn.classList.remove('is-running');
      } else if (navState.paused) {
        startBtn.textContent = 'Resume';
        startBtn.classList.remove('is-running');
      } else {
        startBtn.textContent = 'Pause';
        startBtn.classList.add('is-running');
      }
      if (stopSideBtn) stopSideBtn.classList.remove('hidden');
    }

    let streetState = {
      active: false,
      mode: 'car', // 'car' | 'walk'
      lng: 76.6547,
      lat: 12.3039,
      bearing: 0,
      speedMps: 0,
      keys: {},
      rafId: null,
      lastTs: 0
    };

    let originMarker = null;
    let destMarker = null;

    // === VOICE ASSISTANT & GREEN WAVE SPEED ADVISOR STATE ===
    let voiceEnabled = true;
    let announcedSignalIds = new Set();
    let activeUtterance = null;

    function speakAnnouncement(text) {
      if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
      try {
        window.speechSynthesis.cancel(); // Stop any pending utterance so it speaks once without looping
        const utt = new SpeechSynthesisUtterance(text);
        activeUtterance = utt;
        utt.rate = 1.05;
        utt.pitch = 1.0;
        utt.volume = 1.0;
        utt.onend = () => { activeUtterance = null; };
        utt.onerror = () => { activeUtterance = null; };
        window.speechSynthesis.speak(utt);
      } catch (_) {}
    }

    /**
     * Determine legal speed zone limit in Mysuru based on junction/corridor type
     */
    function getZoneSpeedLimit(junctionName = '') {
      const n = junctionName.toLowerCase();
      if (n.includes('ring road') || n.includes('highway') || n.includes('hinkal') || n.includes('bannimantap')) {
        return 50; // Ring Road / Arterial Highway zone
      }
      if (n.includes('palace') || n.includes('circle') || n.includes('market') || n.includes('college') || n.includes('school') || n.includes('hospital') || n.includes('vvce')) {
        return 35; // City Center / School / Hospital zone
      }
      return 40; // Standard Mysuru urban road limit
    }

    /**
     * GLOSA (Green Light Optimal Speed Advisory) Calculation
     * Uses stop-line distance (distMeters - 18m) and a 3.5s amber safety buffer
     * so the suggested speed reliably clears the signal OR catches the next green.
     */
    function computeAdvisorySpeed(distMeters, phase, remainingSec, waitSec, cycleSec = 40, zoneLimitKmh = 40, activeDur = 10) {
      const maxLegalKmh = Math.max(20, Math.round(zoneLimitKmh || 40));
      const minLegalKmh = 12;

      if (distMeters <= 18) {
        if (phase === 'green') {
          const clrKmh = Math.min(20, maxLegalKmh);
          return {
            kmh: clrKmh,
            zoneLimit: maxLegalKmh,
            tag: 'CLEAR',
            urgent: false,
            text: `Clear junction at ${clrKmh} km/h (Limit ${maxLegalKmh})`,
            state: 'green_achievable'
          };
        }
        return {
          kmh: 0,
          zoneLimit: maxLegalKmh,
          tag: phase === 'amber' ? 'STOP' : 'WAIT',
          urgent: false,
          text: phase === 'amber'
            ? `Amber · Stop safely at line (Limit ${maxLegalKmh})`
            : `Stopped at line · Green in ${waitSec}s (Limit ${maxLegalKmh})`,
          state: 'amber_stop'
        };
      }

      const distToStop = Math.max(1, distMeters - 18);
      const redDuration = Math.max(12, cycleSec - activeDur);
      const greenWindowSec = Math.max(5, activeDur - 3);

      // Helper for targeting the next (or k-th) green window without ever exceeding maxLegalKmh
      const computeNextCycleGlide = (firstGreenStartSec, labelPrefix) => {
        for (let k = 0; k < 6; k++) {
          const winStart = firstGreenStartSec + k * cycleSec;
          const winEnd = winStart + greenWindowSec;
          const minKmhToMakeWindow = (distToStop / Math.max(1, winEnd)) * 3.6;
          if (minKmhToMakeWindow <= maxLegalKmh) {
            const targetSec = winStart + Math.min(2.5, greenWindowSec * 0.3);
            let glideKmh = Math.round((distToStop / Math.max(1, targetSec)) * 3.6);
            // When current green is unreachable, prefer a calmer slow/min speed rather than racing near limit
            if (k === 0) {
              glideKmh = Math.max(10, Math.min(Math.min(25, maxLegalKmh), glideKmh));
            } else {
              glideKmh = Math.max(10, Math.min(maxLegalKmh, glideKmh));
            }
            const isMin = glideKmh <= 13;
            const etaSec = Math.round(firstGreenStartSec + k * cycleSec);
            return {
              kmh: glideKmh,
              zoneLimit: maxLegalKmh,
              tag: isMin ? 'MIN SPEED' : 'SLOW GLIDE',
              urgent: false,
              text: `${labelPrefix} · ${isMin ? 'Min speed' : 'Slow to'} ${glideKmh} km/h (Limit ${maxLegalKmh}) for next green (~${etaSec}s)`,
              state: isMin ? 'red_slow' : 'coast_next_green'
            };
          }
        }
        const safeCruise = Math.min(30, maxLegalKmh);
        return {
          kmh: safeCruise,
          zoneLimit: maxLegalKmh,
          tag: 'CRUISE',
          urgent: false,
          text: `Steady ${safeCruise} km/h (Limit ${maxLegalKmh}) · Far from junction`,
          state: 'red_normal'
        };
      };

      if (phase === 'green') {
        // Subtract 3.5s buffer (amber + margin) so vehicle crosses BEFORE red
        const safeGreenSec = remainingSec - 3.5;
        if (safeGreenSec >= 2) {
          const reqKmh = Math.ceil((distToStop / safeGreenSec) * 3.6);
          if (reqKmh <= maxLegalKmh && reqKmh >= minLegalKmh) {
            const isUrgent = reqKmh >= Math.max(25, maxLegalKmh - 10);
            return {
              kmh: reqKmh,
              zoneLimit: maxLegalKmh,
              tag: isUrgent ? 'URGENT' : 'CATCH GREEN',
              urgent: isUrgent,
              text: isUrgent
                ? `Urgent: ${reqKmh} km/h (Limit ${maxLegalKmh}) · Catch green (${remainingSec}s left)`
                : `Go ${reqKmh} km/h (Limit ${maxLegalKmh}) · Catches green (${remainingSec}s left)`,
              state: isUrgent ? 'green_urgent' : 'green_achievable'
            };
          } else if (reqKmh < minLegalKmh) {
            const safeCruise = Math.min(25, maxLegalKmh);
            return {
              kmh: safeCruise,
              zoneLimit: maxLegalKmh,
              tag: 'STEADY',
              urgent: false,
              text: `Cruise ${safeCruise} km/h (Limit ${maxLegalKmh}) · Plenty of green (${remainingSec}s left)`,
              state: 'green_easy'
            };
          }
        }

        // Current green cannot be caught even at max legal speed -> recommend low/min speed for NEXT green
        return computeNextCycleGlide(remainingSec + redDuration, `Can't catch green`);
      }

      if (phase === 'amber') {
        return computeNextCycleGlide(remainingSec + redDuration, `Turning RED`);
      }

      // phase === 'red': Signal turns green in waitSec seconds
      if (waitSec > 1) {
        const targetArrival = waitSec + 2.5; // Arrive 2.5s AFTER it turns green
        const reqKmh = Math.round((distToStop / targetArrival) * 3.6);
        if (reqKmh >= 10 && reqKmh <= maxLegalKmh) {
          const isMin = reqKmh <= 13;
          return {
            kmh: reqKmh,
            zoneLimit: maxLegalKmh,
            tag: isMin ? 'MIN SPEED' : 'GLIDE',
            urgent: false,
            text: isMin
              ? `Min speed ${reqKmh} km/h (Limit ${maxLegalKmh}) · Catch green in ${waitSec}s`
              : `Glide ${reqKmh} km/h (Limit ${maxLegalKmh}) · Catch green in ${waitSec}s`,
            state: isMin ? 'red_slow' : 'red_glide'
          };
        } else if (reqKmh < 10) {
          return {
            kmh: 10,
            zoneLimit: maxLegalKmh,
            tag: 'MIN SPEED',
            urgent: false,
            text: `Min speed 10 km/h (Limit ${maxLegalKmh}) · Wait for green in ${waitSec}s`,
            state: 'red_slow'
          };
        } else {
          // Even at max legal speed it turns green before arrival; check if comfortable cruise hits an open green window
          const safeCruise = Math.min(30, maxLegalKmh);
          const arriveSec = distToStop / (safeCruise / 3.6);
          const offsetFromFirstGreen = Math.max(0, arriveSec - waitSec);
          const posInCycle = offsetFromFirstGreen % cycleSec;
          if (posInCycle <= greenWindowSec) {
            return {
              kmh: safeCruise,
              zoneLimit: maxLegalKmh,
              tag: 'CRUISE',
              urgent: false,
              text: `Cruise ${safeCruise} km/h (Limit ${maxLegalKmh}) · Green on arrival`,
              state: 'red_normal'
            };
          }
          // Comfortable cruise would hit a later red — check if speeding up (<= limit) catches that green or slow down for next green
          const kIdx = Math.floor(offsetFromFirstGreen / cycleSec);
          const winEnd = waitSec + kIdx * cycleSec + greenWindowSec;
          const pushKmh = Math.ceil((distToStop / Math.max(1, winEnd)) * 3.6);
          if (pushKmh <= maxLegalKmh && pushKmh > safeCruise) {
            return {
              kmh: pushKmh,
              zoneLimit: maxLegalKmh,
              tag: 'URGENT',
              urgent: true,
              text: `Urgent: ${pushKmh} km/h (Limit ${maxLegalKmh}) · Catch next green window`,
              state: 'green_urgent'
            };
          }
          return computeNextCycleGlide(waitSec + (kIdx + 1) * cycleSec, `Next green timed`);
        }
      }

      const startKmh = Math.min(20, maxLegalKmh);
      return {
        kmh: startKmh,
        zoneLimit: maxLegalKmh,
        tag: 'GREEN NOW',
        urgent: false,
        text: `Turning green now · Go ${startKmh} km/h (Limit ${maxLegalKmh})`,
        state: 'green_now'
      };
    }

    // === IDENTIFY UPCOMING SIGNALS & DIRECTIONAL APPROACH ARMS ALONG ROUTE ===
    function identifyRouteSignals(routeCoords) {
      if (!routeCoords || routeCoords.length < 2 || typeof MYSORE_SIGNALS === 'undefined') return [];
      const sim = getSimEngine ? getSimEngine() : null;
      const jMap = sim ? sim.getJunctionMap() : null;
      if (!jMap) return [];

      const matched = [];
      const seenJunctions = new Set();

      jMap.forEach((junc) => {
        if (!junc.poles || !junc.poles.length) return;
        const center = junc.poles[0].junctionCenter;
        if (!center) return;

        // Check closest point on route to junction center
        let minD = Infinity;
        let minIdx = -1;
        for (let i = 0; i < routeCoords.length; i++) {
          const d = haversineMeters(routeCoords[i], center);
          if (d < minD) {
            minD = d;
            minIdx = i;
          }
        }

        // If route passes near this junction (within ~45 meters)
        if (minD <= 45 && minIdx >= 0 && !seenJunctions.has(junc.junctionId)) {
          seenJunctions.add(junc.junctionId);

          // Find approach point just before entering the junction (e.g. 10 to 30m prior along route)
          let appIdx = Math.max(0, minIdx - 1);
          while (appIdx > 0 && haversineMeters(routeCoords[appIdx], center) < 12) {
            appIdx--;
          }
          const appPt = routeCoords[appIdx];
          const v_app = [appPt[0] - center[0], appPt[1] - center[1]];

          // Find pole with highest dot product (faces the incoming direction of travel)
          let bestPole = junc.poles[0];
          let bestDot = -Infinity;
          junc.poles.forEach((p) => {
            const p_vec = [p.coords[0] - center[0], p.coords[1] - center[1]];
            const dot = v_app[0] * p_vec[0] + v_app[1] * p_vec[1];
            if (dot > bestDot) {
              bestDot = dot;
              bestPole = p;
            }
          });

          // Compute cumulative distance along route to this junction
          let distFromStart = 0;
          for (let i = 1; i <= minIdx; i++) {
            distFromStart += haversineMeters(routeCoords[i - 1], routeCoords[i]);
          }

          matched.push({
            junctionId: junc.junctionId,
            junctionName: junc.junctionName,
            juncObj: junc,
            activePole: bestPole,
            distFromStart,
            routeIndex: minIdx,
            coords: bestPole.coords
          });
        }
      });

      // Sort in order along the route from origin to destination
      matched.sort((a, b) => a.distFromStart - b.distFromStart);
      return matched;
    }

    function formatShortMapSignalText(phase, remSec, waitSec) {
      if (phase === 'green') return `GREEN ${remSec}s`;
      if (phase === 'amber') return `AMBER ${remSec}s`;
      const sec = waitSec !== undefined ? waitSec : remSec;
      return `RED ${sec}s`;
    }

    function createRouteSignalMarkers() {
      clearRouteSignalMarkers();

      routeSignals.forEach((s) => {
        const wrap = document.createElement('div');
        wrap.className = 'signal-callout-anchor';

        const el = document.createElement('div');
        el.className = 'route-signal-callout green';
        el.id = `map-callout-${s.activePole.id}`;
        el.innerHTML = `
          <span class="signal-tag-dot green"></span>
          <span class="signal-tag-name">${s.junctionName.split('(')[0].trim()}</span>
          <span class="signal-tag-timer">GREEN --s</span>
        `;
        wrap.appendChild(el);

        el.addEventListener('click', (e) => {
          e.stopPropagation();
          map.flyTo({
            center: s.activePole.coords,
            zoom: 18.0,
            pitch: 0,
            duration: 1000
          });
        });

        const m = new maplibregl.Marker({
          element: wrap,
          anchor: 'bottom',
          offset: [0, -24] // Appears neatly on top of the circle/signal pole
        })
        .setLngLat(s.activePole.coords)
        .addTo(map);

        routeSignalMarkers.push({ marker: m, item: s, el, wrap });
      });

      updateRouteSignalCountdowns();
    }

    function clearRouteSignalMarkers() {
      routeSignalMarkers.forEach(({ marker }) => marker.remove());
      routeSignalMarkers = [];
    }

    function formatSignalBadgeText(phase, remSec, waitSec) {
      if (phase === 'green') {
        return `● GREEN ${remSec}s left`;
      } else if (phase === 'amber') {
        return `● AMBER ${remSec}s`;
      } else {
        const sec = waitSec !== undefined ? waitSec : remSec;
        return `● RED · Green in ${sec}s`;
      }
    }

    function updateNextSignalSpotlight(nowMs = performance.now()) {
      const box = document.getElementById('next-signal-box');
      const leftLamp = document.getElementById('next-lamp-left');
      const rightLamp = document.getElementById('next-lamp-right');
      const countEl = document.getElementById('next-sig-countdown');
      const statusEl = document.getElementById('next-sig-status');
      const metaEl = document.getElementById('next-sig-meta');
      if (!box || !countEl || !statusEl || !metaEl) return;

      const sim = getSimEngine ? getSimEngine() : null;
      const simNow = sim && sim.getSimNowMs ? sim.getSimNowMs(nowMs) : nowMs;
      const minUpcomingDist = navState.active ? navState.distMeters - 5 : -Infinity;
      const upcoming = (routeSignals || []).filter((s) => s.distFromStart >= minUpcomingDist);

      if (!currentRoute || !upcoming.length || !sim) {
        box.className = 'next-signal-box idle';
        if (leftLamp) leftLamp.classList.remove('active');
        if (rightLamp) rightLamp.classList.remove('active');
        countEl.textContent = '--s';
        statusEl.textContent = currentRoute && routeSignals.length ? 'ALL SIGNALS PASSED' : 'SELECT A ROUTE';
        metaEl.textContent = currentRoute && routeSignals.length
          ? 'No remaining signals ahead on this route'
          : 'Next: -- · cycle -- s (red left, green right)';
        return;
      }

      const nextSig = upcoming[0];
      const jState = sim.computeJunctionState(nextSig.juncObj, simNow);
      const poles = jState.poles || jState.poleStates || [];
      const pState = poles.find((p) => p.id === nextSig.activePole.id) || { phase: 'green', remainingSec: 10, waitSec: 0 };
      const phase = pState.phase;
      const sec = phase === 'red'
        ? (pState.waitSec !== undefined ? pState.waitSec : pState.remainingSec)
        : pState.remainingSec;

      box.className = `next-signal-box ${phase}`;
      if (leftLamp) leftLamp.classList.toggle('active', phase === 'red' || phase === 'amber');
      if (rightLamp) rightLamp.classList.toggle('active', phase === 'green');
      countEl.textContent = `${sec}s`;
      statusEl.textContent =
        phase === 'green' ? '✓ GREEN · GO' :
        phase === 'amber' ? '▲ AMBER · WAIT' :
        '✕ RED · STOP';

      const juncCleanName = nextSig.junctionName.split('(')[0].trim();
      const totalCycle = jState.totalCycle || 40;
      metaEl.textContent = `Next: ${juncCleanName} · cycle ${totalCycle} s (red left, green right)`;
    }

    function updateRouteSignalCountdowns() {
      const sim = getSimEngine ? getSimEngine() : null;
      if (!sim) return;
      const now = sim.getSimNowMs ? sim.getSimNowMs(performance.now()) : performance.now();

      routeSignalMarkers.forEach(({ item, el }) => {
        const jState = sim.computeJunctionState(item.juncObj, now);
        const poles = jState.poles || jState.poleStates || [];
        const pState = poles.find((p) => p.id === item.activePole.id) || { phase: 'green', remainingSec: 10, waitSec: 0 };
        const phase = pState.phase;
        const remSec = pState.remainingSec;
        const waitSec = pState.waitSec !== undefined ? pState.waitSec : remSec;
        const displayLabel = formatSignalBadgeText(phase, remSec, waitSec);
        const shortLabel = formatShortMapSignalText(phase, remSec, waitSec);

        el.className = `route-signal-callout ${phase}`;
        const dot = el.querySelector('.signal-tag-dot');
        if (dot) dot.className = `signal-tag-dot ${phase}`;
        const timer = el.querySelector('.signal-tag-timer');
        if (timer) timer.textContent = shortLabel;

        // Update matching UI card in the directions panel
        const uiBadge = document.getElementById(`badge-ui-${item.activePole.id}`);
        if (uiBadge) {
          uiBadge.className = `sig-status-badge ${phase}`;
          uiBadge.textContent = displayLabel;
        }
      });

      updateNextSignalSpotlight(now);
      renderRouteGatesList(navState.active ? navState.distMeters - 5 : -Infinity);
    }

    function renderRouteGatesList(minDistMeters = -Infinity) {
      const card = document.getElementById('route-rails-card');
      const container = document.getElementById('route-rails-list');
      const countEl = document.getElementById('route-rails-count');
      if (!card || !container) return;

      const upcoming = (routeGates || []).filter((g) => g.distFromStart >= minDistMeters);
      if (countEl) countEl.textContent = upcoming.length;

      if (!currentRoute || !upcoming.length || typeof MysoreRailway === 'undefined') {
        card.classList.add('hidden');
        container.innerHTML = '';
        return;
      }

      card.classList.remove('hidden');
      const sim = getSimEngine ? getSimEngine() : null;
      const simNow = sim && sim.getSimNowMs ? sim.getSimNowMs(performance.now()) : performance.now();
      const tScale = sim && sim.getTimeScale ? sim.getTimeScale() : 2;
      const realNow = Date.now();
      const speedMps = Math.max(1.3, (navState.targetKmh || 30) / 3.6) * navState.speedMult;

      container.innerHTML = upcoming.map((g, idx) => {
        const st = MysoreRailway.computeGateState(g, simNow, tScale, realNow);
        const remDist = Math.max(0, g.distFromStart - (navState.active ? navState.distMeters : 0));
        const etaSec = Math.round(remDist / speedMps);
        const timingTxt = st.isClosed
          ? `Closed now · Opens in ${st.opensInSec}s (${st.opensAtStr})`
          : `Closes in ${st.closesInSec}s (${st.closesAtStr}) · Opens ${st.opensAtStr}`;
        const arriveTxt = st.isClosed
          ? (etaSec < st.opensInSec ? `ETA ${etaSec}s · Wait for gate` : `ETA ${etaSec}s · Open by arrival`)
          : (etaSec < st.closesInSec ? `ETA ${etaSec}s · Crosses before close` : `ETA ${etaSec}s · May close on approach`);
        const badgeLabel = st.isClosed
          ? `🚧 CLOSED · Opens ${st.opensInSec}s`
          : st.status === 'closing_soon'
          ? `⚠️ CLOSING ${st.closesInSec}s`
          : `🟢 OPEN · Closes ${st.closesInSec}s`;

        return `
          <div class="route-gate-card" data-gate-id="${g.id}">
            <div class="gate-card-head">
              <strong>#${idx + 1} ${g.name}</strong>
              <span class="rail-gate-pill ${st.status}">${badgeLabel}</span>
            </div>
            <div class="gate-card-meta">${formatDistance(remDist)} ahead · ${g.trainName}</div>
            <div class="gate-card-times">${timingTxt}</div>
            <div class="gate-card-eta">${arriveTxt}</div>
          </div>
        `;
      }).join('');

      container.querySelectorAll('.route-gate-card').forEach((el) => {
        el.addEventListener('click', () => {
          const found = upcoming.find((g) => g.id === el.dataset.gateId);
          if (found) {
            map.flyTo({ center: found.coords, zoom: 17.6, pitch: 52, duration: 900 });
          }
        });
      });
    }

    function renderRouteSignalsList(minDistMeters = -Infinity) {
      const container = document.getElementById('route-signals-list');
      const countEl = document.getElementById('route-signals-count');
      if (!container) return;

      const upcoming = routeSignals.filter((s) => s.distFromStart >= minDistMeters);
      if (countEl) countEl.textContent = upcoming.length;

      if (!upcoming.length) {
        const msg = routeSignals.length
          ? 'All traffic signals along this route have been passed!'
          : 'No major signalized junctions along this road stretch.';
        container.innerHTML = `<div class="no-signals-msg">${msg}</div>`;
        return;
      }

      const sim = getSimEngine ? getSimEngine() : null;
      const now = sim && sim.getSimNowMs ? sim.getSimNowMs(performance.now()) : performance.now();

      container.innerHTML = upcoming.map((s, idx) => {
        const jState = sim ? sim.computeJunctionState(s.juncObj, now) : { poles: [] };
        const poles = jState.poles || jState.poleStates || [];
        const pState = poles.find((p) => p.id === s.activePole.id) || { phase: 'green', remainingSec: 10, waitSec: 0 };
        const remDist = Math.max(0, s.distFromStart - (navState.active ? navState.distMeters : 0));
        const distText = formatDistance(remDist);
        const displayLabel = formatSignalBadgeText(pState.phase, pState.remainingSec, pState.waitSec);

        return `
          <div class="route-sig-card" data-sig-id="${s.activePole.id}">
            <div class="sig-card-left">
              <span class="sig-seq-num">#${idx + 1}</span>
              <div>
                <div class="sig-junc-name">${s.junctionName}</div>
                <div class="sig-arm-sub">${s.activePole.armLabel || 'Travel Signal'} · ${distText} ahead</div>
              </div>
            </div>
            <div class="sig-status-badge ${pState.phase}" id="badge-ui-${s.activePole.id}">
              ${displayLabel}
            </div>
          </div>
        `;
      }).join('');

      container.querySelectorAll('.route-sig-card').forEach((el) => {
        el.addEventListener('click', () => {
          const sigId = el.dataset.sigId;
          const found = upcoming.find((s) => s.activePole.id === sigId);
          if (found) {
            map.flyTo({
              center: found.activePole.coords,
              zoom: 18.0,
              pitch: 0,
              duration: 1000
            });
          }
        });
      });
    }

    function startRouteSignalTicker() {
      if (routeSignalTimer) clearInterval(routeSignalTimer);
      routeSignalTimer = setInterval(updateRouteSignalCountdowns, 500);
    }

    function stopRouteSignalTicker() {
      if (routeSignalTimer) {
        clearInterval(routeSignalTimer);
        routeSignalTimer = null;
      }
    }

    function ensureRouteLayers() {
      if (!map.getSource('active-route')) {
        map.addSource('active-route', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });

        map.addLayer({
          id: 'active-route-casing',
          type: 'line',
          source: 'active-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#1e40af',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 16, 12],
            'line-opacity': 0.88
          }
        });

        map.addLayer({
          id: 'active-route-line',
          type: 'line',
          source: 'active-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#38bdf8',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 16, 7],
            'line-opacity': 0.96
          }
        });
      }
    }

    function drawRoute(route, origin, dest, mode = 'driving') {
      ensureRouteLayers();
      if (route && route.coords && route.coords.length > 2) {
        route.coords = cleanAndSmoothRoute(route.coords);
      }
      currentRoute = route;
      lastOriginCoords = origin || (route && route.coords && route.coords[0]) || null;
      lastDestCoords = dest || (route && route.coords && route.coords[route.coords.length - 1]) || null;
      lastRouteMode = mode || lastRouteMode || 'driving';

      map.getSource('active-route').setData({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: route.coords }
      });

      // Keep 3D vehicles & landmarks above the route line
      try {
        if (map.getLayer('mysore-3d-world')) {
          map.moveLayer('mysore-3d-world');
        }
      } catch (_) {}

      if (originMarker) originMarker.remove();
      if (destMarker) destMarker.remove();

      const origEl = document.createElement('div');
      origEl.style.cssText = 'width:16px;height:16px;border-radius:50%;background:#10b981;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4)';
      originMarker = new maplibregl.Marker({ element: origEl }).setLngLat(origin).addTo(map);

      const destEl = document.createElement('div');
      destEl.style.cssText = 'width:18px;height:18px;border-radius:50%;background:#ef4444;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4)';
      destMarker = new maplibregl.Marker({ element: destEl }).setLngLat(dest).addTo(map);

      const bounds = new maplibregl.LngLatBounds();
      route.coords.forEach((c) => bounds.extend(c));
      const isMob = typeof window !== 'undefined' && window.innerWidth <= 768;
      map.fitBounds(bounds, {
        padding: isMob
          ? { top: 235, bottom: 56, left: 26, right: 44 }
          : { top: 70, bottom: 80, left: 360, right: 80 },
        pitch: isMob ? 30 : 50,
        duration: 1200
      });

      // === ROUTE TRAFFIC SIGNALS & RAILWAY GATES INTEGRATION ===
      // 1. Mathematically identify each junction along the route and its travel-direction signal
      routeSignals = identifyRouteSignals(route.coords);
      routeGates = typeof MysoreRailway !== 'undefined' && MysoreRailway.identifyRouteGates
        ? MysoreRailway.identifyRouteGates(route.coords)
        : [];

      // 2. Filter 3D signal extrusions: ONLY show the travel-direction pole for each junction on the route
      const sim = getSimEngine ? getSimEngine() : null;
      if (sim && sim.setRouteSignalFilter) {
        const allowedIds = new Set(routeSignals.map((s) => s.activePole.id));
        sim.setRouteSignalFilter(allowedIds);
      }

      // 3. Create live countdown markers right next to each oncoming signal on the 3D map
      createRouteSignalMarkers();

      // 4. Render Upcoming Signals & Railway Crossings list in the directions summary card
      renderRouteSignalsList();
      renderRouteGatesList();

      // 5. Start live second-by-second countdown ticker
      startRouteSignalTicker();
      syncSimulationSignalVisibility();

      const floatExitBtn = document.getElementById('btn-exit-nav-floating');
      if (floatExitBtn) floatExitBtn.classList.remove('hidden');
      const sideExitBtn = document.getElementById('btn-exit-nav-side');
      if (sideExitBtn) sideExitBtn.classList.remove('hidden');
    }

    function syncSimulationSignalVisibility() {
      const show = !!(navState.active && currentRoute);
      const spotEl = document.getElementById('next-signal-spotlight');
      const sigCardEl = document.getElementById('route-signals-card');
      if (spotEl) spotEl.classList.toggle('hidden', !show);
      if (sigCardEl) sigCardEl.classList.toggle('hidden', !show);
    }

    function clearRoute() {
      stopNavigation();
      stopRouteSignalTicker();
      clearRouteSignalMarkers();
      routeSignals = [];
      routeGates = [];
      lastOriginCoords = null;
      lastDestCoords = null;
      announcedGateIds.clear();

      const sim = getSimEngine ? getSimEngine() : null;
      if (sim && sim.setRouteSignalFilter) {
        sim.setRouteSignalFilter(null);
      }

      const container = document.getElementById('route-signals-list');
      if (container) container.innerHTML = '';
      const countEl = document.getElementById('route-signals-count');
      if (countEl) countEl.textContent = '0';
      renderRouteGatesList();

      currentRoute = null;
      if (map.getSource('active-route')) {
        map.getSource('active-route').setData({ type: 'FeatureCollection', features: [] });
      }
      if (originMarker) { originMarker.remove(); originMarker = null; }
      if (destMarker) { destMarker.remove(); destMarker = null; }
      const floatExitBtn = document.getElementById('btn-exit-nav-floating');
      if (floatExitBtn) floatExitBtn.classList.add('hidden');
      const sideExitBtn = document.getElementById('btn-exit-nav-side');
      if (sideExitBtn) sideExitBtn.classList.add('hidden');
      syncSimulationSignalVisibility();
      updateNextSignalSpotlight();
    }

    function samplePointOnly(dMeters) {
      const coords = currentRoute.coords;
      const cum = navState.cumDist;
      const total = cum[cum.length - 1];
      const clamped = Math.max(0, Math.min(dMeters, total));

      let seg = 0;
      while (seg < cum.length - 2 && cum[seg + 1] < clamped) seg++;
      const segLen = Math.max(0.001, cum[seg + 1] - cum[seg]);
      const t = (clamped - cum[seg]) / segLen;
      const p1 = coords[seg];
      const p2 = coords[seg + 1];
      return {
        lng: p1[0] + (p2[0] - p1[0]) * t,
        lat: p1[1] + (p2[1] - p1[1]) * t,
        segBearing: computeBearing(p1, p2),
        progress: clamped / Math.max(1, total)
      };
    }

    function sampleRouteAtDistance(dMeters) {
      const total = navState.cumDist[navState.cumDist.length - 1];
      const curr = samplePointOnly(dMeters);
      // Lookahead 16m along route so vehicle & camera turn smoothly into curves without zig-zagging
      const lookDist = Math.min(total, dMeters + 16);
      let bearing = curr.segBearing;
      if (lookDist - dMeters > 2) {
        const ahead = samplePointOnly(lookDist);
        bearing = computeBearing([curr.lng, curr.lat], [ahead.lng, ahead.lat]);
      }
      return {
        lng: curr.lng,
        lat: curr.lat,
        bearing,
        progress: curr.progress
      };
    }

    function getDefaultZoomForCam(mode) {
      if (mode === 'firstperson') return 18.4;
      if (mode === 'chase') return 17.0;
      return 17.6;
    }

    function startNavigation() {
      if (!currentRoute || currentRoute.coords.length < 2) return;
      if (streetState.active) exitStreetMode();

      const cum = [0];
      for (let i = 1; i < currentRoute.coords.length; i++) {
        cum.push(cum[i - 1] + haversineMeters(currentRoute.coords[i - 1], currentRoute.coords[i]));
      }

      navState.active = true;
      navState.paused = false;
      navState.distMeters = 0;
      navState.cumDist = cum;
      navState.lastUpcomingCount = -1;
      announcedSignalIds.clear();
      announcedGateIds.clear();
      navState.lastTs = performance.now();

      const startPose = sampleRouteAtDistance(0);
      navState.smoothBearing = startPose.bearing;

      const kmhInput = document.getElementById('input-nav-kmh');
      if (kmhInput) {
        const parsed = Number(kmhInput.value);
        if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 80) {
          navState.targetKmh = parsed;
        } else {
          kmhInput.value = navState.targetKmh;
        }
      }

      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.add('nav-active');
      }
      const navBanner = document.getElementById('nav-banner');
      if (navBanner) navBanner.classList.remove('hidden');
      const ppBtn = document.getElementById('btn-nav-playpause');
      if (ppBtn) ppBtn.textContent = 'Pause';
      const spdBtn = document.getElementById('btn-nav-speed');
      if (spdBtn) spdBtn.textContent = `${navState.speedMult}x`;
      const simForScale = getSimEngine ? getSimEngine() : null;
      if (simForScale && simForScale.setTimeScale) {
        simForScale.setTimeScale(navState.speedMult);
      }
      const camBtn = document.getElementById('btn-nav-cam');
      if (camBtn) {
        camBtn.textContent =
          navState.camMode === 'chase' ? '3D Chase' :
          navState.camMode === 'firstperson' ? '1st Person' :
          navState.camMode === 'overview' ? 'Free Cam' : 'Top-Down Overhead';
      }

      // Jump immediately to street-level zoom ONCE on start (not easeTo, which navTick's jumpTo would cancel)
      if (navState.camMode !== 'overview') {
        map.jumpTo({
          center: [startPose.lng, startPose.lat],
          zoom: getDefaultZoomForCam(navState.camMode),
          pitch: navState.camMode === 'firstperson' ? 80 : navState.camMode === 'chase' ? 68 : 0,
          bearing: startPose.bearing
        });
      }

      const bridge = getThreeBridge();
      if (bridge && bridge.navVehicleGroup) {
        const elev = bridge.getTerrainAlt(startPose.lng, startPose.lat);
        const local = bridge.lngLatToLocal(startPose.lng, startPose.lat, elev);
        bridge.navVehicleGroup.position.set(local.x, local.y, local.z);
        bridge.navVehicleGroup.rotation.y = (-startPose.bearing * Math.PI) / 180;
        bridge.navVehicleGroup.visible = navState.camMode !== 'firstperson';
      }
      ensureNavVehicleMarker(startPose.lng, startPose.lat, startPose.bearing);
      syncSideSimButtons();
      syncSimulationSignalVisibility();
      updateNextSignalSpotlight();
      renderRouteSignalsList(navState.distMeters - 5);

      if (!navState.rafId) {
        navState.rafId = requestAnimationFrame(navTick);
      }
    }

    function navTick(now) {
      if (!navState.active) {
        navState.rafId = null;
        return;
      }

      const dt = Math.min((now - navState.lastTs) / 1000, 0.1);
      navState.lastTs = now;

      const totalDist = navState.cumDist[navState.cumDist.length - 1];
      // Exact speed in m/s from user-selected km/h (e.g. 23 km/h = 6.3889 m/s)
      const targetMps = Math.max(1.3, navState.targetKmh / 3.6);

      // Remove passed traffic signals from Upcoming Signals list & map markers
      const minUpcomingDist = navState.active ? navState.distMeters - 5 : -Infinity;
      const upcomingSignals = routeSignals ? routeSignals.filter((s) => s.distFromStart >= minUpcomingDist) : [];
      if (upcomingSignals.length !== navState.lastUpcomingCount) {
        navState.lastUpcomingCount = upcomingSignals.length;
        renderRouteSignalsList(minUpcomingDist);
        // Hide passed floating map callouts
        routeSignalMarkers.forEach(({ item, marker, wrap }) => {
          const targetEl = wrap || (marker.getElement ? marker.getElement() : null);
          if (targetEl) {
            targetEl.style.display = item.distFromStart >= minUpcomingDist ? '' : 'none';
          }
        });
      }
      updateNextSignalSpotlight(now);

      // Check nearest upcoming traffic signal ahead
      const sim = getSimEngine ? getSimEngine() : null;
      const simNow = sim && sim.getSimNowMs ? sim.getSimNowMs(now) : now;
      if (sim && sim.setTimeScale && sim.getTimeScale && sim.getTimeScale() !== navState.speedMult) {
        sim.setTimeScale(navState.speedMult);
      }
      const nextSig = upcomingSignals.length ? upcomingSignals[0] : null;

      let isWaitingAtRed = false;
      let redWaitText = null;

      if (nextSig && sim) {
        const distToSig = nextSig.distFromStart - navState.distMeters;
        const jState = sim.computeJunctionState(nextSig.juncObj, simNow);
        const poles = jState.poles || jState.poleStates || [];
        const pState = poles.find((p) => p.id === nextSig.activePole.id) || { phase: 'green', remainingSec: 10, waitSec: 0 };
        const waitSec = pState.waitSec !== undefined ? pState.waitSec : pState.remainingSec;
        const displayLabel = formatSignalBadgeText(pState.phase, pState.remainingSec, waitSec);

        // Compute zone-limit-aware Green Wave Advisory Speed (GLOSA)
        const zoneLimit = getZoneSpeedLimit(nextSig.junctionName);
        const advisory = computeAdvisorySpeed(
          distToSig,
          pState.phase,
          pState.remainingSec,
          waitSec,
          jState.totalCycle || 40,
          zoneLimit,
          pState.timerSec || 10
        );

        // Update nav-signal-widget in top banner
        const sigWidget = document.getElementById('nav-signal-widget');
        const sigNameEl = document.getElementById('nav-signal-name');
        const sigTimerEl = document.getElementById('nav-signal-timer');
        const advisoryBox = document.getElementById('v1-advisory-box');
        const advisorySpeedEl = document.getElementById('v1-advisory-speed');
        const advisoryNoteEl = document.getElementById('v1-advisory-note');

        if (sigWidget && sigNameEl && sigTimerEl) {
          sigWidget.classList.remove('hidden');
          sigNameEl.textContent = `${nextSig.junctionName.split('(')[0].trim()} (${formatDistance(Math.max(0, distToSig))})`;
          sigTimerEl.className = `nav-sig-timer ${pState.phase}`;
          sigTimerEl.textContent = displayLabel;
        }

        if (advisoryBox && advisorySpeedEl && advisoryNoteEl) {
          advisoryBox.classList.remove('hidden');
          advisorySpeedEl.textContent = advisory.kmh > 0 ? `${advisory.kmh} km/h` : '0 km/h';
          const advLimitEl = document.getElementById('v1-advisory-limit');
          if (advLimitEl) advLimitEl.textContent = `Limit ${advisory.zoneLimit}`;
          const applyBtn = document.getElementById('btn-v1-apply-speed');
          if (applyBtn) {
            applyBtn.disabled = !(advisory.kmh > 0);
            applyBtn.dataset.kmh = advisory.kmh > 0 ? String(advisory.kmh) : '';
            applyBtn.textContent = advisory.kmh > 0 ? `Apply ${advisory.kmh}` : 'Stop';
          }
          advisoryNoteEl.textContent = advisory.text;
          advisoryBox.className = `v1-advisory-box ${advisory.state}`;
        }

        // Voice Assistant: Speak strictly ONCE per upcoming signal and stop (never repeat in a loop)
        const juncCleanName = nextSig.junctionName.split('(')[0].trim();
        const effectivePhase = pState.phase === 'amber' ? 'red' : pState.phase;
        if (!announcedSignalIds.has(nextSig.activePole.id)) {
          announcedSignalIds.add(nextSig.activePole.id);

          let voiceText = "";
          if (effectivePhase === 'green') {
            voiceText = `${juncCleanName} signal is green for ${pState.remainingSec} seconds. Suggested speed ${advisory.kmh || 20} kilometers per hour.`;
          } else {
            voiceText = `${juncCleanName} signal is red. Green in ${waitSec || pState.remainingSec} seconds. Suggested speed ${advisory.kmh || 15} kilometers per hour.`;
          }
          speakAnnouncement(voiceText);
        }

        // If approaching within stop line distance and light is red, vehicle waits at stop line!
        if (distToSig > 0 && distToSig < 18 && pState.phase === 'red') {
          isWaitingAtRed = true;
          redWaitText = `Waiting at Red Light (${juncCleanName}) · Green in ${waitSec}s`;
        }
      } else {
        const sigWidget = document.getElementById('nav-signal-widget');
        if (sigWidget) sigWidget.classList.add('hidden');
      }

      // Check nearest upcoming Railway Crossing Gate along the route
      const railWidget = document.getElementById('nav-rail-widget');
      const nextGate = (routeGates || []).find((g) => g.distFromStart >= minUpcomingDist);
      if (nextGate && typeof MysoreRailway !== 'undefined') {
        const distToGate = nextGate.distFromStart - navState.distMeters;
        const tScale = sim && sim.getTimeScale ? sim.getTimeScale() : navState.speedMult;
        const gState = MysoreRailway.computeGateState(nextGate, simNow, tScale, Date.now());
        if (distToGate <= 700) {
          if (railWidget) railWidget.classList.remove('hidden');
          const rNameEl = document.getElementById('nav-rail-name');
          const rBadgeEl = document.getElementById('nav-rail-badge');
          const rTimesEl = document.getElementById('nav-rail-times');
          if (rNameEl) rNameEl.textContent = `${nextGate.name} (${formatDistance(Math.max(0, distToGate))})`;
          if (rBadgeEl) {
            rBadgeEl.className = `nav-rail-badge ${gState.status}`;
            rBadgeEl.textContent = gState.isClosed
              ? `🚧 CLOSED · Opens ${gState.opensInSec}s`
              : gState.status === 'closing_soon'
              ? `⚠️ CLOSING IN ${gState.closesInSec}s`
              : `🟢 OPEN · Closes ${gState.closesInSec}s`;
          }
          if (rTimesEl) {
            rTimesEl.textContent = gState.isClosed
              ? `${gState.trainName} crossing · Opens at ${gState.opensAtStr} (${gState.opensInSec}s)`
              : `Closes ${gState.closesAtStr} (in ${gState.closesInSec}s) · Reopens ${gState.opensAtStr}`;
          }

          if (!announcedGateIds.has(nextGate.id)) {
            announcedGateIds.add(nextGate.id);
            const gSpeech = gState.isClosed
              ? `Railway gate at ${nextGate.name} is closed for ${gState.trainName}. Opens in ${gState.opensInSec} seconds at ${gState.opensAtStr}.`
              : `Railway crossing at ${nextGate.name} is ${Math.round(distToGate)} meters ahead. Gate closes in ${gState.closesInSec} seconds and reopens at ${gState.opensAtStr}.`;
            speakAnnouncement(gSpeech);
          }
        } else if (railWidget) {
          railWidget.classList.add('hidden');
        }

        if (distToGate > 0 && distToGate < 24 && gState.isClosed) {
          isWaitingAtRed = true;
          redWaitText = `Stopped at Railway Gate (${nextGate.name}) · Opens in ${gState.opensInSec}s (${gState.opensAtStr})`;
        }
      } else if (railWidget) {
        railWidget.classList.add('hidden');
      }

      let currentSpeedKmh = 0;
      if (!navState.paused && !isWaitingAtRed) {
        // Exact real-world speed: targetMps * speedMult * dt (no hidden *4 multiplier!)
        const moveDist = targetMps * navState.speedMult * dt;
        navState.distMeters += moveDist;
        currentSpeedKmh = Math.round(navState.targetKmh);
        if (navState.distMeters >= totalDist) {
          navState.distMeters = totalDist;
          navState.paused = true;
          currentSpeedKmh = 0;
          const ppBtn = document.getElementById('btn-nav-playpause');
          if (ppBtn) ppBtn.textContent = 'Replay';
          syncSideSimButtons();
        }
      } else {
        currentSpeedKmh = 0;
      }
      navState.waitingAtRed = isWaitingAtRed;

      // Update speed readout in UI if elements exist
      const speedValEl = document.getElementById('v1-speed-val');
      const speedStatusEl = document.getElementById('v1-speed-status');
      if (speedValEl) speedValEl.textContent = `${currentSpeedKmh} km/h`;
      if (speedStatusEl) {
        if (isWaitingAtRed) {
          speedStatusEl.textContent = `● STOPPED AT RED (SET ${Math.round(navState.targetKmh)} KM/H)`;
          speedStatusEl.className = 'v1-speed-badge red';
        } else if (navState.paused) {
          speedStatusEl.textContent = 'PAUSED';
          speedStatusEl.className = 'v1-speed-badge';
        } else {
          speedStatusEl.textContent = `MOVING AT ${currentSpeedKmh} KM/H`;
          speedStatusEl.className = 'v1-speed-badge green';
        }
      }

      const pose = sampleRouteAtDistance(navState.distMeters);
      // Smoothly damp bearing so the car and camera never zig-zag on sharp nodes
      navState.smoothBearing = lerpAngle(navState.smoothBearing, pose.bearing, Math.min(1, dt * 4.5));

      const bridge = getThreeBridge();
      if (bridge && bridge.navVehicleGroup) {
        const elev = bridge.getTerrainAlt(pose.lng, pose.lat);
        const local = bridge.lngLatToLocal(pose.lng, pose.lat, elev);
        bridge.navVehicleGroup.position.set(local.x, local.y, local.z);
        bridge.navVehicleGroup.rotation.y = (-navState.smoothBearing * Math.PI) / 180;
        bridge.navVehicleGroup.visible = navState.camMode !== 'firstperson';
      }
      ensureNavVehicleMarker(pose.lng, pose.lat, navState.smoothBearing);

      // Notice: Do NOT pass 'zoom' in jumpTo so +/- zoom buttons and wheel zoom work freely!
      if (navState.camMode === 'overhead') {
        map.jumpTo({
          center: [pose.lng, pose.lat],
          pitch: 0,
          bearing: navState.smoothBearing
        });
      } else if (navState.camMode === 'chase') {
        map.jumpTo({
          center: [pose.lng, pose.lat],
          pitch: 68,
          bearing: navState.smoothBearing
        });
      } else if (navState.camMode === 'firstperson') {
        map.jumpTo({
          center: [pose.lng, pose.lat],
          pitch: 80,
          bearing: navState.smoothBearing
        });
      }

      // Update Turn-by-Turn Banner
      const remainingDist = Math.max(0, totalDist - navState.distMeters);
      const remainingSec = remainingDist / Math.max(1, targetMps);
      const remDistEl = document.getElementById('nav-remaining-dist');
      const remTimeEl = document.getElementById('nav-remaining-time');
      if (remDistEl) remDistEl.textContent = formatDistance(remainingDist);
      if (remTimeEl) remTimeEl.textContent = formatDuration(remainingSec);

      const stepIdx = Math.min(
        currentRoute.steps.length - 1,
        Math.floor(pose.progress * currentRoute.steps.length)
      );
      const step = currentRoute.steps[stepIdx] || { icon: '↑', instruction: 'Follow route', distance: remainingDist };
      navState.currentStepInstr = isWaitingAtRed && redWaitText ? redWaitText : step.instruction;
      const turnIconEl = document.getElementById('nav-turn-icon');
      const stepInstrEl = document.getElementById('nav-step-instr');
      const stepDistEl = document.getElementById('nav-step-dist');
      if (turnIconEl) turnIconEl.textContent = isWaitingAtRed ? '🛑' : step.icon;
      if (stepInstrEl) stepInstrEl.textContent = isWaitingAtRed && redWaitText ? redWaitText : step.instruction;
      if (stepDistEl) stepDistEl.textContent =
        isWaitingAtRed ? 'Stop Line Active' : remainingDist < 60 ? 'Arriving now' : `Next · ${formatDistance(step.distance)}`;

      navState.rafId = requestAnimationFrame(navTick);
    }

    function stopNavigation() {
      navState.active = false;
      navState.paused = false;
      navState.waitingAtRed = false;
      navState.lastUpcomingCount = -1;
      announcedSignalIds.clear();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (_) {}
      }
      if (navState.rafId) {
        cancelAnimationFrame(navState.rafId);
        navState.rafId = null;
      }
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.remove('nav-active');
      }
      const navBanner = document.getElementById('nav-banner');
      if (navBanner) navBanner.classList.add('hidden');
      const speedValEl = document.getElementById('v1-speed-val');
      const speedStatusEl = document.getElementById('v1-speed-status');
      const advisoryBox = document.getElementById('v1-advisory-box');
      if (speedValEl) speedValEl.textContent = '0 km/h';
      if (speedStatusEl) {
        speedStatusEl.textContent = 'READY';
        speedStatusEl.className = 'v1-speed-badge';
      }
      if (advisoryBox) advisoryBox.classList.add('hidden');
      const bridge = getThreeBridge();
      if (bridge && bridge.navVehicleGroup) {
        bridge.navVehicleGroup.visible = false;
      }
      removeNavVehicleMarker();
      syncSideSimButtons();
      syncSimulationSignalVisibility();
      // Restore full route signals list & markers when exiting simulation
      if (currentRoute && routeSignals.length) {
        renderRouteSignalsList(-Infinity);
        routeSignalMarkers.forEach(({ marker }) => {
          const el = marker.getElement ? marker.getElement() : null;
          if (el) el.style.display = '';
        });
      }
    }

    function toggleNavPlayPause() {
      if (!navState.active) return;
      const totalDist = navState.cumDist[navState.cumDist.length - 1];
      if (navState.distMeters >= totalDist) {
        navState.distMeters = 0;
        navState.lastUpcomingCount = -1;
        announcedSignalIds.clear();
        navState.paused = false;
        routeSignalMarkers.forEach(({ marker }) => {
          const el = marker.getElement ? marker.getElement() : null;
          if (el) el.style.display = '';
        });
      } else {
        navState.paused = !navState.paused;
      }
      const ppBtn = document.getElementById('btn-nav-playpause');
      if (ppBtn) ppBtn.textContent = navState.paused ? 'Resume' : 'Pause';
      syncSideSimButtons();
    }

    function setTargetSpeedKmh(kmh) {
      const clamped = Math.max(5, Math.min(80, Math.round(Number(kmh) || 30)));
      navState.targetKmh = clamped;

      // Immediately reflect updated speed & ETA in UI (even before next RAF tick)
      const speedValEl = document.getElementById('v1-speed-val');
      const speedStatusEl = document.getElementById('v1-speed-status');
      if (navState.active) {
        if (navState.waitingAtRed) {
          if (speedStatusEl) speedStatusEl.textContent = `● STOPPED AT RED (SET ${clamped} KM/H)`;
        } else if (!navState.paused) {
          if (speedValEl) speedValEl.textContent = `${clamped} km/h`;
          if (speedStatusEl) speedStatusEl.textContent = `MOVING AT ${clamped} KM/H`;
        } else {
          if (speedValEl) speedValEl.textContent = `${clamped} km/h`;
        }
        const totalDist = (navState.cumDist && navState.cumDist.length) ? navState.cumDist[navState.cumDist.length - 1] : 0;
        const remDist = Math.max(0, totalDist - navState.distMeters);
        const remTimeEl = document.getElementById('nav-remaining-time');
        if (remTimeEl && totalDist > 0) {
          remTimeEl.textContent = formatDuration(remDist / Math.max(1.3, clamped / 3.6));
        }
      }
      return clamped;
    }

    function cycleNavSpeed() {
      const speeds = [1, 2, 3, 5];
      const next = speeds[(speeds.indexOf(navState.speedMult) + 1) % speeds.length];
      navState.speedMult = next;
      const sim = getSimEngine ? getSimEngine() : null;
      if (sim && sim.setTimeScale) sim.setTimeScale(next);
      const spdBtn = document.getElementById('btn-nav-speed');
      if (spdBtn) spdBtn.textContent = `${next}x`;
    }

    function cycleNavCamera() {
      const modes = ['overhead', 'chase', 'firstperson', 'overview'];
      const labels = { overhead: 'Top-Down Overhead', chase: '3D Chase', firstperson: '1st Person', overview: 'Free Cam' };
      const next = modes[(modes.indexOf(navState.camMode) + 1) % modes.length];
      navState.camMode = next;
      const camBtn = document.getElementById('btn-nav-cam');
      if (camBtn) camBtn.textContent = labels[next];
      if (next !== 'overview') {
        map.easeTo({ zoom: getDefaultZoomForCam(next), duration: 350 });
      }
    }

    // === FREE-ROAM FIRST-PERSON STREET DRIVE / WALK MODE ===

    function findNearestPlaceName(lng, lat) {
      let best = MYSORE_DATA.PLACES[0];
      let minD = Infinity;
      for (const p of MYSORE_DATA.PLACES) {
        const d = haversineMeters([lng, lat], p.coords);
        if (d < minD) {
          minD = d;
          best = p;
        }
      }
      return `${best.name} (${best.taluk})`;
    }

    function enterStreetMode(coords) {
      if (navState.active) stopNavigation();
      if (typeof document !== 'undefined' && document.activeElement && document.activeElement.blur) {
        try { document.activeElement.blur(); } catch (_) {}
      }
      const c = coords || map.getCenter().toArray();
      streetState.active = true;
      streetState.lng = c[0];
      streetState.lat = c[1];
      streetState.bearing = map.getBearing();
      streetState.speedMps = 0;
      Object.keys(streetState.keys).forEach((k) => { streetState.keys[k] = false; });
      streetState.lastTs = performance.now();

      const hud = document.getElementById('street-hud');
      if (hud) hud.classList.remove('hidden');
      const stBtn = document.getElementById('btn-street-mode');
      if (stBtn) {
        stBtn.classList.add('active');
        const sp = stBtn.querySelector('span');
        if (sp) sp.textContent = 'Exit Street';
      }
      const vehBtn = document.getElementById('btn-street-vehicle');
      if (vehBtn) {
        vehBtn.textContent = streetState.mode === 'car' ? '🚗 Mode: Car (72 km/h)' : '🚶 Mode: Walk (10 km/h)';
      }
      const modeLbl = document.getElementById('street-mode-label');
      if (modeLbl) {
        modeLbl.textContent = streetState.mode === 'car'
          ? 'CAR DRIVE · ROAD SPEED (up to 72 km/h)'
          : 'STREET WALK · FOOTPATH PACE (10 km/h)';
      }

      map.flyTo({
        center: [streetState.lng, streetState.lat],
        zoom: streetState.mode === 'car' ? 17.6 : 19.2,
        pitch: streetState.mode === 'car' ? 74 : 66,
        bearing: streetState.bearing,
        duration: 750
      });

      if (!streetState.rafId) {
        streetState.rafId = requestAnimationFrame(streetTick);
      }
    }

    function exitStreetMode() {
      streetState.active = false;
      streetState.speedMps = 0;
      Object.keys(streetState.keys).forEach((k) => { streetState.keys[k] = false; });
      if (streetState.rafId) {
        cancelAnimationFrame(streetState.rafId);
        streetState.rafId = null;
      }
      const hud = document.getElementById('street-hud');
      if (hud) hud.classList.add('hidden');
      const btn = document.getElementById('btn-street-mode');
      if (btn) {
        btn.classList.remove('active');
        const sp = btn.querySelector('span');
        if (sp) sp.textContent = 'Street Drive';
      }
      const btn3d = document.getElementById('btn-toggle-3d');
      if (btn3d) btn3d.textContent = '3D';

      const bridge = getThreeBridge();
      if (bridge && bridge.navVehicleGroup) {
        bridge.navVehicleGroup.visible = false;
      }

      map.easeTo({ pitch: 56, zoom: 15.8, duration: 550 });
    }

    function toggleStreetVehicleMode() {
      streetState.mode = streetState.mode === 'car' ? 'walk' : 'car';
      const isCar = streetState.mode === 'car';
      streetState.speedMps = isCar
        ? Math.min(20, streetState.speedMps)
        : Math.max(-2.8, Math.min(2.8, streetState.speedMps));
      const vehBtn = document.getElementById('btn-street-vehicle');
      if (vehBtn) {
        vehBtn.textContent = isCar ? '🚗 Mode: Car (72 km/h)' : '🚶 Mode: Walk (10 km/h)';
      }
      const modeLbl = document.getElementById('street-mode-label');
      if (modeLbl) {
        modeLbl.textContent = isCar
          ? 'CAR DRIVE · ROAD SPEED (up to 72 km/h)'
          : 'STREET WALK · FOOTPATH PACE (10 km/h)';
      }
      if (streetState.active) {
        map.easeTo({
          zoom: isCar ? 17.6 : 19.2,
          pitch: isCar ? 74 : 66,
          duration: 380
        });
      }
    }

    function setStreetKey(key, isDown) {
      streetState.keys[key] = !!isDown;
      if (isDown && streetState.active) {
        if (key === 'up' || key === 'ArrowUp' || key === 'KeyW') {
          const kick = streetState.mode === 'car' ? 11 : 3.0;
          if (streetState.speedMps < kick) streetState.speedMps = kick;
        } else if (key === 'down' || key === 'ArrowDown' || key === 'KeyS') {
          const revKick = streetState.mode === 'car' ? -6.5 : -2.2;
          if (streetState.speedMps > revKick) streetState.speedMps = revKick;
        }
      }
    }

    function nudgeStreetStep(dir) {
      if (!streetState.active) return;
      const stepDist = (streetState.mode === 'car' ? 14 : 4.5) * (dir >= 0 ? 1 : -1);
      const rad = (streetState.bearing * Math.PI) / 180;
      const dLat = (stepDist * Math.cos(rad)) / 111320;
      const dLng = (stepDist * Math.sin(rad)) / (111320 * Math.cos((streetState.lat * Math.PI) / 180));
      streetState.lng += dLng;
      streetState.lat += dLat;
      streetState.speedMps = (dir >= 0 ? 1 : -1) * (streetState.mode === 'car' ? 12 : 3.2);
    }

    function resetStreetNorth() {
      if (streetState.active) {
        streetState.bearing = 0;
      }
      if (map && map.easeTo) {
        map.easeTo({ bearing: 0, duration: 450 });
      }
    }

    function streetTick(now) {
      if (!streetState.active) {
        streetState.rafId = null;
        return;
      }

      const dt = Math.min(Math.max((now - streetState.lastTs) / 1000, 0.012), 0.08);
      streetState.lastTs = now;

      const k = streetState.keys;
      const forward = k['KeyW'] || k['ArrowUp'] || k['up'];
      const backward = k['KeyS'] || k['ArrowDown'] || k['down'];
      const left = k['KeyA'] || k['ArrowLeft'] || k['left'];
      const right = k['KeyD'] || k['ArrowRight'] || k['right'];
      const boost = k['ShiftLeft'] || k['ShiftRight'];
      const brake = k['Space'];
      const lookLeft = k['KeyQ'];
      const lookRight = k['KeyE'];

      const maxSpeed = streetState.mode === 'car' ? (boost ? 36 : 20) : (boost ? 6.2 : 2.8);
      const accel = streetState.mode === 'car' ? 22 : 10;

      if (forward) {
        streetState.speedMps = Math.min(maxSpeed, streetState.speedMps + accel * dt);
      } else if (backward) {
        streetState.speedMps = Math.max(-maxSpeed * 0.5, streetState.speedMps - accel * dt);
      } else if (brake) {
        streetState.speedMps *= Math.pow(0.05, dt);
      } else {
        streetState.speedMps *= Math.pow(0.45, dt);
      }

      if (Math.abs(streetState.speedMps) < 0.08 && !forward && !backward) {
        streetState.speedMps = 0;
      }

      const turnRate = streetState.mode === 'car' ? 78 : 115;
      if (left || lookLeft) streetState.bearing = (streetState.bearing - turnRate * dt + 360) % 360;
      if (right || lookRight) streetState.bearing = (streetState.bearing + turnRate * dt) % 360;

      if (streetState.speedMps !== 0) {
        const rad = (streetState.bearing * Math.PI) / 180;
        const dist = streetState.speedMps * dt;
        const dLat = (dist * Math.cos(rad)) / 111320;
        const dLng = (dist * Math.sin(rad)) / (111320 * Math.cos((streetState.lat * Math.PI) / 180));
        streetState.lng += dLng;
        streetState.lat += dLat;
      }

      const bridge = getThreeBridge();
      const elev = bridge ? Math.round(bridge.getTerrainAlt(streetState.lng, streetState.lat)) : 760;

      if (bridge && bridge.navVehicleGroup) {
        if (streetState.mode === 'car') {
          const rad = (streetState.bearing * Math.PI) / 180;
          const aheadLng = streetState.lng + (9 * Math.sin(rad)) / (111320 * Math.cos((streetState.lat * Math.PI) / 180));
          const aheadLat = streetState.lat + (9 * Math.cos(rad)) / 111320;
          const local = bridge.lngLatToLocal(aheadLng, aheadLat, elev);
          bridge.navVehicleGroup.position.set(local.x, local.y, local.z);
          bridge.navVehicleGroup.rotation.y = -rad;
          bridge.navVehicleGroup.visible = true;
        } else {
          bridge.navVehicleGroup.visible = false;
        }
      }

      map.jumpTo({
        center: [streetState.lng, streetState.lat],
        bearing: streetState.bearing,
        pitch: streetState.mode === 'car' ? 74 : 66,
        zoom: streetState.mode === 'car' ? 17.6 : 19.2
      });

      const spdEl = document.getElementById('street-speed');
      if (spdEl) spdEl.textContent = Math.abs(Math.round(streetState.speedMps * 3.6));
      const locEl = document.getElementById('street-locality');
      if (locEl) {
        locEl.textContent = `${findNearestPlaceName(streetState.lng, streetState.lat)} · Elev ${elev} m`;
      }

      streetState.rafId = requestAnimationFrame(streetTick);
    }

    // Global keyboard hooks for Street Mode
    window.addEventListener('keydown', (e) => {
      if (!streetState.active) return;
      const code = e.code || e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
        || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (code === 'Escape') {
        exitStreetMode();
        return;
      }
      setStreetKey(code, true);
      if (e.key === 'w' || e.key === 'W') setStreetKey('KeyW', true);
      if (e.key === 's' || e.key === 'S') setStreetKey('KeyS', true);
      if (e.key === 'a' || e.key === 'A') setStreetKey('KeyA', true);
      if (e.key === 'd' || e.key === 'D') setStreetKey('KeyD', true);
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code || e.key;
      streetState.keys[code] = false;
      if (e.key === 'w' || e.key === 'W') streetState.keys['KeyW'] = false;
      if (e.key === 's' || e.key === 'S') streetState.keys['KeyS'] = false;
      if (e.key === 'a' || e.key === 'A') streetState.keys['KeyA'] = false;
      if (e.key === 'd' || e.key === 'D') streetState.keys['KeyD'] = false;
    });

    return {
      fetchRoute,
      drawRoute,
      clearRoute,
      startNavigation,
      stopNavigation,
      toggleNavPlayPause,
      setTargetSpeedKmh,
      getTargetSpeedKmh: () => navState.targetKmh,
      cycleNavSpeed,
      cycleNavCamera,
      enterStreetMode,
      exitStreetMode,
      toggleStreetVehicleMode,
      setStreetKey,
      nudgeStreetStep,
      resetStreetNorth,
      formatDistance,
      formatDuration,
      toggleVoice: () => {
        voiceEnabled = !voiceEnabled;
        if (!voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
        return voiceEnabled;
      },
      setVoiceEnabled: (val) => {
        voiceEnabled = !!val;
        if (!voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
        return voiceEnabled;
      },
      askSignalNow: () => {
        const sim = getSimEngine ? getSimEngine() : null;
        if (!routeSignals || !routeSignals.length || !sim) {
          const msg = 'No upcoming traffic signals on the current route.';
          speakAnnouncement(msg);
          return msg;
        }
        const minUpcomingDist = navState.active ? navState.distMeters - 5 : -Infinity;
        const nextSig = routeSignals.find((s) => s.distFromStart >= minUpcomingDist);
        if (!nextSig) {
          const msg = 'All traffic signals on your route have been passed.';
          speakAnnouncement(msg);
          return msg;
        }
        const now = sim.getSimNowMs ? sim.getSimNowMs(performance.now()) : performance.now();
        const distToSig = Math.max(0, Math.round(nextSig.distFromStart - (navState.active ? navState.distMeters : 0)));
        const jState = sim.computeJunctionState(nextSig.juncObj, now);
        const poles = jState.poles || jState.poleStates || [];
        const pState = poles.find((p) => p.id === nextSig.activePole.id) || { phase: 'green', remainingSec: 10, waitSec: 0 };
        const waitSec = pState.waitSec !== undefined ? pState.waitSec : pState.remainingSec;
        const zoneLimit = getZoneSpeedLimit(nextSig.junctionName);
        const advisory = computeAdvisorySpeed(distToSig, pState.phase, pState.remainingSec, waitSec, jState.totalCycle || 40, zoneLimit, pState.timerSec || 10);
        const juncCleanName = nextSig.junctionName.split('(')[0].trim();
        const msg = pState.phase === 'green'
          ? `Nearest signal at ${juncCleanName} is ${distToSig} meters ahead. It is green for ${pState.remainingSec} seconds. ${advisory.text}`
          : `Nearest signal at ${juncCleanName} is ${distToSig} meters ahead. It is red, turning green in ${waitSec || pState.remainingSec} seconds. ${advisory.text}`;
        speakAnnouncement(msg);
        return msg;
      },
      getNavSnapshot: () => {
        const sim = getSimEngine ? getSimEngine() : null;
        const now = sim && sim.getSimNowMs ? sim.getSimNowMs(performance.now()) : performance.now();
        const totalDist = (navState.cumDist && navState.cumDist.length) ? navState.cumDist[navState.cumDist.length - 1] : (currentRoute ? currentRoute.distance : 0);
        const distTraveled = navState.active ? navState.distMeters : 0;
        const remainingDist = navState.active ? Math.max(0, totalDist - navState.distMeters) : totalDist;
        const progressPct = totalDist > 0 ? Math.min(100, Math.round((distTraveled / totalDist) * 100)) : 0;
        const targetMps = Math.max(1.3, navState.targetKmh / 3.6);
        const remainingSec = navState.active ? (remainingDist / targetMps) : (currentRoute ? currentRoute.duration : 0);
        const minUpcomingDist = navState.active ? navState.distMeters - 5 : -Infinity;
        const upcoming = (routeSignals || []).filter((s) => s.distFromStart >= minUpcomingDist);
        const totalRouteSignalsCount = (routeSignals || []).length;
        const passedSignalsCount = Math.max(0, totalRouteSignalsCount - upcoming.length);

        const detailedUpcoming = upcoming.map((s) => {
          const distToSig = Math.max(0, Math.round(s.distFromStart - (navState.active ? navState.distMeters : 0)));
          const jState = sim ? sim.computeJunctionState(s.juncObj, now) : { poles: [], totalCycle: 40 };
          const poles = jState.poles || jState.poleStates || [];
          const pState = poles.find((p) => p.id === s.activePole.id) || { phase: 'green', remainingSec: 10, waitSec: 0 };
          const waitSec = pState.waitSec !== undefined ? pState.waitSec : pState.remainingSec;
          const zoneLimit = getZoneSpeedLimit(s.junctionName);
          const advisory = computeAdvisorySpeed(distToSig, pState.phase, pState.remainingSec, waitSec, jState.totalCycle || 40, zoneLimit, pState.timerSec || 10);
          return {
            junctionId: s.junctionId,
            activePoleId: s.activePole ? s.activePole.id : '',
            junctionName: s.junctionName.split('(')[0].trim(),
            fullJunctionName: s.junctionName,
            armLabel: s.activePole.armLabel || '',
            distMeters: distToSig,
            phase: pState.phase,
            remainingSec: pState.remainingSec,
            waitSec,
            totalCycle: jState.totalCycle || 40,
            advisory
          };
        });

        const nextSignalInfo = detailedUpcoming.length ? detailedUpcoming[0] : null;
        const upcomingGates = (routeGates || [])
          .filter((g) => g.distFromStart >= minUpcomingDist)
          .map((g) => {
            const tScale = sim && sim.getTimeScale ? sim.getTimeScale() : navState.speedMult;
            const gSt = typeof MysoreRailway !== 'undefined'
              ? MysoreRailway.computeGateState(g, now, tScale, Date.now())
              : null;
            return {
              id: g.id,
              name: g.name,
              roadName: g.roadName,
              distMeters: Math.max(0, Math.round(g.distFromStart - (navState.active ? navState.distMeters : 0))),
              gateState: gSt
            };
          });
        return {
          hasRoute: !!currentRoute,
          routeSource: currentRoute ? currentRoute.source : '',
          navActive: navState.active,
          paused: navState.paused,
          waitingAtRed: navState.waitingAtRed,
          currentStepInstr: navState.currentStepInstr || '',
          targetKmh: navState.targetKmh,
          totalDist,
          distTraveled,
          remainingDist,
          progressPct,
          totalDuration: currentRoute ? currentRoute.duration : 0,
          remainingSec,
          totalRouteSignalsCount,
          passedSignalsCount,
          upcomingCount: detailedUpcoming.length,
          nextSignal: nextSignalInfo,
          upcomingSignals: detailedUpcoming,
          upcomingGatesCount: upcomingGates.length,
          nextGate: upcomingGates.length ? upcomingGates[0] : null,
          upcomingGates
        };
      },
      isNavActive: () => navState.active,
      isNavPaused: () => navState.paused,
      getUserVehiclePose: () => {
        if (streetState.active) {
          return {
            active: true,
            mode: 'street',
            lng: streetState.lng,
            lat: streetState.lat,
            bearing: streetState.bearing,
            distMeters: 0
          };
        }
        if (navState.active && currentRoute && navState.cumDist && navState.cumDist.length) {
          const pose = sampleRouteAtDistance(navState.distMeters);
          return {
            active: true,
            mode: 'nav',
            lng: pose.lng,
            lat: pose.lat,
            bearing: navState.smoothBearing,
            distMeters: navState.distMeters
          };
        }
        return { active: false };
      },
      speakOnce: (text) => speakAnnouncement(text),
      stopSpeech: () => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try { window.speechSynthesis.cancel(); } catch (_) {}
        }
      },
      isVoiceEnabled: () => voiceEnabled,
      isStreetActive: () => streetState.active,
      computeAdvisorySpeed,
      getZoneSpeedLimit,
      identifyRouteSignals,
      getActiveRouteCoords: () => currentRoute ? currentRoute.coords : null,
      sampleAheadCoords: (offsetMeters = 240) => {
        if (!currentRoute || !currentRoute.coords || currentRoute.coords.length < 2) return null;
        const cum = [0];
        for (let i = 1; i < currentRoute.coords.length; i++) {
          cum.push(cum[i - 1] + haversineMeters(currentRoute.coords[i - 1], currentRoute.coords[i]));
        }
        const total = cum[cum.length - 1] || 0;
        const baseDist = navState.active ? navState.distMeters : 0;
        const targetDist = Math.min(Math.max(40, total - 80), baseDist + offsetMeters);
        let seg = 0;
        while (seg < cum.length - 2 && cum[seg + 1] < targetDist) seg++;
        const segLen = Math.max(0.001, cum[seg + 1] - cum[seg]);
        const t = (targetDist - cum[seg]) / segLen;
        const p1 = currentRoute.coords[seg];
        const p2 = currentRoute.coords[seg + 1];
        return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
      },
      rerouteAvoidingHazards: (hazards, latestHazard = null) => {
        setBlockedHazards(hazards);
        if (!currentRoute || !currentRoute.coords || currentRoute.coords.length < 2) {
          return { rerouted: false, blockedOnRoute: false };
        }
        const hits = findHazardsOnRoute(currentRoute.coords, hazards);
        if (!hits.length) {
          return { rerouted: false, blockedOnRoute: false };
        }

        const wasNav = navState.active;
        let fromCoords = lastOriginCoords || currentRoute.coords[0];
        if (wasNav && navState.cumDist && navState.cumDist.length) {
          const curPose = sampleRouteAtDistance(navState.distMeters);
          fromCoords = [curPose.lng, curPose.lat];
        }
        const toCoords = lastDestCoords || currentRoute.coords[currentRoute.coords.length - 1];
        const detour = computeOfflineRoute(fromCoords, toCoords, lastRouteMode, hazards);
        if (!detour || !detour.coords || detour.coords.length < 2) {
          return { rerouted: false, blockedOnRoute: true };
        }
        detour.source = 'Detour · Avoiding Blocked Road';
        drawRoute(detour, fromCoords, toCoords, lastRouteMode);

        // Refresh UI route summary & steps if present
        const durEl = document.getElementById('route-duration');
        const distEl = document.getElementById('route-distance');
        if (durEl) durEl.textContent = formatDuration(detour.duration);
        if (distEl) distEl.textContent = `${formatDistance(detour.distance)} · via ${detour.source}`;

        if (wasNav) {
          const cum = [0];
          for (let i = 1; i < detour.coords.length; i++) {
            cum.push(cum[i - 1] + haversineMeters(detour.coords[i - 1], detour.coords[i]));
          }
          navState.cumDist = cum;
          navState.distMeters = 0;
          navState.lastUpcomingCount = -1;
          announcedSignalIds.clear();
          announcedGateIds.clear();
          const sp = sampleRouteAtDistance(0);
          navState.smoothBearing = sp.bearing;
        }

        const hz = latestHazard || hits[0];
        const hzLabel = (hz && hz.label) || 'Road Hazard';
        const roadName = (hz && hz.roadName) || 'road ahead';
        speakAnnouncement(`Warning: ${hzLabel} reported on ${roadName}. This road is blocked, do not enter. Changing direction to alternate route.`);
        return {
          rerouted: true,
          blockedOnRoute: true,
          avoidedAll: findHazardsOnRoute(detour.coords, hazards).length === 0,
          detourDistance: detour.distance
        };
      }
    };
  }

  return {
    createController,
    haversineMeters,
    computeBearing,
    formatDistance,
    formatDuration,
    computeOfflineRoute,
    setBlockedHazards,
    getBlockedHazards,
    findHazardsOnRoute
  };
})();
