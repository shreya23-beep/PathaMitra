/**
 * Comprehensive Mysore (Mysuru) District GIS Dataset
 * - District & 9 Taluk GeoJSON polygons
 * - 80+ Curated Locations (Taluks, Heritage, Lakes, Hills, Towns, City Neighborhoods, Transport)
 * - Real Road & River Corridors for Live Traffic/Boat Simulation & Offline Routing Fallback
 */

window.MYSORE_DATA = (() => {
  // Mysore District Bounding Box for geocoding & map framing
  const DISTRICT_BOUNDS = [
    [75.85, 11.65], // SW
    [77.18, 12.68]  // NE
  ];

  const DISTRICT_CENTER = [76.6547, 12.3039]; // Mysore Palace

  // Approximate outer boundary of Mysuru District (clockwise GeoJSON polygon)
  const DISTRICT_BOUNDARY = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: { name: 'Mysuru District', state: 'Karnataka' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [75.92, 12.46], [76.08, 12.53], [76.22, 12.64], [76.38, 12.62],
          [76.48, 12.50], [76.62, 12.44], [76.78, 12.39], [76.96, 12.35],
          [77.10, 12.26], [77.08, 12.14], [76.94, 12.08], [76.80, 12.00],
          [76.65, 11.93], [76.48, 11.83], [76.32, 11.74], [76.16, 11.86],
          [76.10, 12.04], [76.14, 12.20], [75.97, 12.32], [75.92, 12.46]
        ]]
      }
    }]
  };

  // Approximate Taluk Zones (9 Taluks of Mysuru District)
  const TALUKS_GEOJSON = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Mysuru Taluk', color: '#4285F4', hq: [76.6531, 12.3086], area: '815 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.48, 12.42], [76.76, 12.40], [76.80, 12.20], [76.50, 12.18], [76.48, 12.42]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Nanjangud Taluk', color: '#EA4335', hq: [76.6840, 12.1176], area: '981 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.50, 12.18], [76.82, 12.20], [76.84, 11.96], [76.48, 11.96], [76.50, 12.18]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'T. Narasipura Taluk', color: '#FBBC04', hq: [76.9036, 12.2125], area: '603 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.78, 12.38], [77.08, 12.28], [77.06, 12.10], [76.81, 12.12], [76.78, 12.38]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Hunsur Taluk', color: '#34A853', hq: [76.2928, 12.3036], area: '897 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.14, 12.42], [76.48, 12.42], [76.49, 12.14], [76.16, 12.14], [76.14, 12.42]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Periyapatna Taluk', color: '#8E24AA', hq: [76.0988, 12.3372], area: '815 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[75.92, 12.46], [76.18, 12.46], [76.16, 12.16], [75.96, 12.28], [75.92, 12.46]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'K.R. Nagar Taluk', color: '#00897B', hq: [76.3900, 12.4600], area: '420 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.30, 12.56], [76.52, 12.52], [76.50, 12.39], [76.30, 12.40], [76.30, 12.56]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Saligrama Taluk', color: '#039BE5', hq: [76.2700, 12.5700], area: '205 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.14, 12.64], [76.34, 12.63], [76.32, 12.45], [76.14, 12.46], [76.14, 12.64]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'H.D. Kote Taluk', color: '#2E7D32', hq: [76.3280, 11.9980], area: '1050 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.12, 12.16], [76.42, 12.15], [76.40, 11.82], [76.12, 11.94], [76.12, 12.16]]]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Sargur Taluk', color: '#F4511E', hq: [76.3970, 11.9970], area: '560 km²' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[76.32, 12.10], [76.54, 12.08], [76.52, 11.76], [76.28, 11.78], [76.32, 12.10]]]
        }
      }
    ]
  };

  // Curated Places across every part of Mysuru District
  // categories: 'taluk', 'heritage', 'nature', 'lake', 'urban', 'transport', 'village'
  const PLACES = [
    // === HERITAGE & ICONIC LANDMARKS ===
    {
      id: 'mysore-palace',
      name: 'Mysore Palace (Amba Vilas)',
      subtitle: 'Royal Heritage Landmark · Mysuru City',
      category: 'heritage',
      taluk: 'Mysuru',
      coords: [76.6547, 12.3039],
      camera: { zoom: 17.0, pitch: 62, bearing: -25 },
      elevation: 763,
      landmark3d: true,
      description: 'Seat of the Wadiyar dynasty and centerpiece of Mysuru, featuring Indo-Saracenic domes, Durbar Hall, and illuminated gardens.'
    },
    {
      id: 'chamundi-hill',
      name: 'Chamundi Hill & Temple',
      subtitle: 'Sacred Hilltop · 1,065m Elevation',
      category: 'heritage',
      taluk: 'Mysuru',
      coords: [76.6706, 12.2725],
      camera: { zoom: 16.0, pitch: 66, bearing: 35 },
      elevation: 1065,
      landmark3d: true,
      description: 'Iconic 1,000-step hill overlooking Mysuru city, crowned by Sri Chamundeshwari Temple and panoramic viewpoints.'
    },
    {
      id: 'nandi-statue',
      name: 'Chamundi Hill Nandi Statue',
      subtitle: 'Monolithic 1659 Carving · Chamundi Hill',
      category: 'heritage',
      taluk: 'Mysuru',
      coords: [76.6716, 12.2784],
      camera: { zoom: 17.2, pitch: 65, bearing: -40 },
      elevation: 952,
      landmark3d: true,
      description: '16-foot monolithic granite Nandi carved in 1659 CE along the eastern slope of Chamundi Hill.'
    },
    {
      id: 'st-philomena',
      name: "St. Philomena's Cathedral",
      subtitle: 'Neo-Gothic Twin Spires · Mysuru',
      category: 'heritage',
      taluk: 'Mysuru',
      coords: [76.6583, 12.3211],
      camera: { zoom: 17.2, pitch: 64, bearing: 20 },
      elevation: 768,
      landmark3d: true,
      description: 'One of the tallest churches in Asia with twin 175-foot Neo-Gothic spires built in 1936.'
    },
    {
      id: 'lalitha-mahal',
      name: 'Lalitha Mahal Palace',
      subtitle: 'Renaissance White Palace · Mysuru',
      category: 'heritage',
      taluk: 'Mysuru',
      coords: [76.6930, 12.2980],
      camera: { zoom: 16.8, pitch: 60, bearing: -55 },
      elevation: 782,
      landmark3d: true,
      description: 'Grand white palace at the foot of Chamundi Hill inspired by St. Paul’s Cathedral, built in 1921.'
    },
    {
      id: 'jaganmohan-palace',
      name: 'Jaganmohan Palace & Art Gallery',
      subtitle: 'Historic Royal Gallery · Mysuru',
      category: 'heritage',
      taluk: 'Mysuru',
      coords: [76.6498, 12.3075],
      camera: { zoom: 17.2, pitch: 58, bearing: 15 },
      elevation: 766,
      description: '1861 royal palace housing Raja Ravi Varma paintings and Mysore traditional art.'
    },
    {
      id: 'krs-brindavan',
      name: 'KRS Dam & Brindavan Gardens',
      subtitle: 'Kaveri Reservoir & Terraced Gardens',
      category: 'lake',
      taluk: 'Mysuru / Mandya Border',
      coords: [76.5761, 12.4261],
      camera: { zoom: 15.8, pitch: 60, bearing: 70 },
      elevation: 752,
      landmark3d: true,
      description: 'Krishna Raja Sagara Dam built across River Kaveri in 1932 with illuminated musical fountains.'
    },
    {
      id: 'somnathpur',
      name: 'Somnathpur Chennakeshava Temple',
      subtitle: 'UNESCO World Heritage Hoysala Temple',
      category: 'heritage',
      taluk: 'T. Narasipura',
      coords: [76.8816, 12.2758],
      camera: { zoom: 17.0, pitch: 62, bearing: -15 },
      elevation: 662,
      landmark3d: true,
      description: '1258 CE Trikuta Hoysala architectural masterpiece on the banks of the Kaveri.'
    },
    {
      id: 'talakadu',
      name: 'Talakadu & Panchalinga Temples',
      subtitle: 'Buried Sand-Dune Temple Town · Kaveri',
      category: 'heritage',
      taluk: 'T. Narasipura',
      coords: [77.0300, 12.2200],
      camera: { zoom: 15.6, pitch: 58, bearing: 25 },
      elevation: 645,
      description: 'Ancient temple town famous for Vaidyanatheswara Temple and golden river sand dunes along the Kaveri.'
    },
    {
      id: 'nanjangud-temple',
      name: 'Srikanteshwara Temple, Nanjangud',
      subtitle: 'Dakshina Kashi · Kabini Riverbank',
      category: 'heritage',
      taluk: 'Nanjangud',
      coords: [76.6836, 12.1195],
      camera: { zoom: 16.8, pitch: 62, bearing: 10 },
      elevation: 658,
      landmark3d: true,
      description: 'Monumental Dravidian temple on the southern bank of River Kapila (Kabini).'
    },
    {
      id: 'bylakuppe',
      name: 'Bylakuppe Golden Temple (Namdroling)',
      subtitle: 'Tibetan Monastery · Periyapatna',
      category: 'heritage',
      taluk: 'Periyapatna',
      coords: [75.9947, 12.4322],
      camera: { zoom: 16.5, pitch: 60, bearing: -30 },
      elevation: 845,
      landmark3d: true,
      description: 'Largest Nyingma Tibetan Buddhist settlement & Golden Temple in South India.'
    },
    {
      id: 'folk-museum',
      name: 'Folklore Museum (Manasagangotri)',
      subtitle: 'Jayalakshmi Vilas Mansion · UoM',
      category: 'heritage',
      taluk: 'Mysuru',
      coords: [76.6218, 12.3133],
      camera: { zoom: 16.8, pitch: 58, bearing: 0 },
      elevation: 775,
      description: 'Heritage mansion inside University of Mysore campus with Karnataka folk arts.'
    },

    // === ALL 9 TALUK HEADQUARTERS ===
    {
      id: 'taluk-mysuru',
      name: 'Mysuru City (Taluk & District HQ)',
      subtitle: 'Cultural Capital of Karnataka',
      category: 'taluk',
      taluk: 'Mysuru',
      coords: [76.6531, 12.3086],
      camera: { zoom: 13.8, pitch: 55, bearing: -15 },
      elevation: 765,
      description: 'Historic royal city and administrative headquarters of Mysuru District.'
    },
    {
      id: 'taluk-nanjangud',
      name: 'Nanjangud Taluk HQ',
      subtitle: 'Industrial & Temple Town · NH-766',
      category: 'taluk',
      taluk: 'Nanjangud',
      coords: [76.6840, 12.1176],
      camera: { zoom: 14.5, pitch: 55, bearing: 0 },
      elevation: 657,
      description: 'Major town south of Mysuru on the banks of the Kabini River.'
    },
    {
      id: 'taluk-hunsur',
      name: 'Hunsur Taluk HQ',
      subtitle: 'Gateway to Nagarahole & Coorg · NH-275',
      category: 'taluk',
      taluk: 'Hunsur',
      coords: [76.2928, 12.3036],
      camera: { zoom: 14.5, pitch: 55, bearing: -10 },
      elevation: 792,
      description: 'Bustling western taluk headquarters situated along the Lakshmana Tirtha River.'
    },
    {
      id: 'taluk-periyapatna',
      name: 'Periyapatna Taluk HQ',
      subtitle: 'Western Highlands · Near Kodagu',
      category: 'taluk',
      taluk: 'Periyapatna',
      coords: [76.0988, 12.3372],
      camera: { zoom: 14.5, pitch: 55, bearing: 15 },
      elevation: 844,
      description: 'Scenic highland taluk bordering Kodagu, known for Bettadapura Hill and Bylakuppe.'
    },
    {
      id: 'taluk-krnagar',
      name: 'K.R. Nagar (Krishnarajanagara) Taluk HQ',
      subtitle: 'Kaveri Basin Town',
      category: 'taluk',
      taluk: 'K.R. Nagar',
      coords: [76.3900, 12.4600],
      camera: { zoom: 14.5, pitch: 55, bearing: 10 },
      elevation: 780,
      description: 'Agricultural hub on the banks of the Kaveri River, known for Chunchanakatte Falls.'
    },
    {
      id: 'taluk-hdkote',
      name: 'H.D. Kote (Heggadadevanakote) Taluk HQ',
      subtitle: 'Kabini Wildlife & Forest Taluk',
      category: 'taluk',
      taluk: 'H.D. Kote',
      coords: [76.3280, 11.9980],
      camera: { zoom: 14.4, pitch: 55, bearing: -20 },
      elevation: 725,
      description: 'Forested southern taluk home to Kabini Dam, backwaters, and Nagarahole Tiger Reserve.'
    },
    {
      id: 'taluk-tnarasipura',
      name: 'T. Narasipura Taluk HQ',
      subtitle: 'Triveni Sangama · Kaveri & Kabini',
      category: 'taluk',
      taluk: 'T. Narasipura',
      coords: [76.9036, 12.2125],
      camera: { zoom: 14.5, pitch: 55, bearing: 20 },
      elevation: 650,
      description: 'Sacred confluence of Kaveri, Kabini, and Spatika Sarovara rivers.'
    },
    {
      id: 'taluk-sargur',
      name: 'Sargur Taluk HQ',
      subtitle: 'Southern Eco-Tourism & Kabini Gateway',
      category: 'taluk',
      taluk: 'Sargur',
      coords: [76.3970, 11.9970],
      camera: { zoom: 14.6, pitch: 55, bearing: -10 },
      elevation: 718,
      description: 'Newly formed taluk near Kabini reservoir and Nugu Wildlife Sanctuary.'
    },
    {
      id: 'taluk-saligrama',
      name: 'Saligrama Taluk HQ',
      subtitle: 'Northern Heritage & Ramanuja Town',
      category: 'taluk',
      taluk: 'Saligrama',
      coords: [76.2700, 12.5700],
      camera: { zoom: 14.6, pitch: 55, bearing: 5 },
      elevation: 805,
      description: 'Northernmost taluk of Mysuru district, rich in Vaishnava & Jain heritage.'
    },

    // === LAKES, DAMS & WATERFALLS ===
    {
      id: 'karanji-lake',
      name: 'Karanji Lake & Aviary',
      subtitle: 'Butterfly Park & Boating · Mysuru',
      category: 'lake',
      taluk: 'Mysuru',
      coords: [76.6745, 12.3031],
      camera: { zoom: 16.0, pitch: 56, bearing: 30 },
      elevation: 756,
      description: '90-acre urban nature lake at the base of Chamundi Hill with India’s largest walk-through aviary.'
    },
    {
      id: 'kukkarahalli-lake',
      name: 'Kukkarahalli Lake',
      subtitle: 'Heritage Birding & Jogging Trail · Mysuru',
      category: 'lake',
      taluk: 'Mysuru',
      coords: [76.6305, 12.3106],
      camera: { zoom: 16.0, pitch: 55, bearing: -25 },
      elevation: 769,
      description: '1864 crescent-shaped lake nestled beside University of Mysore.'
    },
    {
      id: 'lingambudhi-lake',
      name: 'Lingambudhi Lake & Botanical Park',
      subtitle: 'Biodiversity Wetland · South-West Mysuru',
      category: 'lake',
      taluk: 'Mysuru',
      coords: [76.6095, 12.2682],
      camera: { zoom: 15.8, pitch: 55, bearing: 10 },
      elevation: 758,
      description: 'Major freshwater lake supporting over 180 migratory and resident bird species.'
    },
    {
      id: 'kabini-dam',
      name: 'Kabini Reservoir & Dam (Beechanahalli)',
      subtitle: 'Wildlife Backwaters · H.D. Kote',
      category: 'lake',
      taluk: 'H.D. Kote',
      coords: [76.3528, 11.9735],
      camera: { zoom: 14.2, pitch: 60, bearing: -35 },
      elevation: 695,
      description: 'Famous wildlife backwaters separating Nagarahole and Bandipur forest corridors.'
    },
    {
      id: 'nugu-dam',
      name: 'Nugu Reservoir & Wildlife Sanctuary',
      subtitle: 'Birwal · H.D. Kote / Sargur',
      category: 'lake',
      taluk: 'Sargur',
      coords: [76.4472, 11.9461],
      camera: { zoom: 14.5, pitch: 58, bearing: 20 },
      elevation: 710,
      description: 'Scenic dam across Nugu River bordered by dry deciduous forest.'
    },
    {
      id: 'chunchanakatte',
      name: 'Chunchanakatte Falls',
      subtitle: 'Kaveri Cascade & Kodandarama Temple',
      category: 'lake',
      taluk: 'K.R. Nagar',
      coords: [76.2980, 12.5025],
      camera: { zoom: 15.8, pitch: 60, bearing: 40 },
      elevation: 770,
      description: '60-foot wide waterfall on River Kaveri with mythological significance.'
    },
    {
      id: 'balmuri-falls',
      name: 'Balmuri & Edmuri Falls',
      subtitle: 'Kaveri Check Dam · Near KRS',
      category: 'lake',
      taluk: 'Mysuru Border',
      coords: [76.6050, 12.4044],
      camera: { zoom: 16.0, pitch: 56, bearing: 15 },
      elevation: 725,
      description: 'Popular stepped river cascade along the Kaveri downstream of KRS.'
    },
    {
      id: 'ranganathittu',
      name: 'Ranganathittu Bird Sanctuary',
      subtitle: 'Kaveri River Islands · Ramsar Site',
      category: 'nature',
      taluk: 'Mysuru Border',
      coords: [76.6567, 12.4244],
      camera: { zoom: 15.8, pitch: 56, bearing: -15 },
      elevation: 705,
      description: 'Six rocky river islets hosting painted storks, pelicans, and marsh crocodiles.'
    },

    // === HILLS, ZOO & WILDLIFE PARKS ===
    {
      id: 'mysore-zoo',
      name: 'Sri Chamarajendra Zoological Gardens (Mysuru Zoo)',
      subtitle: '1892 Royal Zoo · Indiranagar',
      category: 'nature',
      taluk: 'Mysuru',
      coords: [76.6641, 12.3022],
      camera: { zoom: 16.5, pitch: 58, bearing: -20 },
      elevation: 760,
      description: 'One of India’s oldest and finest conservation zoos spread across 157 acres.'
    },
    {
      id: 'nagarahole',
      name: 'Nagarahole Tiger Reserve (Veeranahosahalli Gate)',
      subtitle: 'Rajiv Gandhi National Park · Hunsur/H.D. Kote',
      category: 'nature',
      taluk: 'Hunsur / H.D. Kote',
      coords: [76.1780, 12.1650],
      camera: { zoom: 13.5, pitch: 60, bearing: -35 },
      elevation: 820,
      description: 'Prime Nilgiri Biosphere Reserve tiger & elephant habitat stretching to Kabini.'
    },
    {
      id: 'kabini-safari',
      name: 'Kabini Jungle Lodges & Safari Zone',
      subtitle: 'Karapura · H.D. Kote',
      category: 'nature',
      taluk: 'H.D. Kote',
      coords: [76.2650, 11.9420],
      camera: { zoom: 14.5, pitch: 58, bearing: 45 },
      elevation: 715,
      description: 'World-renowned safari zone known for black panthers, Asiatic elephants, and tigers.'
    },
    {
      id: 'bettadapura-hill',
      name: 'Bettadapura (Sidlu Mallikarjuna Hill)',
      subtitle: '989m Sacred Peak · Periyapatna',
      category: 'nature',
      taluk: 'Periyapatna',
      coords: [76.0910, 12.4660],
      camera: { zoom: 14.8, pitch: 66, bearing: 20 },
      elevation: 989,
      description: 'Dramatic conical hill with 3,000+ stone steps leading to Sidlu Mallikarjuna Temple.'
    },
    {
      id: 'bandipur-gate',
      name: 'Bandipur Tiger Reserve Entrance',
      subtitle: 'Southern Highway NH-766 · Gundlupet Border',
      category: 'nature',
      taluk: 'Nanjangud / Gundlupet Border',
      coords: [76.6280, 11.6710],
      camera: { zoom: 13.8, pitch: 60, bearing: 0 },
      elevation: 980,
      description: 'Southern forest gateway connecting Mysuru District to the Nilgiri hills.'
    },

    // === TRANSPORT, TECH & EDUCATION HUBS ===
    {
      id: 'infosys-mysore',
      name: 'Infosys Global Education Centre',
      subtitle: 'Hebbal Industrial Area · Mysuru',
      category: 'transport',
      taluk: 'Mysuru',
      coords: [76.5978, 12.3633],
      camera: { zoom: 16.0, pitch: 60, bearing: -25 },
      elevation: 772,
      landmark3d: true,
      description: '337-acre corporate university campus famous for its Greco-Roman domed multiplex & library.'
    },
    {
      id: 'mysuru-airport',
      name: 'Mysuru Airport (MYQ · Mandakalli)',
      subtitle: 'Domestic Airport · NH-766 South',
      category: 'transport',
      taluk: 'Mysuru',
      coords: [76.6557, 12.2300],
      camera: { zoom: 15.2, pitch: 55, bearing: 30 },
      elevation: 715,
      description: 'Regional airport serving Mysuru along the Nanjangud highway corridor.'
    },
    {
      id: 'mysuru-junction',
      name: 'Mysuru Junction Railway Station (MYS)',
      subtitle: 'Central Rail Hub · Medar Block',
      category: 'transport',
      taluk: 'Mysuru',
      coords: [76.6451, 12.3168],
      camera: { zoom: 16.5, pitch: 58, bearing: 10 },
      elevation: 767,
      description: 'Historic railway terminus with the Mysuru Rail Museum nearby.'
    },
    {
      id: 'ksrtc-suburban',
      name: 'Mysuru Suburban KSRTC Bus Stand',
      subtitle: 'Central District Transit Terminal',
      category: 'transport',
      taluk: 'Mysuru',
      coords: [76.6581, 12.3125],
      camera: { zoom: 16.8, pitch: 58, bearing: -15 },
      elevation: 763,
      description: 'Primary intercity bus hub connecting all 9 taluks and Bengaluru.'
    },
    {
      id: 'uom-manasagangotri',
      name: 'University of Mysore (Manasagangotri)',
      subtitle: 'Academic Campus · Bogadi Road',
      category: 'transport',
      taluk: 'Mysuru',
      coords: [76.6200, 12.3120],
      camera: { zoom: 15.6, pitch: 55, bearing: 15 },
      elevation: 774,
      description: 'Founded in 1916; expansive green campus beside Kukkarahalli Lake.'
    },
    {
      id: 'cftri',
      name: 'CSIR-CFTRI & Cheluvamba Mansion',
      subtitle: 'Food Tech Research Institute · Yadavagiri',
      category: 'transport',
      taluk: 'Mysuru',
      coords: [76.6410, 12.3208],
      camera: { zoom: 16.4, pitch: 58, bearing: -10 },
      elevation: 771,
      description: 'Premier national food science institute housed in the heritage Cheluvamba Mansion.'
    },

    // === MYSURU CITY NEIGHBORHOODS & LAYOUTS ===
    { id: 'nb-gokulam', name: 'Gokulam', subtitle: 'Yoga Hub & Residential Layout · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6238, 12.3282], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 778, description: 'Leafy north-west Mysuru neighborhood renowned worldwide for Ashtanga Yoga shalas.' },
    { id: 'nb-vijaynagar', name: 'Vijayanagar (1st–4th Stage)', subtitle: 'West Mysuru Residential Zone', category: 'urban', taluk: 'Mysuru', coords: [76.6090, 12.3320], camera: { zoom: 15.2, pitch: 55, bearing: -10 }, elevation: 779, description: 'Major planned residential and commercial corridor along Hunsur Road & Ring Road.' },
    { id: 'nb-kuvempunagar', name: 'Kuvempunagar', subtitle: 'South-West Urban Hub · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6265, 12.2855], camera: { zoom: 15.6, pitch: 55, bearing: 10 }, elevation: 762, description: 'Vibrant cultural & shopping locality with Panchamantra and Vishwamanava Double Road.' },
    { id: 'nb-saraswathipuram', name: 'Saraswathipuram', subtitle: 'University & Cafe District · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6345, 12.2995], camera: { zoom: 16.0, pitch: 55, bearing: 5 }, elevation: 768, description: 'Lively academic and residential hub bordering Kukkarahalli Lake.' },
    { id: 'nb-nazarbad', name: 'Nazarbad', subtitle: 'Heritage East Core · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6665, 12.3095], camera: { zoom: 16.0, pitch: 55, bearing: -20 }, elevation: 760, description: 'Historic royal quarter encompassing Mysuru Zoo, Karanji Lake, and Government House.' },
    { id: 'nb-siddhartha', name: 'Siddhartha Layout', subtitle: 'Foothills Layout · East Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6850, 12.3025], camera: { zoom: 15.6, pitch: 58, bearing: 30 }, elevation: 770, description: 'Scenic residential area overlooking Chamundi Hill and Lalitha Mahal.' },
    { id: 'nb-bogadi', name: 'Bogadi', subtitle: 'Western Ring Road Suburb', category: 'urban', taluk: 'Mysuru', coords: [76.5970, 12.3010], camera: { zoom: 15.2, pitch: 55, bearing: -15 }, elevation: 769, description: 'Fast-growing western residential hub connecting toward Gaddige and Hunsur.' },
    { id: 'nb-hebbal', name: 'Hebbal Industrial & Tech Zone', subtitle: 'North-West Ring Road · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6050, 12.3560], camera: { zoom: 15.0, pitch: 55, bearing: 0 }, elevation: 774, description: 'Mysuru’s largest IT, aerospace, and manufacturing hub.' },
    { id: 'nb-yadavagiri', name: 'Yadavagiri', subtitle: 'Heritage Hilltop Locality · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6365, 12.3235], camera: { zoom: 16.0, pitch: 56, bearing: 0 }, elevation: 775, description: 'Quiet tree-lined avenue neighborhood home to R.K. Narayan’s house & CFTRI.' },
    { id: 'nb-jayanagar', name: 'Jayanagar & Krishnamurthypuram', subtitle: 'Central-South Heritage Quarter', category: 'urban', taluk: 'Mysuru', coords: [76.6430, 12.2925], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 760, description: 'Traditional Mysuru residential neighborhoods south of Ramaswamy Circle.' },
    { id: 'nb-ramakrishnanagar', name: 'Ramakrishnanagar', subtitle: 'South-West Ring Road Layout', category: 'urban', taluk: 'Mysuru', coords: [76.6185, 12.2740], camera: { zoom: 15.4, pitch: 55, bearing: 0 }, elevation: 755, description: 'Modern residential extension near Lingambudhi Lake.' },
    { id: 'nb-bannimantap', name: 'Bannimantap', subtitle: 'Dasara Torchlight Parade Grounds', category: 'urban', taluk: 'Mysuru', coords: [76.6555, 12.3335], camera: { zoom: 16.0, pitch: 56, bearing: -15 }, elevation: 772, description: 'Site of the grand Mysuru Dasara Torchlight Parade on Bengaluru Road.' },

    // === DISTRICT TOWNS, HOBLIS & VILLAGES ===
    { id: 'town-bannur', name: 'Bannur', subtitle: 'Historic Town · T. Narasipura Taluk', category: 'village', taluk: 'T. Narasipura', coords: [76.8588, 12.3324], camera: { zoom: 15.0, pitch: 55, bearing: 0 }, elevation: 668, description: 'Renowned for Bannur breed sheep, paddy fields, and proximity to Somnathpur.' },

    // === COLLEGES & EDUCATIONAL INSTITUTIONS ===
    { id: 'vvce', name: 'Vidyavardhaka College of Engineering (VVCE)', subtitle: 'Engineering College · Gokulam 3rd Stage, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6186, 12.3363], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 12.8, priority: 95, description: 'Leading private engineering college in Gokulam 3rd Stage, Mysuru. Affiliated to VTU, Belagavi.' },
    { id: 'nie-mysore', name: 'National Institute of Engineering (NIE)', subtitle: 'Autonomous Engineering College · Manandavadi Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6165, 12.3390], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 779, minZoom: 14, priority: 78, description: 'Oldest engineering college in Mysuru, established 1946. Autonomous under VTU.' },
    { id: 'sjce-mysore', name: 'Sri Jayachamarajendra College of Engineering (SJCE / JSS STU)', subtitle: 'JSS Science & Technology University · Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6155, 12.3072], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 772, minZoom: 14, priority: 78, description: 'Premier engineering institution, now JSS Science & Technology University. Manasagangotri area.' },
    { id: 'gsss-ietc', name: 'GSSS Institute of Engineering & Technology for Women', subtitle: "Women's Engineering College · Mysuru", category: 'poi', taluk: 'Mysuru', coords: [76.6020, 12.3140], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14, priority: 65, description: 'VTU-affiliated engineering college for women in Metagalli, Mysuru.' },
    { id: 'pesit-mysore', name: 'PES Institute of Technology & Management', subtitle: 'Engineering College · Shivamogga Rd, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6410, 12.3550], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14, priority: 65, description: 'PES group engineering campus near Bannimantap, Mysuru.' },
    { id: 'vidya-vikas', name: 'Vidya Vikas Institute of Engineering & Technology', subtitle: 'Engineering College · Alanahalli, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6900, 12.3350], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 770, minZoom: 14, priority: 60, description: 'VTU-affiliated engineering college on Mysuru-Bannur Road.' },
    { id: 'maharaja-college', name: "Maharaja's College", subtitle: 'Historic Govt College · K.R. Circle, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6515, 12.3080], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14, priority: 72, description: "One of India's oldest colleges (1879), adjacent to Mysore Palace and K.R. Circle." },
    { id: 'yuvaraja-college', name: "Yuvaraja's College", subtitle: 'Science & PG College · UoM, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6305, 12.3100], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 770, minZoom: 14, priority: 68, description: 'Autonomous science college under University of Mysore, established 1928.' },
    { id: 'jss-dental', name: 'JSS Dental College & Hospital', subtitle: 'Dental College · JSS Campus, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6128, 12.3058], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 771, minZoom: 14, priority: 60, description: 'JSS Academy dental college near Suttur Math, Mysuru.' },
    { id: 'jss-medical', name: 'JSS Medical College & Hospital', subtitle: 'Medical College · JSS Nagar, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6188, 12.2972], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 768, minZoom: 14, priority: 72, description: 'Major medical college and teaching hospital under JSS Mahavidyapeetha.' },
    { id: 'mysore-medical-college', name: 'Mysore Medical College & KR Hospital', subtitle: 'Govt Medical College · Irwin Rd, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6505, 12.3140], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 766, minZoom: 14, priority: 74, description: 'Oldest government medical college in Karnataka, established 1924. KR Hospital campus.' },
    { id: 'cauvery-college', name: 'Cauvery College', subtitle: 'Under-Graduate College · Saraswathipuram, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6350, 12.2960], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 766, minZoom: 14, priority: 55, description: 'Private arts, science, and commerce college in Saraswathipuram.' },
    { id: 'vidyodaya-school', name: 'Vidyodaya School', subtitle: 'CBSE School · Bogadi Rd, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6100, 12.2950], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 770, minZoom: 15, priority: 50, description: 'Well-known CBSE school near Bogadi and JSS Layout.' },

    // === HOSPITALS ===
    { id: 'apollo-bgsh', name: 'Apollo BGS Hospitals', subtitle: 'Multi-Specialty Hospital · Kuvempunagar, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6240, 12.2850], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 762, minZoom: 14, priority: 72, description: 'Apollo group multi-specialty hospital on Adichunchanagiri Road.' },
    { id: 'columbia-asia', name: 'Columbia Asia Hospital', subtitle: 'Private Hospital · Hebbal, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6100, 12.3480], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 14, priority: 65, description: 'Multi-specialty hospital on Hebbal Ring Road, Mysuru.' },
    { id: 'district-hospital', name: 'District Hospital (Cheluvamba)', subtitle: 'Govt District Hospital · Irwin Rd, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6480, 12.3155], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 766, minZoom: 14, priority: 65, description: 'Government women and children hospital near KR Hospital.' },

    // === KEY SHOPPING & COMMERCIAL AREAS ===
    { id: 'mall-of-mysore', name: 'Mall of Mysore', subtitle: 'Shopping Mall · Nazarbad, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6630, 12.3135], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 762, minZoom: 14, priority: 55, description: 'Popular shopping destination opposite Mysuru Zoo.' },
    { id: 'devaraja-market', name: 'Devaraja Market (K.R. Market)', subtitle: 'Heritage Market · Sayyaji Rao Rd, Mysuru', category: 'heritage', taluk: 'Mysuru', coords: [76.6555, 12.3105], camera: { zoom: 17.5, pitch: 60, bearing: -10 }, elevation: 764, minZoom: 14, priority: 70, description: 'Iconic 130-year-old covered market for spices, flowers, fruits, and sandalwood.' },

    // === MORE CIRCLES & JUNCTIONS ===
    { id: 'kr-circle', name: 'K.R. Circle (Krishna Raja Circle)', subtitle: 'Central Traffic Circle · Mysuru', category: 'circle', taluk: 'Mysuru', coords: [76.6529, 12.3094], camera: { zoom: 17.5, pitch: 60, bearing: 0 }, elevation: 764, minZoom: 14, priority: 75, description: 'Major landmark circle connecting Sayyaji Rao Road, Ashoka Road, and Palace Road.' },
    { id: 'ramaswamy-circle', name: 'Ramaswamy Circle', subtitle: 'South Mysuru Circle · JLB Road', category: 'circle', taluk: 'Mysuru', coords: [76.6460, 12.2950], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 762, minZoom: 14, priority: 65, description: 'Major junction connecting JLB Road, Vani Vilas Road, and Saraswathipuram.' },
    { id: 'agrahara-circle', name: 'Agrahara Circle', subtitle: 'Eastern Entrance Circle · Mysuru', category: 'circle', taluk: 'Mysuru', coords: [76.6730, 12.3050], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14, priority: 60, description: 'Circle connecting Lalitha Mahal Road, Nazarbad, and Siddhartha Layout.' },
    { id: 'jayalakshmi-circle', name: 'Jayalakshmi Puram Circle', subtitle: 'University Area Circle · Mysuru', category: 'circle', taluk: 'Mysuru', coords: [76.6260, 12.3130], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14, priority: 60, description: 'Circle near University of Mysore connecting Bogadi and Vani Vilas roads.' },

    // === CONTINUED DISTRICT TOWNS ===
    { id: 'town-jayapura', name: 'Jayapura', subtitle: 'Hobli Center · Mysuru–HD Kote Rd', category: 'village', taluk: 'Mysuru', coords: [76.5440, 12.2030], camera: { zoom: 15.2, pitch: 55, bearing: -10 }, elevation: 740, description: 'Key agricultural village center along the scenic Mysuru–Kabini highway.' },
    { id: 'town-yelwala', name: 'Yelwala (Ilavala)', subtitle: 'NH-275 Western Gateway', category: 'village', taluk: 'Mysuru', coords: [76.5445, 12.3575], camera: { zoom: 15.2, pitch: 55, bearing: 10 }, elevation: 785, description: 'Growing town along the Mysuru–Hunsur–Madikeri highway.' },
    { id: 'town-bilikere', name: 'Bilikere', subtitle: 'Junction Town · Hunsur Taluk', category: 'village', taluk: 'Hunsur', coords: [76.4345, 12.3355], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 790, description: 'Major crossroads connecting Mysuru, Hunsur, and K.R. Nagar.' },
    { id: 'town-kadakola', name: 'Kadakola', subtitle: 'Industrial & Rail Town · NH-766', category: 'village', taluk: 'Mysuru', coords: [76.6630, 12.1920], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 695, description: 'Town between Mysuru Airport and Nanjangud with KIADB industrial zone.' },
    { id: 'town-varuna', name: 'Varuna', subtitle: 'Hobli Village · T. Narasipura Rd', category: 'village', taluk: 'Mysuru', coords: [76.7375, 12.2640], camera: { zoom: 15.2, pitch: 55, bearing: 15 }, elevation: 720, description: 'Rural constituency and historic village east of Mysuru.' },
    { id: 'town-mirle', name: 'Mirle', subtitle: 'Kaveri Canal Village · Saligrama', category: 'village', taluk: 'Saligrama', coords: [76.3320, 12.5360], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 795, description: 'Lush paddy-growing village in the northern Kaveri belt.' },
    { id: 'town-rathnapuri', name: 'Rathnapuri', subtitle: 'Village Hub · Hunsur Taluk', category: 'village', taluk: 'Hunsur', coords: [76.2450, 12.2480], camera: { zoom: 15.0, pitch: 55, bearing: -15 }, elevation: 802, description: 'Agricultural village en route to Nagarahole.' },
    { id: 'town-antharasanthe', name: 'Antharasanthe', subtitle: 'Forest Edge Village · H.D. Kote', category: 'village', taluk: 'H.D. Kote', coords: [76.2240, 11.9840], camera: { zoom: 15.0, pitch: 56, bearing: 20 }, elevation: 735, description: 'Scenic village bordering Nagarahole forest and Kabini backwaters.' },
    { id: 'town-hanagodu', name: 'Hanagodu', subtitle: 'Lakshmana Tirtha River Town · Hunsur', category: 'village', taluk: 'Hunsur', coords: [76.2380, 12.2120], camera: { zoom: 15.0, pitch: 55, bearing: 0 }, elevation: 798, description: 'Green farming town near the northern edge of Nagarahole.' },
    { id: 'town-kuderu', name: 'Kuderu / Doddakavalande', subtitle: 'Southern Rural Hub · Nanjangud', category: 'village', taluk: 'Nanjangud', coords: [76.7680, 12.0620], camera: { zoom: 15.0, pitch: 55, bearing: 0 }, elevation: 678, description: 'Fertile sugarcane & banana agricultural belt south-east of Nanjangud.' },
    { id: 'town-gargeshwari', name: 'Gargeshwari', subtitle: 'Kaveri Riverside Village · T. Narasipura', category: 'village', taluk: 'T. Narasipura', coords: [76.8420, 12.2380], camera: { zoom: 15.2, pitch: 55, bearing: 10 }, elevation: 654, description: 'Peaceful Kaveri riverbank settlement west of T. Narasipura.' },

    // === ADDITIONAL MYSURU CITY LAYOUTS & SUBURBS ===
    { id: 'nb-dattagalli', name: 'Dattagalli (Kanakadasa Nagar)', subtitle: 'South-West Residential Layout · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6125, 12.2755], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 758, description: 'Popular planned residential layout in south-west Mysuru near Ring Road and Kuvempunagar.' },
    { id: 'nb-hootagalli', name: 'Hootagalli', subtitle: 'West Industrial & Residential Suburb · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.5785, 12.3535], camera: { zoom: 15.4, pitch: 55, bearing: -10 }, elevation: 780, description: 'Fast-growing industrial & residential hub along Hunsur Road near Belavadi.' },
    { id: 'nb-nr-mohalla', name: 'N.R. Mohalla (Narasimharaja Mohalla)', subtitle: 'North-East Heritage Quarter · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6635, 12.3325], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 768, description: 'Historic residential and commercial locality north-east of Mysuru city center.' },
    { id: 'nb-rajiv-nagar', name: 'Rajiv Nagar (1st & 2nd Stage)', subtitle: 'North-East Layout · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6830, 12.3410], camera: { zoom: 15.6, pitch: 55, bearing: 0 }, elevation: 766, description: 'Major residential extension in north-east Mysuru along Outer Ring Road.' },
    { id: 'nb-kalyanagiri', name: 'Kalyanagiri', subtitle: 'East Mysuru Residential Layout', category: 'urban', taluk: 'Mysuru', coords: [76.6855, 12.3260], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 764, description: 'Residential neighborhood bordering Udayagiri and Sathagalli in east Mysuru.' },
    { id: 'nb-shantinagar', name: 'Shantinagar', subtitle: 'North-East Mysuru Neighborhood', category: 'urban', taluk: 'Mysuru', coords: [76.6785, 12.3390], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 765, description: 'Well-connected residential locality near Rajiv Nagar and Udayagiri.' },
    { id: 'nb-gayatripuram', name: 'Gayatripuram', subtitle: 'East Central Mysuru Locality', category: 'urban', taluk: 'Mysuru', coords: [76.6765, 12.3190], camera: { zoom: 16.0, pitch: 55, bearing: 0 }, elevation: 762, description: 'Established residential neighborhood near Nazarbad and Karanji Lake.' },
    { id: 'nb-lalithadripura', name: 'Lalithadripura', subtitle: 'Chamundi Foothills Village & Layout', category: 'urban', taluk: 'Mysuru', coords: [76.7060, 12.2860], camera: { zoom: 15.6, pitch: 58, bearing: 15 }, elevation: 775, description: 'Scenic foothills locality east of Lalitha Mahal Palace and Chamundi Hill.' },
    { id: 'nb-roopanagar', name: 'Roopanagar', subtitle: 'West Mysuru Layout · Bogadi Rd', category: 'urban', taluk: 'Mysuru', coords: [76.6075, 12.2905], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 764, description: 'Quiet residential layout situated between Bogadi and Dattagalli.' },
    { id: 'nb-rk-nagar', name: 'R.K. Nagar (Ramakrishnanagar E-Block)', subtitle: 'South-West Mysuru Layout', category: 'urban', taluk: 'Mysuru', coords: [76.6160, 12.2785], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 758, description: 'Residential blocks near Kuvempunagar and Dattagalli.' },
    { id: 'nb-beml-layout', name: 'BEML Layout (Rajarajeshwari Nagar)', subtitle: 'Bogadi West Residential Zone', category: 'urban', taluk: 'Mysuru', coords: [76.5975, 12.2880], camera: { zoom: 15.6, pitch: 55, bearing: 0 }, elevation: 768, description: 'Planned residential layout west of Ring Road in Bogadi.' },
    { id: 'nb-lakshmipuram', name: 'Lakshmipuram', subtitle: 'Heritage Central Neighborhood · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6470, 12.3015], camera: { zoom: 16.2, pitch: 56, bearing: 0 }, elevation: 764, description: 'Tree-lined central Mysuru neighborhood near JLB Road and Ramaswamy Circle.' },
    { id: 'nb-subbarayanakere', name: 'Subbarayanakere', subtitle: 'Central Heritage Precinct · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6485, 12.3065], camera: { zoom: 16.4, pitch: 56, bearing: 0 }, elevation: 764, description: 'Historic central locality near K.R. Circle and Jaganmohan Palace.' },
    { id: 'nb-jp-nagar', name: 'J.P. Nagar (Jayaprakash Narayan Nagar)', subtitle: 'South Mysuru Residential Zone', category: 'urban', taluk: 'Mysuru', coords: [76.6525, 12.2695], camera: { zoom: 15.6, pitch: 55, bearing: 0 }, elevation: 754, description: 'Large residential township in south Mysuru near Outer Ring Road.' },
    { id: 'nb-srirampura-2', name: 'Srirampura (2nd Stage)', subtitle: 'South-West Outer Ring Rd · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6325, 12.2665], camera: { zoom: 15.6, pitch: 55, bearing: 0 }, elevation: 755, description: 'Rapidly growing residential area south of Kuvempunagar.' },
    { id: 'nb-vijayanagar-1', name: 'Vijayanagar 1st Stage', subtitle: 'Hunsur Road Residential Layout · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6200, 12.3240], camera: { zoom: 16.0, pitch: 55, bearing: 0 }, elevation: 778, description: 'Inner Vijayanagar residential layout adjacent to Gokulam and Bogadi Rd.' },
    { id: 'nb-vijayanagar-3', name: 'Vijayanagar 3rd & 4th Stage', subtitle: 'West Ring Road Layout · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.5990, 12.3265], camera: { zoom: 15.6, pitch: 55, bearing: 0 }, elevation: 780, description: 'Expansive residential extensions west of Outer Ring Road.' },
    { id: 'nb-hebbal-stages', name: 'Hebbal 1st, 2nd & 3rd Stage', subtitle: 'North-West Mysuru Residential & Industrial', category: 'urban', taluk: 'Mysuru', coords: [76.6105, 12.3505], camera: { zoom: 15.6, pitch: 55, bearing: 0 }, elevation: 774, description: 'Residential stages bordering Infosys and Hebbal Industrial Estate.' },
    { id: 'nb-hinkal', name: 'Hinkal', subtitle: 'Hunsur Road Ring Junction · Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.6055, 12.3325], camera: { zoom: 15.8, pitch: 55, bearing: 0 }, elevation: 778, description: 'Major western gateway junction along NH-275 and Outer Ring Road.' },
    { id: 'nb-kergalli', name: 'Kergalli', subtitle: 'South-West Suburb · Mysuru', category: 'village', taluk: 'Mysuru', coords: [76.5875, 12.2725], camera: { zoom: 15.4, pitch: 55, bearing: 0 }, elevation: 756, description: 'Developing suburban village beyond Dattagalli and Ring Road.' },
    { id: 'nb-koorgalli', name: 'Koorgalli Industrial Area', subtitle: 'KIADB Industrial Estate · West Mysuru', category: 'urban', taluk: 'Mysuru', coords: [76.5640, 12.3580], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 782, description: 'Major manufacturing and industrial cluster near Hootagalli and Yelwala.' },
    { id: 'nb-chikkalli', name: 'Chikkalli', subtitle: 'South-East Village · Mysuru', category: 'village', taluk: 'Mysuru', coords: [76.6845, 12.2485], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 732, description: 'Rural settlement south of Chamundi Hill along T. Narasipura border.' },
    { id: 'nb-bettadabeedu', name: 'Bettadabeedu', subtitle: 'Western Village · Mysuru Taluk', category: 'village', taluk: 'Mysuru', coords: [76.5280, 12.2720], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 765, description: 'Scenic village along Mysuru–Gaddige rural corridor.' },

    // === ADDITIONAL HOSPITALS, COLLEGES, MALLS & ATTRACTIONS ===
    { id: 'poi-aiish', name: 'AIISH (All India Institute of Speech & Hearing)', subtitle: 'National Medical Institute · Manasagangotri', category: 'poi', taluk: 'Mysuru', coords: [76.6235, 12.3175], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 776, description: 'Premier autonomous national institute for speech and hearing sciences near UoM.' },
    { id: 'poi-dfrl', name: 'DRDO-DFRL (Defence Food Research Laboratory)', subtitle: 'Defence Research Lab · Siddhartha Nagar', category: 'poi', taluk: 'Mysuru', coords: [76.6860, 12.3005], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 770, description: 'Premier DRDO laboratory specializing in defence food technology.' },
    { id: 'poi-rail-museum', name: 'Mysuru Rail Museum', subtitle: 'Heritage Railway Museum · KRS Road', category: 'heritage', taluk: 'Mysuru', coords: [76.6425, 12.3185], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 768, description: 'Outdoor railway museum featuring royal Mysore State Railway coaches and vintage locomotives.' },
    { id: 'poi-grs', name: 'GRS Fantasy Park', subtitle: 'Amusement & Water Park · KRS Road', category: 'poi', taluk: 'Mysuru', coords: [76.6320, 12.3525], camera: { zoom: 16.2, pitch: 56, bearing: 0 }, elevation: 772, description: 'Popular family amusement and water park on Mysuru–KRS Road.' },
    { id: 'poi-nexus-mall', name: 'Nexus Centre City Mall (Forum Mall)', subtitle: 'Shopping Mall · Hyder Ali Rd, Nazarbad', category: 'poi', taluk: 'Mysuru', coords: [76.6635, 12.3205], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 764, description: 'Major shopping mall, multiplex, and food court in Nazarbad, Mysuru.' },
    { id: 'poi-garuda-mall', name: 'Garuda Mall', subtitle: 'Shopping Complex · Albert Victor Rd, KR Circle', category: 'poi', taluk: 'Mysuru', coords: [76.6552, 12.3112], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, description: 'Commercial shopping mall near K.R. Circle and Devaraja Market.' },
    { id: 'poi-bm-habitat', name: 'BM Habitat Mall', subtitle: 'Shopping Mall · Jayalakshmipuram', category: 'poi', taluk: 'Mysuru', coords: [76.6285, 12.3170], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 774, description: 'Retail and dining mall in Jayalakshmipuram near Gokulam Road.' },
    { id: 'poi-narayana-hosp', name: 'Narayana Multispeciality Hospital', subtitle: 'Cardiac & Tertiary Care · Devanur', category: 'poi', taluk: 'Mysuru', coords: [76.6810, 12.3455], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 768, description: 'Major super-specialty hospital on Outer Ring Road near Rajiv Nagar.' },
    { id: 'poi-vikram-hosp', name: 'Vikram Hospital / Vivekananda Rd', subtitle: 'Multi-Specialty Hospital · Yadavagiri', category: 'poi', taluk: 'Mysuru', coords: [76.6395, 12.3215], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 774, description: 'Multi-specialty medical care hospital in Yadavagiri.' },
    { id: 'poi-jss-hospital', name: 'JSS Hospital (M.G. Road)', subtitle: '1,800-Bed Teaching Hospital · Agrahara', category: 'poi', taluk: 'Mysuru', coords: [76.6540, 12.2975], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 760, description: 'One of the largest teaching hospitals in Mysuru on Mahatma Gandhi Road.' },
    { id: 'poi-atme', name: 'ATME College of Engineering', subtitle: 'Engineering Campus · Bannur Road', category: 'poi', taluk: 'Mysuru', coords: [76.7295, 12.2885], camera: { zoom: 16.5, pitch: 58, bearing: 0 }, elevation: 748, description: 'VTU-affiliated engineering college along Mysuru–Bannur Road.' },
    { id: 'poi-mit-mysore', name: 'MIT Mysore (Maharaja Institute of Technology)', subtitle: 'Engineering College · Belawadi / Thandavapura', category: 'poi', taluk: 'Mysuru', coords: [76.6935, 12.4045], camera: { zoom: 16.5, pitch: 58, bearing: 0 }, elevation: 752, description: 'Major engineering campus north-east of Mysuru near Mandya border.' },
    { id: 'poi-nat-history', name: 'Regional Museum of Natural History', subtitle: 'Museum · Siddhartha Nagar / Karanji Lake', category: 'heritage', taluk: 'Mysuru', coords: [76.6742, 12.3018], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 758, description: 'Museum dedicated to Western Ghats biodiversity and ecology beside Karanji Lake.' },
    { id: 'poi-sand-museum', name: 'Mysuru Sand Sculpture Museum', subtitle: 'Art Attraction · Chamundi Hill Rd', category: 'heritage', taluk: 'Mysuru', coords: [76.6815, 12.2970], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 765, description: 'Unique sand sculpture gallery on the road to Chamundi Hill.' },
    { id: 'poi-wax-museum', name: 'Melody World Wax Museum', subtitle: 'Music & Wax Museum · Kurubarahalli', category: 'heritage', taluk: 'Mysuru', coords: [76.6840, 12.2978], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 765, description: 'Collection of life-size wax statues and 300+ traditional musical instruments.' },

    // === DISTRICT HERITAGE, TEMPLES, DAMS & RURAL CENTERS ACROSS 9 TALUKS ===
    { id: 'dist-gommatagiri', name: 'Gommatagiri (Bahubali Statue)', subtitle: '12th-Century Jain Hill · Bilikere', category: 'heritage', taluk: 'Mysuru', coords: [76.4730, 12.3935], camera: { zoom: 15.8, pitch: 62, bearing: 0 }, elevation: 810, description: 'Scenic granite hillock with an 18-foot monolithic statue of Gommateshwara.' },
    { id: 'dist-mudukuthore', name: 'Mudukuthore (Mallikarjuna Swamy Temple)', subtitle: 'Sacred Kaveri Bend · Talakadu', category: 'heritage', taluk: 'T. Narasipura', coords: [77.0185, 12.2380], camera: { zoom: 15.8, pitch: 60, bearing: 15 }, elevation: 655, description: 'Ancient hilltop Shiva temple overlooking a dramatic bend of River Kaveri.' },
    { id: 'dist-suttur', name: 'Suttur Srikshetra (Suttur Math)', subtitle: 'Kapila River Spiritual Centre · Nanjangud', category: 'heritage', taluk: 'Nanjangud', coords: [76.7875, 12.1645], camera: { zoom: 15.6, pitch: 56, bearing: 0 }, elevation: 652, description: 'Historic Veershaiva spiritual seat on the banks of River Kapila.' },
    { id: 'dist-kakanakote', name: 'Kakanakote Forest Checkpost (Kabini)', subtitle: 'Nagarahole Safari Gate · H.D. Kote', category: 'nature', taluk: 'H.D. Kote', coords: [76.2015, 11.9640], camera: { zoom: 14.8, pitch: 58, bearing: 0 }, elevation: 720, description: 'Famous wildlife checkpost and elephant khedda heritage zone in Nagarahole.' },
    { id: 'dist-taraka-dam', name: 'Taraka Reservoir & Dam', subtitle: 'Kabini Tributary Dam · H.D. Kote', category: 'lake', taluk: 'H.D. Kote', coords: [76.2650, 12.0230], camera: { zoom: 14.8, pitch: 58, bearing: 0 }, elevation: 728, description: 'Peaceful irrigation reservoir surrounded by forest hills in H.D. Kote taluk.' },
    { id: 'dist-kalale', name: 'Kalale', subtitle: 'Historic Village · Nanjangud Taluk', category: 'village', taluk: 'Nanjangud', coords: [76.6785, 12.0690], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 675, description: 'Historic settlement south of Nanjangud known for Lakshmikantha Temple.' },
    { id: 'dist-tandavapura', name: 'Tandavapura', subtitle: 'Village & Engineering Hub · Nanjangud Rd', category: 'village', taluk: 'Nanjangud', coords: [76.6745, 12.1555], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 685, description: 'Town between Mysuru Airport and Nanjangud along NH-766.' },
    { id: 'dist-nanjangud-ind', name: 'Nanjangud Industrial Area (KIADB)', subtitle: 'Industrial Estate · NH-766', category: 'urban', taluk: 'Nanjangud', coords: [76.6720, 12.1480], camera: { zoom: 15.0, pitch: 55, bearing: 0 }, elevation: 675, description: 'Major industrial belt of Mysuru District near Nanjangud.' },
    { id: 'dist-badanavalu', name: 'Badanavalu (Khadi Centre)', subtitle: 'Gandhian Heritage Village · Nanjangud', category: 'village', taluk: 'Nanjangud', coords: [76.7260, 12.0540], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 672, description: 'Historic village visited by Mahatma Gandhi, famous for Khadi spinning.' },
    { id: 'dist-hullahalli', name: 'Hullahalli', subtitle: 'Hobli Center · Nanjangud Taluk', category: 'village', taluk: 'Nanjangud', coords: [76.5570, 12.0940], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 690, description: 'Agricultural hobli town west of Nanjangud along Kabini canal.' },
    { id: 'dist-hampapura', name: 'Hampapura', subtitle: 'Highway Town · H.D. Kote Taluk', category: 'village', taluk: 'H.D. Kote', coords: [76.4160, 12.0620], camera: { zoom: 15.0, pitch: 55, bearing: 0 }, elevation: 715, description: 'Important junction town between Mysuru and H.D. Kote.' },
    { id: 'dist-gaddige', name: 'Gaddige (Bhogananjundeshwara)', subtitle: 'Temple & Rural Hub · Hunsur Taluk', category: 'village', taluk: 'Hunsur', coords: [76.4890, 12.2825], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 775, description: 'Scenic village west of Bogadi known for its ancient temple.' },
    { id: 'dist-kampalapura', name: 'Kampalapura', subtitle: 'Town · Periyapatna Taluk (NH-275)', category: 'village', taluk: 'Periyapatna', coords: [76.1970, 12.3130], camera: { zoom: 15.0, pitch: 55, bearing: 0 }, elevation: 825, description: 'Key town between Hunsur and Periyapatna along the Madikeri highway.' },
    { id: 'dist-bherya', name: 'Bherya', subtitle: 'Hobli Center · Saligrama Taluk', category: 'village', taluk: 'Saligrama', coords: [76.3780, 12.5640], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 790, description: 'Major rural town in northern Mysuru district.' },
    { id: 'dist-hosa-agrahara', name: 'Hosa Agrahara', subtitle: 'Hobli Village · K.R. Nagar Taluk', category: 'village', taluk: 'K.R. Nagar', coords: [76.4450, 12.5210], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 772, description: 'Agricultural settlement along the Kaveri–Hemavathi belt in K.R. Nagar.' },
    { id: 'dist-db-kuppe', name: 'D.B. Kuppe (Dammanakatte)', subtitle: 'Nagarahole Forest Range · H.D. Kote', category: 'village', taluk: 'H.D. Kote', coords: [76.1650, 11.9150], camera: { zoom: 14.8, pitch: 56, bearing: 0 }, elevation: 730, description: 'Forest range village near Kabini backwaters and Kerala border.' },
    { id: 'dist-mullur', name: 'Mullur', subtitle: 'Village · T. Narasipura Taluk', category: 'village', taluk: 'T. Narasipura', coords: [76.8980, 12.1620], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 655, description: 'Rural village south of T. Narasipura near Kabini confluence.' },
    { id: 'dist-sosale', name: 'Sosale', subtitle: 'Heritage Matha Village · T. Narasipura', category: 'village', taluk: 'T. Narasipura', coords: [76.9120, 12.2380], camera: { zoom: 15.2, pitch: 55, bearing: 0 }, elevation: 652, description: 'Historic village known for Vyasaraja Matha north of T. Narasipura.' },

    // === RESTAURANTS, CAFES & DINING ===
    { id: 'rest-oyster-bay', name: 'Oyster Bay Restaurant', subtitle: 'Restaurant · Gokulam 1st Stage, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6258, 12.3235], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14, priority: 70, description: 'Popular multi-cuisine open-air restaurant in Gokulam near VVCE.' },
    { id: 'rest-depth-n-green', name: 'Depth N Green Cafe', subtitle: 'Vegan & Organic Cafe · Gokulam 3rd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6202, 12.3338], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 14, priority: 68, description: 'Cozy garden cafe and restaurant in Gokulam 3rd Stage near VVCE.' },
    { id: 'rest-green-heritage', name: 'Green Heritage Restaurant', subtitle: 'Family Dining Restaurant · Gokulam, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6230, 12.3292], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14, priority: 66, description: 'Multi-cuisine restaurant serving South & North Indian meals in Gokulam.' },
    { id: 'rest-mylari-nazarbad', name: 'Hotel Original Vinayaka Mylari', subtitle: 'Famous Dosa Restaurant · Nazarbad, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6655, 12.3078], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 762, minZoom: 14, priority: 78, description: 'Iconic Mysuru restaurant famous for butter masala dosa and idli.' },
    { id: 'rest-vinayaka-agrahara', name: 'Vinayaka Mylari Restaurant (Agrahara)', subtitle: 'Dosa Restaurant · Agrahara, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6525, 12.2995], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14, priority: 72, description: 'Classic Mysuru Mylari dosa eatery near Agrahara Circle.' },
    { id: 'rest-rrr', name: 'Hotel RRR Restaurant', subtitle: 'Andhra & South Indian Restaurant · Gandhi Square', category: 'poi', taluk: 'Mysuru', coords: [76.6552, 12.3118], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14, priority: 76, description: 'Famous heritage restaurant near Mysore Palace known for biryani and meals.' },
    { id: 'rest-hanumanthu', name: 'Hotel Hanumanthu Pulao', subtitle: 'Traditional Mutton Pulao Restaurant · Mandi Mohalla', category: 'poi', taluk: 'Mysuru', coords: [76.6512, 12.3145], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 765, minZoom: 14, priority: 74, description: 'Historic Mysuru restaurant serving traditional nati-style pulao since 1930.' },
    { id: 'rest-old-house', name: 'The Old House Cafe & Pizzeria', subtitle: 'Italian Restaurant & Cafe · Ramaswamy Circle', category: 'poi', taluk: 'Mysuru', coords: [76.6422, 12.3032], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 763, minZoom: 14, priority: 68, description: 'Heritage bungalow cafe serving wood-fired pizzas, pasta, and coffee.' },
    { id: 'rest-bbq-nation', name: 'Barbeque Nation Restaurant', subtitle: 'Buffet Restaurant · BM Habitat Mall, Jayalakshmipuram', category: 'poi', taluk: 'Mysuru', coords: [76.6285, 12.3172], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14, priority: 70, description: 'Popular live-grill buffet restaurant inside BM Habitat Mall.' },
    { id: 'rest-by-the-way', name: 'By The Way Restaurant', subtitle: 'Garden Restaurant · Kuvempunagar, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6275, 12.2865], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14, priority: 66, description: 'Garden dining and family restaurant in Kuvempunagar.' },
    { id: 'rest-gtr', name: 'Hotel Gayathri Tiffin Room (GTR)', subtitle: 'Tiffin & Breakfast Restaurant · Chamaraja Double Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6478, 12.3045], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14, priority: 70, description: 'Beloved South Indian breakfast restaurant famous for dosa and filter coffee.' },
    { id: 'rest-nalpak', name: 'Nalpak Veg Restaurant', subtitle: 'Vegetarian Restaurant · Saraswathipuram, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6340, 12.3005], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 767, minZoom: 14, priority: 66, description: 'Popular vegetarian restaurant and sweet shop in Saraswathipuram.' },
    { id: 'rest-kamat-madhuvan', name: 'Kamat Madhuvan Restaurant', subtitle: 'Highway Veg Restaurant · Hebbal Ring Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6070, 12.3455], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14, priority: 66, description: 'South Indian vegetarian restaurant near Hebbal Ring Road and Infosys.' },
    { id: 'rest-empire', name: 'Empire Restaurant Mysuru', subtitle: 'Multi-Cuisine Restaurant · Vijayanagar / Hunsur Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6122, 12.3312], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14, priority: 68, description: 'Late-night multi-cuisine restaurant on Hunsur Road near Vijayanagar.' },
    { id: 'rest-mahesh-prasad', name: 'Mahesh Prasad Veg Restaurant', subtitle: 'Udupi Veg Restaurant · Ballal Circle, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6420, 12.2958], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14, priority: 66, description: 'Famous Mysuru breakfast & meals restaurant near Ballal Circle.' },
    { id: 'rest-corner-house', name: 'Corner House Ice Cream & Cafe', subtitle: 'Dessert & Ice Cream Shop · Kalidasa Rd, Vontikoppal', category: 'poi', taluk: 'Mysuru', coords: [76.6305, 12.3195], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14, priority: 66, description: 'Popular ice cream parlour and dessert cafe on Kalidasa Road.' },

    // === HOTELS, RESORTS & STAYS ===
    { id: 'hotel-radisson', name: 'Radisson Blu Plaza Hotel', subtitle: '5-Star Luxury Hotel · M.G. Road, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6645, 12.2992], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 760, minZoom: 13.8, priority: 76, description: 'Luxury business and heritage hotel overlooking Chamundi Hill near Mall of Mysore.' },
    { id: 'hotel-grand-mercure', name: 'Grand Mercure Mysuru Hotel', subtitle: '5-Star Hotel · Nelson Mandela Rd, Bannimantap', category: 'poi', taluk: 'Mysuru', coords: [76.6562, 12.3282], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 769, minZoom: 13.8, priority: 74, description: 'Upscale Accor hotel on New Sayyaji Rao / Nelson Mandela Road.' },
    { id: 'hotel-jp-palace', name: 'Fortune JP Palace Hotel', subtitle: 'Upscale Hotel · Abba Rd, Nazarbad', category: 'poi', taluk: 'Mysuru', coords: [76.6660, 12.3148], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14, priority: 72, description: 'Palatial-style luxury hotel in Nazarbad near Mysore Zoo.' },
    { id: 'hotel-metropole', name: 'Royal Orchid Metropole Hotel', subtitle: 'Heritage Hotel · JLB Road, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6442, 12.3105], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 766, minZoom: 14, priority: 74, description: '1920 royal heritage hotel at Metropole Circle.' },
    { id: 'hotel-southern-star', name: 'Southern Star Hotel', subtitle: '4-Star Hotel · Vinoba Road, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6415, 12.3125], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 768, minZoom: 14, priority: 70, description: 'Garden hotel near Mysuru Railway Station and CFTRI.' },
    { id: 'hotel-country-inn', name: 'Country Inn & Suites by Radisson', subtitle: 'Hotel & Suites · Hebbal, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6035, 12.3530], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14, priority: 70, description: 'Modern business hotel in Hebbal Industrial Area near Infosys.' },
    { id: 'hotel-silent-shores', name: 'Silent Shores Resort & Spa', subtitle: 'Resort & Hotel · Hootagalli / BEML Rd', category: 'poi', taluk: 'Mysuru', coords: [76.5835, 12.3620], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 778, minZoom: 14, priority: 72, description: 'Lakeside luxury resort and conference hotel in Hootagalli.' },
    { id: 'hotel-sandesh', name: 'Sandesh The Prince Hotel', subtitle: '4-Star Hotel · Nazarbad, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6632, 12.3070], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 762, minZoom: 14, priority: 70, description: 'Established luxury hotel near Mysuru Zoo and Palace.' },
    { id: 'hotel-pai-vista', name: 'Hotel Pai Vista', subtitle: 'Hotel & Restaurant · B.N. Road, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6618, 12.3108], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 763, minZoom: 14, priority: 68, description: 'Central hotel near Suburban Bus Stand and Hardinge Circle.' },
    { id: 'hotel-emerald', name: 'Emerald Clarks Inn Suites', subtitle: 'Business Hotel · Yadavagiri, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6382, 12.3238], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14, priority: 66, description: 'Boutique business hotel in Yadavagiri.' },

    // === AUTOMOBILE SHOPS, WORKSHOPS, SHOWROOMS & FUEL STATIONS ===
    { id: 'auto-honda-gokulam', name: 'Gokulam Honda Two-Wheeler & Auto Workshop', subtitle: 'Automobile & Bike Service Shop · Gokulam 3rd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6175, 12.3382], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 14.2, priority: 68, description: 'Two-wheeler and automobile repair workshop near VVCE in Gokulam 3rd Stage.' },
    { id: 'auto-tvs-contour', name: 'Contour Auto Care & Bike Garage', subtitle: 'Automobile Repair Shop · Contour Rd, Gokulam', category: 'poi', taluk: 'Mysuru', coords: [76.6215, 12.3315], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14.2, priority: 66, description: 'Automobile servicing, spares, and bike repair shop on Contour Road, Gokulam.' },
    { id: 'auto-mandovi-maruti', name: 'Mandovi Motors (Maruti Suzuki Showroom & Service)', subtitle: 'Automobile Showroom & Car Service · Hunsur Rd, Hinkal', category: 'poi', taluk: 'Mysuru', coords: [76.6095, 12.3335], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14, priority: 72, description: 'Authorized Maruti Suzuki car showroom, spare parts, and automobile service workshop.' },
    { id: 'auto-rns-hebbal', name: 'RNS Motors Maruti Suzuki Service Center', subtitle: 'Automobile Car Service · Hebbal Industrial Area', category: 'poi', taluk: 'Mysuru', coords: [76.6042, 12.3522], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14, priority: 68, description: 'Authorized automobile repair and car service workshop in Hebbal.' },
    { id: 'auto-advaith-hyundai', name: 'Advaith Hyundai Showroom & Service', subtitle: 'Automobile Showroom & Garage · Hunsur Rd, Vijayanagar', category: 'poi', taluk: 'Mysuru', coords: [76.6138, 12.3318], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14, priority: 70, description: 'Hyundai car showroom, spare parts, and automobile workshop on Hunsur Road.' },
    { id: 'auto-trident-hyundai', name: 'Trident Hyundai Service Center', subtitle: 'Automobile Car Workshop · Bannimantap, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6572, 12.3385], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 772, minZoom: 14, priority: 66, description: 'Authorized Hyundai automobile service and bodyshop in Bannimantap.' },
    { id: 'auto-nandi-toyota', name: 'Nandi Toyota Showroom & Auto Service', subtitle: 'Automobile Showroom & Service · Hebbal Ring Rd', category: 'poi', taluk: 'Mysuru', coords: [76.5990, 12.3545], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 14, priority: 70, description: 'Toyota car dealership, spare parts, and service workshop on Ring Road.' },
    { id: 'auto-urskar-tata', name: 'Urs Kar Tata Motors Service Center', subtitle: 'Automobile Car Service · Hootagalli Industrial Area', category: 'poi', taluk: 'Mysuru', coords: [76.5845, 12.3555], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 779, minZoom: 14, priority: 68, description: 'Tata Motors automobile dealership and multi-bay service center.' },
    { id: 'auto-royal-enfield', name: 'Royal Enfield Showroom & Bike Service', subtitle: 'Automobile Bike Shop · Vijayanagar 1st Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6155, 12.3302], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14, priority: 68, description: 'Royal Enfield motorcycle showroom, accessories, and bike workshop.' },
    { id: 'auto-spares-jlb', name: 'Mysuru Auto Spares & Car Accessories', subtitle: 'Automobile Spare Parts & Tyre Shop · JLB Road', category: 'poi', taluk: 'Mysuru', coords: [76.6448, 12.3010], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 763, minZoom: 14, priority: 66, description: 'Car accessories, tyres, batteries, and automobile spare parts shop.' },
    { id: 'auto-iocl-gokulam', name: 'IndianOil Petrol Bunk & Tyre Care', subtitle: 'Fuel Station & Automobile Tyre Shop · Gokulam', category: 'poi', taluk: 'Mysuru', coords: [76.6168, 12.3342], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 14.2, priority: 68, description: '24-hour petrol/diesel station, air check, and puncture/tyre care near VVCE.' },
    { id: 'auto-hp-ringrd', name: 'HP Petrol Pump & EV Charging', subtitle: 'Fuel Station & EV Charger · Hinkal Ring Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6062, 12.3332], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 778, minZoom: 14, priority: 66, description: 'Petrol pump and electric vehicle fast-charging station at Hinkal.' },
    { id: 'auto-shell-bannimantap', name: 'Shell Petrol Station & Car Wash', subtitle: 'Fuel Station & Auto Care · Bannimantap', category: 'poi', taluk: 'Mysuru', coords: [76.6592, 12.3370], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 772, minZoom: 14, priority: 66, description: 'Shell fuel station, lubricants, and express car wash on Bengaluru Road.' },

    // === SUPERMARKETS, PHARMACIES, BOOKSTORES, ELECTRONICS & SPECIFIC SHOPS ===
    { id: 'shop-more-gokulam', name: 'More Supermarket (Gokulam 3rd Stage)', subtitle: 'Grocery & Supermarket Shop · Near VVCE, Gokulam', category: 'poi', taluk: 'Mysuru', coords: [76.6212, 12.3335], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14.2, priority: 68, description: 'Neighborhood supermarket and grocery store in Gokulam 3rd Stage near VVCE.' },
    { id: 'shop-apollo-pharm-gokulam', name: 'Apollo Pharmacy (Gokulam 3rd Stage)', subtitle: 'Medical Shop & Pharmacy · Near VVCE, Gokulam', category: 'poi', taluk: 'Mysuru', coords: [76.6205, 12.3352], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 14.2, priority: 70, description: '24/7 pharmacy and medical store right near VVCE campus in Gokulam 3rd Stage.' },
    { id: 'shop-iyengar-bakery-gokulam', name: 'Iyengar Bakery & Snacks Shop', subtitle: 'Bakery & Cafe Shop · Gokulam 2nd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6232, 12.3275], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14.2, priority: 64, description: 'Fresh baked puffs, cakes, and snacks shop in Gokulam.' },
    { id: 'shop-chaitra-hardware', name: 'Chaitra Hardware & Electricals Shop', subtitle: 'Hardware & Tools Shop · Gokulam 3rd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6195, 12.3328], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14.2, priority: 64, description: 'Hardware, plumbing, and electrical supplies store near VVCE.' },
    { id: 'shop-loyal-world', name: 'Loyal World Supermarket', subtitle: 'Supermarket & Gourmet Store · Vontikoppal', category: 'poi', taluk: 'Mysuru', coords: [76.6295, 12.3208], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14, priority: 70, description: 'Well-known supermarket and imported grocery store on Kalidasa Road.' },
    { id: 'shop-dmart-hinkal', name: 'DMart Supermarket (Hinkal)', subtitle: 'Hypermarket & Shopping Store · Hunsur Rd, Hinkal', category: 'poi', taluk: 'Mysuru', coords: [76.6045, 12.3338], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 778, minZoom: 14, priority: 72, description: 'Large discount supermarket and household shopping store at Hinkal.' },
    { id: 'shop-dmart-bannimantap', name: 'DMart Supermarket (Bannimantap)', subtitle: 'Hypermarket & Shopping Store · Bengaluru Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6602, 12.3418], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14, priority: 70, description: 'Large supermarket and department store on Mysuru–Bengaluru Highway.' },
    { id: 'shop-medplus-vijaynagar', name: 'MedPlus Pharmacy', subtitle: 'Medical Store & Pharmacy · Vijayanagar 2nd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6145, 12.3288], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14, priority: 66, description: 'Pharmacy and medical supply shop in Vijayanagar.' },
    { id: 'shop-croma', name: 'Croma Electronics Store', subtitle: 'Electronics & Gadget Shop · Jayalakshmipuram', category: 'poi', taluk: 'Mysuru', coords: [76.6282, 12.3168], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14, priority: 68, description: 'Electronics, laptops, appliances, and mobile store at BM Habitat Mall.' },
    { id: 'shop-reliance-digital', name: 'Reliance Digital Electronics Store', subtitle: 'Electronics Shop · Kuvempunagar, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6260, 12.2875], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14, priority: 66, description: 'Consumer electronics and home appliances store in Kuvempunagar.' },
    { id: 'shop-sapna-books', name: 'Sapna Book House', subtitle: 'Bookstore & Stationery Shop · Narayan Shastri Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6475, 12.3082], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 765, minZoom: 14, priority: 70, description: 'Mysuru’s largest bookstore, academic books, and stationery shop.' },
    { id: 'shop-geetha-books', name: 'Geetha Book House', subtitle: 'Heritage Bookshop · K.R. Circle, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6522, 12.3088], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14, priority: 68, description: 'Historic bookstore near K.R. Circle famous for English & Kannada literature.' },
    { id: 'shop-cauvery-emporium', name: 'Cauvery Arts & Crafts Emporium', subtitle: 'Handicrafts & Sandalwood Shop · Sayyaji Rao Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6535, 12.3102], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14, priority: 72, description: 'Official Karnataka handicrafts, sandalwood, and rosewood inlay showroom.' },
    { id: 'shop-ksic-silk', name: 'KSIC Mysore Silk Saree Showroom', subtitle: 'Silk Saree Shop · Manandavadi Rd, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6455, 12.2885], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 758, minZoom: 14, priority: 72, description: 'Government Silk Weaving Factory showroom for authentic Mysore Silk sarees.' },
    { id: 'shop-guru-sweets', name: 'Guru Sweet Mart (Mysore Pak)', subtitle: 'Famous Sweet Shop · K.R. Circle, Sayyaji Rao Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6532, 12.3092], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14, priority: 72, description: 'Historic sweet shop renowned as the birthplace of Mysore Pak.' },
    { id: 'shop-decathlon', name: 'Decathlon Sports Store', subtitle: 'Sports & Cycle Shop · Hunsur Rd, Hinkal', category: 'poi', taluk: 'Mysuru', coords: [76.5975, 12.3375], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 779, minZoom: 14, priority: 70, description: 'Large sporting goods, bicycles, and fitness gear store on Hunsur Road.' },
    { id: 'shop-devaraj-urs-rd', name: 'D. Devaraj Urs Road Shopping Street', subtitle: 'Main Commercial Shopping Hub · Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6490, 12.3086], camera: { zoom: 16.8, pitch: 58, bearing: 0 }, elevation: 765, minZoom: 14, priority: 74, description: 'Mysuru’s premier high-street shopping boulevard for apparel, footwear, electronics, and cafes.' },

    // === EXTRA STORES & OPTIONS ACROSS MYSURU ===
    { id: 'shop-apollo-vijaynagar', name: 'Apollo Pharmacy (Vijayanagar 2nd Stage)', subtitle: 'Medical Shop & Pharmacy · Vijayanagar', category: 'poi', taluk: 'Mysuru', coords: [76.6130, 12.3298], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14.2, priority: 66, description: 'Pharmacy and medical store on High Tension Double Road, Vijayanagar.' },
    { id: 'shop-apollo-kuvempunagar', name: 'Apollo Pharmacy (Kuvempunagar)', subtitle: 'Medical Shop & Pharmacy · Kuvempunagar', category: 'poi', taluk: 'Mysuru', coords: [76.6258, 12.2860], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14.2, priority: 66, description: '24-hour pharmacy near Apollo BGS Hospital and Kuvempunagar.' },
    { id: 'shop-medplus-gokulam', name: 'MedPlus Pharmacy (Gokulam 2nd Stage)', subtitle: 'Medical Shop & Pharmacy · Gokulam', category: 'poi', taluk: 'Mysuru', coords: [76.6245, 12.3260], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14.2, priority: 66, description: 'Medical store and pharmacy in Gokulam 2nd Stage.' },
    { id: 'shop-wellness-kalidasa', name: 'Wellness Forever Pharmacy', subtitle: '24x7 Pharmacy & Chemist · Kalidasa Rd, Vontikoppal', category: 'poi', taluk: 'Mysuru', coords: [76.6318, 12.3185], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14.2, priority: 66, description: '24/7 chemist, medical store, and wellness shop on Kalidasa Road.' },
    { id: 'shop-janaushadhi-kr', name: 'Jan Aushadhi Medical Store', subtitle: 'Generic Pharmacy · Irwin Rd / KR Hospital', category: 'poi', taluk: 'Mysuru', coords: [76.6502, 12.3135], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 766, minZoom: 14.2, priority: 66, description: 'Affordable generic medicines pharmacy near K.R. Hospital.' },
    { id: 'shop-vb-bakery', name: 'VB Bakery (Subbarayanakere)', subtitle: 'Heritage Bakery Shop · Subbarayanakere', category: 'poi', taluk: 'Mysuru', coords: [76.6488, 12.3068], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14.2, priority: 66, description: 'Classic Mysuru bakery famous for bun butter, honey cake, and puffs.' },
    { id: 'shop-glens-bakehouse', name: "Glen's Bakehouse & Cafe", subtitle: 'Artisan Bakery & Cafe Shop · Kalidasa Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6312, 12.3198], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14, priority: 68, description: 'Artisan bakery, cupcakes, wood-fired pizza, and coffee shop.' },
    { id: 'shop-mahalakshmi-sweets', name: 'Mahalakshmi Sweets', subtitle: 'Sweet & Bakery Shop · Sayyaji Rao Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6538, 12.3125], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 765, minZoom: 14, priority: 68, description: 'Popular traditional Mysore Pak and Indian sweet shop.' },
    { id: 'shop-kanti-sweets', name: 'Kanti Sweets (Saraswathipuram)', subtitle: 'Sweet & Snacks Shop · Saraswathipuram', category: 'poi', taluk: 'Mysuru', coords: [76.6348, 12.2998], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 767, minZoom: 14.2, priority: 66, description: 'Fresh Indian sweets, dry fruits, and savouries store.' },
    { id: 'shop-sapa-bakery', name: 'Sapa Sourdough & Coffee', subtitle: 'Artisan Bakery & Cafe · Gokulam 3rd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6208, 12.3322], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14, priority: 68, description: 'Renowned sourdough bakery and specialty coffee cafe near VVCE.' },
    { id: 'shop-minimal-coffee', name: 'Minimal Coffee Roasters', subtitle: 'Specialty Coffee Cafe · Gokulam 3rd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6218, 12.3310], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 775, minZoom: 14.2, priority: 66, description: 'Craft coffee roastery and cafe in Gokulam.' },
    { id: 'shop-starbucks', name: 'Starbucks Coffee', subtitle: 'Coffee Cafe · Kalidasa Rd, Jayalakshmipuram', category: 'poi', taluk: 'Mysuru', coords: [76.6290, 12.3176], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14, priority: 68, description: 'Starbucks coffeehouse near BM Habitat Mall.' },
    { id: 'shop-third-wave', name: 'Third Wave Coffee Cafe', subtitle: 'Coffee Cafe · Kalidasa Rd, Vontikoppal', category: 'poi', taluk: 'Mysuru', coords: [76.6302, 12.3190], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14.2, priority: 66, description: 'Artisanal cafe and coworking coffee spot on Kalidasa Road.' },
    { id: 'shop-pai-elec-vijay', name: 'Pai International Electronics (Vijayanagar)', subtitle: 'Electronics & Appliances Store · Hunsur Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6115, 12.3320], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14, priority: 68, description: 'Electronics, TVs, laptops, and home appliance showroom.' },
    { id: 'shop-girias-urs', name: 'Girias Electronics Showroom', subtitle: 'Electronics & Home Appliances Store · Devaraj Urs Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6482, 12.3085], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 765, minZoom: 14, priority: 66, description: 'Multi-brand electronics and appliance showroom.' },
    { id: 'shop-sangeetha-mobiles', name: 'Sangeetha Mobiles Store', subtitle: 'Mobile & Electronics Shop · Gokulam / Kalidasa Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6270, 12.3210], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14.2, priority: 66, description: 'Smartphones, accessories, and mobile gadgets store.' },
    { id: 'shop-poorvika-mobiles', name: 'Poorvika Mobiles & Laptops', subtitle: 'Mobile & Electronics Shop · Devaraj Urs Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6505, 12.3087], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14.2, priority: 66, description: 'Smartphones, laptops, and accessories store.' },
    { id: 'shop-vidyarthi-books', name: 'Vidyarthi Bhavan Book House', subtitle: 'Bookstore & Stationery Shop · Saraswathipuram', category: 'poi', taluk: 'Mysuru', coords: [76.6352, 12.3012], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 767, minZoom: 14.2, priority: 66, description: 'Engineering, college textbooks, and stationery bookstore.' },
    { id: 'shop-prakash-books', name: 'Prakash Book Depot & Stationery', subtitle: 'Bookstore · Sayyaji Rao Rd, Mysuru', category: 'poi', taluk: 'Mysuru', coords: [76.6536, 12.3114], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14.2, priority: 64, description: 'Academic books, competitive exam guides, and stationery.' },
    { id: 'shop-national-books', name: 'National Book House', subtitle: 'Bookshop & Stationery · Devaraj Urs Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6485, 12.3089], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 765, minZoom: 14.2, priority: 64, description: 'General books, novels, and office stationery store.' },
    { id: 'shop-reliance-gokulam', name: 'Reliance Smart Point (Gokulam)', subtitle: 'Supermarket & Grocery Store · Gokulam 3rd Stage', category: 'poi', taluk: 'Mysuru', coords: [76.6200, 12.3345], camera: { zoom: 17.4, pitch: 58, bearing: 0 }, elevation: 776, minZoom: 14.2, priority: 68, description: 'Fresh produce, dairy, and daily grocery supermarket near VVCE.' },
    { id: 'shop-reliance-kuvempu', name: 'Reliance Smart Bazaar (Kuvempunagar)', subtitle: 'Supermarket & Shopping Store · Kuvempunagar', category: 'poi', taluk: 'Mysuru', coords: [76.6252, 12.2885], camera: { zoom: 17.0, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14, priority: 68, description: 'Large supermarket and department store in Kuvempunagar.' },
    { id: 'shop-more-vijaynagar', name: 'More Supermarket (Vijayanagar 2nd Stage)', subtitle: 'Supermarket & Grocery Store · Vijayanagar', category: 'poi', taluk: 'Mysuru', coords: [76.6128, 12.3285], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14.2, priority: 66, description: 'Neighborhood grocery and household supermarket in Vijayanagar.' },
    { id: 'shop-nilgiris-vontikoppal', name: 'Nilgiris Supermarket', subtitle: 'Supermarket & Bakery Store · Kalidasa Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6298, 12.3188], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 773, minZoom: 14.2, priority: 66, description: 'Supermarket, dairy, and baked goods store on Kalidasa Road.' },
    { id: 'shop-track-trail', name: 'Track & Trail Bicycle & Sports Shop', subtitle: 'Cycle & Sports Store · Kuvempunagar', category: 'poi', taluk: 'Mysuru', coords: [76.6272, 12.2872], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14.2, priority: 64, description: 'Bicycles, cycling gear, and sports accessories store.' },
    { id: 'shop-mysore-sports', name: 'Mysuru Sports Emporium', subtitle: 'Sports & Fitness Shop · Devaraj Urs Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6498, 12.3084], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 764, minZoom: 14.2, priority: 64, description: 'Cricket, badminton, football, and gym equipment shop.' },
    { id: 'shop-lakshmi-hardware', name: 'Sri Lakshmi Hardware & Paints', subtitle: 'Hardware & Paint Shop · Vijayanagar', category: 'poi', taluk: 'Mysuru', coords: [76.6140, 12.3292], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 777, minZoom: 14.2, priority: 64, description: 'Hardware tools, paints, and plumbing supplies shop.' },
    { id: 'shop-mysore-elec-hw', name: 'Mysuru Electricals & Hardware', subtitle: 'Electrical & Hardware Store · Sayyaji Rao Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6545, 12.3135], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 765, minZoom: 14.2, priority: 64, description: 'Cables, lighting, hardware, and industrial tools shop.' },
    { id: 'auto-bosch-kuvempu', name: 'Bosch Car Service Center', subtitle: 'Automobile Multi-Brand Car Workshop · Kuvempunagar', category: 'poi', taluk: 'Mysuru', coords: [76.6242, 12.2845], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 761, minZoom: 14, priority: 68, description: 'Multi-brand car service, AC repair, and diagnostics garage.' },
    { id: 'auto-bridgestone-jlb', name: 'Bridgestone Select Tyre & Alignment Shop', subtitle: 'Automobile Tyre & Wheel Care · JLB Road', category: 'poi', taluk: 'Mysuru', coords: [76.6442, 12.2995], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 763, minZoom: 14.2, priority: 66, description: 'Car tyres, wheel alignment, and balancing shop.' },
    { id: 'auto-bajaj-vijay', name: 'Bajaj Bike Showroom & Service', subtitle: 'Automobile Two-Wheeler Workshop · Vijayanagar', category: 'poi', taluk: 'Mysuru', coords: [76.6102, 12.3328], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 778, minZoom: 14.2, priority: 66, description: 'Bajaj motorcycle showroom, spare parts, and service workshop.' },
    { id: 'auto-bp-yadavagiri', name: 'Bharat Petroleum Petrol Bunk', subtitle: 'Fuel Station & Air Check · Yadavagiri / KRS Rd', category: 'poi', taluk: 'Mysuru', coords: [76.6388, 12.3268], camera: { zoom: 17.2, pitch: 58, bearing: 0 }, elevation: 774, minZoom: 14.2, priority: 66, description: 'Petrol and diesel fuel station along KRS Road, Yadavagiri.' }
  ];

  // Real Mysore Highway & City Arterials for live simulated traffic + offline routing fallback
  // Dense waypoints ensure vehicles follow roads, not fly across buildings
  const SIMULATION_ROUTES = [
    {
      id: 'sim-nh766',
      name: 'NH-766 Mysuru – Nanjangud Highway',
      type: 'bus',
      path: [
        [76.6581, 12.3125], [76.6565, 12.3085], [76.6547, 12.3039],
        [76.6540, 12.2980], [76.6540, 12.2920], [76.6540, 12.2850],
        [76.6545, 12.2750], [76.6550, 12.2650], [76.6557, 12.2500],
        [76.6557, 12.2300], [76.6580, 12.2100], [76.6630, 12.1920],
        [76.6680, 12.1700], [76.6740, 12.1520], [76.6790, 12.1350],
        [76.6840, 12.1176]
      ]
    },
    {
      id: 'sim-nh275',
      name: 'NH-275 Mysuru – Hunsur – Periyapatna',
      type: 'bus',
      path: [
        [76.6451, 12.3168], [76.6380, 12.3175], [76.6300, 12.3180],
        [76.6200, 12.3180], [76.6100, 12.3220], [76.6000, 12.3280],
        [76.5900, 12.3340], [76.5750, 12.3450], [76.5600, 12.3520],
        [76.5445, 12.3575], [76.5100, 12.3500], [76.4700, 12.3420],
        [76.4345, 12.3355], [76.3700, 12.3200], [76.2928, 12.3036],
        [76.1950, 12.3180], [76.0988, 12.3372]
      ]
    },
    {
      id: 'sim-sayyaji-rao',
      name: 'Sayyaji Rao Road (Station – Palace – KR Circle)',
      type: 'car',
      path: [
        [76.6555, 12.3220], [76.6553, 12.3190], [76.6555, 12.3160],
        [76.6555, 12.3130], [76.6550, 12.3100], [76.6540, 12.3080],
        [76.6530, 12.3060], [76.6540, 12.3039], [76.6555, 12.3020]
      ]
    },
    {
      id: 'sim-jlb-road',
      name: 'JLB Road (Ramaswamy Circle – Bogadi)',
      type: 'car',
      path: [
        [76.6460, 12.2950], [76.6400, 12.2955], [76.6350, 12.2960],
        [76.6300, 12.2970], [76.6250, 12.2980], [76.6200, 12.2990],
        [76.6150, 12.3000], [76.6100, 12.3010], [76.6050, 12.3010],
        [76.5970, 12.3010]
      ]
    },
    {
      id: 'sim-palace-loop',
      name: 'Mysuru Heritage Core Loop',
      type: 'auto',
      path: [
        [76.6547, 12.3039], [76.6555, 12.3060], [76.6560, 12.3085],
        [76.6565, 12.3100], [76.6570, 12.3125], [76.6575, 12.3150],
        [76.6578, 12.3175], [76.6583, 12.3211],
        [76.6550, 12.3210], [76.6500, 12.3195], [76.6451, 12.3168],
        [76.6440, 12.3140], [76.6435, 12.3110], [76.6430, 12.3065],
        [76.6450, 12.3040], [76.6480, 12.3020], [76.6498, 12.3005],
        [76.6520, 12.3020], [76.6547, 12.3039]
      ]
    },
    {
      id: 'sim-ring-road',
      name: 'Mysuru Outer Ring Road Loop',
      type: 'car',
      path: [
        [76.6050, 12.3560], [76.6150, 12.3590], [76.6250, 12.3610],
        [76.6350, 12.3620], [76.6450, 12.3620], [76.6550, 12.3600],
        [76.6650, 12.3560], [76.6780, 12.3500], [76.6880, 12.3450],
        [76.6950, 12.3350], [76.7020, 12.3250], [76.7060, 12.3150],
        [76.7060, 12.3050], [76.7020, 12.2900], [76.6960, 12.2800],
        [76.6930, 12.2750], [76.6850, 12.2650], [76.6750, 12.2580],
        [76.6650, 12.2560], [76.6540, 12.2560], [76.6400, 12.2580],
        [76.6250, 12.2620], [76.6120, 12.2650], [76.6020, 12.2750],
        [76.5950, 12.2880], [76.5920, 12.2980], [76.5940, 12.3100],
        [76.5950, 12.3200], [76.5960, 12.3350], [76.6000, 12.3450],
        [76.6050, 12.3560]
      ]
    },
    {
      id: 'sim-tnarasipura',
      name: 'Mysuru – T. Narasipura Corridor',
      type: 'bus',
      path: [
        [76.6665, 12.3095], [76.6750, 12.3030], [76.6850, 12.2960],
        [76.7020, 12.2880], [76.7200, 12.2760], [76.7375, 12.2640],
        [76.7700, 12.2520], [76.8100, 12.2420], [76.8420, 12.2380],
        [76.8700, 12.2250], [76.9036, 12.2125]
      ]
    }
  ];

  // Offline A* road graph nodes (all curated places + key highway junctions)
  const OFFLINE_EDGES = [
    ['mysore-palace', 'ksrtc-suburban'],
    ['mysore-palace', 'jaganmohan-palace'],
    ['mysore-palace', 'nb-nazarbad'],
    ['mysore-palace', 'nb-jayanagar'],
    ['ksrtc-suburban', 'st-philomena'],
    ['ksrtc-suburban', 'mysuru-junction'],
    ['st-philomena', 'nb-bannimantap'],
    ['mysuru-junction', 'cftri'],
    ['cftri', 'nb-yadavagiri'],
    ['nb-yadavagiri', 'nb-gokulam'],
    ['nb-gokulam', 'nb-vijaynagar'],
    ['nb-vijaynagar', 'nb-hebbal'],
    ['nb-hebbal', 'infosys-mysore'],
    ['infosys-mysore', 'krs-brindavan'],
    ['krs-brindavan', 'balmuri-falls'],
    ['balmuri-falls', 'ranganathittu'],
    ['jaganmohan-palace', 'kukkarahalli-lake'],
    ['kukkarahalli-lake', 'uom-manasagangotri'],
    ['kukkarahalli-lake', 'nb-saraswathipuram'],
    ['nb-saraswathipuram', 'nb-kuvempunagar'],
    ['nb-kuvempunagar', 'nb-ramakrishnanagar'],
    ['nb-ramakrishnanagar', 'lingambudhi-lake'],
    ['uom-manasagangotri', 'nb-bogadi'],
    ['nb-nazarbad', 'mysore-zoo'],
    ['mysore-zoo', 'karanji-lake'],
    ['karanji-lake', 'nb-siddhartha'],
    ['nb-siddhartha', 'lalitha-mahal'],
    ['lalitha-mahal', 'nandi-statue'],
    ['nandi-statue', 'chamundi-hill'],
    ['nb-jayanagar', 'mysuru-airport'],
    ['mysuru-airport', 'town-kadakola'],
    ['town-kadakola', 'taluk-nanjangud'],
    ['taluk-nanjangud', 'nanjangud-temple'],
    ['taluk-nanjangud', 'town-kuderu'],
    ['taluk-nanjangud', 'bandipur-gate'],
    ['nb-vijaynagar', 'town-yelwala'],
    ['town-yelwala', 'town-bilikere'],
    ['town-bilikere', 'taluk-hunsur'],
    ['taluk-hunsur', 'town-rathnapuri'],
    ['town-rathnapuri', 'town-hanagodu'],
    ['town-hanagodu', 'nagarahole'],
    ['taluk-hunsur', 'taluk-periyapatna'],
    ['taluk-periyapatna', 'bylakuppe'],
    ['taluk-periyapatna', 'bettadapura-hill'],
    ['town-bilikere', 'taluk-krnagar'],
    ['taluk-krnagar', 'chunchanakatte'],
    ['taluk-krnagar', 'town-mirle'],
    ['town-mirle', 'taluk-saligrama'],
    ['nb-siddhartha', 'town-varuna'],
    ['town-varuna', 'town-gargeshwari'],
    ['town-gargeshwari', 'taluk-tnarasipura'],
    ['taluk-tnarasipura', 'town-bannur'],
    ['town-bannur', 'somnathpur'],
    ['taluk-tnarasipura', 'talakadu'],
    ['nb-ramakrishnanagar', 'town-jayapura'],
    ['town-jayapura', 'taluk-sargur'],
    ['taluk-sargur', 'taluk-hdkote'],
    ['taluk-hdkote', 'kabini-dam'],
    ['kabini-dam', 'nugu-dam'],
    ['taluk-hdkote', 'town-antharasanthe'],
    ['town-antharasanthe', 'kabini-safari'],
    // College & Hospital routing edges
    ['nb-gokulam', 'vvce'],
    ['vvce', 'nie-mysore'],
    ['nb-vijaynagar', 'nie-mysore'],
    ['uom-manasagangotri', 'sjce-mysore'],
    ['sjce-mysore', 'jss-dental'],
    ['jss-dental', 'jss-medical'],
    ['jss-medical', 'nb-kuvempunagar'],
    ['nb-gokulam', 'gsss-ietc'],
    ['nb-bannimantap', 'pesit-mysore'],
    ['nb-siddhartha', 'vidya-vikas'],
    ['mysore-palace', 'maharaja-college'],
    ['maharaja-college', 'kr-circle'],
    ['uom-manasagangotri', 'yuvaraja-college'],
    ['mysore-medical-college', 'ksrtc-suburban'],
    ['mysore-medical-college', 'district-hospital'],
    ['nb-kuvempunagar', 'apollo-bgsh'],
    ['nb-hebbal', 'columbia-asia'],
    ['nb-saraswathipuram', 'cauvery-college'],
    ['mysore-zoo', 'mall-of-mysore'],
    ['kr-circle', 'devaraja-market'],
    ['nb-jayanagar', 'ramaswamy-circle'],
    ['ramaswamy-circle', 'nb-kuvempunagar'],
    ['nb-siddhartha', 'agrahara-circle'],
    ['uom-manasagangotri', 'jayalakshmi-circle'],
    ['jayalakshmi-circle', 'nb-gokulam']
  ];

  return {
    DISTRICT_BOUNDS,
    DISTRICT_CENTER,
    DISTRICT_BOUNDARY,
    TALUKS_GEOJSON,
    PLACES,
    SIMULATION_ROUTES,
    OFFLINE_EDGES
  };
})();
