// Svět 2: Garáž a auto (Levely L11-L20, id: w2-l1 až w2-l10)
// Exportuje window.SYCAK_WORLD2 (funguje jako klasický script i ES side-effect import).
(function (global) {
  'use strict';

  const WORLD2 = {
    id: 'w2',
    index: 2,
    name: 'SVĚT 2 · GARÁŽ A AUTO',
    subtitle: 'Pod kapotou je teplo, tma a spousta drahýho šrotu.',
    theme: 'garage',
    levels: [
      // =====================================================================
      // L11-L14: Vrstvené autokabely pod kapotou (engine.js, etapy 0..3)
      // =====================================================================
      {
        id: 'w2-l1',
        world: 2,
        index: 1,
        globalNum: 11,
        type: 'engine',
        engineStage: 0,
        badge: 'KABELY',
        name: 'Zlatý pelíšek',
        story: 'Pod kapotou je teplo a útulno. Stačí překousat pár drátů a odpojit baterku.',
      },
      {
        id: 'w2-l2',
        world: 2,
        index: 2,
        globalNum: 12,
        type: 'engine',
        engineStage: 1,
        badge: 'KABELY',
        name: 'Přepínač okruhů',
        story: 'Domácí si dal do auta chytrej přepínač. Pepa je chytřejší.',
      },
      {
        id: 'w2-l3',
        world: 2,
        index: 3,
        globalNum: 13,
        type: 'engine',
        engineStage: 2,
        badge: 'KABELY',
        name: 'Gordickej uzel',
        story: 'Dva cíle, osm vrstev kabelů a kondenzátor, co drží jen čtyři kousnutí.',
      },
      {
        id: 'w2-l4',
        world: 2,
        index: 4,
        globalNum: 14,
        type: 'engine',
        engineStage: 3,
        badge: 'KABELY',
        name: 'Řídicí jednotka',
        story: 'Devět vrstev svazků a řídicí jednotka. Zítra ráno se fakt nikam nejede.',
      },

      // =====================================================================
      // L15: Speciál LASO (special-lasso.js)
      // =====================================================================
      {
        id: 'w2-l5',
        world: 2,
        index: 5,
        globalNum: 15,
        type: 'special-lasso',
        badge: 'LASO',
        name: 'Kabelový laso na klobásu',
        story: 'Pepa spletl autokabely v laso a jde si přes plot pro sousedovic uzenou klobásu.',
      },

      // =====================================================================
      // L16: Náročný puzzle level - Olejová vana (mechanika/kapaliny/hořlaviny, bez elektřiny!)
      // =====================================================================
      {
        id: 'w2-l6',
        world: 2,
        index: 6,
        globalNum: 16,
        type: 'puzzle',
        name: 'Olejová vana',
        story: 'Pod blokem motoru kape horkej olej a všechno je zrezlý jak starej žigulík.',
        layout: 'fullscreen',
        theme: 'boiler',
        topRow: 7,
        fill: 'soil',
        boosterBtn: 'vd41',
        vd41: 'bar',
        barBoosters: ['vd41', 'paintcan', 'coffee', 'gum'],
        startQuip: 'Hele, olejová vana! Zrezlá mříž, prasklá hadice a rozpálený svody. Tady bude veselo.',
        winQuip: 'Vana vybraná do dna! Domácímu zítra zasvítí kontrolka oleje jak vánoční stromeček.',
        initialWater: [
          [27, 13, 13, 7, 0.96],
        ],
        hero: { x: 4, y: 10 },
        entities: [
          { id: 'gum1', type: 'gum', x: 6, y: 24, info: 'gum' },
          { id: 'leak1', type: 'leak', x: 34, y: 28, rate: 2.8, info: 'leak' },
          { id: 'vd1', type: 'vd41', x: 18, y: 24, info: 'vd41' },
          { id: 'cof1', type: 'coffee', x: 36, y: 46, info: 'coffee' },
          { id: 'b1', type: 'boulder', x: 24, y: 46 },
          { id: 'food1', type: 'food', x: 35, y: 65 },
          { id: 'fluff1', type: 'fluff', x: 12, y: 66 },
          { id: 'nest', type: 'nest', x: 8, y: 48, dry: true },
        ],
        goals: { food: 1, fluff: 1 },
        teeth: { par: 24, budget: 29 },
        intros: [
          { el: 'gum', on: 'near', id: 'gum1', dist: 120, target: 'gum1', title: 'ŽVEJKAČKA', text: 'Žvejkačka. Lepí jak čert a utěsní prasklou trubku.' },
          { el: 'leak', on: 'near', id: 'leak1', dist: 130, target: 'leak1', title: 'PRASKLÁ HADICE', text: 'Prasklá olejová hadice. Kape z ní nonstop.' },
          { el: 'rust_hatch', on: 'nearMat', mat: 'rust_hatch', dist: 55, target: 'mat', title: 'ZREZLÁ MŘÍŽ', text: 'Těsná zrezlá mříž. Tvrdá na zuby, ale s kluzkým sprejem se tudy protáhneš.' },
          { el: 'hot_pipe', on: 'nearMat', mat: 'hot_pipe', dist: 60, target: 'mat', title: 'ROZPÁLENÝ SVODY', text: 'Rozžhavený výfukový svody. Pálí do čumáku jak peklo.' },
        ],
        terrain: [
          // Startovní komora vlevo nahoře
          { m: 'tunnel', rect: [2, 8, 7, 5] },
          // Horní komora s nádrží oleje (vpravo nahoře)
          { m: 'stone', rect: [26, 12, 1, 9] },
          { m: 'stone', rect: [40, 12, 1, 9] },
          { m: 'stone', rect: [26, 12, 15, 1] },
          { m: 'stone', rect: [26, 20, 15, 1] },
          { m: 'tunnel', rect: [27, 13, 13, 7] },
          { m: 'soil', rect: [27, 20, 3, 1] }, // Zátka z hlíny pod nádrží (hráč může vypustit směrem na hot_pipe)
          // Kapsa se žvejkačkou (vlevo) obklopená těsněním (roots)
          { m: 'roots', rect: [3, 21, 7, 6] },
          { m: 'tunnel', rect: [4, 22, 5, 4] },
          // Kapsa s VD-41 za dřevěnou přepážkou uprostřed
          { m: 'stone', rect: [14, 20, 1, 8] },
          { m: 'stone', rect: [22, 20, 1, 8] },
          { m: 'stone', rect: [14, 20, 9, 1] },
          { m: 'wood', rect: [15, 27, 7, 1] },
          { m: 'tunnel', rect: [15, 21, 7, 6] },
          // Střední přepážka napříč motorem: zrezlá mříž (rust_hatch) uprostřed + tvrdý plech
          { m: 'metal', rect: [0, 34, 17, 2] },
          { m: 'rust_hatch', rect: [17, 34, 6, 2] },
          { m: 'metal', rect: [23, 34, 10, 2] },
          { m: 'wood', rect: [33, 34, 4, 2] },
          { m: 'metal', rect: [37, 34, 8, 2] },
          // Prasklá hadice v pravé komoře nad mříží
          { m: 'tunnel', rect: [31, 26, 7, 5] },
          // Komora se suchým hnízdem vlevo uprostřed (chráněná kamenným valem)
          { m: 'stone', rect: [2, 43, 12, 1] },
          { m: 'stone', rect: [2, 43, 1, 10] },
          { m: 'stone', rect: [13, 43, 1, 10] },
          { m: 'stone', rect: [2, 52, 12, 1] },
          { m: 'tunnel', rect: [3, 44, 10, 8] },
          { m: 'soil', rect: [13, 47, 1, 3] }, // Vchod do hnízda z boku
          // Střední patro s pístem (boulder) a kafem
          { m: 'tunnel', rect: [22, 43, 5, 5] },
          { m: 'tunnel', rect: [33, 43, 7, 5] },
          // Rozpálený výfukový svod oddělující spodní sektor
          { m: 'hot_pipe', rect: [0, 56, 45, 1] },
          // Spodní odtoková jímka úplně vpravo dole (odvede přebytečný olej mimo hnízdo)
          { m: 'tunnel', rect: [39, 60, 5, 16] },
          // Spodní cílové kapsy (jídlo vpravo, chmýří vlevo)
          { m: 'tunnel', rect: [30, 62, 8, 6] },
          { m: 'tunnel', rect: [8, 63, 8, 6] },
          // Těžké těsnění kolem spodního chmýří
          { m: 'roots', rect: [7, 62, 10, 1] },
          // Spodní bedrock podlaha
          { m: 'bedrock', rect: [0, 77, 45, 3] },
        ],
      },

      // =====================================================================
      // L17: Náročný puzzle level - Benzínový labyrint (táhla/čepy, žvejkačka, plechovka barvy, kafe)
      // =====================================================================
      {
        id: 'w2-l7',
        world: 2,
        index: 7,
        globalNum: 17,
        type: 'puzzle',
        name: 'Benzínový labyrint',
        story: 'V nádrži to šplouchá a všude jsou přepážky s táhly. Jeden špatnej tah a jsi mokrej.',
        layout: 'fullscreen',
        theme: 'boiler',
        topRow: 7,
        fill: 'soil',
        boosterBtn: 'paintcan',
        vd41: 'bar',
        barBoosters: ['paintcan', 'vd41', 'coffee', 'gum'],
        startQuip: 'Plná nádrž a dvě táhla! Stačí vytáhnout správnej čep a všechno poteče tam, kam chci já.',
        winQuip: 'Nádrž prázdná, břicho plný! Domácí bude tlačit auto k benzínce pěšky.',
        initialWater: [
          [5, 12, 14, 7, 0.98],
          [29, 13, 11, 6, 0.95],
        ],
        hero: { x: 22, y: 10 },
        entities: [
          { id: 'pin1', type: 'pin', x: 19, y: 19, rect: [8, 20, 7, 2], info: 'pin' },
          { id: 'pin2', type: 'pin', x: 25, y: 54, rect: [28, 54, 8, 2], info: 'pin' },
          { id: 'gum1', type: 'gum', x: 35, y: 27, info: 'gum' },
          { id: 'leak1', type: 'leak', x: 18, y: 58, rate: 2.6, info: 'leak' },
          { id: 'paint1', type: 'paintcan', x: 8, y: 31, info: 'paintcan' },
          { id: 'cof1', type: 'coffee', x: 36, y: 42, info: 'coffee' },
          { id: 'b1', type: 'boulder', x: 23, y: 31 },
          { id: 'food1', type: 'food', x: 8, y: 45 },
          { id: 'food2', type: 'food', x: 36, y: 68 },
          { id: 'fluff1', type: 'fluff', x: 10, y: 69 },
          { id: 'nest', type: 'nest', x: 23, y: 46, dry: true },
        ],
        goals: { food: 2, fluff: 1 },
        teeth: { par: 27, budget: 33 },
        intros: [
          { el: 'pin', on: 'near', id: 'pin1', dist: 120, target: 'pin1', title: 'TÁHLO S ČEPEM', text: 'Kovový táhlo. Ťuknutím ho vytáhneš a uvolníš přepážku.' },
          { el: 'paintcan', on: 'near', id: 'paint1', dist: 120, target: 'paint1', title: 'PLECHOVKA BARVY', text: 'Ředidlo v plechovce. 8 vteřin zubního amoku, co rozkousne i plech.' },
          { el: 'coffee', on: 'near', id: 'cof1', dist: 120, target: 'cof1', title: 'TUREK Z GARÁŽE', text: 'Silný kafe. Zrychlí tě jak splašenou fretku.' },
        ],
        terrain: [
          // Start uprostřed nahoře
          { m: 'tunnel', rect: [19, 8, 7, 5] },
          // Levá nádrž s benzínem držená čepem pin1
          { m: 'stone', rect: [4, 11, 1, 11] },
          { m: 'stone', rect: [19, 11, 1, 11] },
          { m: 'stone', rect: [4, 11, 16, 1] },
          { m: 'stone', rect: [4, 20, 4, 2] },
          { m: 'pinbar', rect: [8, 20, 7, 2] },
          { m: 'stone', rect: [15, 20, 5, 2] },
          { m: 'tunnel', rect: [5, 12, 14, 8] },
          // Pravá nádrž
          { m: 'stone', rect: [28, 12, 1, 9] },
          { m: 'stone', rect: [40, 12, 1, 9] },
          { m: 'stone', rect: [28, 12, 13, 1] },
          { m: 'stone', rect: [28, 20, 13, 1] },
          { m: 'tunnel', rect: [29, 13, 11, 7] },
          { m: 'soil', rect: [31, 20, 3, 1] },
          // Kapsa s barvou vlevo
          { m: 'tunnel', rect: [5, 28, 7, 6] },
          // Kapsa se žvejkačkou vpravo
          { m: 'tunnel', rect: [32, 24, 7, 6] },
          // Těžký píst (boulder) uprostřed
          { m: 'tunnel', rect: [20, 28, 6, 5] },
          // Plechová trezorová komora vlevo uprostřed s jídlem 1 (pro barvu nebo horní vchod)
          { m: 'metal', rect: [3, 40, 11, 2] },
          { m: 'metal', rect: [3, 49, 11, 2] },
          { m: 'metal', rect: [3, 40, 2, 11] },
          { m: 'metal', rect: [12, 40, 2, 11] },
          { m: 'tunnel', rect: [5, 42, 7, 7] },
          { m: 'wood', rect: [5, 49, 3, 2] }, // Alternativní cesta bez barvy zespodu přes dřevo
          // Suché hnízdo uprostřed chráněné klenbou
          { m: 'stone', rect: [18, 41, 10, 1] },
          { m: 'stone', rect: [18, 41, 1, 9] },
          { m: 'stone', rect: [27, 41, 1, 9] },
          { m: 'stone', rect: [18, 49, 10, 1] },
          { m: 'tunnel', rect: [19, 42, 8, 7] },
          { m: 'soil', rect: [27, 45, 1, 3] },
          // Kafe vpravo uprostřed
          { m: 'tunnel', rect: [33, 39, 7, 6] },
          // Dvě horké trubky + druhá přepážka s pinbar (odtoková jímka)
          { m: 'hot_pipe', rect: [0, 54, 15, 1] },
          { m: 'bedrock', rect: [15, 54, 13, 2] },
          { m: 'pinbar', rect: [28, 54, 8, 2] },
          { m: 'hot_pipe', rect: [36, 54, 9, 1] },
          // Prasklá hadice pod bedrockem uprostřed
          { m: 'tunnel', rect: [16, 56, 6, 5] },
          // Spodní komory s cíli + odtoková jímka
          { m: 'tunnel', rect: [6, 66, 8, 6] },
          { m: 'tunnel', rect: [32, 65, 8, 6] },
          { m: 'tunnel', rect: [21, 66, 7, 10] }, // Jímka pro tekutinu
          { m: 'roots', rect: [5, 65, 10, 1] },
          { m: 'bedrock', rect: [0, 77, 45, 3] },
        ],
      },

      // =====================================================================
      // L18: Náročný puzzle level - Rozvody a ventily (3 závaží, 2 mříže, VD-41, žvejkačka, barva)
      // =====================================================================
      {
        id: 'w2-l8',
        world: 2,
        index: 8,
        globalNum: 18,
        type: 'puzzle',
        name: 'Rozvody a ventily',
        story: 'Rozvodovej řemen, těžký písty nad hlavou a olejovej okruh v plným tlaku.',
        layout: 'fullscreen',
        theme: 'boiler',
        topRow: 7,
        fill: 'soil',
        boosterBtn: 'vd41',
        vd41: 'bar',
        barBoosters: ['vd41', 'paintcan', 'coffee', 'gum'],
        startQuip: 'Tři písty nad hlavou a dvě zrezlý mříže. Kdo tady kope bez plánu, z toho bude lasičí placka.',
        winQuip: 'Rozvody rozhozený na součástky! Tohle už nezachrání ani zázračnej mechanik.',
        initialWater: [
          [16, 12, 13, 6, 0.98],
        ],
        hero: { x: 4, y: 10 },
        entities: [
          { id: 'vd1', type: 'vd41', x: 37, y: 13, info: 'vd41' },
          { id: 'gum1', type: 'gum', x: 6, y: 26, info: 'gum' },
          { id: 'leak1', type: 'leak', x: 38, y: 31, rate: 3.0, info: 'leak' },
          { id: 'b1', type: 'boulder', x: 11, y: 22 },
          { id: 'b2', type: 'boulder', x: 23, y: 36 },
          { id: 'b3', type: 'boulder', x: 33, y: 46 },
          { id: 'paint1', type: 'paintcan', x: 8, y: 47, info: 'paintcan' },
          { id: 'cof1', type: 'coffee', x: 22, y: 50, info: 'coffee' },
          { id: 'food1', type: 'food', x: 37, y: 48 },
          { id: 'food2', type: 'food', x: 9, y: 69 },
          { id: 'fluff1', type: 'fluff', x: 23, y: 69 },
          { id: 'fluff2', type: 'fluff', x: 37, y: 69 },
          { id: 'nest', type: 'nest', x: 22, y: 25, dry: true },
        ],
        goals: { food: 2, fluff: 2 },
        teeth: { par: 30, budget: 36 },
        intros: [
          { el: 'boulder', on: 'near', id: 'b1', dist: 110, target: 'b1', title: 'TĚŽKEJ PÍST', text: 'Masivní ocelovej píst. Jakmile pod ním vykousneš oporu, letí dolů.' },
        ],
        terrain: [
          // Start vlevo nahoře
          { m: 'tunnel', rect: [2, 8, 7, 5] },
          // Horní nádrž uprostřed
          { m: 'stone', rect: [15, 11, 1, 8] },
          { m: 'stone', rect: [29, 11, 1, 8] },
          { m: 'stone', rect: [15, 11, 15, 1] },
          { m: 'stone', rect: [15, 18, 15, 1] },
          { m: 'tunnel', rect: [16, 12, 13, 6] },
          { m: 'soil', rect: [27, 18, 2, 1] },
          // Pravá horní komora s VD-41
          { m: 'tunnel', rect: [34, 10, 7, 6] },
          { m: 'wood', rect: [33, 10, 1, 6] },
          // První píst + žvejkačka vlevo
          { m: 'tunnel', rect: [9, 19, 5, 5] },
          { m: 'tunnel', rect: [3, 24, 6, 5] },
          // Hnízdo v centrální chráněné kapse (suché!)
          { m: 'stone', rect: [17, 21, 11, 1] },
          { m: 'stone', rect: [17, 21, 1, 8] },
          { m: 'stone', rect: [27, 21, 1, 8] },
          { m: 'stone', rect: [17, 28, 11, 1] },
          { m: 'tunnel', rect: [18, 22, 9, 6] },
          { m: 'soil', rect: [17, 25, 1, 2] },
          // První přepážka se dvěma zrezlými mřížemi (rust_hatch)
          { m: 'metal', rect: [0, 32, 9, 2] },
          { m: 'rust_hatch', rect: [9, 32, 5, 2] },
          { m: 'metal', rect: [14, 32, 15, 2] },
          { m: 'rust_hatch', rect: [29, 32, 5, 2] },
          { m: 'metal', rect: [34, 32, 11, 2] },
          // Prasklá hadice vpravo uprostřed
          { m: 'tunnel', rect: [35, 28, 7, 4] },
          // Druhý a třetí píst + plechovka barvy + kafe + jídlo 1
          { m: 'tunnel', rect: [20, 34, 6, 5] },
          { m: 'tunnel', rect: [5, 44, 7, 6] },
          { m: 'tunnel', rect: [19, 47, 7, 6] },
          { m: 'tunnel', rect: [31, 43, 9, 8] },
          // Rozpálený svod oddělující spodní blok
          { m: 'hot_pipe', rect: [0, 58, 16, 1] },
          { m: 'metal', rect: [16, 58, 13, 2] },
          { m: 'hot_pipe', rect: [29, 58, 16, 1] },
          // Spodní komory se 3 cíli
          { m: 'tunnel', rect: [5, 66, 8, 6] },
          { m: 'tunnel', rect: [19, 66, 8, 6] },
          { m: 'tunnel', rect: [33, 66, 8, 6] },
          { m: 'roots', rect: [4, 65, 10, 1] },
          { m: 'roots', rect: [32, 65, 10, 1] },
          { m: 'bedrock', rect: [0, 77, 45, 3] },
        ],
      },

      // =====================================================================
      // L19: Náročný puzzle level - Velkej servis (finální mechanický hlavolam Světa 2)
      // =====================================================================
      {
        id: 'w2-l9',
        world: 2,
        index: 9,
        globalNum: 19,
        type: 'puzzle',
        name: 'Velkej servis',
        story: 'Poslední generálka pod kapotou. Všechny nástrahy garáže na jedný hromadě.',
        layout: 'fullscreen',
        theme: 'boiler',
        topRow: 7,
        fill: 'soil',
        boosterBtn: 'paintcan',
        vd41: 'bar',
        barBoosters: ['vd41', 'paintcan', 'coffee', 'gum'],
        startQuip: 'Velkej servis! Táhla, mříže, horký svody, písty i prasklý hadice. Jestli projdeš tohle, jsi král garáže.',
        winQuip: 'Generálka hotová! Z auta zbyla jen hromada šrotu a můj luxusní bejvák.',
        initialWater: [
          [4, 12, 12, 6, 0.98],
          [29, 12, 12, 6, 0.98],
        ],
        hero: { x: 22, y: 10 },
        entities: [
          { id: 'pin1', type: 'pin', x: 17, y: 18, rect: [7, 19, 6, 2], info: 'pin' },
          { id: 'pin2', type: 'pin', x: 28, y: 18, rect: [32, 19, 6, 2], info: 'pin' },
          { id: 'gum1', type: 'gum', x: 22, y: 24, info: 'gum' },
          { id: 'vd1', type: 'vd41', x: 7, y: 31, info: 'vd41' },
          { id: 'cof1', type: 'coffee', x: 38, y: 31, info: 'coffee' },
          { id: 'leak1', type: 'leak', x: 10, y: 46, rate: 2.9, info: 'leak' },
          { id: 'paint1', type: 'paintcan', x: 36, y: 47, info: 'paintcan' },
          { id: 'b1', type: 'boulder', x: 16, y: 33 },
          { id: 'b2', type: 'boulder', x: 29, y: 33 },
          { id: 'b3', type: 'boulder', x: 22, y: 50 },
          { id: 'food1', type: 'food', x: 7, y: 67 },
          { id: 'food2', type: 'food', x: 37, y: 67 },
          { id: 'fluff1', type: 'fluff', x: 18, y: 68 },
          { id: 'fluff2', type: 'fluff', x: 28, y: 68 },
          { id: 'nest', type: 'nest', x: 22, y: 40, dry: true },
        ],
        goals: { food: 2, fluff: 2 },
        teeth: { par: 32, budget: 39 },
        intros: [],
        terrain: [
          // Start uprostřed nahoře
          { m: 'tunnel', rect: [19, 8, 7, 5] },
          // Levá nádrž s pinbar 1
          { m: 'stone', rect: [3, 11, 1, 10] },
          { m: 'stone', rect: [16, 11, 1, 10] },
          { m: 'stone', rect: [3, 11, 14, 1] },
          { m: 'stone', rect: [3, 19, 4, 2] },
          { m: 'pinbar', rect: [7, 19, 6, 2] },
          { m: 'stone', rect: [13, 19, 4, 2] },
          { m: 'tunnel', rect: [4, 12, 12, 7] },
          // Pravá nádrž s pinbar 2
          { m: 'stone', rect: [28, 11, 1, 10] },
          { m: 'stone', rect: [41, 11, 1, 10] },
          { m: 'stone', rect: [28, 11, 14, 1] },
          { m: 'stone', rect: [28, 19, 4, 2] },
          { m: 'pinbar', rect: [32, 19, 6, 2] },
          { m: 'stone', rect: [38, 19, 4, 2] },
          { m: 'tunnel', rect: [29, 12, 12, 7] },
          // Střední kapsa se žvejkačkou
          { m: 'tunnel', rect: [19, 22, 7, 5] },
          // Boční kapsy s VD-41 a kafem + 2 písty
          { m: 'tunnel', rect: [4, 28, 7, 6] },
          { m: 'tunnel', rect: [34, 28, 7, 6] },
          { m: 'tunnel', rect: [14, 30, 5, 5] },
          { m: 'tunnel', rect: [27, 30, 5, 5] },
          // Suché hnízdo v pancéřovém srdci motoru
          { m: 'stone', rect: [17, 36, 11, 1] },
          { m: 'stone', rect: [17, 36, 1, 8] },
          { m: 'stone', rect: [27, 36, 1, 8] },
          { m: 'stone', rect: [17, 43, 11, 1] },
          { m: 'tunnel', rect: [18, 37, 9, 6] },
          { m: 'rust_hatch', rect: [20, 43, 5, 1] }, // Vstup zespodu skrz zrezlou mříž (VD-41)
          // Prasklá hadice vlevo, plechovka barvy vpravo, 3. píst uprostřed
          { m: 'tunnel', rect: [7, 44, 7, 5] },
          { m: 'tunnel', rect: [33, 44, 7, 6] },
          { m: 'tunnel', rect: [20, 47, 5, 5] },
          // Pás horkých svodů a plechových přepážek
          { m: 'hot_pipe', rect: [0, 56, 14, 1] },
          { m: 'metal', rect: [14, 56, 6, 2] },
          { m: 'rust_hatch', rect: [20, 56, 5, 2] },
          { m: 'metal', rect: [25, 56, 6, 2] },
          { m: 'hot_pipe', rect: [31, 56, 14, 1] },
          // Spodní cílové sektory + odtokové kanály po stranách
          { m: 'tunnel', rect: [4, 64, 8, 6] },
          { m: 'tunnel', rect: [15, 65, 7, 6] },
          { m: 'tunnel', rect: [25, 65, 7, 6] },
          { m: 'tunnel', rect: [34, 64, 8, 6] },
          { m: 'tunnel', rect: [1, 60, 2, 16] },
          { m: 'tunnel', rect: [42, 60, 2, 16] },
          { m: 'roots', rect: [14, 64, 18, 1] },
          { m: 'bedrock', rect: [0, 77, 45, 3] },
        ],
      },

      // =====================================================================
      // L20: Speciál MAJZNI SYČÁKA! (special-whack.js)
      // =====================================================================
      {
        id: 'w2-l10',
        world: 2,
        index: 10,
        globalNum: 20,
        type: 'special-whack',
        badge: 'MAJZNI',
        name: 'Majzni Syčáka!',
        story: 'Konec legrace! Pan domácí popadl gumovou palici a jde po Pepovi. Role se obracejí!',
      },
    ],
  };

  global.SYCAK_WORLD2 = WORLD2;
})(typeof window !== 'undefined' ? window : globalThis);
