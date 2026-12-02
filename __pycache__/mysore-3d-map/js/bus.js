/**
 * Dedicated Mysuru City & District Bus Column Module
 * - Separate 'Bus' view so map/directions remain completely non-disruptive until chosen
 * - Covers 42 Official Main Bus Stands AND 30 Informal Road-End / Corner Pickup Halts (72 stops total)
 * - Computes live arrival clock times across 12 demo Mysuru KSRTC routes
 */
window.MysoreBus = (() => {
  const DEMO_BUS_ROUTES = [
    { routeNo: '201', name: 'City Bus Stand ↔ VVCE / Gokulam ↔ Hinkal', headwayMin: 6, offsetMin: 1 },
    { routeNo: '119', name: 'Suburban Stand ↔ Palace ↔ Ballal Circle ↔ Kuvempunagar', headwayMin: 8, offsetMin: 2 },
    { routeNo: '150', name: 'City Bus Stand ↔ Bannimantap ↔ Infosys Hebbal', headwayMin: 7, offsetMin: 4 },
    { routeNo: '95', name: 'K.R. Circle ↔ Metropole ↔ SJCE ↔ Bogadi Ring Rd', headwayMin: 9, offsetMin: 3 },
    { routeNo: '116', name: 'Suburban Stand ↔ Hardinge Circle ↔ Chamundi Foothills', headwayMin: 10, offsetMin: 5 },
    { routeNo: '104', name: 'City Bus Stand ↔ Vijayanagar ↔ GSSS / Hunsur Rd', headwayMin: 8, offsetMin: 0 },
    { routeNo: '129', name: 'Ramaswamy Circle ↔ Kuvempunagar ↔ Ramakrishnanagar', headwayMin: 11, offsetMin: 4 },
    { routeNo: '178', name: 'Suburban Stand ↔ Fountain Circle ↔ Nazarbad ↔ Siddhartha', headwayMin: 9, offsetMin: 2 },
    { routeNo: '266', name: 'Suburban Stand ↔ Kadakola ↔ Airport ↔ Nanjangud', headwayMin: 12, offsetMin: 6 },
    { routeNo: '305', name: 'City Bus Stand ↔ KRS Rd ↔ Yelwala ↔ KRS Dam', headwayMin: 15, offsetMin: 3 },
    { routeNo: '401', name: 'Outer Ring Rd Shuttle (Hinkal ↔ Hebbal ↔ Bannimantap ↔ Alanahalli)', headwayMin: 10, offsetMin: 5 },
    { routeNo: '502', name: 'Suburban Express ↔ Bilikere ↔ Hunsur / K.R. Nagar', headwayMin: 18, offsetMin: 7 }
  ];

  // Comprehensive Mysuru City & District Bus Stops:
  // 'main' = Official Bus Stand / Shelter Bay
  // 'informal' = Road-End Turn, Dead-End, or Street Corner where city buses regularly halt
  const BUS_STOPS = [
    // === MAIN CENTRAL TERMINALS & ARTERIAL BUS STANDS ===
    {
      id: 'stop-city-stand',
      name: 'City Bus Stand (K.R. Circle)',
      kind: 'main',
      area: 'Albert Victor Rd · Central Hub',
      note: 'Main city KSRTC bus terminal with bay platforms',
      coords: [76.6540, 12.3085],
      routes: [
        { routeNo: '201', dir: 'Toward VVCE, Gokulam & Hinkal', offsetMin: 0 },
        { routeNo: '150', dir: 'Toward Bannimantap & Infosys', offsetMin: 2 },
        { routeNo: '95', dir: 'Toward Metropole, SJCE & Bogadi', offsetMin: 1 },
        { routeNo: '104', dir: 'Toward Vijayanagar & Hunsur Rd', offsetMin: 3 },
        { routeNo: '305', dir: 'Toward KRS Rd & KRS Dam', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-suburban-stand',
      name: 'Mysuru Suburban KSRTC Bus Stand',
      kind: 'main',
      area: 'B.N. Road · Central Stand',
      note: 'Main regional, airport, and city express hub',
      coords: [76.6581, 12.3125],
      routes: [
        { routeNo: '119', dir: 'Toward Palace & Kuvempunagar', offsetMin: 1 },
        { routeNo: '116', dir: 'Toward Hardinge & Chamundi Foothills', offsetMin: 3 },
        { routeNo: '178', dir: 'Toward Nazarbad & Siddhartha Layout', offsetMin: 2 },
        { routeNo: '266', dir: 'Toward Kadakola, Airport & Nanjangud', offsetMin: 5 },
        { routeNo: '502', dir: 'Toward Hunsur & K.R. Nagar', offsetMin: 6 }
      ]
    },
    {
      id: 'stop-railway-station',
      name: 'Mysuru Railway Station Bus Bay',
      kind: 'main',
      area: 'JLB Rd · Station Forecourt',
      note: 'Dedicated commuter shelter outside MYS Junction',
      coords: [76.6451, 12.3168],
      routes: [
        { routeNo: '201', dir: 'Toward Gokulam & VVCE', offsetMin: 2 },
        { routeNo: '95', dir: 'Toward Metropole & Bogadi', offsetMin: 4 },
        { routeNo: '305', dir: 'Toward Belagola & KRS Dam', offsetMin: 6 }
      ]
    },
    {
      id: 'stop-kr-hospital',
      name: 'K.R. Hospital Gate Bus Stand',
      kind: 'main',
      area: 'Irwin Rd · Mysore Medical College',
      note: 'Major hospital & Devaraja Market feeder bus stop',
      coords: [76.6505, 12.3140],
      routes: [
        { routeNo: '201', dir: 'Toward City Stand / Gokulam', offsetMin: 1 },
        { routeNo: '150', dir: 'Toward Bannimantap & Hebbal', offsetMin: 3 },
        { routeNo: '178', dir: 'Toward Fountain Circle', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-hardinge-circle',
      name: 'Hardinge Circle (Jayachamaraja) Stop',
      kind: 'main',
      area: 'Palace East Plaza',
      note: 'Palace, Zoo, and Chamundi Hill corridor bay',
      coords: [76.6604, 12.3070],
      routes: [
        { routeNo: '116', dir: 'Toward Zoo & Chamundi Foothills', offsetMin: 1 },
        { routeNo: '178', dir: 'Toward Siddhartha Layout', offsetMin: 3 },
        { routeNo: '266', dir: 'Toward Gun House & Nanjangud', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-palace-south',
      name: 'Mysore Palace South Gate Bus Stop',
      kind: 'main',
      area: 'Sayyaji Rao Rd · Amba Vilas',
      note: 'Tourist & central market shelter stop',
      coords: [76.6547, 12.3039],
      routes: [
        { routeNo: '119', dir: 'Toward Ballal Circle & Kuvempunagar', offsetMin: 2 },
        { routeNo: '116', dir: 'Toward Hardinge Circle', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-zoo-main',
      name: 'Mysuru Zoo Main Gate Bus Stand',
      kind: 'main',
      area: 'Indira Nagar · Zoo Rd',
      note: 'High-volume tourist & Nazarbad shelter stop',
      coords: [76.6641, 12.3022],
      routes: [
        { routeNo: '116', dir: 'Toward Chamundi Foothills', offsetMin: 2 },
        { routeNo: '178', dir: 'Toward Karanji Lake & Siddhartha', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-mall-mysore',
      name: 'Mall of Mysore / Race Course Stop',
      kind: 'main',
      area: 'MG Rd · Race Course Circle',
      note: 'Main commercial shelter near Karanji tank',
      coords: [76.6630, 12.3135],
      routes: [
        { routeNo: '116', dir: 'Toward Chamundi / Suburban', offsetMin: 3 },
        { routeNo: '178', dir: 'Toward Siddhartha Layout', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-karanji-lake',
      name: 'Karanji Lake & Butterfly Park Stand',
      kind: 'main',
      area: 'Lalitha Mahal Rd · Nazarbad',
      note: 'Main shelter opposite Karanji Aviary gate',
      coords: [76.6745, 12.3031],
      routes: [
        { routeNo: '116', dir: 'Toward Chamundi Hill Base', offsetMin: 4 },
        { routeNo: '178', dir: 'Toward Alanahalli & Siddhartha', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-nazarbad-main',
      name: 'Nazarbad Police Station Bus Stop',
      kind: 'main',
      area: 'Nazarbad Main Rd',
      note: 'Eastern inner-city shelter bay',
      coords: [76.6665, 12.3095],
      routes: [
        { routeNo: '178', dir: 'Toward Siddhartha / Suburban Stand', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-siddhartha-main',
      name: 'Siddhartha Layout Bus Stand',
      kind: 'main',
      area: 'Bannur Rd · Siddhartha Nagar',
      note: 'Eastern residential terminal shelter',
      coords: [76.6850, 12.3025],
      routes: [
        { routeNo: '178', dir: 'Return toward Nazarbad & Suburban', offsetMin: 2 },
        { routeNo: '401', dir: 'Toward Ring Rd & Alanahalli', offsetMin: 6 }
      ]
    },
    {
      id: 'stop-ramaswamy-circle',
      name: 'Ramaswamy Circle Bus Stop',
      kind: 'main',
      area: 'JLB Rd · Chamaraja Double Rd',
      note: 'Busy central intersection shelter bay',
      coords: [76.6460, 12.2950],
      routes: [
        { routeNo: '119', dir: 'Toward Kuvempunagar', offsetMin: 3 },
        { routeNo: '129', dir: 'Toward Ramakrishnanagar', offsetMin: 1 },
        { routeNo: '95', dir: 'Toward Saraswathipuram & Bogadi', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-crawford-uom',
      name: 'University / Crawford Hall Bus Stand',
      kind: 'main',
      area: 'Kukkarahalli · Hunsur Rd',
      note: 'Main campus bus stop serving Yuvaraja & UoM',
      coords: [76.6285, 12.3112],
      routes: [
        { routeNo: '95', dir: 'Toward SJCE & Bogadi', offsetMin: 2 },
        { routeNo: '104', dir: 'Toward Jayalakshmipuram & Vijayanagar', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-jayalakshmipuram',
      name: 'Jayalakshmipuram (Temple Rd) Stand',
      kind: 'main',
      area: 'Kalidasa Rd · Jayalakshmipuram',
      note: 'Main shopping corridor shelter stop',
      coords: [76.6260, 12.3130],
      routes: [
        { routeNo: '104', dir: 'Toward Vijayanagar 1st Stage', offsetMin: 2 },
        { routeNo: '201', dir: 'Toward Gokulam & VVCE', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-vontikoppal',
      name: 'Vontikoppal (Kalidasa Rd) Bus Stop',
      kind: 'main',
      area: 'Kalidasa Rd · Vontikoppal',
      note: 'Main cafe & commercial strip bus bay',
      coords: [76.6302, 12.3190],
      routes: [
        { routeNo: '201', dir: 'Toward VVCE & Hinkal', offsetMin: 1 },
        { routeNo: '104', dir: 'Toward City Stand', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-gokulam-main',
      name: 'Gokulam 2nd Stage Water Tank Stand',
      kind: 'main',
      area: 'Contour Rd · Gokulam',
      note: 'Primary residential bus shelter in Gokulam',
      coords: [76.6238, 12.3282],
      routes: [
        { routeNo: '201', dir: 'Toward VVCE & Hinkal', offsetMin: 2 },
        { routeNo: '150', dir: 'Toward Hebbal & Infosys', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-vijayanagar-main',
      name: 'Vijayanagar Water Tank Bus Stand',
      kind: 'main',
      area: 'High Tension Double Rd · Vijayanagar',
      note: 'Main KSRTC bay serving Vijayanagar 1st–4th Stage',
      coords: [76.6122, 12.3298],
      routes: [
        { routeNo: '201', dir: 'Toward Hinkal Ring Rd', offsetMin: 2 },
        { routeNo: '104', dir: 'Toward City Bus Stand', offsetMin: 4 },
        { routeNo: '95', dir: 'Toward Bogadi Rd', offsetMin: 6 }
      ]
    },
    {
      id: 'stop-hinkal-main',
      name: 'Hinkal Outer Ring Road Bus Stand',
      kind: 'main',
      area: 'NH-275 · Hinkal Junction',
      note: 'Major western Outer Ring interchange hub',
      coords: [76.6055, 12.3325],
      routes: [
        { routeNo: '201', dir: 'Return toward VVCE & City Stand', offsetMin: 1 },
        { routeNo: '104', dir: 'Toward GSSS & Hunsur Rd', offsetMin: 3 },
        { routeNo: '401', dir: 'Ring Rd toward Hebbal & Infosys', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-hebbal-main',
      name: 'Hebbal Industrial Zone Bus Stand',
      kind: 'main',
      area: 'Metagalli – Hebbal Rd',
      note: 'Main tech & factory commuter shelter bay',
      coords: [76.6050, 12.3560],
      routes: [
        { routeNo: '150', dir: 'Toward Infosys Campus', offsetMin: 2 },
        { routeNo: '401', dir: 'Toward Bannimantap Ring Rd', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-columbia-asia',
      name: 'Columbia Asia / Hebbal Ring Stand',
      kind: 'main',
      area: 'Hebbal Ring Road Junction',
      note: 'Main hospital & NH bypass bus bay',
      coords: [76.6100, 12.3480],
      routes: [
        { routeNo: '150', dir: 'Toward City Stand / Infosys', offsetMin: 1 },
        { routeNo: '401', dir: 'Ring Rd Shuttle', offsetMin: 3 }
      ]
    },
    {
      id: 'stop-infosys-gate',
      name: 'Infosys Campus Main Gate Bus Bay',
      kind: 'main',
      area: 'Hebbal Electronics City',
      note: 'Dedicated terminal shelter outside Infosys Mysuru',
      coords: [76.5978, 12.3633],
      routes: [
        { routeNo: '150', dir: 'Return toward Bannimantap & City Stand', offsetMin: 0 },
        { routeNo: '401', dir: 'Ring Rd toward Hinkal', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-yadavagiri-main',
      name: 'Yadavagiri Vani Vilas Circle Stand',
      kind: 'main',
      area: 'Yadavagiri Main Rd',
      note: 'Main residential & industrial feeder bus stop',
      coords: [76.6365, 12.3235],
      routes: [
        { routeNo: '201', dir: 'Toward Gokulam / Station', offsetMin: 3 },
        { routeNo: '305', dir: 'Toward Rail Museum & KRS Rd', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-bannimantap-depot',
      name: 'Bannimantap KSRTC Depot Stand',
      kind: 'main',
      area: 'Bengaluru Rd · Bannimantap',
      note: 'Major northern KSRTC depot & DMart shelter stop',
      coords: [76.6555, 12.3335],
      routes: [
        { routeNo: '150', dir: 'Toward City Stand / Hebbal', offsetMin: 2 },
        { routeNo: '401', dir: 'Outer Ring Rd Loop', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-fountain-circle',
      name: 'Fountain Circle (Rajkumar) Stop',
      kind: 'main',
      area: 'Mandi Mohalla · Bengaluru Rd',
      note: 'Main circle bus shelter on northern corridor',
      coords: [76.6596, 12.3228],
      routes: [
        { routeNo: '150', dir: 'Toward Bannimantap', offsetMin: 1 },
        { routeNo: '178', dir: 'Toward Narayana Hospital / Suburban', offsetMin: 3 }
      ]
    },
    {
      id: 'stop-narayana-hosp',
      name: 'Narayana Multispeciality Hospital Stand',
      kind: 'main',
      area: 'Devanur Ring Rd · Rajiv Nagar',
      note: 'Hospital & Rajiv Nagar Ring Rd shelter',
      coords: [76.6810, 12.3455],
      routes: [
        { routeNo: '401', dir: 'Ring Rd toward Alanahalli / Bannimantap', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-saraswathipuram-main',
      name: 'Saraswathipuram Fire Brigade Stand',
      kind: 'main',
      area: 'Kantharaj Urs Rd · Saraswathipuram',
      note: 'Main academic & shopping hub bus stop',
      coords: [76.6345, 12.2995],
      routes: [
        { routeNo: '95', dir: 'Toward SJCE & Bogadi', offsetMin: 2 },
        { routeNo: '119', dir: 'Toward Ballal Circle & Kuvempunagar', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-sjce-main',
      name: 'SJCE / JSS STU Main Campus Stand',
      kind: 'main',
      area: 'Manasagangotri West · Bogadi Rd',
      note: 'Dedicated university student bus shelter',
      coords: [76.6155, 12.3072],
      routes: [
        { routeNo: '95', dir: 'Toward Bogadi / City Stand', offsetMin: 1 },
        { routeNo: '104', dir: 'Toward Vijayanagar', offsetMin: 6 }
      ]
    },
    {
      id: 'stop-kuvempunagar-main',
      name: 'Kuvempunagar Complex Bus Stand',
      kind: 'main',
      area: 'Adichunchanagiri Rd · Kuvempunagar',
      note: 'Main commercial complex bus terminal',
      coords: [76.6254, 12.2862],
      routes: [
        { routeNo: '119', dir: 'Toward Ballal Circle & Palace', offsetMin: 0 },
        { routeNo: '129', dir: 'Toward Ramakrishnanagar & Dattagalli', offsetMin: 3 }
      ]
    },
    {
      id: 'stop-apollo-hosp',
      name: 'Apollo BGS Hospital Bus Stop',
      kind: 'main',
      area: 'Panchamantra / Kuvempunagar Rd',
      note: 'Hospital entrance bus bay',
      coords: [76.6240, 12.2850],
      routes: [
        { routeNo: '119', dir: 'Toward City Stand', offsetMin: 2 },
        { routeNo: '129', dir: 'Toward Ramakrishnanagar', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-jss-hosp-mg',
      name: 'JSS Hospital (M.G. Road) Stand',
      kind: 'main',
      area: 'Mahatma Gandhi Rd · Agrahara',
      note: 'Major teaching hospital bus shelter',
      coords: [76.6540, 12.2975],
      routes: [
        { routeNo: '266', dir: 'Toward Silk Factory & Airport', offsetMin: 2 },
        { routeNo: '119', dir: 'Toward Ramaswamy Circle', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-jayanagar-main',
      name: 'Jayanagar / Krishnamurthypuram Stop',
      kind: 'main',
      area: 'Manandavadi Rd · Jayanagar',
      note: 'Main southern inner neighborhood shelter',
      coords: [76.6430, 12.2925],
      routes: [
        { routeNo: '129', dir: 'Toward Ramakrishnanagar', offsetMin: 2 },
        { routeNo: '266', dir: 'Toward Nanjangud Hwy', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-ramakrishnanagar',
      name: 'Ramakrishnanagar Circle Bus Stand',
      kind: 'main',
      area: 'Dattagalli – Ramakrishnanagar Rd',
      note: 'South-west residential terminus bay',
      coords: [76.6185, 12.2740],
      routes: [
        { routeNo: '129', dir: 'Return toward Kuvempunagar & City', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-airport-myq',
      name: 'Mysuru Airport (Mandakalli) Bus Bay',
      kind: 'main',
      area: 'NH-766 · Mandakalli Terminal',
      note: 'Flybus & Nanjangud highway shelter stop',
      coords: [76.6557, 12.2300],
      routes: [
        { routeNo: '266', dir: 'Toward Kadakola & Nanjangud', offsetMin: 3 }
      ]
    },
    {
      id: 'stop-kadakola-main',
      name: 'Kadakola Industrial & Highway Stand',
      kind: 'main',
      area: 'NH-766 · Kadakola',
      note: 'KIADB industrial & rail town bus bay',
      coords: [76.6630, 12.1920],
      routes: [
        { routeNo: '266', dir: 'Toward Nanjangud / Mysuru', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-krs-dam',
      name: 'KRS Dam & Brindavan Terminal Stand',
      kind: 'main',
      area: 'KRS Reservoir Gate',
      note: 'Main tourist terminal outside Brindavan Gardens',
      coords: [76.5761, 12.4261],
      routes: [
        { routeNo: '305', dir: 'Return toward Yelwala & City Stand', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-yelwala-main',
      name: 'Yelwala Highway Bus Stand',
      kind: 'main',
      area: 'NH-275 · Yelwala',
      note: 'Main suburban town bay on Hunsur Hwy',
      coords: [76.5445, 12.3575],
      routes: [
        { routeNo: '502', dir: 'Toward Bilikere & Hunsur', offsetMin: 3 },
        { routeNo: '305', dir: 'Toward KRS Dam', offsetMin: 6 }
      ]
    },
    {
      id: 'stop-nanjangud-stand',
      name: 'Nanjangud KSRTC Main Bus Stand',
      kind: 'main',
      area: 'Nanjangud Taluk HQ',
      note: 'Main taluk regional & temple bus stand',
      coords: [76.6840, 12.1176],
      routes: [
        { routeNo: '266', dir: 'Return toward Airport & Mysuru', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-hunsur-stand',
      name: 'Hunsur Town KSRTC Bus Stand',
      kind: 'main',
      area: 'Hunsur Taluk HQ',
      note: 'Western district regional bus stand',
      coords: [76.2928, 12.3036],
      routes: [
        { routeNo: '502', dir: 'Return toward Bilikere & Mysuru', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-krnagar-stand',
      name: 'K.R. Nagar Main Bus Stand',
      kind: 'main',
      area: 'Krishnarajanagara Taluk HQ',
      note: 'Northern Cauvery belt bus terminal',
      coords: [76.3900, 12.4600],
      routes: [
        { routeNo: '502', dir: 'Toward Mysuru Suburban Stand', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-periyapatna-stand',
      name: 'Periyapatna KSRTC Bus Stand',
      kind: 'main',
      area: 'Periyapatna Taluk HQ',
      note: 'Western Coorg-border bus terminal',
      coords: [76.0988, 12.3372],
      routes: [
        { routeNo: '502', dir: 'Toward Hunsur & Mysuru', offsetMin: 8 }
      ]
    },
    {
      id: 'stop-tnarasipura-stand',
      name: 'T. Narasipura Main Bus Stand',
      kind: 'main',
      area: 'T. Narasipura Taluk HQ',
      note: 'Southeastern Sangama bus stand',
      coords: [76.9036, 12.2125],
      routes: [
        { routeNo: '178', dir: 'Via Siddhartha Layout to Mysuru', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-hdkote-stand',
      name: 'H.D. Kote KSRTC Bus Stand',
      kind: 'main',
      area: 'Heggadadevanakote Taluk HQ',
      note: 'Kabini / Manandavadi corridor bus stand',
      coords: [76.3280, 11.9980],
      routes: [
        { routeNo: '129', dir: 'Manandavadi Rd Connect to Mysuru', offsetMin: 6 }
      ]
    },

    // === INFORMAL ROAD-END / CORNER / CIRCLE-TURN BUS HALTS ===
    {
      id: 'stop-vvce-roadend',
      name: 'VVCE Main Gate / Gokulam Road-End Halt',
      kind: 'informal',
      area: 'Panchamantra Rd End · Gokulam 3rd Stage',
      note: 'Road-end turn & college gate corner where 201 & 150 stop briefly',
      coords: [76.6186, 12.3363],
      routes: [
        { routeNo: '201', dir: 'Toward City Bus Stand / Hinkal', offsetMin: 3 },
        { routeNo: '150', dir: 'Toward Infosys / Ring Rd', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-nie-roadend',
      name: 'NIE College Gate Road-End Halt',
      kind: 'informal',
      area: 'Metagalli Corner · Gokulam North',
      note: 'Corner curb outside NIE where city buses pause without shelter',
      coords: [76.6165, 12.3390],
      routes: [
        { routeNo: '201', dir: 'Toward Hinkal / Gokulam', offsetMin: 4 },
        { routeNo: '150', dir: 'Toward Hebbal Tech Park', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-harishchandra-end',
      name: 'Harishchandra Rd End Corner Pickup',
      kind: 'informal',
      area: 'South Palace Road-End · Agrahara',
      note: 'Curbside corner halt at end of Harishchandra Rd before turning',
      coords: [76.6531, 12.3028],
      routes: [
        { routeNo: '119', dir: 'Toward Ballal Circle & Kuvempunagar', offsetMin: 2 },
        { routeNo: '116', dir: 'Toward Suburban Bus Stand', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-metropole-corner',
      name: 'Metropole Circle Road-End / Corner Halt',
      kind: 'informal',
      area: 'JLB Rd & Vinoba Rd Corner',
      note: 'Informal junction-edge halt where buses stop right after the circle',
      coords: [76.6446, 12.3111],
      routes: [
        { routeNo: '95', dir: 'Toward SJCE & Bogadi', offsetMin: 3 },
        { routeNo: '201', dir: 'Toward Gokulam & VVCE', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-ballal-corner',
      name: 'Ballal Circle Junction Turn Stop',
      kind: 'informal',
      area: 'Krishnaraja Blvd End · Lakshmipuram',
      note: 'Informal corner drop-off at circle turn before New Kantharaj Urs Rd',
      coords: [76.6425, 12.2954],
      routes: [
        { routeNo: '119', dir: 'Toward Kuvempunagar Complex', offsetMin: 4 },
        { routeNo: '129', dir: 'Toward Ramakrishnanagar', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-bannimantap-end',
      name: 'Bannimantap Torchlight Road-End Halt',
      kind: 'informal',
      area: 'Parade Grounds Dead-End · Bannimantap',
      note: 'End-of-road turnaround stop where northern buses pause',
      coords: [76.6595, 12.3375],
      routes: [
        { routeNo: '150', dir: 'Toward Hebbal & Infosys', offsetMin: 1 },
        { routeNo: '401', dir: 'Toward Devanur Ring Rd', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-bogadi-end',
      name: 'Bogadi 2nd Stage Road-End Terminal',
      kind: 'informal',
      area: 'Bogadi Main Rd End',
      note: 'Road-end U-turn layover where Route 95 turns around',
      coords: [76.5970, 12.3010],
      routes: [
        { routeNo: '95', dir: 'Return toward Metropole & KR Circle', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-chamundi-foothills',
      name: 'Chamundi Foothills Road-End Pickup',
      kind: 'informal',
      area: 'Lalitha Mahal Rd End Corner',
      note: 'Foothills corner stop before hill climb steps',
      coords: [76.6785, 12.2835],
      routes: [
        { routeNo: '116', dir: 'Return toward Hardinge & Suburban', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-cftri-corner',
      name: 'CFTRI Gate Cheluvamba Corner Halt',
      kind: 'informal',
      area: 'KRS Rd · Yadavagiri Edge',
      note: 'Informal wall-side pickup near CFTRI arch bend',
      coords: [76.6410, 12.3208],
      routes: [
        { routeNo: '201', dir: 'Toward Vontikoppal & VVCE', offsetMin: 3 },
        { routeNo: '305', dir: 'Toward KRS Dam', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-gsss-roadend',
      name: 'GSSS Engineering Rd-End Turn Stop',
      kind: 'informal',
      area: 'KRS-Metagalli Cross Corner',
      note: 'Campus corner turnaround stop without bay',
      coords: [76.6020, 12.3140],
      routes: [
        { routeNo: '104', dir: 'Toward Vijayanagar & City Stand', offsetMin: 3 }
      ]
    },
    {
      id: 'stop-pesit-roadend',
      name: 'PESIT Campus Road-End Pickup',
      kind: 'informal',
      area: 'Mandya–Hebbal Link Dead-End',
      note: 'End-of-road campus gate stop for student pickups',
      coords: [76.6410, 12.3550],
      routes: [
        { routeNo: '401', dir: 'Toward Hebbal & Bannimantap', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-vidyavikas-end',
      name: 'Vidya Vikas College Road-End Halt',
      kind: 'informal',
      area: 'Bannur Rd Corner · Alanahalli',
      note: 'Suburban road-end halt outside college gate',
      coords: [76.6900, 12.3350],
      routes: [
        { routeNo: '178', dir: 'Toward Siddhartha Layout & City', offsetMin: 3 },
        { routeNo: '401', dir: 'Toward Ring Rd NE', offsetMin: 6 }
      ]
    },
    {
      id: 'stop-kukkarahalli-end',
      name: 'Kukkarahalli Gate Road-End Stop',
      kind: 'informal',
      area: 'Bogadi Rd End of Lake Bund',
      note: 'Informal morning walkers corner halt near lake gate',
      coords: [76.6305, 12.3106],
      routes: [
        { routeNo: '95', dir: 'Toward SJCE / City Stand', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-lingambudhi-end',
      name: 'Lingambudhi Park Dead-End Halt',
      kind: 'informal',
      area: 'Srirampura – Lingambudhi Rd End',
      note: 'Park boundary road-end turnaround point',
      coords: [76.6095, 12.2682],
      routes: [
        { routeNo: '129', dir: 'Return toward Ramakrishnanagar & Kuvempunagar', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-teresian-corner',
      name: 'Teresian College Circle Corner Halt',
      kind: 'informal',
      area: 'Bannur Rd Junction · Siddhartha Edge',
      note: 'Informal signal-corner pickup right past Teresian circle',
      coords: [76.6730, 12.3050],
      routes: [
        { routeNo: '178', dir: 'Toward Nazarbad / Siddhartha', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-agrahara-turn',
      name: 'Agrahara Circle South Turn Stop',
      kind: 'informal',
      area: '101 Ganapathi Circle Corner',
      note: 'Informal corner stop where southern buses slow before circle',
      coords: [76.6520, 12.2983],
      routes: [
        { routeNo: '266', dir: 'Toward Silk Factory & Kadakola', offsetMin: 3 },
        { routeNo: '119', dir: 'Toward Palace & Suburban', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-silkfactory-end',
      name: 'Silk Factory Circle Road-End Bend',
      kind: 'informal',
      area: 'Manandavadi Rd Corner · Vidyaranyapuram',
      note: 'Road-bend corner stop near KSIC factory gate',
      coords: [76.6455, 12.2885],
      routes: [
        { routeNo: '266', dir: 'Toward Airport & Nanjangud', offsetMin: 1 },
        { routeNo: '129', dir: 'Toward Ramakrishnanagar', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-chamaraja-corner',
      name: 'Chamaraja Circle North Curb Halt',
      kind: 'informal',
      area: 'Albert Victor Rd Corner',
      note: 'Quick curbside pickup at palace circle corner',
      coords: [76.6557, 12.3081],
      routes: [
        { routeNo: '116', dir: 'Toward Hardinge Circle', offsetMin: 1 },
        { routeNo: '178', dir: 'Toward Suburban Stand', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-dasappa-end',
      name: 'Dasappa Circle Corner Halt',
      kind: 'informal',
      area: 'KRS Rd / JLB Rd Fork',
      note: 'Triangular junction corner where buses pause after green light',
      coords: [76.6450, 12.3135],
      routes: [
        { routeNo: '201', dir: 'Toward Rail Museum & Gokulam', offsetMin: 2 },
        { routeNo: '305', dir: 'Toward KRS Rd & Belagola', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-ayurvedic-bend',
      name: 'Ayurvedic Circle Irwin Rd Bend Halt',
      kind: 'informal',
      area: 'Sayyaji Rao – Irwin Corner',
      note: 'Busy market-edge road bend where city buses halt briefly',
      coords: [76.6515, 12.3146],
      routes: [
        { routeNo: '150', dir: 'Toward Bannimantap', offsetMin: 2 },
        { routeNo: '201', dir: 'Toward City Stand', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-nehru-corner',
      name: 'Nehru Circle Ashoka Rd Corner Stop',
      kind: 'informal',
      area: 'Mandi Mohalla Turn',
      note: 'Informal turn-off pickup before Fountain Circle',
      coords: [76.6566, 12.3142],
      routes: [
        { routeNo: '150', dir: 'Toward Five Lights & Bannimantap', offsetMin: 3 }
      ]
    },
    {
      id: 'stop-fivelights-turn',
      name: 'Five Lights Circle Road-End Turn',
      kind: 'informal',
      area: 'St. Philomena Rd Corner',
      note: 'Curbside cathedral-lane corner stop',
      coords: [76.6583, 12.3211],
      routes: [
        { routeNo: '150', dir: 'Toward Bannimantap Depot', offsetMin: 4 },
        { routeNo: '178', dir: 'Toward Fountain Circle', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-millennium-corner',
      name: 'Millennium (LIC) Circle Corner Halt',
      kind: 'informal',
      area: 'Bengaluru – Mysuru Highway Entry',
      note: 'Highway slip-road corner pickup',
      coords: [76.6635, 12.3245],
      routes: [
        { routeNo: '150', dir: 'Toward Bannimantap & Hebbal', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-gunhouse-end',
      name: 'Gun House Circle South Corner Stop',
      kind: 'informal',
      area: 'Ooty Rd Fork · Chamaraja Mohalla',
      note: 'Road-fork halt where Nanjangud buses pick up commuters',
      coords: [76.6548, 12.3021],
      routes: [
        { routeNo: '266', dir: 'Toward Bandipalya, Airport & Nanjangud', offsetMin: 2 }
      ]
    },
    {
      id: 'stop-dhanvantri-end',
      name: 'Dhanvantri – Diwans Rd Corner Halt',
      kind: 'informal',
      area: 'Subbarayanakere Cross End',
      note: 'Corner curb outside V.B. Bakery & clinics',
      coords: [76.6484, 12.3096],
      routes: [
        { routeNo: '95', dir: 'Toward Metropole Circle', offsetMin: 2 },
        { routeNo: '104', dir: 'Toward Hunsur Rd', offsetMin: 5 }
      ]
    },
    {
      id: 'stop-jss-dental-corner',
      name: 'JSS Medical Rear Road-End Halt',
      kind: 'informal',
      area: 'Suttur Math Corner · Bannimantap West',
      note: 'Informal hospital campus rear-gate corner stop',
      coords: [76.6128, 12.3058],
      routes: [
        { routeNo: '95', dir: 'Toward Bogadi / City', offsetMin: 3 }
      ]
    },
    {
      id: 'stop-district-hosp-end',
      name: 'Cheluvamba Back-Lane Road-End Halt',
      kind: 'informal',
      area: 'Irwin Cross Dead-End',
      note: 'Outpatient gate corner pickup',
      coords: [76.6480, 12.3155],
      routes: [
        { routeNo: '201', dir: 'Toward Railway Station & VVCE', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-dmart-hinkal-corner',
      name: 'DMart Hinkal Corner Curb Stop',
      kind: 'informal',
      area: 'Hunsur Rd · Hinkal Edge',
      note: 'Informal shopping bay corner where city buses stop',
      coords: [76.6045, 12.3338],
      routes: [
        { routeNo: '201', dir: 'Toward VVCE & City Stand', offsetMin: 2 },
        { routeNo: '104', dir: 'Toward Yelwala Hwy', offsetMin: 4 }
      ]
    },
    {
      id: 'stop-decathlon-end',
      name: 'Decathlon Hunsur Rd End Halt',
      kind: 'informal',
      area: 'Hinkal Outskirts Road-End',
      note: 'Suburban edge corner pickup along NH-275',
      coords: [76.5975, 12.3375],
      routes: [
        { routeNo: '502', dir: 'Toward Yelwala & Hunsur', offsetMin: 4 },
        { routeNo: '104', dir: 'Return toward Vijayanagar', offsetMin: 1 }
      ]
    },
    {
      id: 'stop-lalitha-mahal-end',
      name: 'Lalitha Mahal Road-End Gate Halt',
      kind: 'informal',
      area: 'Chamundi Spur Rd End',
      note: 'Heritage avenue dead-end turn stop',
      coords: [76.6930, 12.2980],
      routes: [
        { routeNo: '116', dir: 'Toward Nazarbad & Suburban', offsetMin: 3 }
      ]
    }
  ];

  const routeMap = new Map(DEMO_BUS_ROUTES.map((r) => [r.routeNo, r]));

  function formatBusClock(epochMs) {
    try {
      return new Date(epochMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return '--:--';
    }
  }

  /**
   * Computes next arrival times for every bus serving this stop based on real clock + demo headway
   */
  function getStopTimetable(stop, nowEpochMs = Date.now()) {
    const nowMinTotal = Math.floor(nowEpochMs / 60000);
    const items = (stop.routes || []).map((entry) => {
      const def = routeMap.get(entry.routeNo) || { headwayMin: 8, name: 'Mysuru City Bus' };
      const H = def.headwayMin;
      const off = entry.offsetMin || 0;
      const mod = ((nowMinTotal - off) % H + H) % H;
      const waitMin = mod === 0 ? 0 : H - mod;
      const nextWaitMin = waitMin + H;

      const arrMs1 = nowEpochMs + waitMin * 60000;
      const arrMs2 = nowEpochMs + nextWaitMin * 60000;
      return {
        routeNo: entry.routeNo,
        routeName: def.name,
        dir: entry.dir,
        headwayMin: H,
        waitMin,
        nextWaitMin,
        arrivesAtStr: formatBusClock(arrMs1),
        nextAtStr: formatBusClock(arrMs2),
        etaLabel: waitMin === 0 ? 'Arriving now' : `in ${waitMin} min`
      };
    });

    items.sort((a, b) => a.waitMin - b.waitMin);
    return items;
  }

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

  /**
   * Finds the best direct or 1-transfer Mysuru city bus plan from originCoords to destCoords.
   */
  function planBusTrip(originCoords, destCoords, nowEpochMs = Date.now()) {
    if (!originCoords || !destCoords || !BUS_STOPS.length) return null;
    const directWalkMeters = Math.round(haversineMeters(originCoords, destCoords));

    const byOrigin = BUS_STOPS.map((s) => ({
      stop: s,
      distMeters: Math.round(haversineMeters(originCoords, s.coords))
    })).sort((a, b) => a.distMeters - b.distMeters);

    const byDest = BUS_STOPS.map((s) => ({
      stop: s,
      distMeters: Math.round(haversineMeters(destCoords, s.coords))
    })).sort((a, b) => a.distMeters - b.distMeters);

    const nearestOriginStops = byOrigin.slice(0, 8);
    const nearestDestStops = byDest.slice(0, 8);

    const getScheduleForRoute = (stop, routeNo, atMs) => {
      const tt = getStopTimetable(stop, atMs);
      return tt.find((item) => item.routeNo === routeNo) || tt[0] || null;
    };

    // 1. Evaluate direct bus options (shared routeNo between a nearby origin stop & nearby dest stop)
    let bestDirect = null;
    for (const o of nearestOriginStops.slice(0, 6)) {
      for (const d of nearestDestStops.slice(0, 6)) {
        if (o.stop.id === d.stop.id) continue;
        for (const rO of (o.stop.routes || [])) {
          const rD = (d.stop.routes || []).find((x) => x.routeNo === rO.routeNo);
          if (!rD) continue;
          const totalWalk = o.distMeters + d.distMeters;
          const score = totalWalk + (d.distMeters > 1000 ? 600 : 0);
          if (!bestDirect || score < bestDirect.score) {
            const def = routeMap.get(rO.routeNo) || { routeNo: rO.routeNo, name: 'Mysuru City Bus', headwayMin: 10 };
            bestDirect = {
              mode: 'direct',
              score,
              totalWalkMeters: totalWalk,
              boardStop: o.stop,
              boardDistMeters: o.distMeters,
              alightStop: d.stop,
              alightDistMeters: d.distMeters,
              routeNo: rO.routeNo,
              routeName: def.name,
              boardSchedule: getScheduleForRoute(o.stop, rO.routeNo, nowEpochMs)
            };
          }
        }
      }
    }

    // 2. Evaluate 1-transfer options from the very closest origin stops to closest destination stops
    let bestTransfer = null;
    for (const o of nearestOriginStops.slice(0, 2)) {
      for (const d of nearestDestStops.slice(0, 2)) {
        if (o.stop.id === d.stop.id) continue;
        for (const r1 of (o.stop.routes || [])) {
          for (const r2 of (d.stop.routes || [])) {
            if (r1.routeNo === r2.routeNo) continue;
            for (const mid of BUS_STOPS) {
              if (mid.id === o.stop.id || mid.id === d.stop.id) continue;
              const hasR1 = (mid.routes || []).some((x) => x.routeNo === r1.routeNo);
              const hasR2 = (mid.routes || []).some((x) => x.routeNo === r2.routeNo);
              if (!hasR1 || !hasR2) continue;

              const rideDist = haversineMeters(o.stop.coords, mid.coords) + haversineMeters(mid.coords, d.stop.coords);
              const hubBonus = mid.kind === 'main' ? -250 : 0;
              const totalWalk = o.distMeters + d.distMeters;
              const score = totalWalk + rideDist * 0.28 + hubBonus;
              if (!bestTransfer || score < bestTransfer.score) {
                const def1 = routeMap.get(r1.routeNo) || { routeNo: r1.routeNo, name: 'Mysuru City Bus', headwayMin: 10 };
                const def2 = routeMap.get(r2.routeNo) || { routeNo: r2.routeNo, name: 'Mysuru City Bus', headwayMin: 10 };
                bestTransfer = {
                  mode: 'transfer',
                  score,
                  totalWalkMeters: totalWalk,
                  boardStop: o.stop,
                  boardDistMeters: o.distMeters,
                  transferStop: mid,
                  alightStop: d.stop,
                  alightDistMeters: d.distMeters,
                  firstRouteNo: r1.routeNo,
                  firstRouteName: def1.name,
                  firstSchedule: getScheduleForRoute(o.stop, r1.routeNo, nowEpochMs),
                  secondRouteNo: r2.routeNo,
                  secondRouteName: def2.name,
                  secondSchedule: getScheduleForRoute(mid, r2.routeNo, nowEpochMs + 10 * 60000)
                };
              }
            }
          }
        }
      }
    }

    if (directWalkMeters <= 450) {
      return {
        mode: 'walk',
        directWalkMeters,
        boardStop: nearestOriginStops[0].stop,
        boardDistMeters: nearestOriginStops[0].distMeters,
        alightStop: nearestDestStops[0].stop,
        alightDistMeters: nearestDestStops[0].distMeters
      };
    }

    // Prefer direct bus when boarding stop is close (<= 550m); if closer door-step stop (<= 350m) needs 1 transfer vs >550m walk, return transfer + directAlt
    if (bestDirect && bestDirect.boardDistMeters <= 550 && bestDirect.totalWalkMeters <= 1200) {
      return bestDirect;
    }

    if (bestTransfer && bestTransfer.boardDistMeters <= 450 && (!bestDirect || bestDirect.boardDistMeters - bestTransfer.boardDistMeters >= 350)) {
      if (bestDirect && bestDirect.totalWalkMeters <= 3000) {
        bestTransfer.directAlt = bestDirect;
      }
      return bestTransfer;
    }

    // Prefer direct bus if walking to boarding & from alight stops is reasonable (<= 1.2 km walk to board)
    if (bestDirect && bestDirect.boardDistMeters <= 1200 && bestDirect.totalWalkMeters <= 1800) {
      return bestDirect;
    }

    if (bestTransfer) {
      if (bestDirect && bestDirect.totalWalkMeters <= 3000) {
        bestTransfer.directAlt = bestDirect;
      }
      return bestTransfer;
    }

    if (bestDirect) return bestDirect;

    // Fallback: closest stops summary
    const bStop = nearestOriginStops[0];
    const dStop = nearestDestStops[0];
    return {
      mode: 'nearest',
      boardStop: bStop.stop,
      boardDistMeters: bStop.distMeters,
      boardSchedule: getStopTimetable(bStop.stop, nowEpochMs)[0] || null,
      alightStop: dStop.stop,
      alightDistMeters: dStop.distMeters,
      alightSchedule: getStopTimetable(dStop.stop, nowEpochMs)[0] || null
    };
  }

  function createBusController(map, onRouteToStop) {
    let filterKind = 'all'; // 'all' | 'main' | 'informal'
    let searchQuery = '';
    let showMapMarkers = false;
    let refreshTimer = null;
    const mapMarkers = [];

    function clearMapMarkers() {
      while (mapMarkers.length) {
        const m = mapMarkers.pop();
        m.remove();
      }
    }

    function getFilteredStops() {
      const q = (searchQuery || '').trim().toLowerCase();
      return BUS_STOPS.filter((s) => {
        if (filterKind !== 'all' && s.kind !== filterKind) return false;
        if (!q) return true;
        const routesTxt = (s.routes || []).map((r) => `${r.routeNo} ${r.dir}`).join(' ').toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.area.toLowerCase().includes(q) ||
          routesTxt.includes(q)
        );
      });
    }

    function syncMapMarkers() {
      clearMapMarkers();
      if (!showMapMarkers || !map || typeof maplibregl === 'undefined') return;

      const nowMs = Date.now();
      const visibleStops = getFilteredStops();
      visibleStops.forEach((stop) => {
        const tt = getStopTimetable(stop, nowMs);
        const soonest = tt[0];
        const el = document.createElement('div');
        el.className = `bus-map-pin ${stop.kind}`;
        el.innerHTML = `
          <span class="bus-pin-tag">${stop.kind === 'informal' ? '🛑' : '🚌'}</span>
          <span class="bus-pin-txt">${stop.name.split('(')[0].trim()} · #${soonest ? soonest.routeNo : '--'} (${soonest ? soonest.etaLabel : '--'})</span>
        `;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          map.flyTo({ center: stop.coords, zoom: 17.2, pitch: 54, duration: 850 });
        });
        const mk = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] })
          .setLngLat(stop.coords)
          .addTo(map);
        mapMarkers.push(mk);
      });
    }

    function renderBusColumn() {
      const listEl = document.getElementById('bus-stops-list');
      if (!listEl) return;

      const stops = getFilteredStops();
      const subEl = document.querySelector('#bus-view .bus-col-sub');
      if (subEl) {
        const mainC = stops.filter((x) => x.kind === 'main').length;
        const infC = stops.filter((x) => x.kind === 'informal').length;
        subEl.innerHTML = `Showing <strong>${stops.length} stops</strong> (${mainC} Main Stops · ${infC} Road-End / Corner Halts) with live demo arrivals.`;
      }

      const nowMs = Date.now();
      if (!stops.length) {
        listEl.innerHTML = '<div class="bus-empty-msg">No matching bus stops or road-end halts found.</div>';
        syncMapMarkers();
        return;
      }

      listEl.innerHTML = stops.map((s) => {
        const tt = getStopTimetable(s, nowMs);
        const kindBadge = s.kind === 'informal'
          ? '<span class="bus-kind-pill informal">Road-End / Corner Halt</span>'
          : '<span class="bus-kind-pill main">Main Bus Stop</span>';

        const scheduleHtml = tt.map((b) => `
          <div class="bus-sched-row">
            <span class="bus-route-no">${b.routeNo}</span>
            <span class="bus-route-dir">${b.dir}</span>
            <span class="bus-arr-time">${b.arrivesAtStr} <em>(${b.etaLabel})</em> · Next ${b.nextAtStr}</span>
          </div>
        `).join('');

        return `
          <div class="bus-stop-card ${s.kind}" data-stop-id="${s.id}">
            <div class="bus-stop-head">
              <strong>${s.name}</strong>
              ${kindBadge}
            </div>
            <div class="bus-stop-area">${s.area}</div>
            <div class="bus-stop-note">${s.note}</div>
            <div class="bus-sched-list">${scheduleHtml}</div>
            <div class="bus-stop-actions">
              <button type="button" class="bus-mini-btn bus-focus-btn" data-stop-id="${s.id}">📍 Locate</button>
              <button type="button" class="bus-mini-btn bus-route-btn" data-stop-id="${s.id}">Directions Here</button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('.bus-focus-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const st = BUS_STOPS.find((x) => x.id === btn.dataset.stopId);
          if (st && map) {
            map.flyTo({ center: st.coords, zoom: 17.4, pitch: 54, duration: 900 });
          }
        });
      });

      listEl.querySelectorAll('.bus-route-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const st = BUS_STOPS.find((x) => x.id === btn.dataset.stopId);
          if (st && typeof onRouteToStop === 'function') {
            onRouteToStop(st);
          }
        });
      });

      listEl.querySelectorAll('.bus-stop-card').forEach((card) => {
        card.addEventListener('click', () => {
          const st = BUS_STOPS.find((x) => x.id === card.dataset.stopId);
          if (st && map) {
            map.flyTo({ center: st.coords, zoom: 17.2, pitch: 54, duration: 900 });
          }
        });
      });

      syncMapMarkers();
    }

    function setActive(isOpen) {
      showMapMarkers = !!isOpen;
      const mapChk = document.getElementById('chk-bus-map-pins');
      if (mapChk && isOpen) showMapMarkers = mapChk.checked;
      if (isOpen) {
        renderBusColumn();
        if (refreshTimer) clearInterval(refreshTimer);
        refreshTimer = setInterval(renderBusColumn, 10000);
      } else {
        if (refreshTimer) {
          clearInterval(refreshTimer);
          refreshTimer = null;
        }
        clearMapMarkers();
      }
    }

    function setFilterKind(kind) {
      filterKind = kind || 'all';
      renderBusColumn();
    }

    function setSearchQuery(q) {
      searchQuery = q || '';
      renderBusColumn();
    }

    function setMapPinsVisible(val) {
      showMapMarkers = !!val;
      syncMapMarkers();
    }

    return {
      setActive,
      setFilterKind,
      setSearchQuery,
      setMapPinsVisible,
      renderBusColumn,
      getFilteredStops,
      getStopTimetable: (stopId) => {
        const s = BUS_STOPS.find((x) => x.id === stopId);
        return s ? getStopTimetable(s, Date.now()) : [];
      }
    };
  }

  return {
    createBusController,
    getStopTimetable,
    planBusTrip,
    BUS_STOPS,
    DEMO_BUS_ROUTES
  };
})();
