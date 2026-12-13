import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getRangeConfig, TREES } from '../../data/worldEnvironment';
import { DGCA_AIRSPACE_ZONES } from '../../data/indianAerospaceData';
import { useSimulation } from '../../context/SimulationContext';
import { CameraPreset, EnvironmentState, TestRangeId, TimeOfDay, Waypoint } from '../../types/drone';
import { buildProceduralDroneModel, DroneRigHandles } from './buildDroneModel';
import {
  createBuildingFacadeTexture,
  createContactShadowTexture,
  createGroundGridTexture,
  createHelipadTexture,
  createRoadTexture,
} from './proceduralTextures';

const _targetPos = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _dummyColor = new THREE.Color();

interface AtmospherePalette {
  skyHex: number;
  fogHex: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

function getAtmospherePalette(timeOfDay: TimeOfDay, weather: EnvironmentState['weather']): AtmospherePalette {
  const base: Record<TimeOfDay, AtmospherePalette> = {
    Dawn: {
      skyHex: 0x121b2e,
      fogHex: 0x162138,
      keyColor: 0xffcfa0,
      keyIntensity: 2.1,
      hemiSky: 0x60a5fa,
      hemiGround: 0x1e293b,
      hemiIntensity: 0.75,
    },
    Noon: {
      skyHex: 0x162b4a,
      fogHex: 0x1a3052,
      keyColor: 0xfff5e4,
      keyIntensity: 2.45,
      hemiSky: 0x93c5fd,
      hemiGround: 0x1e293b,
      hemiIntensity: 0.92,
    },
    Dusk: {
      skyHex: 0x070c17,
      fogHex: 0x070c17,
      keyColor: 0xffd2a6,
      keyIntensity: 2.0,
      hemiSky: 0x38bdf8,
      hemiGround: 0x0f172a,
      hemiIntensity: 0.7,
    },
    Night: {
      skyHex: 0x040710,
      fogHex: 0x040710,
      keyColor: 0x93c5fd,
      keyIntensity: 1.35,
      hemiSky: 0x1e3a8a,
      hemiGround: 0x020617,
      hemiIntensity: 0.55,
    },
  };

  const p = { ...base[timeOfDay] };
  if (weather === 'Storm') {
    p.skyHex = 0x060b14;
    p.fogHex = 0x0a1120;
    p.keyIntensity *= 0.65;
  } else if (weather === 'Fog') {
    p.fogHex = timeOfDay === 'Night' ? 0x0f1829 : 0x203047;
    p.skyHex = p.fogHex;
  }
  return p;
}

function clearGroupChildren(grp: THREE.Group) {
  while (grp.children.length > 0) {
    const child = grp.children[0];
    grp.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
    });
  }
}

interface DroneDigitalTwinCanvasProps {
  cameraPreset?: CameraPreset;
  heightClass?: string;
  compact?: boolean;
}

