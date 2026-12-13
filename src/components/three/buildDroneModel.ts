import * as THREE from 'three';

export interface DroneRigHandles {
  root: THREE.Group;
  rotors: THREE.Group[];
  blurDiscs: THREE.Mesh[];
  gimbal: THREE.Group;
  lidarCone: THREE.Mesh;
  statusLightMat: THREE.MeshStandardMaterial;
  vtolWingGroup: THREE.Group;
  pusherProp: THREE.Group;
}

export function buildProceduralDroneModel(isSoftwareGl: boolean): DroneRigHandles {
  const root = new THREE.Group();
  root.name = 'SkyverseUAV';

  // Material library with distinct roughness/metalness separation (>= 0.25 delta)
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161d2b,
    roughness: 0.42,
    metalness: 0.22,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2547,
    roughness: 0.16,
    metalness: 0.72,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.22,
    metalness: 0.88,
  });

  const copperCoilMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.34,
    metalness: 0.82,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f19,
    roughness: 0.88,
    metalness: 0.05,
  });

  const cyanAccentMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.3,
  });

  const statusLightMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.1,
  });

  const redLedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const greenLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.05,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 1,
    ior: 1.6,
    clearcoat: 1.0,
  });

  // Ground clearance baseline: skids rest at y = 0, main hub at y = 0.65
  const hubY = 0.66;

  // 1. Primary Silhouette: Beveled octagonal carbon-fiber central chassis (ExtrudeGeometry)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.48, -0.78);
  hullShape.lineTo(0.48, -0.78);
  hullShape.lineTo(0.68, -0.35);
  hullShape.lineTo(0.68, 0.35);
  hullShape.lineTo(0.42, 0.82);
  hullShape.lineTo(-0.42, 0.82);
  hullShape.lineTo(-0.68, 0.35);
  hullShape.lineTo(-0.68, -0.35);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, carbonMat);
  hullMesh.position.y = hubY + 0.11;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // 2. Secondary Read: Sculpted anodized cobalt top avionics canopy
  const canopyGeo = new THREE.CylinderGeometry(0.32, 0.56, 0.22, 8);
  canopyGeo.scale(0.95, 1, 1.35);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, hubY + 0.24, -0.02);
  canopyMesh.castShadow = true;
  root.add(canopyMesh);

  // 3. Accent Detail: Recessed cyan telemetry light strips & GPS/RTK dome mast
  const stripGeo = new THREE.BoxGeometry(0.06, 0.03, 0.92);
  const stripL = new THREE.Mesh(stripGeo, cyanAccentMat);
  stripL.position.set(-0.34, hubY + 0.22, 0);
  const stripR = new THREE.Mesh(stripGeo, cyanAccentMat);
  stripR.position.set(0.34, hubY + 0.22, 0);
  root.add(stripL, stripR);

  // Top RTK GPS mast + ceramic receiver puck
  const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.28, 10), titaniumMat);
  mastPole.position.set(0, hubY + 0.45, 0.28);
  const rtkPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.065, 20), canopyMat);
  rtkPuck.position.set(0, hubY + 0.59, 0.28);
  const rtkRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 8, 24), statusLightMat);
  rtkRing.rotation.x = Math.PI / 2;
  rtkRing.position.set(0, hubY + 0.6, 0.28);
  root.add(mastPole, rtkPuck, rtkRing);

  // 4. Rear Battery Pack Module (6S LiPo pack with anodized retaining latches)
  const batteryPack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.62), rubberMat);
  batteryPack.position.set(0, hubY - 0.12, 0.14);
  batteryPack.castShadow = true;
  const batteryClip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.12), titaniumMat);
  batteryClip.position.set(0, hubY - 0.12, 0.44);
  root.add(batteryPack, batteryClip);

  // 5. Dual-Axis Underbelly Optical & LiDAR Gimbal Camera
  const gimbal = new THREE.Group();
  gimbal.position.set(0, hubY - 0.24, -0.52);

  const gimbalMount = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.1, 14), titaniumMat);
  gimbalMount.position.y = 0.06;
  const gimbalYoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.14), carbonMat);
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.28), canopyMat);
  camBody.position.set(0, -0.1, -0.04);
  const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.12, 20), titaniumMat);
  lensBarrel.rotation.x = Math.PI / 2;
  lensBarrel.position.set(0, -0.1, -0.2);
  const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.02, 20), lensGlassMat);
  lensGlass.rotation.x = Math.PI / 2;
  lensGlass.position.set(0, -0.1, -0.26);

  gimbal.add(gimbalMount, gimbalYoke, camBody, lensBarrel, lensGlass);
  root.add(gimbal);

  // Subtle forward LiDAR volumetric scan cone (transparent, depthWrite false)
  const lidarConeGeo = new THREE.ConeGeometry(1.9, 6.5, 24, 1, true);
  lidarConeGeo.rotateX(-Math.PI / 2);
  lidarConeGeo.translate(0, 0, -3.5);
  const lidarConeMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lidarCone = new THREE.Mesh(lidarConeGeo, lidarConeMat);
  lidarCone.position.set(0, hubY - 0.22, -0.75);
  root.add(lidarCone);

  // 6. Twin Carbon Landing Skids grounded cleanly at y = 0
  [-0.52, 0.52].forEach((sideX) => {
    const skidRail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.55, 12), carbonMat);
    skidRail.rotation.x = Math.PI / 2;
    skidRail.position.set(sideX, 0.04, 0);
    skidRail.castShadow = true;
    root.add(skidRail);

    // Front & rear rubberized end caps
    [-0.78, 0.78].forEach((capZ) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), rubberMat);
      cap.position.set(sideX, 0.04, capZ);
      root.add(cap);
    });

    // Angled struts linking chassis to skid rail
    [-0.36, 0.36].forEach((strutZ) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.64, 10), titaniumMat);
      strut.position.set(sideX * 0.85, 0.34, strutZ);
      strut.rotation.z = sideX > 0 ? 0.24 : -0.24;
      root.add(strut);
    });
  });

  // 7. Four Angled Carbon Booms + Brushless Motors + Animated Propellers + Rotor Blur Discs
  const armConfigs = [
    { x: -1.18, z: -1.08, isFront: true, isLeft: true },
    { x: 1.18, z: -1.08, isFront: true, isLeft: false },
    { x: -1.18, z: 1.08, isFront: false, isLeft: true },
    { x: 1.18, z: 1.08, isFront: false, isLeft: false },
  ];

  const rotors: THREE.Group[] = [];
  const blurDiscs: THREE.Mesh[] = [];

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.32,
    metalness: 0.45,
  });

  const bladeTipMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.5,
    roughness: 0.25,
  });

  armConfigs.forEach((cfg) => {
    const start = new THREE.Vector3(cfg.x * 0.36, hubY + 0.03, cfg.z * 0.36);
    const end = new THREE.Vector3(cfg.x, hubY + 0.14, cfg.z);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();

    // Boom tube
    const boomGeo = new THREE.CylinderGeometry(0.042, 0.052, len, 12);
    const boom = new THREE.Mesh(boomGeo, carbonMat);
    boom.position.copy(start).addScaledVector(dir, 0.5);
    boom.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    boom.castShadow = true;
    root.add(boom);

    // Titanium root clamp
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 12), titaniumMat);
    clamp.position.copy(start).addScaledVector(dir, 0.12);
    clamp.quaternion.copy(boom.quaternion);
    root.add(clamp);

    // Brushless motor housing (base + copper stator + titanium bell)
    const motorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.09, 18), carbonMat);
    motorBase.position.set(cfg.x, hubY + 0.15, cfg.z);
    const statorCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 16), copperCoilMat);
    statorCoil.position.set(cfg.x, hubY + 0.21, cfg.z);
    const motorBell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.075, 18), titaniumMat);
    motorBell.position.set(cfg.x, hubY + 0.26, cfg.z);
    root.add(motorBase, statorCoil, motorBell);

    // Aviation Navigation LED under each motor nacelle (Red Port / Green Starboard / Cyan Front)
    const ledMat = cfg.isFront ? (cfg.isLeft ? redLedMat : greenLedMat) : cyanAccentMat;
    const navLed = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), ledMat);
    navLed.position.set(cfg.x, hubY + 0.08, cfg.z);
    root.add(navLed);

    // Spinning Rotor Assembly (spinner + dual aerodynamic blades + cyan wingtips)
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(cfg.x, hubY + 0.32, cfg.z);

    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 12), titaniumMat);
    spinner.position.y = 0.05;
    rotorGroup.add(spinner);

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.016, 0.11), bladeMat);
    blade1.rotation.x = 0.12;
    rotorGroup.add(blade1);

    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.112), bladeTipMat);
    tipL.position.x = -0.68;
    const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.112), bladeTipMat);
    tipR.position.x = 0.68;
    rotorGroup.add(tipL, tipR);

    root.add(rotorGroup);
    rotors.push(rotorGroup);

    // Motion-blur translucent rotor disc (visible when spinning at speed)
    const discGeo = new THREE.RingGeometry(0.14, 0.73, 32);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const blurDisc = new THREE.Mesh(discGeo, discMat);
    blurDisc.position.set(cfg.x, hubY + 0.325, cfg.z);
    root.add(blurDisc);
    blurDiscs.push(blurDisc);
  });

  // 8. Toggleable Fixed-Wing VTOL Hybrid Conversion Kit (Swept Wings + Twin Booms + V-Tail + Pusher Prop)
  const vtolWingGroup = new THREE.Group();
  vtolWingGroup.name = 'FixedWingVTOLKit';
  vtolWingGroup.visible = false;

  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x1b263b,
    roughness: 0.34,
    metalness: 0.42,
  });

  // Left & Right Swept Composite Airfoil Wings
  [-1, 1].forEach((side) => {
    const wingMesh = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.065, 0.68), wingMat);
    wingMesh.position.set(side * 1.48, hubY + 0.12, 0.08);
    wingMesh.rotation.y = side * -0.18;
    wingMesh.rotation.z = side * 0.04;
    wingMesh.castShadow = true;
    vtolWingGroup.add(wingMesh);

    // Leading-edge cyan aerodynamic stripe
    const leadingEdge = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.025, 0.06), cyanAccentMat);
    leadingEdge.position.set(side * 1.46, hubY + 0.145, -0.24);
    leadingEdge.rotation.y = side * -0.18;
    vtolWingGroup.add(leadingEdge);

    // Upturned composite winglet with aviation strobe
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.46), canopyMat);
    winglet.position.set(side * 2.66, hubY + 0.32, 0.28);
    winglet.rotation.z = side * -0.18;
    vtolWingGroup.add(winglet);

    const tipLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      side < 0 ? redLedMat : greenLedMat
    );
    tipLight.position.set(side * 2.71, hubY + 0.5, 0.24);
    vtolWingGroup.add(tipLight);

    // Twin carbon tail-booms extending aft
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 2.35, 10), carbonMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(side * 0.72, hubY + 0.12, 1.38);
    vtolWingGroup.add(tailBoom);

    // Inverted V-tail stabilizer fins
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.42), wingMat);
    vFin.position.set(side * 0.42, hubY + 0.38, 2.48);
    vFin.rotation.z = side * -0.58;
    vtolWingGroup.add(vFin);
  });

  // Streamlined Forward Nose Radome & Rear Pusher Motor Nacelle
  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 16), canopyMat);
  noseCone.rotation.x = -Math.PI / 2;
  noseCone.position.set(0, hubY + 0.08, -1.12);
  vtolWingGroup.add(noseCone);

  const pusherNacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.42, 14), titaniumMat);
  pusherNacelle.rotation.x = Math.PI / 2;
  pusherNacelle.position.set(0, hubY + 0.08, 0.98);
  vtolWingGroup.add(pusherNacelle);

  // Spinning Rear Pusher Propeller
  const pusherProp = new THREE.Group();
  pusherProp.position.set(0, hubY + 0.08, 1.24);
  const pBlade = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.095, 0.022), bladeMat);
  const pHub = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 12), titaniumMat);
  pHub.rotation.x = Math.PI / 2;
  pHub.position.z = 0.06;
  const pTip1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.096, 0.024), bladeTipMat);
  pTip1.position.x = -0.52;
  const pTip2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.096, 0.024), bladeTipMat);
  pTip2.position.x = 0.52;
  pusherProp.add(pBlade, pHub, pTip1, pTip2);
  vtolWingGroup.add(pusherProp);

  root.add(vtolWingGroup);

  return { root, rotors, blurDiscs, gimbal, lidarCone, statusLightMat, vtolWingGroup, pusherProp };
}
