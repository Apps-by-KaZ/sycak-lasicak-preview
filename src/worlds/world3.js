// Svět 3: Dílna s nářadím (Levely L21–L30, w3-l1 až w3-l10)
// Exportuje window.SYCAK_WORLD3 kompatibilní s puzzle enginem world.js i speciály L25/L30.
(function (global) {
  'use strict';

  // Krátké bubliny: vždy jen CO to je, nikdy návod co má hráč dělat.
  const BUBBLES = {
    workshop_wood: {
      name: 'Dílenský práh',
      what: 'Starý smrkový prkno od ponku. Tvrdší než hlína, ale zuby si s ním poradí.'
    },
    clamp_pin: {
      name: 'Svorka na ponku',
      what: 'Pružinová západka, co drží kovovou závoru v drážce.'
    },
    chem_leak: {
      name: 'Prasklej kanystr',
      what: 'Teče z něj letitá chemikálie z dílny. Pořád přibývá.'
    },
    gum: {
      name: 'Žvejkačka',
      what: 'Růžová, ulepená a pořádně tahavá. Zůstane Pepovi v kapse.'
    },
    pulley_weight: {
      name: 'Závaží na kladce',
      what: 'Těžkej litinovej kus, co drží jen na tom, co je přímo pod ním.'
    },
    oil_roots: {
      name: 'Zatuhlý pavučiny a šmír',
      what: 'Hustej slepenec z koutů dílny. Žere třikrát víc zubů než obyčejná hlína.'
    },
    hot_pipe: {
      name: 'Rozpálený rozvod',
      what: 'Trubka od svařovacího koutu. Pálí jak čert.'
    },
    rust_hatch: {
      name: 'Zarezlej větrák',
      what: 'Stará mříž v podlaze dílny. Zuby se o ni jen sklouznou.'
    },
    cable_live: {
      name: 'Prodlužovačka pod proudem',
      what: 'Odrbanej kabel ze zásuvky. Jiskří a kope.'
    },
    rat_stash: {
      name: 'Sklad garážový krysy',
      what: 'Oplechovaná bedna, kam si zdejší krysa schovává zásoby.'
    },
    toolbox_nest: {
      name: 'Vercajk pana domácího',
      what: 'Naleštěnej kufr s nářadím. Ideální místo, kde zanechat lasičí podpis.'
    },
    vd41: {
      name: 'Sprej VD-41',
      what: 'Mastnej zázrak v plechovce. Na chvíli z Pepy udělá kluzkou užovku.'
    },
    coffee: {
      name: 'Studený kafe z ponku',
      what: 'Tři dny starý smrťák v hrnku. Rozklepe packy na turbo rychlost.'
    },
    paintcan: {
      name: 'Plechovka ředidla',
      what: 'Dílenská klasika. Osm vteřin totálního amoku a zubů z titanu.'
    }
  };

  const LEVELS = [
    // =========================================================================
    // L21 (w3-l1): Průlom ze zahrady do dílny
    // =========================================================================
    {
      id: 'w3-l1',
      globalIndex: 21,
      world: 3,
      index: 1,
      name: 'Průlom ze zahrady',
      story: 'Ze záhonu rovnou pod ponk. Práh dílny drží jen na pár hřebících a jedný svorce.',
      layout: 'garden_header',
      theme: 'workshop',
      surfaceRow: 18,
      fill: 'soil',
      boosterBtn: 'vd41',
      vd41: 'bar',
      startQuip: 'Konec zahradničení, jdeme na vercajk!',
      winQuip: 'Jsem vevnitř! A domácí si pořád myslí, že mu vrže podlaha.',
      initialWater: [
        [31, 23, 9, 5, 0.95]
      ],
      hero: { x: 6, y: 16 },
      entities: [
        { id: 'pin1', type: 'pin', x: 22, y: 31, rect: [18, 30, 8, 2], info: 'clamp_pin' },
        { id: 'vd1', type: 'vd41', x: 8, y: 37, info: 'vd41' },
        { id: 'cof1', type: 'coffee', x: 37, y: 40, info: 'coffee' },
        { id: 'b1', type: 'boulder', x: 22, y: 43, info: 'pulley_weight' },
        { id: 'f1', type: 'fluff', x: 37, y: 55 },
        { id: 'food1', type: 'food', x: 10, y: 66 },
        { id: 'nest', type: 'nest', x: 34, y: 72, dry: true }
      ],
      goals: { fluff: 1, food: 1 },
      teeth: { par: 19, budget: 24 },
      intros: [
        { el: 'workshop_wood', on: 'nearMat', mat: 'wood', dist: 48, target: 'mat', bubble: BUBBLES.workshop_wood },
        { el: 'clamp_pin', on: 'near', id: 'pin1', dist: 120, target: 'pin1', bubble: BUBBLES.clamp_pin }
      ],
      terrain: [
        // Dřevěný práh oddělující zahradu od dílny
        { m: 'wood', rect: [0, 22, 29, 3] },
        { m: 'stone', rect: [29, 21, 2, 10] },
        { m: 'stone', rect: [40, 21, 2, 10] },
        { m: 'stone', rect: [29, 29, 13, 2] },
        { m: 'tunnel', rect: [31, 22, 9, 7] },
        // Středová přepážka se svorkou (pinbar)
        { m: 'stone', rect: [0, 30, 18, 2] },
        { m: 'pinbar', rect: [18, 30, 8, 2] },
        { m: 'stone', rect: [26, 30, 19, 2] },
        // Kapsa pro VD-41 vlevo
        { m: 'tunnel', rect: [5, 34, 7, 6] },
        // Zarezlej větrák na levé větvi dolů
        { m: 'stone', rect: [0, 48, 8, 2] },
        { m: 'rust_hatch', rect: [8, 48, 6, 2] },
        { m: 'stone', rect: [14, 48, 13, 2] },
        // Podpěra pod balvanem uprostřed
        { m: 'wood', rect: [19, 46, 7, 2] },
        // Pravý kout s kafem a chmýřím
        { m: 'roots', rect: [29, 46, 13, 3] },
        { m: 'tunnel', rect: [34, 38, 6, 5] },
        { m: 'tunnel', rect: [34, 52, 7, 6] },
        // Spodní šachta k jídlu a hnízdu
        { m: 'stone', rect: [21, 56, 2, 19] },
        { m: 'wood', rect: [21, 63, 2, 5] },
        { m: 'tunnel', rect: [7, 63, 7, 6] },
        { m: 'tunnel', rect: [30, 69, 9, 7] }
      ]
    },

    // =========================================================================
    // L22 (w3-l2): Chemickej výtok (žvejkačka + dva úniky)
    // =========================================================================
    {
      id: 'w3-l2',
      globalIndex: 22,
      world: 3,
      index: 2,
      name: 'Chemickej výtok',
      story: 'Starej kanystr od ředidla teče jak cedník. Do suchýho hnízda tohle fakt nechceš.',
      layout: 'fullscreen',
      theme: 'workshop',
      topRow: 7,
      fill: 'soil',
      boosterBtn: 'vd41',
      vd41: 'bar',
      startQuip: 'Smrdí to jak dědova kůlna. Hlavně si neomočit kožich!',
      winQuip: 'Zalepeno žvejkou z pod stolu. Kvalitní řemeslo.',
      initialWater: [
        [33, 13, 7, 4, 0.9]
      ],
      hero: { x: 5, y: 11 },
      entities: [
        { id: 'gum1', type: 'gum', x: 16, y: 16, info: 'gum' },
        { id: 'leak1', type: 'leak', x: 24, y: 21, rate: 2.8, info: 'chem_leak' },
        { id: 'pin1', type: 'pin', x: 36, y: 26, rect: [32, 25, 8, 2], info: 'clamp_pin' },
        { id: 'gum2', type: 'gum', x: 7, y: 42, info: 'gum' },
        { id: 'leak2', type: 'leak', x: 27, y: 46, rate: 3.1, info: 'chem_leak' },
        { id: 'b1', type: 'boulder', x: 17, y: 51, info: 'pulley_weight' },
        { id: 'f1', type: 'fluff', x: 38, y: 54 },
        { id: 'food1', type: 'food', x: 9, y: 69 },
        { id: 'nest', type: 'nest', x: 33, y: 71, dry: true }
      ],
      goals: { fluff: 1, food: 1 },
      teeth: { par: 21, budget: 26 },
      intros: [
        { el: 'gum', on: 'near', id: 'gum1', dist: 140, target: 'gum1', bubble: BUBBLES.gum },
        { el: 'chem_leak', on: 'near', id: 'leak1', dist: 130, target: 'leak1', bubble: BUBBLES.chem_leak }
      ],
      terrain: [
        // Startovní komora a kapsa se žvejkačkou
        { m: 'tunnel', rect: [3, 9, 8, 5] },
        { m: 'tunnel', rect: [13, 14, 6, 5] },
        // Horní únik v betonové vaně
        { m: 'stone', rect: [20, 17, 2, 10] },
        { m: 'stone', rect: [28, 17, 2, 10] },
        { m: 'wood', rect: [20, 26, 10, 2] },
        { m: 'tunnel', rect: [22, 18, 6, 8] },
        // Pravá nádrž se svorkou
        { m: 'stone', rect: [31, 11, 2, 15] },
        { m: 'stone', rect: [41, 11, 2, 15] },
        { m: 'pinbar', rect: [32, 25, 8, 2] },
        { m: 'tunnel', rect: [33, 12, 8, 13] },
        // Odtoková jímka vpravo uprostřed
        { m: 'stone', rect: [32, 34, 11, 2] },
        { m: 'stone', rect: [31, 34, 2, 10] },
        { m: 'tunnel', rect: [33, 36, 9, 7] },
        // Svazek kabelů uprostřed
        { m: 'cable', rect: [11, 33, 17, 3] },
        // Kapsa pro druhou žvejkačku vlevo
        { m: 'tunnel', rect: [4, 39, 7, 6] },
        // Druhý únik
        { m: 'stone', rect: [23, 43, 2, 9] },
        { m: 'stone', rect: [31, 43, 2, 9] },
        { m: 'tunnel', rect: [25, 44, 6, 7] },
        { m: 'wood', rect: [23, 51, 10, 2] },
        // Závaží na dřevěné polici
        { m: 'wood', rect: [14, 54, 7, 2] },
        // Hluboká jímka uprostřed dole, ať lze chemii odvést mimo hnízdo
        { m: 'stone', rect: [19, 63, 2, 15] },
        { m: 'stone', rect: [27, 63, 2, 15] },
        { m: 'tunnel', rect: [21, 68, 6, 9] },
        // Cíle a suché hnízdo
        { m: 'tunnel', rect: [35, 51, 7, 6] },
        { m: 'tunnel', rect: [6, 66, 7, 6] },
        { m: 'stone', rect: [29, 66, 13, 2] },
        { m: 'tunnel', rect: [30, 68, 9, 7] }
      ]
    },

    // =========================================================================
    // L23 (w3-l3): Kladkostroj a svěráky (3 svorky, 3 závaží, živý kabel)
    // =========================================================================
    {
      id: 'w3-l3',
      globalIndex: 23,
      world: 3,
      index: 3,
      name: 'Kladkostroj a svěráky',
      story: 'Tři svorky, tři těžký svěráky a jedna prodlužovačka, co by rozsvítila celej okres.',
      layout: 'fullscreen',
      theme: 'workshop',
      topRow: 7,
      fill: 'soil',
      boosterBtn: 'paintcan',
      startQuip: 'Když něco visí na vlásku, tak to určitě pustím ve správnou chvíli.',
      winQuip: 'Kladky v čudu, svěráky na dně. Já jsem prostě inženýr.',
      initialWater: [
        [4, 15, 8, 5, 0.96]
      ],
      hero: { x: 22, y: 11 },
      entities: [
        { id: 'pin1', type: 'pin', x: 8, y: 22, rect: [4, 21, 8, 2], info: 'clamp_pin' },
        { id: 'pin2', type: 'pin', x: 35, y: 26, rect: [31, 25, 8, 2], info: 'clamp_pin' },
        { id: 'b1', type: 'boulder', x: 16, y: 24, info: 'pulley_weight' },
        { id: 'b2', type: 'boulder', x: 27, y: 31, info: 'pulley_weight' },
        { id: 'cof1', type: 'coffee', x: 37, y: 16, info: 'coffee' },
        { id: 'paint1', type: 'paintcan', x: 36, y: 33, info: 'paintcan' },
        { id: 'pin3', type: 'pin', x: 21, y: 50, rect: [17, 49, 8, 2], info: 'clamp_pin' },
        { id: 'b3', type: 'boulder', x: 11, y: 53, info: 'pulley_weight' },
        { id: 'vd1', type: 'vd41', x: 36, y: 52, info: 'vd41' },
        { id: 'f1', type: 'fluff', x: 9, y: 38 },
        { id: 'food1', type: 'food', x: 37, y: 66 },
        { id: 'f2', type: 'fluff', x: 10, y: 72 },
        { id: 'nest', type: 'nest', x: 24, y: 72, dry: true }
      ],
      goals: { fluff: 2, food: 1 },
      teeth: { par: 22, budget: 27 },
      intros: [
        { el: 'pulley_weight', on: 'near', id: 'b1', dist: 120, target: 'b1', bubble: BUBBLES.pulley_weight },
        { el: 'cable_live', on: 'nearMat', mat: 'cable_live', dist: 56, target: 'mat', bubble: BUBBLES.cable_live }
      ],
      terrain: [
        { m: 'tunnel', rect: [18, 9, 9, 5] },
        // Levá vodní nádrž nad svorkou 1
        { m: 'stone', rect: [2, 13, 2, 10] },
        { m: 'stone', rect: [12, 13, 2, 10] },
        { m: 'pinbar', rect: [4, 21, 8, 2] },
        { m: 'tunnel', rect: [4, 14, 8, 7] },
        // Kafe vpravo nahoře
        { m: 'tunnel', rect: [34, 13, 7, 6] },
        // Závaží 1 a 2
        { m: 'wood', rect: [14, 27, 5, 2] },
        { m: 'wood', rect: [25, 34, 5, 2] },
        // Pravý trezor s plechovkou za svorkou 2
        { m: 'metal', rect: [30, 25, 2, 13] },
        { m: 'metal', rect: [40, 25, 2, 13] },
        { m: 'metal', rect: [30, 37, 12, 2] },
        { m: 'pinbar', rect: [31, 25, 8, 2] },
        { m: 'tunnel', rect: [32, 28, 8, 9] },
        // Živý kabel v levém středu (pozor na vodu ze svorky 1!)
        { m: 'cable_live', rect: [4, 43, 10, 2] },
        { m: 'tunnel', rect: [6, 35, 7, 6] },
        // Střední příčka se svorkou 3
        { m: 'metal', rect: [0, 49, 17, 2] },
        { m: 'pinbar', rect: [17, 49, 8, 2] },
        { m: 'metal', rect: [25, 49, 20, 2] },
        // Závaží 3 a VD-41
        { m: 'wood', rect: [8, 56, 6, 2] },
        { m: 'tunnel', rect: [33, 51, 7, 5] },
        // Zarezlej průlez k pravému jídlu
        { m: 'stone', rect: [29, 60, 4, 2] },
        { m: 'rust_hatch', rect: [33, 60, 6, 2] },
        { m: 'stone', rect: [39, 60, 6, 2] },
        { m: 'tunnel', rect: [34, 63, 7, 6] },
        // Spodní komory
        { m: 'roots', rect: [15, 62, 11, 3] },
        { m: 'tunnel', rect: [7, 69, 7, 6] },
        { m: 'tunnel', rect: [20, 69, 8, 6] }
      ]
    },

    // =========================================================================
    // L24 (w3-l4): Kluzká skvrna a pavučiny (horká trubka + pavučiny + únik)
    // =========================================================================
    {
      id: 'w3-l4',
      globalIndex: 24,
      world: 3,
      index: 4,
      name: 'Kluzká skvrna a pavučiny',
      story: 'Rozpálený rozvody, hustý pavučiny ze šmíru a pod tím rozlitá břečka. Kdo šetří zuby, vyhraje.',
      layout: 'fullscreen',
      theme: 'workshop',
      topRow: 7,
      fill: 'soil',
      boosterBtn: 'vd41',
      vd41: 'bar',
      startQuip: 'Tolik pavučin nemá ani teta na půdě. A ta trubka syčí jak husa.',
      winQuip: 'Studená trubka, suchý hnízdo, čistý zuby. Krása!',
      initialWater: [
        [6, 15, 10, 6, 0.98],
        [30, 14, 9, 5, 0.96]
      ],
      hero: { x: 22, y: 10 },
      entities: [
        { id: 'vd1', type: 'vd41', x: 22, y: 19, info: 'vd41' },
        { id: 'cof1', type: 'coffee', x: 37, y: 27, info: 'coffee' },
        { id: 'gum1', type: 'gum', x: 8, y: 34, info: 'gum' },
        { id: 'leak1', type: 'leak', x: 36, y: 40, rate: 3.2, info: 'chem_leak' },
        { id: 'f1', type: 'fluff', x: 9, y: 52 },
        { id: 'food1', type: 'food', x: 36, y: 57 },
        { id: 'f2', type: 'fluff', x: 22, y: 69 },
        { id: 'nest', type: 'nest', x: 8, y: 72, dry: true }
      ],
      goals: { fluff: 2, food: 1 },
      teeth: { par: 23, budget: 28 },
      intros: [
        { el: 'oil_roots', on: 'nearMat', mat: 'roots', dist: 50, target: 'mat', bubble: BUBBLES.oil_roots },
        { el: 'hot_pipe', on: 'nearMat', mat: 'hot_pipe', dist: 60, target: 'mat', bubble: BUBBLES.hot_pipe }
      ],
      terrain: [
        { m: 'tunnel', rect: [19, 8, 7, 5] },
        // Levá horní nádrž
        { m: 'stone', rect: [4, 13, 2, 10] },
        { m: 'stone', rect: [16, 13, 2, 10] },
        { m: 'stone', rect: [4, 22, 14, 2] },
        { m: 'soil', rect: [16, 19, 2, 3] },
        { m: 'tunnel', rect: [6, 14, 10, 8] },
        // Pravá horní nádrž
        { m: 'stone', rect: [28, 12, 2, 9] },
        { m: 'stone', rect: [39, 12, 2, 9] },
        { m: 'stone', rect: [28, 20, 13, 2] },
        { m: 'soil', rect: [28, 18, 2, 2] },
        { m: 'tunnel', rect: [30, 13, 9, 7] },
        // VD-41 uprostřed
        { m: 'tunnel', rect: [19, 17, 6, 5] },
        // Dvě zarezle mříže kolem horké trubky
        { m: 'stone', rect: [0, 29, 14, 2] },
        { m: 'hot_pipe', rect: [14, 29, 15, 2] },
        { m: 'stone', rect: [29, 29, 16, 2] },
        // Kafe vpravo
        { m: 'tunnel', rect: [34, 24, 6, 5] },
        // Husté pavučiny a šmír (roots) v levé a střední části
        { m: 'roots', rect: [13, 35, 16, 4] },
        { m: 'tunnel', rect: [5, 32, 6, 5] },
        // Pravý únik v kapse
        { m: 'stone', rect: [32, 37, 2, 9] },
        { m: 'stone', rect: [40, 37, 2, 9] },
        { m: 'tunnel', rect: [34, 38, 6, 7] },
        { m: 'wood', rect: [32, 45, 10, 2] },
        // Živý kabel vpravo dole (hlídat vodu z pravé nádrže i úniku!)
        { m: 'cable_live', rect: [27, 52, 6, 2] },
        // Zarezlej průlez na dno
        { m: 'stone', rect: [0, 61, 18, 2] },
        { m: 'rust_hatch', rect: [18, 61, 8, 2] },
        { m: 'stone', rect: [26, 61, 19, 2] },
        // Cíle a suché hnízdo
        { m: 'tunnel', rect: [6, 49, 7, 6] },
        { m: 'tunnel', rect: [33, 54, 7, 6] },
        { m: 'tunnel', rect: [19, 66, 7, 6] },
        { m: 'tunnel', rect: [5, 69, 8, 6] }
      ]
    },

    // =========================================================================
    // L25 (w3-l5): SPECIÁL - Jízda na rozjetý flexe
    // =========================================================================
    {
      id: 'w3-l5',
      globalIndex: 25,
      world: 3,
      index: 5,
      type: 'special-grinder',
      badge: 'FLEXA',
      name: 'Jízda na rozjetý flexe',
      story: 'Pepa osedlal rozjetou úhlovou brusku! Táhlá bestie hází do stran, řež jen měkký tyče a vyhni se kalený oceli!'
    },

    // =========================================================================
    // L26 (w3-l6): Teritorium garážový krysy (plechové trezory + ředidlo)
    // =========================================================================
    {
      id: 'w3-l6',
      globalIndex: 26,
      world: 3,
      index: 6,
      name: 'Teritorium garážový krysy',
      story: 'Zdejší krysa si zamkla svačinu do oplechovaných beden. Naštěstí tu stojí otevřený ředidlo.',
      layout: 'fullscreen',
      theme: 'workshop',
      topRow: 7,
      fill: 'soil',
      boosterBtn: 'paintcan',
      startQuip: 'Krysa si hraje na šéfa dílny? Tak jí vyžereme špajz!',
      winQuip: 'Plech jak z papíru. Krysa bude zejtra koukat jak puk.',
      initialWater: [
        [30, 14, 10, 6, 0.96]
      ],
      hero: { x: 6, y: 11 },
      entities: [
        { id: 'vd1', type: 'vd41', x: 18, y: 14, info: 'vd41' },
        { id: 'paint1', type: 'paintcan', x: 8, y: 28, info: 'paintcan' },
        { id: 'b1', type: 'boulder', x: 24, y: 26, info: 'pulley_weight' },
        { id: 'food1', type: 'food', x: 35, y: 31 },
        { id: 'cof1', type: 'coffee', x: 19, y: 43, info: 'coffee' },
        { id: 'paint2', type: 'paintcan', x: 36, y: 50, info: 'paintcan' },
        { id: 'f1', type: 'fluff', x: 9, y: 56 },
        { id: 'food2', type: 'food', x: 35, y: 69 },
        { id: 'nest', type: 'nest', x: 10, y: 72, dry: true }
      ],
      goals: { food: 2, fluff: 1 },
      teeth: { par: 22, budget: 27 },
      intros: [
        { el: 'rat_stash', on: 'nearMat', mat: 'metal', dist: 50, target: 'mat', bubble: BUBBLES.rat_stash },
        { el: 'paintcan', on: 'near', id: 'paint1', dist: 120, target: 'paint1', bubble: BUBBLES.paintcan }
      ],
      terrain: [
        { m: 'tunnel', rect: [3, 9, 8, 5] },
        { m: 'tunnel', rect: [15, 12, 6, 5] },
        // Horní vodní nádrž nad krysim trezorem
        { m: 'metal', rect: [28, 12, 2, 10] },
        { m: 'metal', rect: [40, 12, 2, 10] },
        { m: 'metal', rect: [28, 21, 14, 2] },
        { m: 'tunnel', rect: [30, 13, 10, 8] },
        // První plechovka vlevo
        { m: 'tunnel', rect: [5, 25, 7, 6] },
        // Závaží uprostřed
        { m: 'wood', rect: [21, 29, 7, 2] },
        // Oplechovaný trezor 1 (food1) vpravo
        { m: 'metal', rect: [30, 26, 12, 2] },
        { m: 'metal', rect: [30, 35, 12, 2] },
        { m: 'metal', rect: [30, 26, 2, 11] },
        { m: 'metal', rect: [40, 26, 2, 11] },
        { m: 'tunnel', rect: [32, 28, 8, 7] },
        // Kabelová přepážka uprostřed
        { m: 'cable', rect: [0, 38, 15, 2] },
        { m: 'cable_live', rect: [15, 38, 8, 2] },
        { m: 'cable', rect: [23, 38, 22, 2] },
        // Kafe uprostřed
        { m: 'tunnel', rect: [16, 41, 7, 5] },
        // Druhá plechovka vpravo
        { m: 'tunnel', rect: [33, 47, 7, 6] },
        // Oplechovaný trezor 2 (fluff) vlevo
        { m: 'metal', rect: [4, 51, 12, 2] },
        { m: 'metal', rect: [4, 60, 12, 2] },
        { m: 'metal', rect: [4, 51, 2, 11] },
        { m: 'metal', rect: [14, 51, 2, 11] },
        { m: 'tunnel', rect: [6, 53, 8, 7] },
        // Oplechovaný trezor 3 (food2) vpravo dole
        { m: 'metal', rect: [30, 64, 12, 2] },
        { m: 'metal', rect: [30, 74, 12, 2] },
        { m: 'metal', rect: [30, 64, 2, 12] },
        { m: 'metal', rect: [40, 64, 2, 12] },
        { m: 'tunnel', rect: [32, 66, 8, 8] },
        // Pavučiny u dna
        { m: 'roots', rect: [18, 65, 10, 4] },
        { m: 'tunnel', rect: [6, 69, 9, 6] }
      ]
    },

    // =========================================================================
    // L27 (w3-l7): Přetlak v dílně (dva úniky + chlazení trubky + 2 žvejky)
    // =========================================================================
    {
      id: 'w3-l7',
      globalIndex: 27,
      world: 3,
      index: 7,
      name: 'Přetlak v dílně',
      story: 'Dva úniky, dvě žhavý trubky a dvě svorky. Zchlaď potrubí a pak to rychle zalep!',
      layout: 'fullscreen',
      theme: 'workshop',
      topRow: 7,
      fill: 'soil',
      boosterBtn: 'vd41',
      vd41: 'bar',
      startQuip: 'Pára, chemie a tlak jak v papiňáku. Přesně moje klima.',
      winQuip: 'Ani kapka nazmar! Teda kromě toho, co vyteklo pod ponk.',
      initialWater: [
        [5, 14, 8, 5, 0.96]
      ],
      hero: { x: 22, y: 10 },
      entities: [
        { id: 'gum1', type: 'gum', x: 37, y: 13, info: 'gum' },
        { id: 'leak1', type: 'leak', x: 34, y: 21, rate: 3.2, info: 'chem_leak' },
        { id: 'pin1', type: 'pin', x: 9, y: 23, rect: [5, 22, 8, 2], info: 'clamp_pin' },
        { id: 'vd1', type: 'vd41', x: 22, y: 31, info: 'vd41' },
        { id: 'gum2', type: 'gum', x: 7, y: 42, info: 'gum' },
        { id: 'leak2', type: 'leak', x: 18, y: 45, rate: 3.4, info: 'chem_leak' },
        { id: 'pin2', type: 'pin', x: 34, y: 47, rect: [30, 46, 8, 2], info: 'clamp_pin' },
        { id: 'paint1', type: 'paintcan', x: 37, y: 55, info: 'paintcan' },
        { id: 'f1', type: 'fluff', x: 8, y: 57 },
        { id: 'food1', type: 'food', x: 23, y: 61 },
        { id: 'f2', type: 'fluff', x: 36, y: 71 },
        { id: 'nest', type: 'nest', x: 9, y: 72, dry: true }
      ],
      goals: { fluff: 2, food: 1 },
      teeth: { par: 24, budget: 29 },
      intros: [],
      terrain: [
        { m: 'tunnel', rect: [19, 8, 7, 5] },
        // Levá horní nádrž nad svorkou 1
        { m: 'stone', rect: [3, 12, 2, 12] },
        { m: 'stone', rect: [13, 12, 2, 12] },
        { m: 'pinbar', rect: [5, 22, 8, 2] },
        { m: 'tunnel', rect: [5, 13, 8, 9] },
        // Žvejkačka 1 vpravo nahoře
        { m: 'tunnel', rect: [34, 11, 7, 5] },
        // Pravý horní únik
        { m: 'stone', rect: [30, 18, 2, 9] },
        { m: 'stone', rect: [38, 18, 2, 9] },
        { m: 'tunnel', rect: [32, 19, 6, 7] },
        { m: 'wood', rect: [30, 26, 10, 2] },
        // Horní horká trubka (musí se zchladit vodou ze svorky 1 nebo z leak1!)
        { m: 'stone', rect: [0, 35, 10, 2] },
        { m: 'hot_pipe', rect: [10, 35, 10, 2] },
        { m: 'stone', rect: [20, 35, 10, 2] },
        { m: 'hot_pipe', rect: [30, 35, 9, 2] },
        { m: 'stone', rect: [39, 35, 6, 2] },
        { m: 'tunnel', rect: [19, 29, 7, 5] },
        // Střední část: druhá žvejkačka, druhý únik a svorka 2
        { m: 'tunnel', rect: [4, 39, 7, 6] },
        { m: 'stone', rect: [14, 42, 2, 9] },
        { m: 'stone', rect: [22, 42, 2, 9] },
        { m: 'tunnel', rect: [16, 43, 6, 7] },
        { m: 'wood', rect: [14, 50, 10, 2] },
        { m: 'stone', rect: [28, 46, 2, 12] },
        { m: 'pinbar', rect: [30, 46, 8, 2] },
        { m: 'stone', rect: [38, 46, 2, 12] },
        // Plechovka vpravo
        { m: 'tunnel', rect: [34, 52, 7, 6] },
        // Metalická přepážka dole (pro ředidlo nebo chytrý průlez mříží)
        { m: 'metal', rect: [0, 64, 15, 2] },
        { m: 'rust_hatch', rect: [15, 64, 6, 2] },
        { m: 'metal', rect: [21, 64, 24, 2] },
        // Cíle a suché hnízdo
        { m: 'tunnel', rect: [5, 54, 7, 6] },
        { m: 'tunnel', rect: [20, 58, 7, 6] },
        { m: 'tunnel', rect: [33, 68, 7, 6] },
        { m: 'tunnel', rect: [6, 69, 8, 6] }
      ]
    },

    // =========================================================================
    // L28 (w3-l8): Ponk plnej pastí (všechny 4 boostery, 3 závaží, živé kabely)
    // =========================================================================
    {
      id: 'w3-l8',
      globalIndex: 28,
      world: 3,
      index: 8,
      name: 'Ponk plnej pastí',
      story: 'Kafe, sprej, žvejka i ředidlo na jedný mapě. Domácí nastražil všechno, co našel v šuplíku.',
      layout: 'fullscreen',
      theme: 'workshop',
      topRow: 7,
      fill: 'soil',
      boosterBtn: 'paintcan',
      vd41: 'bar',
      startQuip: 'Tohle vypadá jak minový pole v železářství. Jdeme na to!',
      winQuip: 'Přežil jsem všechny jeho pasti. Teď už jen samotnej vercajk!',
      initialWater: [
        [32, 13, 8, 5, 0.96]
      ],
      hero: { x: 5, y: 10 },
      entities: [
        { id: 'cof1', type: 'coffee', x: 16, y: 13, info: 'coffee' },
        { id: 'b1', type: 'boulder', x: 24, y: 17, info: 'pulley_weight' },
        { id: 'gum1', type: 'gum', x: 9, y: 27, info: 'gum' },
        { id: 'leak1', type: 'leak', x: 24, y: 29, rate: 3.3, info: 'chem_leak' },
        { id: 'pin1', type: 'pin', x: 36, y: 24, rect: [32, 23, 8, 2], info: 'clamp_pin' },
        { id: 'vd1', type: 'vd41', x: 37, y: 34, info: 'vd41' },
        { id: 'b2', type: 'boulder', x: 13, y: 41, info: 'pulley_weight' },
        { id: 'paint1', type: 'paintcan', x: 23, y: 47, info: 'paintcan' },
        { id: 'b3', type: 'boulder', x: 35, y: 50, info: 'pulley_weight' },
        { id: 'f1', type: 'fluff', x: 7, y: 52 },
        { id: 'food1', type: 'food', x: 37, y: 61 },
        { id: 'f2', type: 'fluff', x: 22, y: 71 },
        { id: 'food2', type: 'food', x: 7, y: 71 },
        { id: 'nest', type: 'nest', x: 36, y: 72, dry: true }
      ],
      goals: { food: 2, fluff: 2 },
      teeth: { par: 25, budget: 30 },
      intros: [],
      terrain: [
        { m: 'tunnel', rect: [3, 8, 7, 5] },
        { m: 'tunnel', rect: [13, 11, 6, 5] },
        // Závaží 1 na dřevě
        { m: 'wood', rect: [21, 20, 6, 2] },
        // Horní pravá nádrž nad svorkou 1
        { m: 'stone', rect: [30, 11, 2, 14] },
        { m: 'stone', rect: [40, 11, 2, 14] },
        { m: 'pinbar', rect: [32, 23, 8, 2] },
        { m: 'tunnel', rect: [32, 12, 8, 11] },
        // Žvejka vlevo + únik uprostřed
        { m: 'tunnel', rect: [6, 24, 7, 6] },
        { m: 'stone', rect: [20, 26, 2, 9] },
        { m: 'stone', rect: [28, 26, 2, 9] },
        { m: 'tunnel', rect: [22, 27, 6, 7] },
        { m: 'wood', rect: [20, 34, 10, 2] },
        // VD-41 vpravo
        { m: 'tunnel', rect: [34, 31, 7, 6] },
        // Dva živé kabely hlídající střední patro
        { m: 'cable_live', rect: [4, 36, 7, 2] },
        { m: 'cable_live', rect: [30, 41, 7, 2] },
        // Závaží 2 a 3
        { m: 'wood', rect: [10, 44, 6, 2] },
        { m: 'wood', rect: [32, 53, 6, 2] },
        // Plechová klec s ředidlem uprostřed (přístup přes rust_hatch nebo kabel)
        { m: 'rust_hatch', rect: [20, 43, 6, 2] },
        { m: 'metal', rect: [18, 43, 2, 9] },
        { m: 'metal', rect: [26, 43, 2, 9] },
        { m: 'metal', rect: [18, 51, 10, 2] },
        { m: 'tunnel', rect: [20, 45, 6, 6] },
        // Pavučiny přes celé dolní patro
        { m: 'roots', rect: [12, 58, 21, 3] },
        // Kovový kryt nad spodními cíli
        { m: 'metal', rect: [0, 65, 13, 2] },
        { m: 'rust_hatch', rect: [13, 65, 6, 2] },
        { m: 'metal', rect: [19, 65, 12, 2] },
        { m: 'metal', rect: [31, 65, 14, 2] },
        // Cíle a suché hnízdo
        { m: 'tunnel', rect: [4, 49, 7, 6] },
        { m: 'tunnel', rect: [34, 58, 7, 6] },
        { m: 'tunnel', rect: [4, 68, 7, 6] },
        { m: 'tunnel', rect: [19, 68, 7, 6] },
        { m: 'tunnel', rect: [33, 69, 8, 6] }
      ]
    },

    // =========================================================================
    // L29 (w3-l9): Pomsta na vercajku (Finální puzzle dílny: počůrat vercajk!)
    // =========================================================================
    {
      id: 'w3-l9',
      globalIndex: 29,
      world: 3,
      index: 9,
      name: 'Pomsta na vercajku',
      story: 'Naleštěnej kufr s nářadím pana domácího. Prokousej se přes celej ponk a nech mu tam pořádnou loužičku!',
      layout: 'fullscreen',
      theme: 'workshop',
      topRow: 7,
      fill: 'soil',
      boosterBtn: 'paintcan',
      vd41: 'bar',
      startQuip: 'Ten jeho zlatej gola klíč si přímo říká o lasičí značku!',
      winQuip: 'PSSSSST! Celej vercajk označkovanej! A teď hurá na krysu!',
      initialWater: [
        [5, 13, 8, 5, 0.98],
        [32, 13, 8, 5, 0.98]
      ],
      hero: { x: 22, y: 10 },
      entities: [
        { id: 'gum1', type: 'gum', x: 16, y: 16, info: 'gum' },
        { id: 'cof1', type: 'coffee', x: 28, y: 16, info: 'coffee' },
        { id: 'pin1', type: 'pin', x: 9, y: 21, rect: [5, 20, 8, 2], info: 'clamp_pin' },
        { id: 'pin2', type: 'pin', x: 36, y: 21, rect: [32, 20, 8, 2], info: 'clamp_pin' },
        { id: 'vd1', type: 'vd41', x: 22, y: 26, info: 'vd41' },
        { id: 'leak1', type: 'leak', x: 10, y: 37, rate: 3.4, info: 'chem_leak' },
        { id: 'b1', type: 'boulder', x: 22, y: 38, info: 'pulley_weight' },
        { id: 'paint1', type: 'paintcan', x: 36, y: 38, info: 'paintcan' },
        { id: 'gum2', type: 'gum', x: 36, y: 50, info: 'gum' },
        { id: 'leak2', type: 'leak', x: 28, y: 54, rate: 3.5, info: 'chem_leak' },
        { id: 'f1', type: 'fluff', x: 8, y: 53 },
        { id: 'food1', type: 'food', x: 19, y: 56 },
        { id: 'f2', type: 'fluff', x: 37, y: 65 },
        { id: 'food2', type: 'food', x: 8, y: 70 },
        { id: 'nest', type: 'nest', x: 23, y: 72, dry: true, variant: 'toolbox', info: 'toolbox_nest' }
      ],
      goals: { food: 2, fluff: 2 },
      teeth: { par: 26, budget: 32 },
      intros: [
        { el: 'toolbox_nest', on: 'near', id: 'nest', dist: 150, target: 'nest', bubble: BUBBLES.toolbox_nest }
      ],
      terrain: [
        { m: 'tunnel', rect: [19, 8, 7, 5] },
        { m: 'tunnel', rect: [14, 14, 5, 5] },
        { m: 'tunnel', rect: [26, 14, 5, 5] },
        // Levá a pravá nádrž se svorkami
        { m: 'stone', rect: [3, 11, 2, 11] },
        { m: 'stone', rect: [13, 11, 2, 11] },
        { m: 'pinbar', rect: [5, 20, 8, 2] },
        { m: 'tunnel', rect: [5, 12, 8, 8] },
        { m: 'stone', rect: [30, 11, 2, 11] },
        { m: 'stone', rect: [40, 11, 2, 11] },
        { m: 'pinbar', rect: [32, 20, 8, 2] },
        { m: 'tunnel', rect: [32, 12, 8, 8] },
        // VD-41 uprostřed
        { m: 'tunnel', rect: [19, 24, 7, 5] },
        // Rozpálené rozvody přes šířku dílny
        { m: 'metal', rect: [0, 31, 6, 2] },
        { m: 'hot_pipe', rect: [6, 31, 11, 2] },
        { m: 'rust_hatch', rect: [17, 31, 10, 2] },
        { m: 'hot_pipe', rect: [27, 31, 11, 2] },
        { m: 'metal', rect: [38, 31, 7, 2] },
        // Levý únik
        { m: 'stone', rect: [6, 34, 2, 9] },
        { m: 'stone', rect: [14, 34, 2, 9] },
        { m: 'tunnel', rect: [8, 35, 6, 7] },
        { m: 'wood', rect: [6, 42, 10, 2] },
        // Střední závaží + pravá plechovka ředidla
        { m: 'wood', rect: [19, 41, 7, 2] },
        { m: 'tunnel', rect: [33, 35, 7, 6] },
        // Živé kabely a pavučiny ve středu
        { m: 'cable_live', rect: [14, 47, 7, 2] },
        { m: 'roots', rect: [22, 46, 10, 3] },
        { m: 'tunnel', rect: [33, 47, 7, 6] },
        // Druhý únik
        { m: 'stone', rect: [24, 51, 2, 9] },
        { m: 'stone', rect: [32, 51, 2, 9] },
        { m: 'tunnel', rect: [26, 52, 6, 7] },
        { m: 'wood', rect: [24, 59, 10, 2] },
        // Plechový pancíř kolem vercajku pana domácího (nutno prokousat ředidlem nebo obejít mříží)
        { m: 'metal', rect: [0, 62, 14, 2] },
        { m: 'metal', rect: [14, 62, 17, 2] },
        { m: 'rust_hatch', rect: [31, 62, 6, 2] },
        { m: 'metal', rect: [37, 62, 8, 2] },
        { m: 'metal', rect: [17, 67, 2, 10] },
        { m: 'metal', rect: [29, 67, 2, 10] },
        { m: 'wood', rect: [19, 67, 10, 2] },
        // Cíle a finální kufr s vercajkem
        { m: 'tunnel', rect: [5, 50, 7, 6] },
        { m: 'tunnel', rect: [16, 53, 6, 6] },
        { m: 'tunnel', rect: [34, 64, 7, 6] },
        { m: 'tunnel', rect: [5, 67, 7, 6] },
        { m: 'tunnel', rect: [19, 69, 10, 7] }
      ]
    },

    // =========================================================================
    // L30 (w3-l10): SPECIÁL - Ring proti garážový kryse
    // =========================================================================
    {
      id: 'w3-l10',
      globalIndex: 30,
      world: 3,
      index: 10,
      type: 'special-boxing',
      badge: 'RING',
      name: 'Ring proti garážový kryse',
      story: 'Hevery v rozích, provazy z prodlužovaček a naštvaná krysa v trenkách. Ukaž jí, čí je tahle dílna!'
    }
  ];

  const WORLD3 = {
    id: 'w3',
    number: 3,
    name: 'SVĚT 3 · DÍLNA S NÁŘADÍM',
    subtitle: 'Kladky, svorky, žíraviny a pomsta na ponku',
    range: [21, 30],
    theme: 'workshop',
    bubbles: BUBBLES,
    levels: LEVELS,
    getLevel: function (id) {
      return LEVELS.find(function (l) { return l.id === id; }) || null;
    }
  };

  if (typeof global !== 'undefined') {
    global.SYCAK_WORLD3 = WORLD3;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WORLD3;
  }
})(typeof window !== 'undefined' ? window : globalThis);