export const DroneDigitalTwinCanvas: React.FC<DroneDigitalTwinCanvasProps> = ({
  cameraPreset = 'orbit',
  heightClass = 'h-full',
  compact = false,
}) => {
  const {
    droneRef,
    environmentRef,
    plannedWaypointsRef,
    swarmEnabledRef,
    showCorridorsRef,
    windStreamlinesEnabledRef,
    dgcaAirspaceEnabledRef,
    airframeModeRef,
    wireframeTerrainRef,
  } = useSimulation();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraPresetRef = useRef<CameraPreset>(cameraPreset);
  const userOrbitingRef = useRef<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  cameraPresetRef.current = cameraPreset;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL rendering context is unavailable on this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 260);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context lost. Reloading graphics context...');
    };
    const onContextRestored = () => setWebglError(null);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const initEnv = environmentRef.current;
    const initPal = getAtmospherePalette(initEnv.timeOfDay, initEnv.weather);
    scene.background = new THREE.Color(initPal.skyHex);
    scene.fog = new THREE.FogExp2(initPal.fogHex, 0.004 + initEnv.fogDensity * 0.015);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(compact ? 48 : 52, initW / initH, 0.25, 650);
    camera.position.set(16, 13, 22);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4;
    controls.maxDistance = 180;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 2, 0);

    const onControlsStart = () => {
      userOrbitingRef.current = true;
    };
    const onControlsEnd = () => {
      userOrbitingRef.current = false;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('end', onControlsEnd);

    const hemiLight = new THREE.HemisphereLight(initPal.hemiSky, initPal.hemiGround, initPal.hemiIntensity);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initPal.keyColor, initPal.keyIntensity);
    keyLight.position.set(52, 84, 44);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 260;
    keyLight.shadow.camera.left = -95;
    keyLight.shadow.camera.right = 95;
    keyLight.shadow.camera.top = 95;
    keyLight.shadow.camera.bottom = -95;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-55, 40, -60);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Ground Plane (segmented so Wireframe Mode renders a sharp LIDAR mesh)
    const groundTex = createGroundGridTexture(maxAniso);
    const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.88, metalness: 0.08 });
    const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 520, 56, 56), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Runway / Access Roads
    const roadTex = createRoadTexture(maxAniso);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.82,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mainRoadNS = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 220), roadMat);
    mainRoadNS.rotation.x = -Math.PI / 2;
    mainRoadNS.position.set(-14, 0.03, 0);
    mainRoadNS.receiveShadow = true;
    scene.add(mainRoadNS);

    const crossRoadEW = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 220), roadMat);
    crossRoadEW.rotation.x = -Math.PI / 2;
    crossRoadEW.rotation.z = Math.PI / 2;
    crossRoadEW.position.set(0, 0.035, 16);
    crossRoadEW.receiveShadow = true;
    scene.add(crossRoadEW);

    // Shared Materials for Dynamic Range Rebuilds
    const facadeTex = createBuildingFacadeTexture(maxAniso);
    const bldgMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.52, metalness: 0.28 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.15 });
    const hvacMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.65 });
    const obsRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.36, metalness: 0.7 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.78 });

    const landingZonesGroup = new THREE.Group();
    const buildingsGroup = new THREE.Group();
    const obstaclesGroup = new THREE.Group();
    const dgcaAirspaceGroup = new THREE.Group();
    scene.add(landingZonesGroup, buildingsGroup, obstaclesGroup, dgcaAirspaceGroup);

    const dynamicTextures: THREE.Texture[] = [];

    const rebuildRangeGeometry = (rangeId: TestRangeId) => {
      clearGroupChildren(landingZonesGroup);
      clearGroupChildren(buildingsGroup);
      clearGroupChildren(obstaclesGroup);
      clearGroupChildren(dgcaAirspaceGroup);
      dynamicTextures.forEach((t) => t.dispose());
      dynamicTextures.length = 0;

      const cfg = getRangeConfig(rangeId);

      // Landing Zones
      cfg.landingZones.forEach((lz) => {
        const padTex = createHelipadTexture(lz.code, lz.isPrimary, maxAniso);
        dynamicTextures.push(padTex);
        const padMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.55, metalness: 0.15 });
        const padBase = new THREE.Mesh(new THREE.CylinderGeometry(lz.radius, lz.radius + 0.35, 0.18, 32), padMat);
        padBase.position.set(lz.x, 0.09, lz.z);
        padBase.receiveShadow = true;
        landingZonesGroup.add(padBase);

        const beaconMat = new THREE.MeshStandardMaterial({
          color: lz.isPrimary ? 0x06b6d4 : 0x38bdf8,
          emissive: lz.isPrimary ? 0x06b6d4 : 0x38bdf8,
          emissiveIntensity: 1.5,
        });
        for (let i = 0; i < 4; i++) {
          const ang = (i * Math.PI) / 2 + Math.PI / 4;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.45, 8), beaconMat);
          post.position.set(lz.x + Math.cos(ang) * (lz.radius + 0.5), 0.225, lz.z + Math.sin(ang) * (lz.radius + 0.5));
          landingZonesGroup.add(post);
        }
      });

      // Buildings
      cfg.buildings.forEach((b) => {
        const grp = new THREE.Group();
        grp.position.set(b.x, 0, b.z);

        const mainBody = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), bldgMat);
        mainBody.position.y = b.height / 2;
        mainBody.castShadow = true;
        mainBody.receiveShadow = true;
        grp.add(mainBody);

        const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.width + 0.6, 0.55, b.depth + 0.6), roofMat);
        cornice.position.y = b.height + 0.25;
        grp.add(cornice);

        const penthouse = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.46, 2.2, b.depth * 0.42), roofMat);
        penthouse.position.set(-b.width * 0.14, b.height + 1.35, 0);
        grp.add(penthouse);

        const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.8), hvacMat);
        hvac.position.set(b.width * 0.22, b.height + 0.9, b.depth * 0.16);
        grp.add(hvac);

        if (b.height >= 16) {
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.2, 8), hvacMat);
          spire.position.set(0, b.height + 1.8, 0);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), obsRedMat);
          bulb.position.set(0, b.height + 3.5, 0);
          grp.add(spire, bulb);
        }

        buildingsGroup.add(grp);
      });

      // Obstacles & Geofence NFZs
      cfg.obstacles.forEach((obs) => {
        const grp = new THREE.Group();
        grp.position.set(obs.x, 0, obs.z);

        if (obs.type === 'Restricted Zone') {
          const cyl = new THREE.Mesh(
            new THREE.CylinderGeometry(obs.radius, obs.radius, obs.height, 32, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xf59e0b,
              transparent: true,
              opacity: 0.13,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          cyl.position.y = obs.height / 2;
          const ringBottom = new THREE.Mesh(
            new THREE.RingGeometry(obs.radius - 0.4, obs.radius, 36),
            new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
          );
          ringBottom.rotation.x = -Math.PI / 2;
          ringBottom.position.y = 0.06;
          grp.add(cyl, ringBottom);
        } else if (obs.type === 'Crane Boom') {
          const tower = new THREE.Mesh(new THREE.BoxGeometry(2.2, obs.height, 2.2), steelMat);
          tower.position.y = obs.height / 2;
          const boom = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 1.6), steelMat);
          boom.position.set(4, obs.height - 1.2, 0);
          const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.0), darkSteelMat);
          counter.position.set(-4.2, obs.height - 1.2, 0);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), obsRedMat);
          beacon.position.set(0, obs.height + 0.8, 0);
          grp.add(tower, boom, counter, beacon);
        } else {
          const basePedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 2.4, 6), darkSteelMat);
          basePedestal.position.y = 1.2;
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.3, obs.height - 2.4, 6), steelMat);
          mast.position.y = 2.4 + (obs.height - 2.4) / 2;
          const crossArm = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.45, 0.45), darkSteelMat);
          crossArm.position.y = obs.height * 0.72;
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), obsRedMat);
          beacon.position.y = obs.height + 0.45;
          grp.add(basePedestal, mast, crossArm, beacon);
        }
        obstaclesGroup.add(grp);
      });

      // DGCA Digital Sky & Challakere ATR Airspace Layer (Red / Yellow / Green Zones)
      const dgcaZones = DGCA_AIRSPACE_ZONES[rangeId] ?? [];
      dgcaZones.forEach((zone) => {
        const zGrp = new THREE.Group();
        zGrp.position.set(zone.x, 0, zone.z);

        const zoneHex =
          zone.zoneClass === 'RED' ? 0xef4444 : zone.zoneClass === 'YELLOW' ? 0xf59e0b : 0x10b981;

        if (zone.shape === 'corridor' && zone.width && zone.length) {
          zGrp.rotation.y = ((zone.rotationDeg ?? 0) * Math.PI) / 180;
          const h = Math.min(zone.ceilingM, 42);
          const boxGeo = new THREE.BoxGeometry(zone.width, h, zone.length);
          const boxMesh = new THREE.Mesh(
            boxGeo,
            new THREE.MeshBasicMaterial({
              color: zoneHex,
              transparent: true,
              opacity: 0.08,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          boxMesh.position.y = h / 2;
          const edgeLines = new THREE.LineSegments(
            new THREE.EdgesGeometry(boxGeo),
            new THREE.LineBasicMaterial({ color: zoneHex, transparent: true, opacity: 0.55 })
          );
          edgeLines.position.y = h / 2;
          zGrp.add(boxMesh, edgeLines);
        } else {
          const isGreen = zone.zoneClass === 'GREEN';
          const h = isGreen ? 36 : Math.min(zone.ceilingM, 52);
          if (!isGreen) {
            const wallCyl = new THREE.Mesh(
              new THREE.CylinderGeometry(zone.radius, zone.radius, h, 40, 1, true),
              new THREE.MeshBasicMaterial({
                color: zoneHex,
                transparent: true,
                opacity: zone.zoneClass === 'RED' ? 0.14 : 0.09,
                side: THREE.DoubleSide,
                depthWrite: false,
              })
            );
            wallCyl.position.y = h / 2;
            zGrp.add(wallCyl);
          }

          // Ground perimeter ring
          const groundRing = new THREE.Mesh(
            new THREE.RingGeometry(zone.radius - 0.55, zone.radius, 48),
            new THREE.MeshBasicMaterial({
              color: zoneHex,
              transparent: true,
              opacity: isGreen ? 0.45 : 0.85,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          groundRing.rotation.x = -Math.PI / 2;
          groundRing.position.y = isGreen ? 0.05 : 0.08;
          zGrp.add(groundRing);

          // Upper ceiling ring
          const topRing = new THREE.Mesh(
            new THREE.RingGeometry(zone.radius - 0.35, zone.radius, 48),
            new THREE.MeshBasicMaterial({
              color: zoneHex,
              transparent: true,
              opacity: isGreen ? 0.22 : 0.65,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          topRing.rotation.x = -Math.PI / 2;
          topRing.position.y = h;
          zGrp.add(topRing);

          // Vertical boundary stanchions for Red Zone clarity
          if (zone.zoneClass === 'RED') {
            const ribPts: THREE.Vector3[] = [];
            for (let k = 0; k < 8; k++) {
              const ang = (k / 8) * Math.PI * 2;
              const rx = Math.cos(ang) * zone.radius;
              const rz = Math.sin(ang) * zone.radius;
              ribPts.push(new THREE.Vector3(rx, 0.1, rz), new THREE.Vector3(rx, h, rz));
            }
            const ribGeo = new THREE.BufferGeometry().setFromPoints(ribPts);
            zGrp.add(
              new THREE.LineSegments(
                ribGeo,
                new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.45 })
              )
            );
          }
        }
        dgcaAirspaceGroup.add(zGrp);
      });
    };

    let activeRangeId: TestRangeId | '' = '';
    rebuildRangeGeometry(initEnv.testRange);
    activeRangeId = initEnv.testRange;

    // Instanced Multi-Part Trees
    const treesGroup = new THREE.Group();
    const treeCount = TREES.length;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.9, metalness: 0.02 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopyLowerGeo = new THREE.ConeGeometry(2.3, 5.2, 8);
    const canopyUpperGeo = new THREE.ConeGeometry(1.65, 4.1, 8);
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e4d3b, roughness: 0.85, metalness: 0.04 });
    const canopyLowerInst = new THREE.InstancedMesh(canopyLowerGeo, foliageMat, treeCount);
    const canopyUpperInst = new THREE.InstancedMesh(canopyUpperGeo, foliageMat, treeCount);

    TREES.forEach((t, idx) => {
      _dummyQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), idx * 1.17);
      _dummyScale.set(t.scale, t.scale, t.scale);
      _dummyPos.set(t.x, 1.4 * t.scale, t.z);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      trunkInst.setMatrixAt(idx, _dummyMatrix);

      _dummyPos.set(t.x, 4.4 * t.scale, t.z);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      canopyLowerInst.setMatrixAt(idx, _dummyMatrix);

      _dummyPos.set(t.x, 6.8 * t.scale, t.z);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      canopyUpperInst.setMatrixAt(idx, _dummyMatrix);

      _dummyColor.setRGB(0.12 * t.tint, 0.34 * t.tint, 0.25 * t.tint);
      canopyLowerInst.setColorAt(idx, _dummyColor);
      canopyUpperInst.setColorAt(idx, _dummyColor);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyLowerInst.instanceMatrix.needsUpdate = true;
    canopyUpperInst.instanceMatrix.needsUpdate = true;
    if (canopyLowerInst.instanceColor) canopyLowerInst.instanceColor.needsUpdate = true;
    if (canopyUpperInst.instanceColor) canopyUpperInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyLowerInst.computeBoundingSphere();
    canopyUpperInst.computeBoundingSphere();
    treesGroup.add(trunkInst, canopyLowerInst, canopyUpperInst);
    scene.add(treesGroup);

    // Rain Particles
    const rainCount = 900;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 160;
      rainPositions[i * 3 + 1] = Math.random() * 70;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.35, transparent: true, opacity: 0, depthWrite: false });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    scene.add(rainPoints);

    // Wind Vectors
    const windGroup = new THREE.Group();
    const windArrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
    for (let i = 0; i < 6; i++) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.5, 6), windArrowMat);
      shaft.rotation.x = Math.PI / 2;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 8), windArrowMat);
      head.rotation.x = -Math.PI / 2;
      head.position.z = -2.6;
      const arrow = new THREE.Group();
      arrow.add(shaft, head);
      arrow.position.set(((i % 3) - 1) * 26, 20 + Math.floor(i / 3) * 12, (Math.floor(i / 3) - 0.5) * 32);
      windGroup.add(arrow);
    }
    scene.add(windGroup);

    // 3D Wind-Field & Urban Building Wake Particle Streamlines (Zero-GC LineSegments)
    const windStreakCount = 220;
    const windStreakState = new Float32Array(windStreakCount * 4); // x, y, z, phase
    const windStreakPos = new Float32Array(windStreakCount * 2 * 3);
    const windStreakCol = new Float32Array(windStreakCount * 2 * 3);
    for (let i = 0; i < windStreakCount; i++) {
      windStreakState[i * 4] = (Math.random() - 0.5) * 140;
      windStreakState[i * 4 + 1] = 2.5 + Math.random() * 44;
      windStreakState[i * 4 + 2] = (Math.random() - 0.5) * 140;
      windStreakState[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
    const windStreamGeo = new THREE.BufferGeometry();
    windStreamGeo.setAttribute('position', new THREE.BufferAttribute(windStreakPos, 3));
    windStreamGeo.setAttribute('color', new THREE.BufferAttribute(windStreakCol, 3));
    const windStreamMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const windStreamLines = new THREE.LineSegments(windStreamGeo, windStreamMat);
    windStreamLines.frustumCulled = false;
    scene.add(windStreamLines);

    // 3D Rotor Downwash & Helical Wake Turbulence Vortex Streamlines
    const wakeStreakCount = 96;
    const wakeStreakState = new Float32Array(wakeStreakCount * 4); // rotorIdx, age (0..1), angle, radiusJitter
    const wakeStreakPos = new Float32Array(wakeStreakCount * 2 * 3);
    const wakeStreakCol = new Float32Array(wakeStreakCount * 2 * 3);
    for (let i = 0; i < wakeStreakCount; i++) {
      wakeStreakState[i * 4] = i % 4;
      wakeStreakState[i * 4 + 1] = Math.random();
      wakeStreakState[i * 4 + 2] = (i / wakeStreakCount) * Math.PI * 2 * 4;
      wakeStreakState[i * 4 + 3] = 0.55 + Math.random() * 0.55;
    }
    const wakeStreamGeo = new THREE.BufferGeometry();
    wakeStreamGeo.setAttribute('position', new THREE.BufferAttribute(wakeStreakPos, 3));
    wakeStreamGeo.setAttribute('color', new THREE.BufferAttribute(wakeStreakCol, 3));
    const wakeStreamMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const wakeStreamLines = new THREE.LineSegments(wakeStreamGeo, wakeStreamMat);
    wakeStreamLines.frustumCulled = false;
    scene.add(wakeStreamLines);

    // Lead UAV Model + Safety Avoidance Corridor Ring
    const droneRig = buildProceduralDroneModel(isSoftwareGl);
    scene.add(droneRig.root);

    const corridorRingGeo = new THREE.RingGeometry(3.4, 3.65, 36);
    corridorRingGeo.rotateX(-Math.PI / 2);
    const leadCorridorMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const leadCorridorRing = new THREE.Mesh(corridorRingGeo, leadCorridorMat);
    leadCorridorRing.position.y = 0.65;
    droneRig.root.add(leadCorridorRing);

    // 2 Tactical Swarm Wingman UAVs + Inter-UAV Link Lines + Avoidance Corridors
    const wingmanRigs: DroneRigHandles[] = [
      buildProceduralDroneModel(isSoftwareGl),
      buildProceduralDroneModel(isSoftwareGl),
    ];
    const wingmanCorridors: THREE.Mesh[] = [];
    const wingmanLinkLines: THREE.Line[] = [];

    wingmanRigs.forEach((rig) => {
      rig.root.scale.setScalar(0.86);
      rig.lidarCone.visible = false;
      const ring = new THREE.Mesh(
        corridorRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.position.y = 0.65;
      rig.root.add(ring);
      wingmanCorridors.push(ring);
      scene.add(rig.root);

      const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const linkLine = new THREE.Line(
        linkGeo,
        new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.45 })
      );
      linkLine.frustumCulled = false;
      scene.add(linkLine);
      wingmanLinkLines.push(linkLine);
    });

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.05;
    scene.add(contactShadow);

    // Planned Waypoints 3D Trajectory
    const waypointGroup = new THREE.Group();
    scene.add(waypointGroup);
    let lastWaypointSignature = '';

    const rebuildWaypointsVisual = (wps: Waypoint[]) => {
      clearGroupChildren(waypointGroup);
      if (wps.length === 0) return;

      const pts = [new THREE.Vector3(0, 0.4, 0), ...wps.map((w) => new THREE.Vector3(w.x, w.altitudeM, w.z))];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.78 });
      waypointGroup.add(new THREE.Line(lineGeo, lineMat));

      const nodeGeo = new THREE.OctahedronGeometry(0.85, 0);
      const nodeMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      });
      const poleMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24 });

      wps.forEach((wp) => {
        const marker = new THREE.Mesh(nodeGeo, nodeMat);
        marker.position.set(wp.x, wp.altitudeM, wp.z);
        waypointGroup.add(marker);

        const stemGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(wp.x, 0.1, wp.z),
          new THREE.Vector3(wp.x, wp.altitudeM, wp.z),
        ]);
        waypointGroup.add(new THREE.Line(stemGeo, poleMat));
      });
    };

    // Real-time Flown Trail
    const maxTrailPts = 200;
    const trailPositions = new Float32Array(maxTrailPts * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setDrawRange(0, 0);
    const trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    trailLine.frustumCulled = false;
    scene.add(trailLine);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 180);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let lastEnvSignature = '';

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const dState = droneRef.current;
      const env = environmentRef.current;
      const wps = plannedWaypointsRef.current;
      const swarmOn = swarmEnabledRef.current;
      const corridorsOn = showCorridorsRef.current;
      const streamlinesOn = windStreamlinesEnabledRef.current;
      const dgcaOn = dgcaAirspaceEnabledRef.current;
      const isVtol = airframeModeRef.current === 'FIXED_WING_VTOL';
      const isWireframe = wireframeTerrainRef.current;

      // Toggle Wireframe vs Shaded Terrain & Buildings
      if (groundMat.wireframe !== isWireframe) {
        groundMat.wireframe = isWireframe;
        groundMat.emissive.setHex(isWireframe ? 0x0c4a6e : 0x000000);
        groundMat.emissiveIntensity = isWireframe ? 0.65 : 0;
        bldgMat.wireframe = isWireframe;
        roofMat.wireframe = isWireframe;
      }

      // Toggle Quad-X vs Fixed-Wing VTOL 3D Airframe
      droneRig.vtolWingGroup.visible = isVtol;
      if (isVtol && dState.armed) {
        const pusherSpeed = 14 + dState.sixDof.airspeedMs * 2.2;
        droneRig.pusherProp.rotation.z += pusherSpeed * dt;
      }

      // Rebuild Range Geometry if Test Range Preset switched
      if (env.testRange !== activeRangeId) {
        activeRangeId = env.testRange;
        rebuildRangeGeometry(env.testRange);
      }

      // Lead UAV Transform
      _targetPos.set(dState.position.x, dState.position.y, dState.position.z);
      droneRig.root.position.x = THREE.MathUtils.damp(droneRig.root.position.x, _targetPos.x, 12, dt);
      droneRig.root.position.y = THREE.MathUtils.damp(droneRig.root.position.y, _targetPos.y, 12, dt);
      droneRig.root.position.z = THREE.MathUtils.damp(droneRig.root.position.z, _targetPos.z, 12, dt);

      if (dState.armed && dState.position.y > 0.3) {
        droneRig.root.position.y += Math.sin(now * 0.0045) * 0.03;
      }

      const yawRad = -(dState.yawDeg * Math.PI) / 180;
      const pitchRad = (dState.pitchDeg * Math.PI) / 180;
      const rollRad = -(dState.rollDeg * Math.PI) / 180;

      droneRig.root.rotation.order = 'YXZ';
      droneRig.root.rotation.y = yawRad;
      droneRig.root.rotation.x = THREE.MathUtils.damp(droneRig.root.rotation.x, pitchRad, 10, dt);
      droneRig.root.rotation.z = THREE.MathUtils.damp(droneRig.root.rotation.z, rollRad, 10, dt);

      droneRig.gimbal.rotation.x = -droneRig.root.rotation.x * 0.85;
      droneRig.gimbal.rotation.z = -droneRig.root.rotation.z * 0.85;
      droneRig.lidarCone.visible = dState.armed && dState.position.y > 0.5;
      if (droneRig.lidarCone.material instanceof THREE.MeshBasicMaterial) {
        droneRig.lidarCone.material.opacity = dState.mode === 'TERRAIN_FOLLOW' ? 0.32 : 0.16;
        droneRig.lidarCone.material.color.setHex(
          dState.mode === 'FDIR_RECOVERY' ? 0xf59e0b : 0x38bdf8
        );
      }
      leadCorridorRing.visible = corridorsOn;

      if (dState.mode === 'EMERGENCY_STOP') {
        droneRig.statusLightMat.color.setHex(0xef4444);
        droneRig.statusLightMat.emissive.setHex(0xef4444);
      } else if (dState.mode === 'FDIR_RECOVERY' || dState.ekf.fdirStatus !== 'NOMINAL') {
        droneRig.statusLightMat.color.setHex(0xf59e0b);
        droneRig.statusLightMat.emissive.setHex(0xf59e0b);
      } else if (dState.mode === 'AUTONOMOUS' || dState.mode === 'TERRAIN_FOLLOW' || dState.mode === 'RTL') {
        droneRig.statusLightMat.color.setHex(0x38bdf8);
        droneRig.statusLightMat.emissive.setHex(0x38bdf8);
      } else if (dState.armed) {
        droneRig.statusLightMat.color.setHex(0x10b981);
        droneRig.statusLightMat.emissive.setHex(0x10b981);
      } else {
        droneRig.statusLightMat.color.setHex(0xf59e0b);
        droneRig.statusLightMat.emissive.setHex(0xf59e0b);
      }

      droneRig.rotors.forEach((rotor, idx) => {
        const motor = dState.motors[idx];
        const rpm = motor?.rpm ?? 0;
        const pwmNorm = motor ? Math.max(0, (motor.pwmUs - 1000) / 1000) : 0;
        const spinDir = idx === 0 || idx === 3 ? 1 : -1;
        rotor.rotation.y += spinDir * (((rpm / 60) * 0.085 + pwmNorm * 8.5) * Math.PI) * dt;
        const discMat = droneRig.blurDiscs[idx].material as THREE.MeshBasicMaterial;
        discMat.opacity = rpm > 600 ? Math.min(0.32, (rpm / 8500) * 0.3) : 0;
        if (motor && motor.efficiencyPct < 75) {
          discMat.color.setHex(0xef4444);
        } else if (motor && motor.allocatorBoostPct > 4) {
          discMat.color.setHex(0xf59e0b);
        } else {
          discMat.color.setHex(0x38bdf8);
        }
      });

      // Multi-UAV Swarm Wingmen Update
      wingmanRigs.forEach((rig, idx) => {
        const agent = dState.swarmAgents[idx];
        rig.root.visible = swarmOn && Boolean(agent);
        rig.vtolWingGroup.visible = isVtol;
        wingmanLinkLines[idx].visible = swarmOn && corridorsOn && Boolean(agent);
        if (!swarmOn || !agent) return;

        rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, agent.position.x, 9, dt);
        rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, agent.position.y, 9, dt);
        rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, agent.position.z, 9, dt);
        rig.root.rotation.order = 'YXZ';
        rig.root.rotation.y = -(agent.yawDeg * Math.PI) / 180;
        rig.root.rotation.x = (agent.pitchDeg * Math.PI) / 180;
        rig.root.rotation.z = -(agent.rollDeg * Math.PI) / 180;

        wingmanCorridors[idx].visible = corridorsOn;
        (wingmanCorridors[idx].material as THREE.MeshBasicMaterial).color.setHex(
          agent.corridorStatus === 'Deconflicting' ? 0xf59e0b : 0x38bdf8
        );

        const wingRpm = dState.armed ? 5400 : 0;
        if (isVtol && dState.armed) {
          rig.pusherProp.rotation.z += 22 * dt;
        }
        rig.rotors.forEach((rotor, rIdx) => {
          const spinDir = rIdx === 0 || rIdx === 3 ? 1 : -1;
          rotor.rotation.y += spinDir * ((wingRpm / 60) * Math.PI * 2 * 0.085) * dt;
          (rig.blurDiscs[rIdx].material as THREE.MeshBasicMaterial).opacity = dState.armed ? 0.22 : 0;
        });

        // Update tactical link line connecting Lead UAV <-> Wingman
        const linePos = wingmanLinkLines[idx].geometry.getAttribute('position') as THREE.BufferAttribute;
        linePos.setXYZ(0, droneRig.root.position.x, droneRig.root.position.y + 0.7, droneRig.root.position.z);
        linePos.setXYZ(1, rig.root.position.x, rig.root.position.y + 0.7, rig.root.position.z);
        linePos.needsUpdate = true;
      });

      // Contact Shadow
      contactShadow.position.x = droneRig.root.position.x;
      contactShadow.position.z = droneRig.root.position.z;
      const altFactor = Math.max(0.18, 1 - droneRig.root.position.y / 38);
      const shadowScale = 1 + droneRig.root.position.y * 0.07;
      contactShadow.scale.set(shadowScale, shadowScale, 1);
      (contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.65 * altFactor;

      // Environment visibility & atmosphere
      buildingsGroup.visible = env.showBuildings;
      treesGroup.visible = env.showTrees;
      obstaclesGroup.visible = env.showObstacles;
      landingZonesGroup.visible = env.showLandingZones;
      dgcaAirspaceGroup.visible = dgcaOn;
      windGroup.visible = env.showWindVectors && env.windSpeedMs > 0.5;
      windStreamLines.visible = streamlinesOn;
      wakeStreamLines.visible = streamlinesOn && dState.armed && dState.position.y > 0.35;

      const envSig = `${env.timeOfDay}-${env.weather}-${env.fogDensity.toFixed(2)}`;
      if (envSig !== lastEnvSignature) {
        lastEnvSignature = envSig;
        const pal = getAtmospherePalette(env.timeOfDay, env.weather);
        (scene.background as THREE.Color).setHex(pal.skyHex);
        (scene.fog as THREE.FogExp2).color.setHex(pal.fogHex);
        (scene.fog as THREE.FogExp2).density = 0.003 + env.fogDensity * 0.015;
        keyLight.color.setHex(pal.keyColor);
        keyLight.intensity = pal.keyIntensity;
        hemiLight.color.setHex(pal.hemiSky);
        hemiLight.groundColor.setHex(pal.hemiGround);
        hemiLight.intensity = pal.hemiIntensity;
      }

      if (windGroup.visible) {
        const windRot = -((env.windDirectionDeg + 180) * Math.PI) / 180;
        windGroup.children.forEach((arrow, idx) => {
          arrow.rotation.y = windRot;
          const speed = Math.max(2, env.windSpeedMs) * dt * 0.55;
          arrow.position.x += Math.sin(-windRot) * speed;
          arrow.position.z -= Math.cos(-windRot) * speed;
          if (Math.hypot(arrow.position.x, arrow.position.z) > 62) {
            arrow.position.set(((idx % 3) - 1) * 20, 18 + Math.floor(idx / 3) * 10, (Math.floor(idx / 3) - 0.5) * 20);
          }
        });
      }

      // Animate 3D Wind-Field Streamlines with Urban Building Potential-Flow Deflection
      if (windStreamLines.visible) {
        const rangeBuildings = getRangeConfig(env.testRange).buildings;
        const windRad = ((env.windDirectionDeg + 180) * Math.PI) / 180;
        const effectiveWind = Math.max(3.0, env.windSpeedMs);
        const dirX = Math.sin(windRad);
        const dirZ = -Math.cos(windRad);
        const streakLen = Math.min(7.5, 2.2 + effectiveWind * 0.25);
        const posAttr = windStreamGeo.getAttribute('position') as THREE.BufferAttribute;
        const colAttr = windStreamGeo.getAttribute('color') as THREE.BufferAttribute;
        const pArr = posAttr.array as Float32Array;
        const cArr = colAttr.array as Float32Array;

        for (let i = 0; i < windStreakCount; i++) {
          const base = i * 4;
          let sx = windStreakState[base];
          let sy = windStreakState[base + 1];
          let sz = windStreakState[base + 2];
          const phase = windStreakState[base + 3];

          let vx = dirX * effectiveWind * 1.15;
          let vy = Math.sin(now * 0.0018 + phase) * 0.45;
          let vz = dirZ * effectiveWind * 1.15;
          let turb = Math.min(1, Math.max(0, (effectiveWind - 8) / 12));

          // Deflect streamlines smoothly around urban buildings & roof wakes
          for (let bIdx = 0; bIdx < rangeBuildings.length; bIdx++) {
            const b = rangeBuildings[bIdx];
            const dx = sx - b.x;
            const dz = sz - b.z;
            const bRad = Math.max(b.width, b.depth) * 0.65 + 4.5;
            const distSq = dx * dx + dz * dz;
            if (distSq < bRad * bRad && sy < b.height + 7) {
              const dist = Math.sqrt(distSq) || 0.5;
              const push = (1 - dist / bRad) * effectiveWind * 1.4;
              vx += (dx / dist) * push;
              vz += (dz / dist) * push;
              vy += push * 0.52;
              turb = Math.min(1, turb + (1 - dist / bRad) * 0.85);
            }
          }

          sx += vx * dt;
          sy = Math.max(1.8, Math.min(48, sy + vy * dt));
          sz += vz * dt;

          if (Math.abs(sx) > 74 || Math.abs(sz) > 74) {
            sx = (Math.random() - 0.5) * 136 - dirX * 18;
            sy = 2.5 + Math.random() * 42;
            sz = (Math.random() - 0.5) * 136 - dirZ * 18;
          }

          windStreakState[base] = sx;
          windStreakState[base + 1] = sy;
          windStreakState[base + 2] = sz;

          const vNorm = Math.hypot(vx, vy, vz) || 1;
          const tailX = sx - (vx / vNorm) * streakLen;
          const tailY = sy - (vy / vNorm) * streakLen;
          const tailZ = sz - (vz / vNorm) * streakLen;

          const idx6 = i * 6;
          pArr[idx6] = tailX;
          pArr[idx6 + 1] = tailY;
          pArr[idx6 + 2] = tailZ;
          pArr[idx6 + 3] = sx;
          pArr[idx6 + 4] = sy;
          pArr[idx6 + 5] = sz;

          // Laminar cyan (#38BDF8) -> turbulent amber (#F59E0B)
          const rHead = 0.22 + turb * 0.74;
          const gHead = 0.74 - turb * 0.12;
          const bHead = 0.97 - turb * 0.9;
          cArr[idx6] = rHead * 0.25;
          cArr[idx6 + 1] = gHead * 0.25;
          cArr[idx6 + 2] = bHead * 0.3;
          cArr[idx6 + 3] = rHead;
          cArr[idx6 + 4] = gHead;
          cArr[idx6 + 5] = bHead;
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }

      // Animate Helical Rotor Downwash Wake Turbulence Beneath Armed UAV
      if (wakeStreamLines.visible) {
        const dp = droneRig.root.position;
        const posAttr = wakeStreamGeo.getAttribute('position') as THREE.BufferAttribute;
        const colAttr = wakeStreamGeo.getAttribute('color') as THREE.BufferAttribute;
        const pArr = posAttr.array as Float32Array;
        const cArr = colAttr.array as Float32Array;
        const yawRad = -(dState.yawDeg * Math.PI) / 180;
        const cosY = Math.cos(yawRad);
        const sinY = Math.sin(yawRad);
        const rotorOffs = [
          [-0.95, -0.95],
          [0.95, -0.95],
          [-0.95, 0.95],
          [0.95, 0.95],
        ];
        const maxDrop = Math.min(11.5, Math.max(2.2, dp.y - 0.15));

        for (let i = 0; i < wakeStreakCount; i++) {
          const base = i * 4;
          const rIdx = Math.round(wakeStreakState[base]) % 4;
          let age = wakeStreakState[base + 1] + dt * 1.15;
          if (age > 1) age -= 1;
          wakeStreakState[base + 1] = age;

          const baseAngle = wakeStreakState[base + 2];
          const radJit = wakeStreakState[base + 3];
          const spinDir = rIdx === 0 || rIdx === 3 ? 1 : -1;
          const swirlAngle = baseAngle + age * Math.PI * 3.2 * spinDir;
          const prevAge = Math.max(0, age - 0.085);
          const prevAngle = baseAngle + prevAge * Math.PI * 3.2 * spinDir;

          // Rotor center in world coordinates
          const lx = rotorOffs[rIdx][0];
          const lz = rotorOffs[rIdx][1];
          const rx = dp.x + lx * cosY - lz * sinY;
          const rz = dp.z + lx * sinY + lz * cosY;

          // Helical expansion + ground-effect radial flare near ground
          const rCurr = 0.25 + age * (1.25 + (dp.y < 6 ? 1.4 : 0.35)) * radJit;
          const rPrev = 0.25 + prevAge * (1.25 + (dp.y < 6 ? 1.4 : 0.35)) * radJit;

          const x1 = rx + Math.cos(prevAngle) * rPrev;
          const y1 = Math.max(0.18, dp.y - prevAge * maxDrop);
          const z1 = rz + Math.sin(prevAngle) * rPrev;

          const x2 = rx + Math.cos(swirlAngle) * rCurr;
          const y2 = Math.max(0.16, dp.y - age * maxDrop);
          const z2 = rz + Math.sin(swirlAngle) * rCurr;

          const idx6 = i * 6;
          pArr[idx6] = x1;
          pArr[idx6 + 1] = y1;
          pArr[idx6 + 2] = z1;
          pArr[idx6 + 3] = x2;
          pArr[idx6 + 4] = y2;
          pArr[idx6 + 5] = z2;

          const fade = 1 - age * 0.72;
          cArr[idx6] = 0.22 * fade;
          cArr[idx6 + 1] = 0.85 * fade;
          cArr[idx6 + 2] = 0.98 * fade;
          cArr[idx6 + 3] = 0.96 * fade;
          cArr[idx6 + 4] = 0.62 * fade;
          cArr[idx6 + 5] = 0.12 * fade;
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }

      rainMat.opacity = env.rainIntensity * 0.58;
      if (env.rainIntensity > 0.02) {
        const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const dropSpeed = (28 + env.rainIntensity * 22) * dt;
        const windRad = ((env.windDirectionDeg + 180) * Math.PI) / 180;
        const driftX = Math.sin(windRad) * env.windSpeedMs * dt * 0.45;
        const driftZ = -Math.cos(windRad) * env.windSpeedMs * dt * 0.45;
        for (let i = 0; i < rainCount; i++) {
          arr[i * 3] += driftX;
          arr[i * 3 + 1] -= dropSpeed;
          arr[i * 3 + 2] += driftZ;
          if (arr[i * 3 + 1] < 0) {
            arr[i * 3] = droneRig.root.position.x + (Math.random() - 0.5) * 140;
            arr[i * 3 + 1] = 65;
            arr[i * 3 + 2] = droneRig.root.position.z + (Math.random() - 0.5) * 140;
          }
        }
        posAttr.needsUpdate = true;
      }

      // Sync 3D A*/RRT* Waypoints
      const wpSig = wps.map((w) => `${w.x},${w.altitudeM},${w.z}`).join('|');
      if (wpSig !== lastWaypointSignature) {
        lastWaypointSignature = wpSig;
        rebuildWaypointsVisual(wps);
      }

      // Update live flown trail
      const trailPts = dState.trail;
      const count = Math.min(maxTrailPts, trailPts.length);
      for (let i = 0; i < count; i++) {
        trailPositions[i * 3] = trailPts[i].x;
        trailPositions[i * 3 + 1] = trailPts[i].y;
        trailPositions[i * 3 + 2] = trailPts[i].z;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.setDrawRange(0, count);

      // Camera Choreography
      const preset = cameraPresetRef.current;
      const dp = droneRig.root.position;
      if (preset === 'chase') {
        const headingRad = (dState.yawDeg * Math.PI) / 180;
        _desiredCamPos.set(dp.x - Math.sin(headingRad) * 14, dp.y + 6.5, dp.z + Math.cos(headingRad) * 14);
        _desiredLookAt.set(dp.x, dp.y + 0.6, dp.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 4.5, dt);
        controls.target.lerp(_desiredLookAt, Math.min(1, dt * 6));
      } else if (preset === 'top') {
        _desiredCamPos.set(dp.x, Math.max(54, dp.y + 46), dp.z + 0.1);
        _desiredLookAt.set(dp.x, dp.y, dp.z);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 5, dt);
        controls.target.lerp(_desiredLookAt, Math.min(1, dt * 6));
      } else if (preset === 'fpv') {
        const headingRad = (dState.yawDeg * Math.PI) / 180;
        _desiredCamPos.set(dp.x + Math.sin(headingRad) * 0.9, dp.y + 0.35, dp.z - Math.cos(headingRad) * 0.9);
        _desiredLookAt.set(dp.x + Math.sin(headingRad) * 28, dp.y - 2.5, dp.z - Math.cos(headingRad) * 28);
        camera.position.copy(_desiredCamPos);
        controls.target.copy(_desiredLookAt);
      } else if (!userOrbitingRef.current) {
        _desiredLookAt.set(dp.x, dp.y + 0.8, dp.z);
        controls.target.lerp(_desiredLookAt, Math.min(1, dt * 4));
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      dynamicTextures.forEach((t) => t.dispose());
      envRT.dispose();
      groundTex.dispose();
      roadTex.dispose();
      facadeTex.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      windStreamGeo.dispose();
      windStreamMat.dispose();
      wakeStreamGeo.dispose();
      wakeStreamMat.dispose();
      clearGroupChildren(dgcaAirspaceGroup);
      trailGeo.dispose();
      renderer.dispose();
    };
  }, [
    compact,
    dgcaAirspaceEnabledRef,
    droneRef,
    environmentRef,
    plannedWaypointsRef,
    showCorridorsRef,
    swarmEnabledRef,
    windStreamlinesEnabledRef,
  ]);

  return (
    <div className={`relative w-full ${heightClass} overflow-hidden bg-[#05080f]`}>
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#05080f] text-slate-300">
          <p className="text-sm font-medium text-cyan-400">3D Viewport Notice</p>
          <p className="mt-1 text-xs text-slate-400 max-w-sm">{webglError}</p>
        </div>
      )}
    </div>
  );
};
