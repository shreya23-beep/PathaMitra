/**
 * Three.js 3D Architectural Landmarks & Unified Scene Layer for MapLibre GL v5+
 * Renders iconic Mysuru District monuments in true 3D at exact GPS + terrain elevations.
 */

window.MysoreLandmarks3D = (() => {
  const REF_LNGLAT = [76.6547, 12.3039]; // Mysore Palace reference origin

  function createUnifiedThreeLayer(options = {}) {
    let mapInstance = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let refMercator = null;
    let refScale = 1;
    let landmarkGroups = [];
    let fountainParticles = null;
    let simRoot = null;
    let navVehicleGroup = null;
    let visibleLandmarks = true;
    let ambientLight = null;
    let sunLight = null;

    function lngLatToLocal(lng, lat, altMeters = 0) {
      const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], altMeters);
      return {
        x: (mc.x - refMercator.x) / refScale,
        y: (mc.z - refMercator.z) / refScale,
        z: (mc.y - refMercator.y) / refScale
      };
    }

    function getTerrainAlt(lng, lat) {
      if (mapInstance && mapInstance.getTerrain()) {
        const elev = mapInstance.queryTerrainElevation([lng, lat]);
        if (Number.isFinite(elev)) return elev;
      }
      // Offline stepped hill relief elevation match
      const dChamundi = Math.hypot(lng - 76.6706, lat - 12.2725);
      if (dChamundi < 0.0035) return 300;
      if (dChamundi < 0.0075) return 245;
      if (dChamundi < 0.013) return 155;
      if (dChamundi < 0.020) return 75;
      const dBetta = Math.hypot(lng - 76.0910, lat - 12.4660);
      if (dBetta < 0.008) return 190;
      if (dBetta < 0.016) return 90;
      return 0;
    }

    // === PROCEDURAL 3D MONUMENT BUILDERS ===

    function buildMysorePalace() {
      const g = new THREE.Group();
      const cream = new THREE.MeshStandardMaterial({ color: 0xf7e7ce, roughness: 0.55 });
      const sandstone = new THREE.MeshStandardMaterial({ color: 0xd98a6c, roughness: 0.6 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xf5b800, metalness: 0.65, roughness: 0.25 });
      const lawn = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85 });

      // Palace Courtyard Base
      const base = new THREE.Mesh(new THREE.BoxGeometry(150, 3, 110), lawn);
      base.position.y = 1.5;
      g.add(base);

      // Main 3-tier Indo-Saracenic Structure
      const body = new THREE.Mesh(new THREE.BoxGeometry(92, 22, 46), cream);
      body.position.y = 14;
      g.add(body);

      const roofBand = new THREE.Mesh(new THREE.BoxGeometry(95, 4, 49), sandstone);
      roofBand.position.y = 26;
      g.add(roofBand);

      // Central Grand Tower & Golden Dome
      const tower = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 24), cream);
      tower.position.y = 35;
      g.add(tower);

      const centralDome = new THREE.Mesh(
        new THREE.SphereGeometry(11, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
        gold
      );
      centralDome.position.y = 43;
      g.add(centralDome);

      const finial = new THREE.Mesh(new THREE.ConeGeometry(1.8, 9, 10), gold);
      finial.position.y = 54;
      g.add(finial);

      // 4 Flanking Corner Pavilions & Domes
      const offsets = [[-36, -15], [36, -15], [-36, 15], [36, 15]];
      offsets.forEach(([ox, oz]) => {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5, 10, 12), cream);
        turret.position.set(ox, 32, oz);
        g.add(turret);

        const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 14, 10), sandstone);
        dome.position.set(ox, 38, oz);
        g.add(dome);
      });

      return g;
    }

    function buildGopuramTemple(tierCount = 7, colorHex = 0xeab308, accentHex = 0xd97706) {
      const g = new THREE.Group();
      const baseMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
      const tierMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 });
      const goldMat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.6, roughness: 0.25 });

      const courtyard = new THREE.Mesh(new THREE.BoxGeometry(64, 3, 52), baseMat);
      courtyard.position.y = 1.5;
      g.add(courtyard);

      const sanctum = new THREE.Mesh(new THREE.BoxGeometry(36, 12, 30), baseMat);
      sanctum.position.set(-8, 9, 0);
      g.add(sanctum);

      // Stepped Dravidian Gopuram Tower
      let w = 22;
      let d = 16;
      let y = 6;
      for (let i = 0; i < tierCount; i++) {
        const h = 4.2;
        const tier = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 2 === 0 ? tierMat : baseMat);
        tier.position.set(16, y + h / 2, 0);
        g.add(tier);
        y += h;
        w *= 0.82;
        d *= 0.82;
      }

      // Barrel-vault Shala roof + Golden Kalasams
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, w * 1.1, 10), goldMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.set(16, y + 2, 0);
      g.add(crown);

      return g;
    }

    function buildNandiStatue() {
      const g = new THREE.Group();
      const granite = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
      const garland = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 16), new THREE.MeshStandardMaterial({ color: 0xd6d3d1 }));
      plinth.position.y = 2;
      g.add(plinth);

      const torso = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 7), granite);
      torso.position.y = 7.5;
      g.add(torso);

      const head = new THREE.Mesh(new THREE.BoxGeometry(4.5, 5, 4.5), granite);
      head.position.set(6.5, 10, 0);
      g.add(head);

      const neckBand = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.7, 8, 16), garland);
      neckBand.rotation.y = Math.PI / 2;
      neckBand.position.set(4.5, 9, 0);
      g.add(neckBand);

      return g;
    }

    function buildStPhilomena() {
      const g = new THREE.Group();
      const stone = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
      const roof = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });

      const nave = new THREE.Mesh(new THREE.BoxGeometry(36, 22, 74), stone);
      nave.position.y = 11;
      g.add(nave);

      const transept = new THREE.Mesh(new THREE.BoxGeometry(52, 20, 22), stone);
      transept.position.set(0, 10, -10);
      g.add(transept);

      // Twin Iconic Neo-Gothic Spires
      [-11, 11].forEach((x) => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 36, 10), stone);
        tower.position.set(x, 18, 34);
        g.add(tower);

        const spire = new THREE.Mesh(new THREE.ConeGeometry(5.5, 28, 8), roof);
        spire.position.set(x, 50, 34);
        g.add(spire);
      });

      return g;
    }

    function buildWhiteDomedPalace(scaleFactor = 1) {
      const g = new THREE.Group();
      const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.6, roughness: 0.3 });

      const wing = new THREE.Mesh(new THREE.BoxGeometry(84, 16, 36), white);
      wing.position.y = 8;
      g.add(wing);

      const drum = new THREE.Mesh(new THREE.CylinderGeometry(13, 14, 10, 18), white);
      drum.position.y = 21;
      g.add(drum);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(13, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), white);
      dome.position.y = 26;
      g.add(dome);

      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 6, 10), gold);
      lantern.position.y = 40;
      g.add(lantern);

      g.scale.setScalar(scaleFactor);
      return g;
    }

    function buildKRSDamAndFountains() {
      const g = new THREE.Group();
      const stone = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.7 });
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 });

      const damWall = new THREE.Mesh(new THREE.BoxGeometry(280, 18, 18), stone);
      damWall.rotation.y = 0.35;
      damWall.position.y = 9;
      g.add(damWall);

      // Animated Brindavan Garden Fountain Jets
      const fountainGroup = new THREE.Group();
      for (let i = -3; i <= 3; i++) {
        const jet = new THREE.Mesh(new THREE.ConeGeometry(3.2, 16, 10), waterMat);
        jet.position.set(i * 18, 12, 35);
        fountainGroup.add(jet);
      }
      g.add(fountainGroup);
      fountainParticles = fountainGroup;
      return g;
    }

    function buildSomnathpurHoysala() {
      const g = new THREE.Group();
      const soapstone = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.65 });

      const jagati = new THREE.Mesh(new THREE.BoxGeometry(58, 3.5, 58), soapstone);
      jagati.position.y = 1.75;
      g.add(jagati);

      const hall = new THREE.Mesh(new THREE.BoxGeometry(28, 10, 26), soapstone);
      hall.position.y = 8.5;
      g.add(hall);

      // 3 Star-plan Trikuta Vimanas
      [[-15, 0], [0, -15], [0, 15]].forEach(([vx, vz]) => {
        for (let t = 0; t < 4; t++) {
          const r = 7 - t * 1.3;
          const layer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 3.2, 16), soapstone);
          layer.position.set(vx, 6 + t * 3.2, vz);
          g.add(layer);
        }
      });

      return g;
    }

    function buildGoldenTempleBylakuppe() {
      const g = new THREE.Group();
      const crimson = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.25 });

      const hall = new THREE.Mesh(new THREE.BoxGeometry(62, 18, 48), crimson);
      hall.position.y = 9;
      g.add(hall);

      const tier1 = new THREE.Mesh(new THREE.ConeGeometry(36, 9, 4), gold);
      tier1.rotation.y = Math.PI / 4;
      tier1.position.y = 22.5;
      g.add(tier1);

      const tier2 = new THREE.Mesh(new THREE.ConeGeometry(22, 8, 4), gold);
      tier2.rotation.y = Math.PI / 4;
      tier2.position.y = 29;
      g.add(tier2);

      return g;
    }

    function registerLandmark(placeId, coords, builderFn) {
      const group = builderFn();
      const anchor = {
        placeId,
        lng: coords[0],
        lat: coords[1],
        group
      };
      landmarkGroups.push(anchor);
      scene.add(group);
      positionLandmark(anchor);
    }

    function positionLandmark(anchor) {
      const elev = getTerrainAlt(anchor.lng, anchor.lat);
      const pos = lngLatToLocal(anchor.lng, anchor.lat, elev);
      anchor.group.position.set(pos.x, pos.y, pos.z);
    }

    function updateAllLandmarkPositions() {
      landmarkGroups.forEach(positionLandmark);
    }

    // Expose helpers for simulation vehicles & nav player vehicle
    function getSimRoot() {
      return simRoot;
    }

    function createVehicleMesh(type) {
      const g = new THREE.Group();
      if (type === 'bus') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(10, 7, 24),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
        );
        body.position.y = 4.5;
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(9.4, 1.5, 22),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
        );
        roof.position.y = 8.5;
        g.add(body, roof);
      } else if (type === 'auto') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(5.5, 4.2, 9),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 })
        );
        body.position.y = 2.6;
        const hood = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, 2.4, 7.5),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
        );
        hood.position.y = 5.8;
        g.add(body, hood);
      } else if (type === 'ambulance') {
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.08 });
        const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.3, roughness: 0.28 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });

        // Main white patient cabin
        const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.5, 15.0), whiteMat);
        body.position.set(0, 2.8, -1.2);

        // Front cab hood & windshield
        const hood = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 4.6), whiteMat);
        hood.position.set(0, 1.95, 8.2);
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.8, 1.8), darkMat);
        windshield.position.set(0, 3.65, 7.0);

        // Red medical stripes along lower sides & rear
        const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.9, 19.2), redMat);
        sideStripe.position.set(0, 1.8, 0.8);

        // 3D Red Cross (+) on Roof & Rear Door
        const roofCrossA = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.4, 1.2), redMat);
        roofCrossA.position.set(0, 5.25, -2.0);
        const roofCrossB = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 3.8), redMat);
        roofCrossB.position.set(0, 5.25, -2.0);

        const rearCrossA = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 0.4), redMat);
        rearCrossA.position.set(0, 3.3, -8.85);
        const rearCrossB = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.0, 0.4), redMat);
        rearCrossB.position.set(0, 3.3, -8.85);

        // Dual Flashing Red & Blue Emergency Lightbar
        const lightRedMat = new THREE.MeshStandardMaterial({
          color: 0xff2e2e,
          emissive: 0xff0000,
          emissiveIntensity: 1.0,
          roughness: 0.15
        });
        const lightBlueMat = new THREE.MeshStandardMaterial({
          color: 0x3b82f6,
          emissive: 0x1d4ed8,
          emissiveIntensity: 1.0,
          roughness: 0.15
        });
        const lightRed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.6), lightRedMat);
        lightRed.position.set(-1.55, 5.55, 4.4);
        const lightBlue = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.6), lightBlueMat);
        lightBlue.position.set(1.55, 5.55, 4.4);

        g.userData.lightRed = lightRed;
        g.userData.lightBlue = lightBlue;
        g.add(body, hood, windshield, sideStripe, roofCrossA, roofCrossB, rearCrossA, rearCrossB, lightRed, lightBlue);
      } else if (type === 'whitecar') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, 2.8, 10.6),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 })
        );
        body.position.y = 1.9;
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(4.6, 1.5, 5.4),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 })
        );
        roof.position.set(0, 4.0, -0.3);
        g.add(body, roof);
      } else if (type === 'train') {
        const locoBody = new THREE.Mesh(
          new THREE.BoxGeometry(7.6, 6.2, 22),
          new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35 })
        );
        locoBody.position.set(0, 3.6, 0);
        const locoBand = new THREE.Mesh(
          new THREE.BoxGeometry(7.8, 1.8, 22.2),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
        );
        locoBand.position.set(0, 4.2, 0);
        const headlamp = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 1.2, 0.8),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 })
        );
        headlamp.position.set(0, 4.5, 11.2);
        const coachMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 });
        for (const zOff of [-25, -50]) {
          const coach = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.6, 21), coachMat);
          coach.position.set(0, 3.3, zOff);
          const coachRoof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.9, 21), roofMat);
          coachRoof.position.set(0, 6.4, zOff);
          g.add(coach, coachRoof);
        }
        g.add(locoBody, locoBand, headlamp);
      } else if (type === 'boat') {
        const hull = new THREE.Mesh(
          new THREE.BoxGeometry(7, 3, 18),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
        );
        hull.position.y = 1.5;
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(5.5, 2.5, 10),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 })
        );
        canopy.position.y = 4.2;
        g.add(hull, canopy);
      } else if (type === 'player') {
        const chassis = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 3.6, 14.5),
          new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.35, roughness: 0.25, emissive: 0x7f1d1d, emissiveIntensity: 0.35 })
        );
        chassis.position.y = 2.6;
        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(5.6, 2.8, 7.2),
          new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.2 })
        );
        cabin.position.set(0, 5.4, -0.6);
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 0.5, 14.7),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4 })
        );
        stripe.position.set(0, 4.5, 0);
        g.add(chassis, cabin, stripe);
      } else {
        const car = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, 3.4, 11),
          new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35 })
        );
        car.position.y = 2.2;
        g.add(car);
      }
      return g;
    }

    function createHazardMesh(type = 'fallen_tree') {
      const g = new THREE.Group();
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.35, roughness: 0.35 });
      const barrierMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });

      if (type === 'fallen_tree') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(1.4, 1.9, 18, 10),
          new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
        );
        trunk.rotation.z = Math.PI / 2;
        trunk.position.set(0, 1.8, 0);
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
        for (const [fx, fy, fz, r] of [[-5, 3.2, 0, 3.8], [-2, 3.8, 2.2, 3.3], [-3.5, 3.0, -2.4, 3.1], [2, 3.0, 0.8, 2.6]]) {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), foliageMat);
          leaf.position.set(fx, fy, fz);
          g.add(leaf);
        }
        g.add(trunk);
      } else if (type === 'pipe_leak') {
        const waterPool = new THREE.Mesh(
          new THREE.CylinderGeometry(11, 11, 0.6, 20),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.72, roughness: 0.15 })
        );
        waterPool.position.y = 0.4;
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(1.4, 1.4, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 })
        );
        pipe.rotation.z = Math.PI / 2;
        pipe.position.y = 1.6;
        const geyser = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 2.4, 11, 12),
          new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.55, transparent: true, opacity: 0.85 })
        );
        geyser.position.y = 6.2;
        g.add(waterPool, pipe, geyser);
      } else {
        // Monsoon waterlogging or dam/bund breach flood surge
        const flood = new THREE.Mesh(
          new THREE.BoxGeometry(20, 1.1, 20),
          new THREE.MeshStandardMaterial({ color: type === 'dam_break' ? 0x0369a1 : 0x0284c7, transparent: true, opacity: 0.76, roughness: 0.12 })
        );
        flood.position.y = 0.7;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(16, 2.8, 2.2), barrierMat);
        wall.position.set(0, 1.8, -8);
        g.add(flood, wall);
      }

      // Flashing hazard warning cones flanking blockage
      for (const cx of [-7.5, 7.5]) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.6, 8), coneMat);
        cone.position.set(cx, 1.9, 5.5);
        g.add(cone);
      }
      return g;
    }

    const customLayer = {
      id: 'mysore-3d-world',
      type: 'custom',
      renderingMode: '3d',

      onAdd(map, gl) {
        mapInstance = map;
        camera = new THREE.PerspectiveCamera();
        scene = new THREE.Scene();

        refMercator = maplibregl.MercatorCoordinate.fromLngLat(REF_LNGLAT, 0);
        refScale = refMercator.meterInMercatorCoordinateUnits();

        ambientLight = new THREE.AmbientLight(0xffffff, 0.78);
        scene.add(ambientLight);

        sunLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
        sunLight.position.set(300, 600, 200);
        scene.add(sunLight);

        renderer = new THREE.WebGLRenderer({
          canvas: map.getCanvas(),
          context: gl,
          antialias: true
        });
        renderer.autoClear = false;

        // Build Iconic Mysuru District Landmarks
        registerLandmark('mysore-palace', [76.6547, 12.3039], buildMysorePalace);
        registerLandmark('chamundi-hill', [76.6706, 12.2725], () => buildGopuramTemple(7, 0xfacc15, 0xd97706));
        registerLandmark('nandi-statue', [76.6716, 12.2784], buildNandiStatue);
        registerLandmark('st-philomena', [76.6583, 12.3211], buildStPhilomena);
        registerLandmark('lalitha-mahal', [76.6930, 12.2980], () => buildWhiteDomedPalace(1.0));
        registerLandmark('infosys-mysore', [76.5978, 12.3633], () => buildWhiteDomedPalace(1.25));
        registerLandmark('krs-brindavan', [76.5761, 12.4261], buildKRSDamAndFountains);
        registerLandmark('nanjangud-temple', [76.6836, 12.1195], () => buildGopuramTemple(8, 0xfbbf24, 0xb45309));
        registerLandmark('somnathpur', [76.8816, 12.2758], buildSomnathpurHoysala);
        registerLandmark('bylakuppe', [75.9947, 12.4322], buildGoldenTempleBylakuppe);

        simRoot = new THREE.Group();
        scene.add(simRoot);

        navVehicleGroup = createVehicleMesh('player');
        navVehicleGroup.visible = false;
        scene.add(navVehicleGroup);

        // Re-snap landmarks when terrain tiles stream in
        map.on('sourcedata', (e) => {
          if (e.sourceId === 'terrarium-dem' && e.isSourceLoaded) {
            updateAllLandmarkPositions();
          }
        });

        if (typeof options.onReady === 'function') {
          options.onReady({
            lngLatToLocal,
            getTerrainAlt,
            createVehicleMesh,
            createHazardMesh,
            simRoot,
            navVehicleGroup,
            updateAllLandmarkPositions
          });
        }
      },

      render(gl, args) {
        if (!scene || !camera || !renderer) return;

        // Animate KRS fountain jets subtly
        if (fountainParticles && visibleLandmarks) {
          const t = performance.now() * 0.004;
          fountainParticles.children.forEach((jet, idx) => {
            jet.scale.y = 0.75 + 0.35 * Math.sin(t + idx);
          });
        }

        const rotateX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
        const l = new THREE.Matrix4()
          .makeTranslation(refMercator.x, refMercator.y, refMercator.z)
          .scale(new THREE.Vector3(refScale, -refScale, refScale))
          .multiply(rotateX);

        const mainMatrix =
          (args && args.defaultProjectionData && args.defaultProjectionData.mainMatrix) ||
          (args && args.modelViewProjectionMatrix) ||
          args;

        const m = new THREE.Matrix4().fromArray(mainMatrix);
        camera.projectionMatrix = m.multiply(l);

        renderer.resetState();
        renderer.render(scene, camera);
        mapInstance.triggerRepaint();
      }
    };

    function setLandmarksVisible(show) {
      visibleLandmarks = show;
      landmarkGroups.forEach((a) => { a.group.visible = show; });
    }

    function setAtmosphereLight(mode) {
      if (!ambientLight || !sunLight) return;
      if (mode === 'sunset') {
        ambientLight.intensity = 0.65;
        ambientLight.color.setHex(0xffedd5);
        sunLight.intensity = 1.1;
        sunLight.color.setHex(0xfb923c);
      } else if (mode === 'night') {
        ambientLight.intensity = 0.45;
        ambientLight.color.setHex(0x93c5fd);
        sunLight.intensity = 0.55;
        sunLight.color.setHex(0x60a5fa);
      } else {
        ambientLight.intensity = 0.8;
        ambientLight.color.setHex(0xffffff);
        sunLight.intensity = 0.95;
        sunLight.color.setHex(0xfffbeb);
      }
    }

    return {
      customLayer,
      setLandmarksVisible,
      setAtmosphereLight,
      updateAllLandmarkPositions,
      lngLatToLocal,
      getTerrainAlt,
      createVehicleMesh,
      getSimRoot
    };
  }

  return { createUnifiedThreeLayer };
})();
