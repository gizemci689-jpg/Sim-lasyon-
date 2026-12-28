// 3D Dünya, PBR Dokular, Işık/Gölge, Hava Durumu, NPC'ler ve Etkileşim Noktaları
import * as THREE from "three";

function createProceduralTexture(baseHex, accentHex, repeatX = 4, repeatY = 4) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Hafif doğal doku ve gren
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? accentHex : "rgba(255,255,255,0.03)";
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldEnvironment {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;
    this.interactables = [];
    this.npcs = [];
    this.trafficCars = [];
    this.rainPoints = null;
    this.plotMeshes = [];

    this.setupLightingAndSky();
    this.buildTerrainAndRoads();
    this.buildLandmarks();
    this.buildFarmPlots();
    this.buildNPCsAndTraffic();
    this.buildWeatherSystem();
  }

  setupLightingAndSky() {
    this.scene.background = new THREE.Color("#67a6e8");
    this.fog = new THREE.FogExp2("#8ec2f2", 0.0042);
    this.scene.fog = this.fog;

    this.hemiLight = new THREE.HemisphereLight("#dbeafe", "#4d6b3c", 0.95);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight("#fff5e0", 2.2);
    this.sunLight.position.set(45, 65, 35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 190;
    const d = 75;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
  }

  buildTerrainAndRoads() {
    const grassTex = createProceduralTexture("#4f7d3a", "rgba(32,58,20,0.18)", 32, 32);
    const groundGeo = new THREE.PlaneGeometry(320, 320);
    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.88,
      metalness: 0.04
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Köy meydanı + kasaba/şehir ana asfalt yolu + sahil şeridi
    const roadTex = createProceduralTexture("#2c3340", "rgba(255,255,255,0.05)", 2, 24);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.72,
      metalness: 0.08
    });

    const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(11, 0.08, 220), roadMat);
    mainRoad.position.set(12, 0.04, -10);
    mainRoad.receiveShadow = true;
    this.scene.add(mainRoad);

    const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(150, 0.08, 9), roadMat);
    crossRoad.position.set(-15, 0.04, -22);
    crossRoad.receiveShadow = true;
    this.scene.add(crossRoad);

    // Sarı şerit çizgisi
    const stripeMat = new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.5 });
    for (let z = -105; z <= 85; z += 8) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 3.2), stripeMat);
      line.position.set(12, 0.05, z);
      line.receiveShadow = true;
      this.scene.add(line);
    }

    // Sahil / Boğaz su hattı (kuzey-batı)
    const waterMat = new THREE.MeshStandardMaterial({
      color: "#0e5a8a",
      roughness: 0.18,
      metalness: 0.65
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(140, 120), waterMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(-75, 0.06, -85);
    this.scene.add(sea);

    // Ağaçlar ve kayalar
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#5c3a21", roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: "#2f6b32", roughness: 0.78 });
    const treeCoords = [
      [-14, 24], [-22, 16], [-28, 4], [26, 22], [32, 6],
      [-35, -36], [28, -42], [36, -16], [-6, 34], [22, -64]
    ];
    for (const [tx, tz] of treeCoords) {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.4, 8), trunkMat);
      trunk.position.y = 1.2;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.6, 8), leafMat);
      crown.position.y = 4.2;
      crown.castShadow = true;
      g.add(trunk, crown);
      g.position.set(tx, 0, tz);
      this.scene.add(g);
    }
  }

  createBuilding({ name, moduleKey, x, z, w = 8, h = 5, d = 7, wallColor = "#d9c7a3", roofColor = "#9f2a2a", signText = "" }) {
    const group = new THREE.Group();
    const wallTex = createProceduralTexture(wallColor, "rgba(0,0,0,0.06)", 2, 2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.82, metalness: 0.05 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.68, metalness: 0.12 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 2.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + 1.1;
    roof.castShadow = true;
    group.add(roof);

    // Kapı / etkileşim işaretçisi
    const doorMat = new THREE.MeshStandardMaterial({ color: "#3b2314", roughness: 0.6 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.25), doorMat);
    door.position.set(0, 1.15, d / 2 + 0.08);
    group.add(door);

    const beaconGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 16);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: "#f59e0b",
      emissive: "#f59e0b",
      emissiveIntensity: 0.45
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 0.08, d / 2 + 2.2);
    group.add(beacon);

    group.position.set(x, 0, z);
    this.scene.add(group);

    this.interactables.push({
      id: moduleKey,
      label: name,
      signText: signText || name,
      x,
      z: z + d / 2 + 2.2,
      radius: 4.2
    });
  }

  buildLandmarks() {
    // 1. Oyuncu Evi & Aile / Mobilya
    this.createBuilding({
      name: "Evim (Aile, Oda & Mobilya)",
      moduleKey: "home",
      x: -8,
      z: 14,
      w: 8.5,
      h: 4.8,
      d: 7.5,
      wallColor: "#e8dcc4",
      roofColor: "#a8322d"
    });

    // 2. Köy Bakkalı
    this.createBuilding({
      name: "Köy Bakkalı (07:00 - 22:00)",
      moduleKey: "grocery",
      x: 3,
      z: 6,
      w: 7.5,
      h: 4.4,
      d: 6.5,
      wallColor: "#f3e8d2",
      roofColor: "#1d4ed8"
    });

    // 3. Berber & Kuaför
    this.createBuilding({
      name: "Berber & Kuaför Salonu",
      moduleKey: "barber",
      x: -16,
      z: -2,
      w: 7,
      h: 4.2,
      d: 6,
      wallColor: "#e2e8f0",
      roofColor: "#be123c"
    });

    // 4. Dönerci & Lokanta
    this.createBuilding({
      name: "Usta Dönerci & Lokanta",
      moduleKey: "doner",
      x: 22,
      z: -4,
      w: 8,
      h: 4.5,
      d: 7,
      wallColor: "#fde68a",
      roofColor: "#b91c1c"
    });

    // 5. Banka / ATM
    this.createBuilding({
      name: "Anadolu Bankası & ATM",
      moduleKey: "bank",
      x: 22,
      z: -16,
      w: 8.5,
      h: 5.2,
      d: 7,
      wallColor: "#cbd5e1",
      roofColor: "#0f766e"
    });

    // 6. İkinci El Pazar Tezgâhı
    this.createBuilding({
      name: "İkinci El & Pazarlık Tezgâhı",
      moduleKey: "secondhand",
      x: -4,
      z: -12,
      w: 6.5,
      h: 3.4,
      d: 5.5,
      wallColor: "#d6b88c",
      roofColor: "#b45309"
    });

    // 7. Cami & Vakit Alanı
    const mosqueGroup = new THREE.Group();
    const mWall = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.75 });
    const domeMat = new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.45, roughness: 0.35 });
    const mBody = new THREE.Mesh(new THREE.BoxGeometry(9, 5.5, 9), mWall);
    mBody.position.y = 2.75;
    mBody.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.position.y = 5.5;
    const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 13, 12), mWall);
    minaret.position.set(5.2, 6.5, -3.5);
    minaret.castShadow = true;
    mosqueGroup.add(mBody, dome, minaret);
    mosqueGroup.position.set(-22, 0, -34);
    this.scene.add(mosqueGroup);
    this.interactables.push({
      id: "mosque",
      label: "Mahalle Camii & Vakit Alanı",
      x: -22,
      z: -28.5,
      radius: 4.5
    });

    // 8. Ehliyet Kursu & Trafik Merkezi
    this.createBuilding({
      name: "Ehliyet Kursu & Trafik Şubesi",
      moduleKey: "license",
      x: 24,
      z: -34,
      w: 8.5,
      h: 5,
      d: 7,
      wallColor: "#e0f2fe",
      roofColor: "#0369a1"
    });

    // 9. Şehir / AVM & Otobüs Durağı
    this.createBuilding({
      name: "Şehir AVM & Otobüs Durağı",
      moduleKey: "mall",
      x: 4,
      z: -56,
      w: 14,
      h: 6.5,
      d: 10,
      wallColor: "#e2e8f0",
      roofColor: "#334155"
    });

    // 10. Araç Galerisi & Modifiye Ustası
    this.createBuilding({
      name: "Oto Galeri & Modifiye Garajı",
      moduleKey: "garage",
      x: 26,
      z: -56,
      w: 11,
      h: 5.2,
      d: 8.5,
      wallColor: "#334155",
      roofColor: "#dc2626"
    });

    // 11. Meslek & İşletme Merkezi
    this.createBuilding({
      name: "Meslek Yükselme & İşletme Ofisi",
      moduleKey: "career",
      x: -24,
      z: -54,
      w: 9,
      h: 4.8,
      d: 7.5,
      wallColor: "#fef3c7",
      roofColor: "#047857"
    });
  }

  buildFarmPlots() {
    const soilMat = new THREE.MeshStandardMaterial({ color: "#4a2e1b", roughness: 0.95 });
    const startX = -26;
    const startZ = 14;

    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = startX + col * 3.4;
      const pz = startZ + row * 3.6;

      const plot = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 3.0), soilMat);
      plot.position.set(px, 0.12, pz);
      plot.receiveShadow = true;

      const cropMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 0.9, 6),
        new THREE.MeshStandardMaterial({ color: "#84cc16", roughness: 0.7 })
      );
      cropMesh.position.set(px, 0.55, pz);
      cropMesh.visible = false;
      this.scene.add(plot, cropMesh);
      this.plotMeshes.push(cropMesh);
    }

    this.interactables.push({
      id: "farm",
      label: "Tarla & Hayvan Barınağı (Çiftlik)",
      x: -22.6,
      z: 19.5,
      radius: 5.2
    });
  }

  buildNPCsAndTraffic() {
    const npcSpecs = [
      { name: "Bakkal Amca", x: 5.2, z: 10.5, shirt: "#2563eb" },
      { name: "Usta Berber", x: -14.2, z: 2.2, shirt: "#dc2626" },
      { name: "Dönerci Usta", x: 19.5, z: 1.0, shirt: "#f59e0b" },
      { name: "Komşu Ayşe", x: -4.5, z: 18.5, shirt: "#ec4899" }
    ];

    for (const spec of npcSpecs) {
      const g = new THREE.Group();
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.42, 1.2, 10),
        new THREE.MeshStandardMaterial({ color: spec.shirt, roughness: 0.7 })
      );
      torso.position.y = 1.0;
      torso.castShadow = true;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 12),
        new THREE.MeshStandardMaterial({ color: "#f1c27d", roughness: 0.65 })
      );
      head.position.y = 1.85;
      head.castShadow = true;
      g.add(torso, head);
      g.position.set(spec.x, 0, spec.z);
      this.scene.add(g);
      this.npcs.push({ group: g, baseX: spec.x, baseZ: spec.z, phase: Math.random() * 6 });
    }

    // Trafik araçları
    const trafficColors = ["#ef4444", "#3b82f6", "#eab308"];
    trafficColors.forEach((col, idx) => {
      const car = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.9, 3.8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.5 })
      );
      body.position.y = 0.75;
      body.castShadow = true;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.7, 1.9),
        new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.15, metalness: 0.8 })
      );
      cabin.position.set(0, 1.45, -0.2);
      car.add(body, cabin);
      car.position.set(9.5, 0, -40 + idx * 35);
      this.scene.add(car);
      this.trafficCars.push({ mesh: car, dir: 1, speed: 7 + idx * 1.5 });
    });
  }

  buildWeatherSystem() {
    const count = 450;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: "#bae6fd",
      size: 0.22,
      transparent: true,
      opacity: 0.7
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  update(dt, playerPos) {
    // Gece-gündüz ve hava durumu
    const mins = this.state.data.timeMinutes % 1440;
    const hour = mins / 60;
    const isNight = hour < 6 || hour >= 20;

    if (this.state.data.weather === "Yağmurlu") {
      this.scene.background.set("#334155");
      this.fog.color.set("#475569");
      this.fog.density = 0.008;
      this.rainPoints.visible = true;
      const pos = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - 24 * dt;
        if (y < 0.2) y = 26;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      this.rainPoints.position.set(playerPos.x, 0, playerPos.z);
    } else if (this.state.data.weather === "Sisli") {
      this.scene.background.set("#94a3b8");
      this.fog.color.set("#94a3b8");
      this.fog.density = 0.014;
      this.rainPoints.visible = false;
    } else {
      this.rainPoints.visible = false;
      this.fog.density = 0.0042;
      if (isNight) {
        this.scene.background.set("#0b132b");
        this.fog.color.set("#0b132b");
        this.sunLight.intensity = 0.35;
        this.hemiLight.intensity = 0.45;
      } else {
        this.scene.background.set("#67a6e8");
        this.fog.color.set("#8ec2f2");
        this.sunLight.intensity = 2.2;
        this.hemiLight.intensity = 0.95;
      }
    }

    // Ekin görselleri
    this.state.data.plots.forEach((p, idx) => {
      const m = this.plotMeshes[idx];
      if (!m) return;
      if (!p.crop) {
        m.visible = false;
      } else {
        m.visible = true;
        const s = 0.5 + p.stage * 0.45;
        m.scale.set(s, s, s);
        m.material.color.set(p.stage >= 3 ? "#eab308" : "#65a30d");
      }
    });

    // NPC nefes/devinim
    for (const npc of this.npcs) {
      npc.phase += dt * 2.2;
      npc.group.position.x = npc.baseX + Math.sin(npc.phase) * 0.65;
    }

    // Trafik akışı
    for (const t of this.trafficCars) {
      t.mesh.position.z += t.dir * t.speed * dt;
      if (t.mesh.position.z > 85) t.mesh.position.z = -95;
      if (t.mesh.position.z < -95) t.mesh.position.z = 85;
    }
  }

  getNearestInteractable(pos) {
    let best = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      const dist = Math.hypot(pos.x - item.x, pos.z - item.z);
      if (dist <= item.radius && dist < bestDist) {
        best = item;
        bestDist = dist;
      }
    }
    return best;
  }
}
