/**
 * HAP PIZZA - Easter Eggs & Premium Indoor Spaces:
 * 1. CHEF BILAL & ISTANA ADONAN HAP PIZZA (PULAU MADURA):
 *    - Landmark megah super luas di bukit Madura (52m x 44m, tinggi 22m).
 *    - Pintu masuk lingkaran kuning (Yellow Ring Marker) menyala di gerbang utama Madura.
 *    - LANTAI 1: Grand Atrium & Showroom Piala Emas, Air Mancur Minyak Zaitun, Sofa VIP, Resep Rahasia.
 *    - LANTAI 2: High-Tech R&D Pizza Lab, 4 Tabung Bioreaktor Fermentasi Neon, Centrifuge Tomat, Lab Mikrobiologi.
 *    - LANTAI 3: Balairung Sanctum Altar Kaisar Adonan Bilal (Oven Emas Kaisar & Buff Pizza HAP Sultan).
 *    - 10 NPC HIDUP & AKTIF: 4 Ilmuwan Lab (jas putih), 4 Koki Magang (celemek & topi), 2 Pengawal Kehormatan.
 *    - ROOFTOP SKYDECK MADURA (+32.5m): Tembus ke atap istana Madura, pemandangan 360° laut & Wagir.
 *    - HELIPAD & LAUNCHPAD JETPACK HAP: 2 Unit Jetpack HAP siap pakai untuk terbang bebas melintasi peta!
 * 2. ADMIN MILAN: Rooftop Penthouse Pencakar Langit Kota Wagir (Lantai 72m, reward cash $2,500).
 * 3. PIZZA BOY TURBO SULTAN: Scooter tuning HAP tercepat di Dermaga Teluk Madura (POI.cove).
 */
GAME.easteregg = (function () {
  var scene = null;
  var rootGroup = null;
  var doughMesh = null;
  var giantPizzaMesh = null;
  var outdoorPizzaMesh = null;
  var fountainLiquid = null;
  var centrifugeCore = null;
  var bilalMasterGroup = null;
  var milanMasterGroup = null;

  // Yellow Ring Markers
  var outdoorYellowRing = null;
  var outdoorRooftopYellowRing = null;
  var indoorExitYellowRing = null;
  var indoorRooftopYellowRing = null;

  // Key Coordinates
  var outdoorMarkerPos = { x: 1132, y: 11.5, z: -55 };
  var outdoorRooftopPos = { x: 1132, y: 32.7, z: -71 };
  var outdoorRooftopRingPos = { x: 1132, y: 32.7, z: -84 };

  var indoorSpawnPos = { x: -4500, y: 0.1, z: -17 };
  var indoorExitPos = { x: -4500, y: 0.1, z: -20 };
  var indoorFloor3Pos = { x: -4500, y: 14.1, z: 12 };
  var indoorRooftopPortalPos = { x: -4500, y: 14.1, z: 18 };

  var bilalPos = { x: -4500, y: 14.1, z: 5 };
  var milanPos = { x: 4, y: 72, z: -196 };

  var doughRotY = 0;
  var doughBaseY = 14.1 + 1.25;

  var promptEl = null;
  var dialogEl = null;
  var dialogTimer = 0;
  var isTransitioning = false;
  var lastInteractPress = false;
  var lastCinePress = false;

  // Living NPCs inside Palace
  var palaceNPCs = [];
  var fermentationVats = [];

  function init(s) {
    scene = s || GAME.scene;
    if (!scene) return;

    rootGroup = new THREE.Group();

    // 1. Build Outdoor Palace on Madura + Rooftop Skydeck
    buildOutdoorPalace();

    // 2. Build Massive 3-Floor Grand Interior at x: -4500
    buildIndoorPalace();

    // 3. Build Active Living NPCs (Scientists, Chefs, Guards)
    initPalaceNPCs();

    // 4. Build Milan Penthouse Command Post in Wagir Downtown Tower (72m)
    buildMilanRooftopStation();

    scene.add(rootGroup);
    createUI();
  }

  // =========================================================================
  // HELPER: GLOWING YELLOW RING MARKER
  // =========================================================================
  function createYellowMarkerGroup(x, y, z) {
    var g = new THREE.Group();
    g.position.set(x, y, z);

    var ringMat = new THREE.MeshBasicMaterial({
      color: 0xffeb3b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88
    });
    var ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.7, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(ring);

    var cylMat = new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28
    });
    var cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.8, 24, 1, true), cylMat);
    cyl.position.y = 1.45;
    g.add(cyl);

    var arrowMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
    var arrow = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.75, 12), arrowMat);
    arrow.rotation.x = Math.PI;
    arrow.position.y = 2.9;
    g.add(arrow);

    g.userData.ring = ring;
    g.userData.cyl = cyl;
    g.userData.arrow = arrow;
    g.userData.baseY = y;

    return g;
  }

  // =========================================================================
  // 1. OUTDOOR PALACE FACADE (MADURA HILL) + ROOFTOP SKYDECK
  // =========================================================================
  function buildOutdoorPalace() {
    var city = GAME.city;
    var P = (city && city.islaPois && city.islaPois.palace)
      ? city.islaPois.palace
      : { x: 1132, z: -71 };

    var px = P.x, pz = P.z;
    var by = (city && city.groundY) ? city.groundY(px, pz) : 11.5;

    var W = 42, D = 34, H = 21.0;
    var hW = W / 2, hD = D / 2;
    var roofY = by + H;

    outdoorMarkerPos = { x: px, y: by, z: pz + hD + 2.0 };
    outdoorRooftopPos = { x: px, y: roofY + 0.2, z: pz };
    outdoorRooftopRingPos = { x: px, y: roofY + 0.2, z: pz - hD + 4.0 };

    if (GAME.jetpack && GAME.jetpack.setupRooftopLaunchpads) {
      GAME.jetpack.setupRooftopLaunchpads(px, pz, roofY + 0.2);
    }

    var g = new THREE.Group();
    g.position.set(px, by, pz);

    var wallMat = new THREE.MeshLambertMaterial({ color: 0x8b1e2f });   // Royal Crimson HAP
    var trimMat = new THREE.MeshLambertMaterial({ color: 0xefebe9 });   // Ivory Marble
    var goldMat = new THREE.MeshLambertMaterial({ color: 0xf5a623 });   // Golden Trim
    var pillarMat = new THREE.MeshLambertMaterial({ color: 0xd7ccc8 }); // Marble Columns
    var roofDeckMat = new THREE.MeshLambertMaterial({ color: 0x263238 });// Dark Stone Pavers
    var glassMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.45 });

    // 1.1 Main Palace Solid Structure
    var block = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wallMat);
    block.position.set(0, H / 2, 0);
    g.add(block);

    if (city && city.addSolid) {
      city.addSolid(px, pz, W, D, roofY, 'building');
    }

    // Front Classical Roman Portico & Pillars
    for (var col = -4; col <= 4; col++) {
      var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 9.5, 16), pillarMat);
      pillar.position.set(col * 4.2, 4.75, hD + 1.6);
      g.add(pillar);
      if (city && city.addSolid) {
        city.addSolid(px + col * 4.2, pz + hD + 1.6, 1.2, 1.2, by + 9.5, 'pillar');
      }
    }

    var portico = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 2.5, 3.5), goldMat);
    portico.position.set(0, 9.8, hD + 1.6);
    g.add(portico);

    // Front Grand Double Doors
    var doorMesh = new THREE.Mesh(new THREE.BoxGeometry(8.0, 6.2, 0.5), new THREE.MeshLambertMaterial({ color: 0x3e2723 }));
    doorMesh.position.set(0, 3.1, hD + 0.1);
    g.add(doorMesh);

    // Grand Neon Facade Sign Board
    var facadeSign = createSignMesh('HAP PIZZA · ISTANA ADONAN KOKI CILIK');
    facadeSign.position.set(0, 12.2, hD + 0.2);
    g.add(facadeSign);

    // 1.2 ROOFTOP SKYDECK (+32.5m Outdoor Terraces)
    var roofFloor = new THREE.Mesh(new THREE.BoxGeometry(W - 2, 0.4, D - 2), roofDeckMat);
    roofFloor.position.set(0, H + 0.2, 0);
    g.add(roofFloor);

    if (city && city.addDeck) {
      city.addDeck({
        x: px,
        z: pz,
        w: W - 2,
        len: D - 2,
        rot: 0,
        y0: roofY,
        y1: roofY,
        floor: true
      });
    }

    // Glass Balustrades around the Rooftop Skydeck
    var railH = 1.25;
    var railFront = new THREE.Mesh(new THREE.BoxGeometry(W - 4, railH, 0.2), glassMat);
    railFront.position.set(0, H + 0.2 + railH / 2, hD - 1.2);
    var railBack = new THREE.Mesh(new THREE.BoxGeometry(W - 4, railH, 0.2), glassMat);
    railBack.position.set(0, H + 0.2 + railH / 2, -hD + 1.2);
    var railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.2, railH, D - 4), glassMat);
    railLeft.position.set(-hW + 1.2, H + 0.2 + railH / 2, 0);
    var railRight = new THREE.Mesh(new THREE.BoxGeometry(0.2, railH, D - 4), glassMat);
    railRight.position.set(hW - 1.2, H + 0.2 + railH / 2, 0);
    g.add(railFront, railBack, railLeft, railRight);

    // Giant Helipad & Jetpack Launchpad on Roof
    var helipadRing = new THREE.Mesh(
      new THREE.RingGeometry(5.5, 6.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide })
    );
    helipadRing.rotation.x = -Math.PI / 2;
    helipadRing.position.set(0, H + 0.25, 0);
    g.add(helipadRing);

    var heliH = createSignMesh('H A P');
    heliH.scale.set(1.4, 1.4, 1.4);
    heliH.rotation.x = -Math.PI / 2;
    heliH.position.set(0, H + 0.26, 0);
    g.add(heliH);

    // Rooftop Skydeck Entrance Hatch / Archway
    var hatchArch = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.8, 1.8), goldMat);
    hatchArch.position.set(0, H + 2.0, -hD + 4.0);
    g.add(hatchArch);

    var hatchSign = createSignMesh('TURUN KE SANCTUM KOKI CILIK');
    hatchSign.position.set(0, H + 3.8, -hD + 5.0);
    hatchSign.scale.set(0.65, 0.65, 0.65);
    g.add(hatchSign);

    // Giant 3D Pizza Sculpture spinning high above the Skydeck Arch
    var pizzaGroup = new THREE.Group();
    pizzaGroup.position.set(0, H + 7.5, -hD + 4.0);
    pizzaGroup.rotation.x = 0.35;

    var crust = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 5.0, 0.7, 24),
      new THREE.MeshLambertMaterial({ color: 0xd79b4a })
    );
    pizzaGroup.add(crust);

    var cheese = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.4, 0.15, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd54f })
    );
    cheese.position.y = 0.38;
    pizzaGroup.add(cheese);

    for (var pep = 0; pep < 8; pep++) {
      var pang = pep * (Math.PI / 4);
      var pslice = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 0.8, 0.18, 12),
        new THREE.MeshBasicMaterial({ color: 0xb71c1c })
      );
      pslice.position.set(Math.cos(pang) * 2.8, 0.45, Math.sin(pang) * 2.8);
      pizzaGroup.add(pslice);
    }
    g.add(pizzaGroup);
    outdoorPizzaMesh = pizzaGroup;

    // --- MARKERS OUTDOOR ---
    // 1. Entrance Ring on Madura ground
    outdoorYellowRing = createYellowMarkerGroup(outdoorMarkerPos.x, outdoorMarkerPos.y, outdoorMarkerPos.z);
    rootGroup.add(outdoorYellowRing);

    // 2. Rooftop Ring on Madura Skydeck
    outdoorRooftopYellowRing = createYellowMarkerGroup(outdoorRooftopRingPos.x, outdoorRooftopRingPos.y, outdoorRooftopRingPos.z);
    rootGroup.add(outdoorRooftopYellowRing);

    rootGroup.add(g);
  }

  // =========================================================================
  // 2. INDOOR PALACE INTERIOR (LUAS, MEGAH, 3 LANTAI DI KOORDINAT -4500)
  // =========================================================================
  function buildIndoorPalace() {
    var city = GAME.city;
    var ix = -4500, iz = 0, iy = 0;
    var W = 54, D = 46;
    var hW = W / 2, hD = D / 2;

    var g = new THREE.Group();
    g.position.set(ix, iy, iz);

    var floorMat = new THREE.MeshLambertMaterial({ color: 0x263238 });  // Polished Black Marble
    var wallMat = new THREE.MeshLambertMaterial({ color: 0x7b1120 });   // Royal Crimson
    var trimMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 });   // White Marble
    var goldMat = new THREE.MeshLambertMaterial({ color: 0xffb300 });   // Pure Gold
    var pillarMat = new THREE.MeshLambertMaterial({ color: 0xd7ccc8 }); // Carrara Marble
    var brassMat = new THREE.MeshLambertMaterial({ color: 0xd79a32 });
    var glassMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.35 });

    // --- 2.1 BASE ENCLOSURE & CEILING (22m HIGH) ---
    if (city && city.addDeck) {
      city.addDeck({ x: ix, z: iz, w: W, len: D, rot: 0, y0: 0, y1: 0, floor: true });
    }
    var baseFloor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.3, D), floorMat);
    baseFloor.position.set(0, -0.15, 0);
    g.add(baseFloor);

    // High ceiling over the entire palace (22m high)
    var ceiling = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.5, D + 2), trimMat);
    ceiling.position.set(0, 22.2, 0);
    g.add(ceiling);

    // 4 Outer Enclosure Walls
    var wallL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 22.5, D), wallMat);
    wallL.position.set(-hW, 11.25, 0);
    var wallR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 22.5, D), wallMat);
    wallR.position.set(hW, 11.25, 0);
    var wallB = new THREE.Mesh(new THREE.BoxGeometry(W, 22.5, 1.0), wallMat);
    wallB.position.set(0, 11.25, hD);
    var wallF = new THREE.Mesh(new THREE.BoxGeometry(W, 22.5, 1.0), wallMat);
    wallF.position.set(0, 11.25, -hD);
    g.add(wallL, wallR, wallB, wallF);

    if (city && city.addSolid) {
      city.addSolid(ix - hW, iz, 1.2, D, 22.5, 'building');
      city.addSolid(ix + hW, iz, 1.2, D, 22.5, 'building');
      city.addSolid(ix, iz + hD, W, 1.2, 22.5, 'building');
      city.addSolid(ix, iz - hD, W, 1.2, 22.5, 'building');
    }

    // Grand Roman Columns along Main Atrium
    for (var px = -18; px <= 18; px += 12) {
      for (var pz = -14; pz <= 14; pz += 14) {
        var col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 22.0, 16), pillarMat);
        col.position.set(px, 11.0, pz);
        g.add(col);
        if (city && city.addSolid) {
          city.addSolid(ix + px, iz + pz, 1.5, 1.5, 22.0, 'pillar');
        }
      }
    }

    // --- 2.2 LANTAI 1: GRAND ATRIUM & SHOWROOM RESEP EMAS ---
    indoorExitYellowRing = createYellowMarkerGroup(indoorExitPos.x, indoorExitPos.y, indoorExitPos.z);
    rootGroup.add(indoorExitYellowRing);

    // Front Exit Door Frame
    var exitDoor = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.0, 0.6), goldMat);
    exitDoor.position.set(0, 2.5, -hD + 0.4);
    g.add(exitDoor);

    var exitSign = createSignMesh('PINTU KELUAR KE MADURA');
    exitSign.position.set(0, 5.4, -hD + 0.5);
    exitSign.scale.set(0.65, 0.65, 0.65);
    g.add(exitSign);

    // Air Mancur Minyak Zaitun Emas (Central Olive Oil Fountain)
    var fountainGroup = new THREE.Group();
    fountainGroup.position.set(0, 0, -4.0);

    var fBasin = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.2, 0.8, 24), trimMat);
    fBasin.position.y = 0.4;
    fountainGroup.add(fBasin);

    var fLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.2, 0.1, 24),
      new THREE.MeshBasicMaterial({ color: 0xf5a623, transparent: true, opacity: 0.85 })
    );
    fLiquid.position.y = 0.85;
    fountainGroup.add(fLiquid);
    fountainLiquid = fLiquid;

    var fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 2.8, 16), goldMat);
    fPillar.position.y = 1.8;
    fountainGroup.add(fPillar);

    var fTopBasin = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.5, 24), goldMat);
    fTopBasin.position.y = 3.2;
    fountainGroup.add(fTopBasin);

    g.add(fountainGroup);
    if (city && city.addSolid) city.addSolid(ix, iz - 4.0, 7.5, 7.5, 3.5, 'solid');

    // Trophy Showcases (World Pizza Championships)
    [-14, 14].forEach(function (txOff) {
      var caseMesh = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, 1.2), glassMat);
      caseMesh.position.set(txOff, 1.6, -12);
      g.add(caseMesh);

      var cup = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.15, 1.0, 12), goldMat);
      cup.position.set(txOff, 1.8, -12);
      g.add(cup);

      var plaque = createSignMesh(txOff < 0 ? 'JUARA DUNIA NAPOLI 2024' : 'RESEP RAHASIA SULTAN');
      plaque.scale.set(0.45, 0.45, 0.45);
      plaque.position.set(txOff, 3.4, -12);
      g.add(plaque);
    });

    // Stacks of Caputo 00 Flour & Balsamic Barrels
    for (var b = -2; b <= 2; b++) {
      var sack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 1.4), new THREE.MeshLambertMaterial({ color: 0xefebe9 }));
      sack.position.set(b * 3.8, 0.5, -hD + 5.0);
      g.add(sack);
    }

    // Grand Twin Curved Stairs to Floor 2
    var st1W = 5.2, st1L = 18.0;
    var st1Steps = 20;

    // Staircase Left (West Wing)
    var st1X = -hW + 5.5;
    for (var s1 = 0; s1 < st1Steps; s1++) {
      var t1 = (s1 + 0.5) / st1Steps;
      var stepZ1 = -10.0 + st1L * t1;
      var stepY1 = 7.0 * t1;
      var stepMesh1 = new THREE.Mesh(new THREE.BoxGeometry(st1W, 0.35, st1L / st1Steps + 0.05), goldMat);
      stepMesh1.position.set(st1X, stepY1, stepZ1);
      g.add(stepMesh1);
    }
    if (city && city.addDeck) {
      city.addDeck({ x: ix + st1X, z: iz - 1.0, w: st1W, len: st1L, rot: 0, y0: 0, y1: 7.0 });
    }

    // Staircase Right (East Wing)
    var st2X = hW - 5.5;
    for (var s2 = 0; s2 < st1Steps; s2++) {
      var t2 = (s2 + 0.5) / st1Steps;
      var stepZ2 = -10.0 + st1L * t2;
      var stepY2 = 7.0 * t2;
      var stepMesh2 = new THREE.Mesh(new THREE.BoxGeometry(st1W, 0.35, st1L / st1Steps + 0.05), goldMat);
      stepMesh2.position.set(st2X, stepY2, stepZ2);
      g.add(stepMesh2);
    }
    if (city && city.addDeck) {
      city.addDeck({ x: ix + st2X, z: iz - 1.0, w: st1W, len: st1L, rot: 0, y0: 0, y1: 7.0 });
    }

    // --- 2.3 LANTAI 2: HIGH-TECH R&D PIZZA LAB (y = 7.0m) ---
    var f2Y = 7.0;
    var f2Slab = new THREE.Mesh(new THREE.BoxGeometry(W - 4, 0.4, D - 6), floorMat);
    f2Slab.position.set(0, f2Y, 2.0);
    g.add(f2Slab);

    if (city && city.addDeck) {
      city.addDeck({ x: ix, z: iz + 2.0, w: W - 4, len: D - 6, rot: 0, y0: f2Y, y1: f2Y, floor: true });
    }

    // Lab Entrance Neon Sign
    var labSign = createSignMesh('LABORATORIUM FERMENTASI R&D HAP PIZZA');
    labSign.position.set(0, f2Y + 4.8, -hD + 6.5);
    labSign.scale.set(0.85, 0.85, 0.85);
    g.add(labSign);

    // 4 Massive Cylindrical Glass Fermentation Bio-Vats (Glowing Neon Green/Cyan)
    var vatMatGlass = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.35 });
    var vatMatFluid = new THREE.MeshBasicMaterial({ color: 0x00e676, transparent: true, opacity: 0.75 });

    var vatPositions = [
      { x: -14, z: 2.0, label: 'VAT 01: SOURDOUGH STARTER' },
      { x: -6, z: 2.0, label: 'VAT 02: YEAST ENZYME KINETICS' },
      { x: 6, z: 2.0, label: 'VAT 03: GLUTEN DENSITY CONTROL' },
      { x: 14, z: 2.0, label: 'VAT 04: SAN MARZANO PURE EXTRACTION' }
    ];

    vatPositions.forEach(function (v) {
      var vg = new THREE.Group();
      vg.position.set(v.x, f2Y, v.z);

      var vBase = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.8, 20), goldMat);
      vBase.position.y = 0.4;
      vg.add(vBase);

      var vGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 4.2, 20), vatMatGlass);
      vGlass.position.y = 2.7;
      vg.add(vGlass);

      var vFluid = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 3.4, 20), vatMatFluid);
      vFluid.position.y = 2.4;
      vg.add(vFluid);

      var vTop = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.6, 20), goldMat);
      vTop.position.y = 4.8;
      vg.add(vTop);

      var vSign = createSignMesh(v.label);
      vSign.scale.set(0.38, 0.38, 0.38);
      vSign.position.set(0, 5.4, 0);
      vg.add(vSign);

      g.add(vg);
      fermentationVats.push({ group: vg, fluid: vFluid, baseY: 2.4 });

      if (city && city.addSolid) city.addSolid(ix + v.x, iz + v.z, 4.0, 4.0, f2Y + 5.2, 'solid');
    });

    // Centrifuge Tomato Extractor Machine
    var centGroup = new THREE.Group();
    centGroup.position.set(0, f2Y, 12.0);

    var centBase = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 1.4, 24), brassMat);
    centBase.position.y = 0.7;
    centGroup.add(centBase);

    var centCore = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.8, 1.8, 12),
      new THREE.MeshBasicMaterial({ color: 0xd50000 })
    );
    centCore.position.y = 2.0;
    centGroup.add(centCore);
    centrifugeCore = centCore;

    var centTop = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.5, 24), goldMat);
    centTop.position.y = 3.0;
    centGroup.add(centTop);

    var centSign = createSignMesh('CENTRIFUGE SARI TOMAT 12.000 RPM');
    centSign.scale.set(0.48, 0.48, 0.48);
    centSign.position.set(0, 3.6, 0);
    centGroup.add(centSign);

    g.add(centGroup);
    if (city && city.addSolid) city.addSolid(ix, iz + 12.0, 5.5, 5.5, f2Y + 3.8, 'solid');

    // Grand Central Staircase to Floor 3 (Sanctum Altar)
    var st3W = 6.0, st3L = 16.0;
    var st3Steps = 20;
    for (var s3 = 0; s3 < st3Steps; s3++) {
      var t3 = (s3 + 0.5) / st3Steps;
      var stepZ3 = 12.0 - st3L * t3;
      var stepY3 = f2Y + 7.1 * t3;
      var stepMesh3 = new THREE.Mesh(new THREE.BoxGeometry(st3W, 0.35, st3L / st3Steps + 0.05), goldMat);
      stepMesh3.position.set(0, stepY3, stepZ3);
      g.add(stepMesh3);
    }
    if (city && city.addDeck) {
      city.addDeck({ x: ix, z: iz + 4.0, w: st3W, len: st3L, rot: Math.PI, y0: f2Y, y1: f2Y + 7.1 });
    }

    // --- 2.4 LANTAI 3: SANCTUM ALTAR OVEN KAISAR CHEF BILAL (y = 14.1m) ---
    var f3Y = 14.1;
    var f3Slab = new THREE.Mesh(new THREE.BoxGeometry(W - 6, 0.45, D - 8), floorMat);
    f3Slab.position.set(0, f3Y, 4.0);
    g.add(f3Slab);

    if (city && city.addDeck) {
      city.addDeck({ x: ix, z: iz + 4.0, w: W - 6, len: D - 8, rot: 0, y0: f3Y, y1: f3Y, floor: true });
    }

    // Imperial Red Carpet to Bilal's Altar
    var carpet = new THREE.Mesh(
      new THREE.BoxGeometry(7.0, 0.08, 22.0),
      new THREE.MeshLambertMaterial({ color: 0xb71c1c })
    );
    carpet.position.set(0, f3Y + 0.05, 5.0);
    g.add(carpet);

    // Emperor's Golden Wood-Fired Pizza Oven
    var ovenGroup = new THREE.Group();
    ovenGroup.position.set(0, f3Y, -5.0);

    var ovenBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 1.6, 24), trimMat);
    ovenBase.position.y = 0.8;
    ovenGroup.add(ovenBase);

    var ovenDome = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      goldMat
    );
    ovenDome.position.y = 1.6;
    ovenGroup.add(ovenDome);

    var ovenOpening = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.8, 1.2),
      new THREE.MeshBasicMaterial({ color: 0xff3d00 })
    );
    ovenOpening.position.set(0, 2.2, 2.6);
    ovenGroup.add(ovenOpening);

    var ovenChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 4.5, 16), brassMat);
    ovenChimney.position.set(0, 5.0, 0);
    ovenGroup.add(ovenChimney);

    var altarTitle = createSignMesh('OVEN EMAS KAISAR · KOKI CILIK');
    altarTitle.scale.set(0.75, 0.75, 0.75);
    altarTitle.position.set(0, 6.4, 2.2);
    ovenGroup.add(altarTitle);

    g.add(ovenGroup);
    if (city && city.addSolid) city.addSolid(ix, iz - 5.0, 8.0, 8.0, f3Y + 6.0, 'solid');

    // CHEF BILAL MESH (King of Dough - Child Prodigy / Bilal Cilik)
    var bilalGroup = new THREE.Group();
    bilalGroup.position.set(0, f3Y, 1.5);

    var skinMat = new THREE.MeshLambertMaterial({ color: 0xffcc80 });
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    var whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    var redMat = new THREE.MeshLambertMaterial({ color: 0xc62828 });
    var goldTrimMat = new THREE.MeshLambertMaterial({ color: 0xffd54f });
    var cheekMat = new THREE.MeshBasicMaterial({ color: 0xff8a80 });
    var hairMat = new THREE.MeshLambertMaterial({ color: 0x3e2723 });

    // 1. Little Red Sneakers with White Soles
    var shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.24), redMat);
    shoeL.position.set(-0.12, 0.055, 0.03);
    var shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.24), redMat);
    shoeR.position.set(0.12, 0.055, 0.03);
    var soleL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.25), whiteMat);
    soleL.position.set(-0.12, 0.015, 0.03);
    var soleR = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.25), whiteMat);
    soleR.position.set(0.12, 0.015, 0.03);
    bilalGroup.add(shoeL, shoeR, soleL, soleR);

    // 2. Child Stature Legs (Short & Cute in White Chef Trousers)
    var legL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.16), whiteMat);
    legL.position.set(-0.12, 0.26, 0);
    var legR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.16), whiteMat);
    legR.position.set(0.12, 0.26, 0);
    bilalGroup.add(legL, legR);

    // 3. Waistband & Royal Red Apron (Reaching knees)
    var waistband = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, 0.28), redMat);
    waistband.position.set(0, 0.48, 0);
    var buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.03), goldMat);
    buckle.position.set(0, 0.48, 0.15);
    bilalGroup.add(waistband, buckle);

    var apronDrape = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.03), redMat);
    apronDrape.position.set(0, 0.32, 0.12);
    bilalGroup.add(apronDrape);

    var apronCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 16), goldTrimMat);
    apronCrest.rotation.x = Math.PI / 2;
    apronCrest.position.set(0, 0.38, 0.14);
    bilalGroup.add(apronCrest);

    // 4. Child Torso: Double-Breasted Chef Jacket
    var torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.70, 0);

    var bTorso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.26), whiteMat);
    torsoGroup.add(bTorso);

    [-0.08, 0.08].forEach(function(bx) {
      [-0.12, 0, 0.12].forEach(function(by) {
        var btn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), goldMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(bx, by, 0.14);
        torsoGroup.add(btn);
      });
    });

    var scarf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.28), redMat);
    scarf.position.set(0, 0.24, 0.01);
    torsoGroup.add(scarf);
    bilalGroup.add(torsoGroup);

    // 5. Cute Round Child Head (Clean-Shaven Kid, Big Eyes, Rosy Cheeks)
    var headGroup = new THREE.Group();
    headGroup.position.set(0, 1.08, 0);

    var bHead = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.30, 0.28), skinMat);
    headGroup.add(bHead);

    // Hair: Neat Dark Brown Child Bangs
    var hair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.30), hairMat);
    hair.position.set(0, 0.14, 0.01);
    headGroup.add(hair);

    var bangs = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.05), hairMat);
    bangs.position.set(0, 0.11, 0.15);
    headGroup.add(bangs);

    // Big Cheerful Child Eyes
    [-0.07, 0.07].forEach(function(ex) {
      var eye = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.02), darkMat);
      eye.position.set(ex, 0.02, 0.15);
      var shine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.01), whiteMat);
      shine.position.set(ex - 0.01, 0.035, 0.155);
      headGroup.add(eye, shine);
    });

    // Rosy Blushing Cheeks
    [-0.10, 0.10].forEach(function(cx) {
      var cheek = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.01), cheekMat);
      cheek.position.set(cx, -0.04, 0.15);
      headGroup.add(cheek);
    });

    // Cute Smile Mouth
    var mouth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.02), redMat);
    mouth.position.set(0, -0.07, 0.145);
    headGroup.add(mouth);

    // Adorable Slightly-Oversized Child Chef Toque Hat (Tilted jauntily)
    var hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.15, 0);
    hatGroup.rotation.z = -0.08;

    var hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.10, 16), goldTrimMat);
    hatBase.position.y = 0.06;
    hatGroup.add(hatBase);

    var hatPuff = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 16), whiteMat);
    hatPuff.position.y = 0.28;
    hatGroup.add(hatPuff);
    headGroup.add(hatGroup);

    bilalGroup.add(headGroup);

    // 6. Child Pizzaiolo Arms (Tossing Stance)
    var armL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.40, 0.10), whiteMat);
    armL.position.set(-0.28, 0.74, 0.10);
    armL.rotation.x = -1.15;
    armL.rotation.z = -0.35;

    var handL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.10, 0.09), skinMat);
    handL.position.set(0, -0.22, 0);
    armL.add(handL);

    var armR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.40, 0.10), whiteMat);
    armR.position.set(0.28, 0.74, 0.10);
    armR.rotation.x = -1.15;
    armR.rotation.z = 0.35;

    var handR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.10, 0.09), skinMat);
    handR.position.set(0, -0.22, 0);
    armR.add(handR);

    bilalGroup.add(armL, armR);

    // 7. Mystical Glowing Sultan Dough Disc (Scaled to look huge for a kid!)
    var doughGroup = new THREE.Group();
    doughGroup.position.set(0, 1.58, 0.28);

    var bDough = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.07, 24), goldTrimMat);
    doughGroup.add(bDough);

    var glowRing = new THREE.Mesh(new THREE.RingGeometry(0.80, 1.10, 24), new THREE.MeshBasicMaterial({ color: 0xffe082, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
    glowRing.rotation.x = -Math.PI / 2;
    doughGroup.add(glowRing);

    bilalGroup.add(doughGroup);
    doughMesh = doughGroup;

    bilalGroup.userData.armL = armL;
    bilalGroup.userData.armR = armR;
    bilalGroup.userData.torsoGroup = torsoGroup;
    bilalGroup.userData.headGroup = headGroup;
    bilalMasterGroup = bilalGroup;

    g.add(bilalGroup);
    bilalPos = { x: ix, y: f3Y, z: iz + 1.5 };

    // --- 2.5 ROOFTOP SKYDECK PORTAL ON FLOOR 3 ---
    indoorRooftopRingPos = { x: ix, y: f3Y + 0.1, z: iz + hD - 5.0 };

    var roofArch = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.8, 1.2), goldMat);
    roofArch.position.set(0, f3Y + 2.4, hD - 4.2);
    g.add(roofArch);

    var roofPortalSign = createSignMesh('PINTU KE ROOFTOP SKYDECK & JETPACK HAP');
    roofPortalSign.scale.set(0.68, 0.68, 0.68);
    roofPortalSign.position.set(0, f3Y + 5.2, hD - 4.1);
    g.add(roofPortalSign);

    indoorRooftopYellowRing = createYellowMarkerGroup(indoorRooftopRingPos.x, indoorRooftopRingPos.y, indoorRooftopRingPos.z);
    rootGroup.add(indoorRooftopYellowRing);

    rootGroup.add(g);
  }

  // =========================================================================
  // 3. LIVING NPCS INSIDE PALACE (SCIENTISTS, CHEFS, GUARDS)
  // =========================================================================
  function initPalaceNPCs() {
    var ix = -4500, iz = 0;

    var npcConfigs = [
      // 4 ILMUWAN LAB R&D (Jas Putih, Lantai 2)
      {
        name: 'Dr. Bambang (Kepala Lab)',
        type: 'scientist',
        y: 7.0,
        waypoints: [
          { x: ix - 14, z: iz + 6.0, wait: 3.5, quote: 'Suhu fermentasi ragi 28.5°C stabil! Kepadatan gluten sempurna!' },
          { x: ix - 6, z: iz + 6.0, wait: 3.0, quote: 'Enzim diastatik bekerja optimal memecah pati adonan.' },
          { x: ix, z: iz + 8.0, wait: 4.0, quote: 'Periksa viskositas saus di centrifuge!' }
        ]
      },
      {
        name: 'Dr. Rina (Biokimia)',
        type: 'scientist',
        y: 7.0,
        waypoints: [
          { x: ix + 6, z: iz + 6.0, wait: 4.0, quote: 'Analisis pH saus San Marzano menunjukkan keasaman 4.4 murni!' },
          { x: ix + 14, z: iz + 6.0, wait: 3.5, quote: 'Sourdough starter ini sudah berusia 15 tahun tanpa cacat!' }
        ]
      },
      {
        name: 'Dr. Slamet (Mikrobiologi)',
        type: 'scientist',
        y: 7.0,
        waypoints: [
          { x: ix - 10, z: iz + 10.0, wait: 3.0, quote: 'Jangan sentuh tabung uji ya, kultur ragi ini sangat sensitif.' },
          { x: ix + 10, z: iz + 10.0, wait: 3.5, quote: 'Koki Cilik meminta batch ragi khusus untuk adonan sultan.' }
        ]
      },
      {
        name: 'Dr. Maya (Quality Assurance)',
        type: 'scientist',
        y: 7.0,
        waypoints: [
          { x: ix, z: iz + 16.0, wait: 3.0, quote: 'Tingkat elastisitas adonan mencapai 99.8%! Lulus uji sertifikasi HAP!' },
          { x: ix - 4, z: iz + 12.0, wait: 3.5, quote: 'Peralatan lab disterilisasi setiap 2 jam sekali.' }
        ]
      },

      // 4 KOKI MAGANG (Celemek & Topi Chef, Lantai 1 & Mezzanine)
      {
        name: 'Chef Doni (Pizzaiolo)',
        type: 'chef',
        y: 0.1,
        waypoints: [
          { x: ix - 10, z: iz - 8.0, wait: 3.0, quote: 'Awas panas! Loyang pizza Sultan baru saja ditarik dari altar!' },
          { x: ix + 10, z: iz - 8.0, wait: 3.0, quote: 'Tepung Caputo 00 ini langsung didatangkan khusus dari Napoli.' }
        ]
      },
      {
        name: 'Chef Bagus (Pantry)',
        type: 'chef',
        y: 0.1,
        waypoints: [
          { x: ix - 6, z: iz + 4.0, wait: 4.0, quote: 'Minyak zaitun extra virgin di air mancur ini bisa diminum lho!' },
          { x: ix - 12, z: iz - 2.0, wait: 3.0, quote: 'Hari ini ada pesanan 500 pizza untuk pelanggan VIP Madura.' }
        ]
      },
      {
        name: 'Chef Siti (Pastry Master)',
        type: 'chef',
        y: 0.1,
        waypoints: [
          { x: ix + 6, z: iz + 4.0, wait: 3.5, quote: 'Mozzarella segar dari peternakan kerbau terbaik siap diparut!' },
          { x: ix + 12, z: iz - 2.0, wait: 3.5, quote: 'Mau coba sampel adonan manis rasa pandan keju?' }
        ]
      },
      {
        name: 'Chef Joko (R&D Tester)',
        type: 'chef',
        y: 7.0,
        waypoints: [
          { x: ix - 2, z: iz - 2.0, wait: 3.0, quote: 'Keren banget ya lab lantai 2 ini, kayak markas NASA!' },
          { x: ix + 2, z: iz - 2.0, wait: 3.0, quote: 'Kalau mau ke rooftop ambil Jetpack, lewat tangga tengah ke Lantai 3!' }
        ]
      },

      // 2 PENGAWAL KEHORMATAN ALTAR BILAL (Jas Hitam, Lantai 3)
      {
        name: 'Pengawal Aryo',
        type: 'guard',
        y: 14.1,
        waypoints: [
          { x: ix - 4.5, z: iz + 10.0, wait: 8.0, quote: 'Hormat! Anda berada di hadapan Balairung Suci Koki Cilik.' }
        ]
      },
      {
        name: 'Pengawal Budi',
        type: 'guard',
        y: 14.1,
        waypoints: [
          { x: ix + 4.5, z: iz + 10.0, wait: 8.0, quote: 'Pintu Rooftop Skydeck di belakang terbuka. Jetpack HAP siap di helipad.' }
        ]
      }
    ];

    npcConfigs.forEach(function (cfg) {
      var mesh = createNPCMesh(cfg.type);
      mesh.position.set(cfg.waypoints[0].x, cfg.y, cfg.waypoints[0].z);
      rootGroup.add(mesh);

      palaceNPCs.push({
        mesh: mesh,
        cfg: cfg,
        currentWp: 0,
        timer: cfg.waypoints[0].wait,
        legPhase: 0,
        isWalking: false
      });
    });
  }

  function createNPCMesh(type) {
    var g = new THREE.Group();

    var skinMat = new THREE.MeshLambertMaterial({ color: 0xffcc80 });
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x212121 });
    var whiteMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 });
    var redMat = new THREE.MeshLambertMaterial({ color: 0xc62828 });
    var goldMat = new THREE.MeshLambertMaterial({ color: 0xffb300 });

    var shirtMat = whiteMat;
    var pantsMat = darkMat;

    if (type === 'scientist') {
      shirtMat = whiteMat; // White Lab Coat
      pantsMat = new THREE.MeshLambertMaterial({ color: 0x37474f });
    } else if (type === 'chef') {
      shirtMat = redMat;   // Red Chef Apron
      pantsMat = whiteMat;
    } else if (type === 'guard') {
      shirtMat = darkMat;  // Black Security Suit
      pantsMat = darkMat;
    }

    // Torso
    var torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.28), shirtMat);
    torso.position.y = 1.05;
    g.add(torso);

    // Head
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), skinMat);
    head.position.y = 1.55;
    g.add(head);

    // Chef Toque Hat
    if (type === 'chef') {
      var hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.4, 16), whiteMat);
      hat.position.y = 1.88;
      g.add(hat);
    } else if (type === 'guard') {
      // Sunglasses
      var shades = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), darkMat);
      shades.position.set(0, 1.58, 0.14);
      g.add(shades);
    }

    // Arms
    var armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), shirtMat);
    armL.position.set(-0.32, 1.0, 0);
    var armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), shirtMat);
    armR.position.set(0.32, 1.0, 0);
    g.add(armL, armR);

    // Legs
    var legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 0.16), pantsMat);
    legL.position.set(-0.14, 0.35, 0);
    var legR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 0.16), pantsMat);
    legR.position.set(0.14, 0.35, 0);
    g.add(legL, legR);

    // Accessory prop
    if (type === 'scientist') {
      // Clipboard / Data Pad
      var pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.04), goldMat);
      pad.position.set(0.15, 0.95, 0.22);
      pad.rotation.x = 0.5;
      g.add(pad);
    } else if (type === 'chef') {
      // Wooden Pizza Peel
      var peel = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 0.55), new THREE.MeshLambertMaterial({ color: 0x8d6e63 }));
      peel.position.set(0, 0.85, 0.35);
      g.add(peel);
    }

    g.userData.armL = armL;
    g.userData.armR = armR;
    g.userData.legL = legL;
    g.userData.legR = legR;

    return g;
  }

  // =========================================================================
  // 4. ADMIN MILAN ROOFTOP STATION (WAGIR DOWNTOWN TOWER 72M)
  // =========================================================================
  function buildMilanRooftopStation() {
    var mx = 4, my = 72, mz = -196;
    milanPos = { x: mx, y: my, z: mz };

    var g = new THREE.Group();
    g.position.set(mx, my, mz);

    var deskMat = new THREE.MeshLambertMaterial({ color: 0x212121 });
    var screenMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    var keyboardMat = new THREE.MeshLambertMaterial({ color: 0x37474f });
    var chairMat = new THREE.MeshLambertMaterial({ color: 0xb71c1c });
    var darkPantsMat = new THREE.MeshLambertMaterial({ color: 0x263238 });
    var blueShirtMat = new THREE.MeshLambertMaterial({ color: 0x1565c0 });
    var skinMat = new THREE.MeshLambertMaterial({ color: 0xffcc80 });
    var hairMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
    var capMat = new THREE.MeshLambertMaterial({ color: 0xd32f2f });
    var cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    var whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // 1. Control Desk with 3 Curved Monitors & Mechanical Keyboard
    var desk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.85, 1.4), deskMat);
    desk.position.set(0, 0.425, 0);
    g.add(desk);

    // Mechanical Keyboard & Mousepad on desk
    var kbd = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.45), keyboardMat);
    kbd.position.set(0, 0.87, 0.25);
    g.add(kbd);

    for (var m = -1; m <= 1; m++) {
      var mon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), screenMat);
      mon.position.set(m * 1.08, 1.25, -0.2);
      mon.rotation.y = -m * 0.28;
      g.add(mon);

      var monStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.4, 8), deskMat);
      monStand.position.set(m * 1.08, 0.95, -0.2);
      g.add(monStand);
    }

    // High-Back Gaming/Admin Chair
    var chair = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.8), chairMat);
    chair.position.set(0, 0.7, 1.15);
    g.add(chair);

    // 2. ADMIN MILAN FULL CHARACTER MODEL (Seated Posture with Legs, Arms, Headset)
    var milanFigure = new THREE.Group();
    milanFigure.position.set(0, 0, 1.05);

    // Feet & Shoes (resting on floor in front of chair)
    var shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.32), hairMat);
    shoeL.position.set(-0.20, 0.07, -0.32);
    var shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.32), hairMat);
    shoeR.position.set(0.20, 0.07, -0.32);
    milanFigure.add(shoeL, shoeR);

    // Lower Legs (Shins - vertical down from knees to floor)
    var shinL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), darkPantsMat);
    shinL.position.set(-0.20, 0.29, -0.30);
    var shinR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), darkPantsMat);
    shinR.position.set(0.20, 0.29, -0.30);
    milanFigure.add(shinL, shinR);

    // Upper Legs (Thighs - horizontal forward from seat to knees)
    var thighL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.46), darkPantsMat);
    thighL.position.set(-0.20, 0.50, -0.10);
    var thighR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.46), darkPantsMat);
    thighR.position.set(0.20, 0.50, -0.10);
    milanFigure.add(thighL, thighR);

    // Torso & HAP Tech Hoodie
    var torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.96, 0.08);

    var mTorso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.32), blueShirtMat);
    torsoGroup.add(mTorso);

    // White/Cyan HAP Admin Zipper & Logo
    var zipper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.60, 0.02), whiteMat);
    zipper.position.set(0, 0, 0.17);
    torsoGroup.add(zipper);

    var badge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.02), cyanGlowMat);
    badge.position.set(-0.16, 0.18, 0.17);
    torsoGroup.add(badge);

    milanFigure.add(torsoGroup);

    // Arms & Hands (Typing on Keyboard & Mouse)
    var armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.52), blueShirtMat);
    armL.position.set(-0.35, 0.88, -0.14);
    armL.rotation.x = 0.25;

    var handL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.12), skinMat);
    handL.position.set(0, -0.02, -0.26);
    armL.add(handL);

    var armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.52), blueShirtMat);
    armR.position.set(0.35, 0.88, -0.14);
    armR.rotation.x = 0.25;

    var handR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.12), skinMat);
    handR.position.set(0, -0.02, -0.26);
    armR.add(handR);

    milanFigure.add(armL, armR);

    // Head, Face, Glasses & Gamer Headset
    var headGroup = new THREE.Group();
    headGroup.position.set(0, 1.48, 0.08);

    var mHead = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.32, 0.28), skinMat);
    headGroup.add(mHead);

    // Eyes
    [-0.07, 0.07].forEach(function(ex) {
      var eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), hairMat);
      eye.position.set(ex, 0.02, 0.15);
      headGroup.add(eye);
    });

    // Tech Glasses (Cyan Glow Frames)
    var glassFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), cyanGlowMat);
    glassFrame.position.set(0, 0.02, 0.16);
    headGroup.add(glassFrame);

    // Smile
    var mouth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), darkPantsMat);
    mouth.position.set(0, -0.08, 0.15);
    headGroup.add(mouth);

    // Short Black Hair
    var hair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.30), hairMat);
    hair.position.set(0, 0.16, 0);
    headGroup.add(hair);

    // Red HAP Cap (Backwards)
    var cap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.32), capMat);
    cap.position.set(0, 0.20, 0);
    var visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.16), capMat);
    visor.position.set(0, 0.18, -0.20);
    headGroup.add(cap, visor);

    // Pro Gamer / Admin Headset
    var band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), hairMat);
    band.rotation.z = Math.PI / 2;
    band.position.set(0, 0.18, 0);
    var earL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), cyanGlowMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.17, 0.02, 0);
    var earR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), cyanGlowMat);
    earR.rotation.z = Math.PI / 2;
    earR.position.set(0.17, 0.02, 0);
    // Mic boom
    var mic = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 8), hairMat);
    mic.rotation.x = Math.PI / 3;
    mic.position.set(-0.16, -0.06, 0.08);
    headGroup.add(band, earL, earR, mic);

    milanFigure.add(headGroup);

    milanFigure.userData.armL = armL;
    milanFigure.userData.armR = armR;
    milanFigure.userData.handL = handL;
    milanFigure.userData.handR = handR;
    milanFigure.userData.headGroup = headGroup;
    milanMasterGroup = milanFigure;

    g.add(milanFigure);

    // Satellite Communications Dish
    var dish = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.2, 0.5, 16), new THREE.MeshLambertMaterial({ color: 0xe0e0e0 }));
    dish.rotation.x = 0.7;
    dish.position.set(2.8, 2.2, -1.2);
    g.add(dish);

    var milanSign = createSignMesh('ADMIN MILAN · PUSAT KONTROL HAP');
    milanSign.position.set(0, 2.2, -0.6);
    g.add(milanSign);

    rootGroup.add(g);
  }

  // =========================================================================
  // TEXT & SIGN TEXTURE GENERATOR
  // =========================================================================
  function createSignMesh(text) {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 120);

    ctx.fillStyle = '#ffeb3b';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);

    var tex = new THREE.CanvasTexture(canvas);
    var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    var geom = new THREE.PlaneGeometry(5.2, 1.3);
    var mesh = new THREE.Mesh(geom, mat);
    return mesh;
  }

  // =========================================================================
  // UI & DIALOG OVERLAY
  // =========================================================================
  function createUI() {
    promptEl = document.createElement('div');
    promptEl.id = 'easteregg-prompt';
    promptEl.style.cssText =
      'position:fixed;bottom:115px;left:50%;transform:translateX(-50%);' +
      'background:rgba(10,12,20,0.92);color:#fff;padding:10px 24px;border-radius:24px;' +
      'font-family:"Arial Black",sans-serif;font-size:14px;letter-spacing:1px;text-transform:uppercase;' +
      'border:2px solid #ffd54f;box-shadow:0 0 18px rgba(255,213,79,0.5);' +
      'z-index:9999;display:none;pointer-events:none;text-align:center;';
    document.body.appendChild(promptEl);

    dialogEl = document.createElement('div');
    dialogEl.id = 'easteregg-dialog';
    dialogEl.style.cssText =
      'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);' +
      'background:rgba(15,18,28,0.96);color:#fff;padding:26px 34px;border-radius:18px;' +
      'width:92%;max-width:540px;box-shadow:0 12px 40px rgba(0,0,0,0.85);' +
      'border:3px solid #ffd54f;z-index:10000;display:none;font-family:sans-serif;';
    document.body.appendChild(dialogEl);
  }

  function showDialog(avatar, name, role, color, quote, reward) {
    if (!dialogEl) return;
    dialogEl.innerHTML =
      '<div style="display:flex;align-items:center;gap:16px;margin-bottom:14px;">' +
      '<div style="font-size:44px;line-height:1;background:rgba(255,255,255,0.08);padding:10px;border-radius:14px;border:1px solid ' + color + ';">' + avatar + '</div>' +
      '<div>' +
      '<div style="font-size:19px;font-weight:900;color:' + color + ';letter-spacing:0.5px;">' + name + '</div>' +
      '<div style="font-size:11px;color:#aaa;text-transform:uppercase;letter-spacing:1px;margin-top:2px;">' + role + '</div>' +
      '</div></div>' +
      '<div style="font-size:15px;line-height:1.55;color:#eceff1;background:rgba(0,0,0,0.35);padding:14px 18px;border-radius:10px;border-left:4px solid ' + color + ';margin-bottom:14px;">"' + quote + '"</div>' +
      '<div style="background:linear-gradient(90deg,rgba(255,213,79,0.2),transparent);padding:10px 14px;border-radius:8px;font-size:13px;color:#ffd54f;font-weight:bold;margin-bottom:16px;">🎁 REWARD: ' + reward + '</div>' +
      '<div style="text-align:right;"><button id="btn-close-easteregg" style="background:#ffd54f;color:#111;border:none;padding:9px 24px;border-radius:20px;font-weight:bold;font-size:13px;cursor:pointer;">TUTUP [F]</button></div>';
    dialogEl.style.display = 'block';
    dialogTimer = 14.0;

    var btn = document.getElementById('btn-close-easteregg');
    if (btn) btn.onclick = closeDialog;
  }

  function closeDialog() {
    if (dialogEl) dialogEl.style.display = 'none';
    dialogTimer = 0;
  }

  // =========================================================================
  // SMOOTH SCREEN FADE & TELEPORT
  // =========================================================================
  function transitionTeleport(targetX, targetY, targetZ, targetHeading, message) {
    if (isTransitioning) return;
    isTransitioning = true;

    if (GAME.hud && GAME.hud.fadeSet) GAME.hud.fadeSet(1);

    setTimeout(function () {
      var P = GAME.player;
      if (P && P.pos) {
        P.pos.set(targetX, targetY, targetZ);
        if (P.mesh) {
          P.mesh.position.copy(P.pos);
          P.mesh.rotation.y = targetHeading || 0;
        }
        P.heading = targetHeading || 0;
      }

      // Sync Co-Op Player 2
      if (GAME.coop && GAME.coop.active && GAME.coop.p2) {
        var p2 = GAME.coop.p2;
        p2.pos.set(targetX + 1.6, targetY, targetZ);
        if (p2.mesh) p2.mesh.position.copy(p2.pos);
      }

      if (GAME.camera) {
        GAME.camera.x = targetX;
        GAME.camera.y = targetY + 3.0;
        GAME.camera.z = targetZ + 5.0;
      }

      if (message && GAME.hud && GAME.hud.message) {
        GAME.hud.message(message, 3.2);
      }

      setTimeout(function () {
        if (GAME.hud && GAME.hud.fadeSet) GAME.hud.fadeSet(0);
        isTransitioning = false;
      }, 350);
    }, 350);
  }

  // =========================================================================
  // MAIN UPDATE LOOP
  // =========================================================================
  function update(dt) {
    var t = Date.now() * 0.003;

    // Animate Yellow Ring Markers
    [outdoorYellowRing, outdoorRooftopYellowRing, indoorExitYellowRing, indoorRooftopYellowRing].forEach(function (rg) {
      if (!rg) return;
      var arrow = rg.userData.arrow;
      var cyl = rg.userData.cyl;
      if (arrow) {
        arrow.rotation.y += dt * 3.5;
        arrow.position.y = 2.9 + Math.sin(t * 2) * 0.22;
      }
      if (cyl) {
        cyl.material.opacity = 0.25 + Math.sin(t * 3) * 0.12;
      }
    });

    if (doughMesh) {
      doughRotY += dt * 7.0;
      doughMesh.rotation.y = doughRotY;
      doughMesh.position.y = 1.58 + Math.sin(t * 3.5) * 0.18;
    }

    if (bilalMasterGroup && bilalMasterGroup.userData) {
      var bData = bilalMasterGroup.userData;
      if (bData.armL && bData.armR) {
        bData.armL.rotation.x = -1.15 + Math.sin(t * 3.5) * 0.12;
        bData.armR.rotation.x = -1.15 + Math.sin(t * 3.5) * 0.12;
      }
      if (bData.torsoGroup) {
        var breath = 1.0 + Math.sin(t * 2) * 0.02;
        bData.torsoGroup.scale.set(breath, 1.0, breath);
      }
    }

    if (milanMasterGroup && milanMasterGroup.userData) {
      var mData = milanMasterGroup.userData;
      if (mData.headGroup) {
        mData.headGroup.rotation.y = Math.sin(t * 1.4) * 0.28;
      }
      if (mData.armL && mData.armR) {
        mData.armL.position.y = 0.88 + Math.sin(t * 14.0) * 0.015;
        mData.armR.position.y = 0.88 + Math.cos(t * 14.0) * 0.015;
      }
    }

    if (outdoorPizzaMesh) outdoorPizzaMesh.rotation.y += dt * 0.45;
    if (centrifugeCore) centrifugeCore.rotation.y += dt * 14.0; // Fast centrifuge spin
    if (fountainLiquid) fountainLiquid.rotation.z += dt * 0.5;

    // Animate Fermentation Bio-Vats (Bubbling)
    fermentationVats.forEach(function (v, idx) {
      if (v.fluid) {
        v.fluid.position.y = v.baseY + Math.sin(t * 2.5 + idx) * 0.08;
      }
    });

    // Animate Living NPCs
    palaceNPCs.forEach(function (npc) {
      var cfg = npc.cfg;
      var wp = cfg.waypoints[npc.currentWp];

      var dx = wp.x - npc.mesh.position.x;
      var dz = wp.z - npc.mesh.position.z;
      var dist = Math.hypot(dx, dz);

      if (dist > 0.3) {
        // Walk towards waypoint
        npc.isWalking = true;
        var angle = Math.atan2(dx, dz);
        npc.mesh.rotation.y = angle;

        var moveSpeed = 1.8;
        npc.mesh.position.x += Math.sin(angle) * moveSpeed * dt;
        npc.mesh.position.z += Math.cos(angle) * moveSpeed * dt;

        npc.legPhase += dt * 7.5;
        if (npc.mesh.userData.legL && npc.mesh.userData.legR) {
          npc.mesh.userData.legL.rotation.x = Math.sin(npc.legPhase) * 0.55;
          npc.mesh.userData.legR.rotation.x = -Math.sin(npc.legPhase) * 0.55;
        }
      } else {
        // Arrived, pause and work
        npc.isWalking = false;
        if (npc.mesh.userData.legL && npc.mesh.userData.legR) {
          npc.mesh.userData.legL.rotation.x = 0;
          npc.mesh.userData.legR.rotation.x = 0;
        }

        npc.timer -= dt;
        if (npc.timer <= 0) {
          npc.currentWp = (npc.currentWp + 1) % cfg.waypoints.length;
          npc.timer = cfg.waypoints[npc.currentWp].wait || 3.0;
        }
      }
    });

    if (dialogTimer > 0) {
      dialogTimer -= dt;
      if (dialogTimer <= 0) closeDialog();
    }

    var P1 = GAME.player;
    if (!P1 || !P1.pos || isTransitioning || P1.inCar || (P1.exitGraceT || 0) > 0) return;

    if (GAME.cinematics && GAME.cinematics.isPlaying()) {
      if (promptEl) promptEl.style.display = 'none';
      return;
    }

    var px = P1.pos.x, py = P1.pos.y, pz = P1.pos.z;

    var cineDown = (GAME.key && GAME.key('KeyC')) || (GAME.pad && GAME.pad.btnR3);
    var justCinePressed = cineDown && !lastCinePress;
    lastCinePress = cineDown;

    // --- CHECK TELEPORT MARKERS ---
    // 1. Outdoor Ground Entrance (Madura) -> Indoor Palace Floor 1
    var distOutdoor = Math.hypot(px - outdoorMarkerPos.x, pz - outdoorMarkerPos.z);
    var heightDiffOutdoor = Math.abs(py - outdoorMarkerPos.y);

    // Auto-trigger Cutscene 1: Istana Adonan Koki Cilik on First Approach
    if (distOutdoor < 55 && heightDiffOutdoor < 28) {
      if (!GAME.prefs) GAME.prefs = {};
      if (!GAME.prefs.seenCinePalace && GAME.cinematics) {
        GAME.prefs.seenCinePalace = true;
        if (GAME.save) GAME.save();
        GAME.cinematics.play('istana_madura_entrance');
        return;
      }
    }

    if (distOutdoor < 15 && distOutdoor >= 2.4 && heightDiffOutdoor < 5.0) {
      if (promptEl) {
        promptEl.style.display = 'block';
        promptEl.innerHTML = '👑 <b>ISTANA ADONAN KOKI CILIK</b> &bull; Tekan <b style="color:#ffd54f;">[C]</b> Sinematik | Maju ke Lingkaran Kuning';
      }
      if (justCinePressed && GAME.cinematics) {
        GAME.cinematics.play('istana_madura_entrance');
        return;
      }
    }

    if (distOutdoor < 2.4 && heightDiffOutdoor < 3.0) {
      transitionTeleport(
        indoorSpawnPos.x,
        indoorSpawnPos.y,
        indoorSpawnPos.z,
        0,
        '🍕 MEMASUKI GRAND ATRIUM ISTANA ADONAN SULTAN (LANTAI 1)'
      );
      return;
    }

    // 2. Indoor Exit Ring (Floor 1) -> Outdoor Ground Entrance (Madura)
    var distIndoorExit = Math.hypot(px - indoorExitPos.x, pz - indoorExitPos.z);
    if (distIndoorExit < 2.4 && Math.abs(py - indoorExitPos.y) < 3.0) {
      transitionTeleport(
        outdoorMarkerPos.x,
        outdoorMarkerPos.y,
        outdoorMarkerPos.z + 2.5,
        Math.PI,
        '🌴 KEMBALI KE PULAU MADURA'
      );
      return;
    }

    // 3. Indoor Floor 3 Rooftop Portal -> Outdoor Madura Rooftop Skydeck (+32.5m)
    var distIndoorRoof = Math.hypot(px - indoorRooftopRingPos.x, pz - indoorRooftopRingPos.z);
    if (distIndoorRoof < 2.4 && Math.abs(py - indoorRooftopRingPos.y) < 3.0) {
      transitionTeleport(
        outdoorRooftopPos.x,
        outdoorRooftopPos.y,
        outdoorRooftopPos.z + 3.0,
        0,
        '🚁 NAIK KE ROOFTOP SKYDECK MADURA & LAUNCHPAD JETPACK HAP'
      );
      return;
    }

    // 4. Outdoor Madura Rooftop Ring -> Indoor Palace Floor 3
    var distOutdoorRoof = Math.hypot(px - outdoorRooftopRingPos.x, pz - outdoorRooftopRingPos.z);
    if (distOutdoorRoof < 2.4 && Math.abs(py - outdoorRooftopRingPos.y) < 3.0) {
      transitionTeleport(
        indoorFloor3Pos.x,
        indoorFloor3Pos.y,
        indoorFloor3Pos.z,
        Math.PI,
        '👑 KEMBALI KE BALAIRUNG SANCTUM KOKI CILIK (LANTAI 3)'
      );
      return;
    }

    var interactDown = (GAME.key && (GAME.key('KeyF') || GAME.key('Enter'))) ||
      (GAME.controls && GAME.controls.interact && GAME.controls.interact()) ||
      (GAME.pad && GAME.pad.btnY);
    var justPressed = interactDown && !lastInteractPress;
    lastInteractPress = interactDown;

    if (dialogEl && dialogEl.style.display === 'block') {
      if (justPressed) closeDialog();
      if (promptEl) promptEl.style.display = 'none';
      return;
    }

    // --- CHECK NPC CHATTER (Close Proximity to Workers) ---
    var nearNPC = null;
    for (var i = 0; i < palaceNPCs.length; i++) {
      var n = palaceNPCs[i];
      var d = Math.hypot(px - n.mesh.position.x, pz - n.mesh.position.z);
      var dy = Math.abs(py - n.cfg.y);
      if (d < 2.4 && dy < 2.5) {
        nearNPC = n;
        break;
      }
    }

    if (nearNPC) {
      var curWp = nearNPC.cfg.waypoints[nearNPC.currentWp];
      if (promptEl) {
        promptEl.style.display = 'block';
        promptEl.innerHTML = '💬 <b style="color:#ffd54f;">' + nearNPC.cfg.name + ':</b> "' + curWp.quote + '"';
      }
      return;
    }

    // --- CHECK CHEF BILAL INTERACTION (Floor 3) ---
    var distB = Math.hypot(px - bilalPos.x, pz - bilalPos.z);
    var heightDiffB = Math.abs(py - bilalPos.y);

    if (distB < 25 && heightDiffB < 5.0) {
      if (!GAME.prefs) GAME.prefs = {};
      if (!GAME.prefs.seenCineKoki && GAME.cinematics) {
        GAME.prefs.seenCineKoki = true;
        if (GAME.save) GAME.save();
        GAME.cinematics.play('koki_cilik_altar');
        return;
      }
    }

    if (distB < 3.2 && heightDiffB < 2.5) {
      if (promptEl) {
        promptEl.style.display = 'block';
        promptEl.innerHTML = '🍕 Tekan <b style="color:#ffd54f;">[F]</b> Bicara | <b style="color:#ffd54f;">[C]</b> Sinematik Koki Cilik';
      }
      if (justCinePressed && GAME.cinematics) {
        GAME.cinematics.play('koki_cilik_altar');
        return;
      }
      if (justPressed) {
        P1.health = 100;
        P1.armor = 100;
        P1.adrenTimer = 90;

        if (GAME.coop && GAME.coop.active && GAME.coop.p2) {
          var p2 = GAME.coop.p2;
          p2.health = 100; p2.armor = 100;
        }

        if (GAME.audio) {
          if (GAME.audio.sting) GAME.audio.sting('win');
          if (GAME.audio.pickup) GAME.audio.pickup();
        }

        showDialog(
          '👦🍕',
          'KOKI CILIK (MAESTRO ADONAN HAP)',
          'LANTAI 3 · BALAIRUNG OVEN SULTAN MADURA',
          '#ffd54f',
          'Halo Kak Johan, Kak Lusi! Hehe, panggil aku Koki Cilik! Walaupun aku masih kecil, tapi adonan Pizza HAP Sultan buatanku paling elastis & nomor satu sedunia! Nih makan pizzanya, terus langsung meluncur coba Jetpack HAP di Rooftop Skydeck ya!',
          'Kesehatan & Armor Pulih 100% + Sprint Boost Sultan Koki Cilik 90 Detik!'
        );
      }
      return;
    }

    // --- CHECK ADMIN MILAN INTERACTION (Downtown 72m) ---
    var distM = Math.hypot(px - milanPos.x, pz - milanPos.z);
    var heightDiffM = Math.abs(py - milanPos.y);

    if (distM < 24 && heightDiffM < 6.0) {
      if (!GAME.prefs) GAME.prefs = {};
      if (!GAME.prefs.seenCineMilan && GAME.cinematics) {
        GAME.prefs.seenCineMilan = true;
        if (GAME.save) GAME.save();
        GAME.cinematics.play('admin_milan_penthouse');
        return;
      }
    }

    if (distM < 3.2 && heightDiffM < 3.0) {
      if (promptEl) {
        promptEl.style.display = 'block';
        promptEl.innerHTML = '💻 Tekan <b style="color:#00e5ff;">[F]</b> Bicara | <b style="color:#00e5ff;">[C]</b> Sinematik Penthouse';
      }
      if (justCinePressed && GAME.cinematics) {
        GAME.cinematics.play('admin_milan_penthouse');
        return;
      }
      if (justPressed) {
        if (!GAME.prefs) GAME.prefs = {};
        if (!GAME.prefs.milanEasterEggClaimed) {
          GAME.prefs.milanEasterEggClaimed = true;
          if (GAME.addCash) GAME.addCash(2500);
          else if (P1.cash !== undefined) P1.cash += 2500;
          if (GAME.save) GAME.save();

          if (GAME.audio) {
            if (GAME.audio.sting) GAME.audio.sting('win');
            if (GAME.audio.pickup) GAME.audio.pickup();
          }

          showDialog(
            '💻',
            'ADMIN MILAN (PUSAT KONTROL HAP)',
            'ROOFTOP PENCAKAR LANGIT · KOTA UTAMA WAGIR (72M)',
            '#00e5ff',
            'Edan tenan rek, kalian tembus munggah rooftop gedung tertinggi Wagir! Iki komisi cash $2,500 buat modal kalian berdua!',
            'Hadiah Rahasia: +$2,500 Cash Masuk ke Dompet!'
          );
        } else {
          showDialog(
            '💻',
            'ADMIN MILAN (PUSAT KONTROL HAP)',
            'ROOFTOP PENCAKAR LANGIT · KOTA UTAMA WAGIR (72M)',
            '#00e5ff',
            'Kalian pantau dari atas kene, kabeh orderan pizza Wagir & Madura terpantau lancar jaya!',
            'Status Operasional: Johan & Lusi aman terkendali.'
          );
        }
      }
      return;
    }

    // --- CHECK PIZZA BOY TURBO SULTAN CUTSCENE (Cove Pier Madura) ---
    var sultanPierPos = { x: 1376.7, y: 1.5, z: 10.5 };
    var distSultan = Math.hypot(px - sultanPierPos.x, pz - sultanPierPos.z);
    var heightDiffSultan = Math.abs(py - sultanPierPos.y);

    if (distSultan < 25 && heightDiffSultan < 6.0) {
      if (!GAME.prefs) GAME.prefs = {};
      if (!GAME.prefs.seenCineTurbo && GAME.cinematics) {
        GAME.prefs.seenCineTurbo = true;
        if (GAME.save) GAME.save();
        GAME.cinematics.play('turbo_sultan_pier');
        return;
      }
    }

    if (distSultan < 5.5 && heightDiffSultan < 3.0) {
      if (promptEl) {
        promptEl.style.display = 'block';
        promptEl.innerHTML = '🛵 Tekan <b style="color:#ffd54f;">[C]</b> Sinematik Pizza Boy Turbo Sultan';
      }
      if (justCinePressed && GAME.cinematics) {
        GAME.cinematics.play('turbo_sultan_pier');
        return;
      }
      return;
    }

    if (promptEl) promptEl.style.display = 'none';
  }

  return {
    init: init,
    update: update,
    getRooftopPos: function () { return outdoorRooftopPos; }
  };
})();
