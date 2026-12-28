import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createBuildingGroup,
  createCloudGroup,
  createEquipmentModel,
  createFloodMarker,
  createStreetLamp,
  createTreeGroup,
  createVehicle,
  EquipmentInstanceRef,
  VehicleRef,
} from './models';
import { CityTextures, createCityTextures } from './textures';
import {
  EQUIPMENT_CATALOG,
  EquipmentType,
  FLOOD_ZONES,
  GRID_SIZE,
  TILE_SIZE,
  TileState,
  ToolType,
  ViewCompareMode,
} from './types';
import { canPlaceEquipment } from './simulation';

export interface EngineCallbacks {
  onTileClick: (col: number, row: number) => void;
  onZoneClick: (zoneId: 'A' | 'B' | 'C') => void;
  onHoverTile: (col: number, row: number, valid: boolean) => void;
  onTick: (dt: number) => void;
}

const CITY_HALF = (GRID_SIZE * TILE_SIZE) / 2;

// Pre-allocated math helpers for zero GC inside render loop
const _tmpVec = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _stormSky = new THREE.Color(0x475569);
const _sunnySky = new THREE.Color(0x7dd3fc);
const _stormFog = new THREE.Color(0x526071);
const _sunnyFog = new THREE.Color(0xbce3f8);
const _stormSun = new THREE.Color(0xcbd5e1);
const _sunnySun = new THREE.Color(0xfff4d6);

export function tileToWorld(col: number, row: number): { x: number; z: number } {
  return {
    x: col * TILE_SIZE - CITY_HALF + TILE_SIZE / 2,
    z: row * TILE_SIZE - CITY_HALF + TILE_SIZE / 2,
  };
}

export class FloodCityEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: CityTextures;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // Scene layers
  private tileMeshes: THREE.Mesh[][] = [];
  private roadMaterials: THREE.MeshStandardMaterial[] = [];
  private floodWaterMesh!: THREE.Mesh;
  private floodWaterMat!: THREE.MeshStandardMaterial;
  private canalWaterMesh!: THREE.Mesh;
  private equipmentMap = new Map<string, EquipmentInstanceRef>();
  private equipmentGroup = new THREE.Group();
  private markerMap = new Map<'A' | 'B' | 'C', THREE.Group>();
  private hintRingGroup = new THREE.Group();
  private vehicles: VehicleRef[] = [];
  private clouds: THREE.Group[] = [];
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private ghostMesh!: THREE.Mesh;
  private ghostMat!: THREE.MeshStandardMaterial;

  // Raycasting & Input
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private keys = new Set<string>();
  private pointerDown = false;
  private pointerDragged = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private startPointerX = 0;
  private startPointerY = 0;
  private lastRaycastMs = 0;
  private pinchDist = 0;

  // Camera orbit rig
  private targetPos = new THREE.Vector3(0, 0, 0);
  private desiredTarget = new THREE.Vector3(0, 0, 0);
  private camYaw = Math.PI * 0.24;
  private desiredYaw = Math.PI * 0.24;
  private camPitch = 0.72;
  private desiredPitch = 0.72;
  private camDist = 56;
  private desiredDist = 56;
  private autoShowcaseOrbit = true;

  // Dynamic visual state synced from React/simulation
  private gridState: TileState[][] = [];
  private waterLevel = 55;
  private rainfall = 68;
  private stormClear = 0; // 0 storm -> 1 sunny
  private xrayMode = false;
  private xrayBlend = 0;
  private compareMode: ViewCompareMode = 'live';
  private activeTool: ToolType = 'inspect';
  private currentMission: 1 | 2 | 3 | 4 = 1;
  private solvedZones = new Set<'A' | 'B' | 'C'>();
  private simTime = 0;
  private lastFrameMs = 0;
  private hoveredTile: { col: number; row: number } | null = null;

  constructor(container: HTMLElement, grid: TileState[][], callbacks: EngineCallbacks) {
    this.container = container;
    this.gridState = grid;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    // WebGL context safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = _stormSky.clone();
    this.scene.fog = new THREE.FogExp2(_stormFog.getHex(), 0.0085);

    // Mandatory studio environment map for realistic PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.5,
      320
    );

    // 3-point warm/cool outdoor rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x334155, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(_stormSun, 1.85);
    this.sunLight.position.set(34, 48, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    this.rimLight.position.set(-32, 22, -28);
    this.scene.add(this.rimLight);

    this.textures = createCityTextures(this.renderer.capabilities.getMaxAnisotropy());

    this.buildEnvironment();
    this.buildCityGrid();
    this.buildVehicles();
    this.buildStormCloudsAndRain();
    this.buildMarkersAndGhost();

    this.scene.add(this.equipmentGroup);
    this.scene.add(this.hintRingGroup);
    this.syncEquipmentMeshes(grid);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.updateCameraTransform(1);
    this.bindEvents();

    this.lastFrameMs = performance.now();
    this.loop();
  }

  private buildEnvironment(): void {
    // Extended rolling countryside terrain so city sits naturally in a world (never floating in void)
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.grass,
      color: 0x3f7d4a,
      roughness: 0.92,
      metalness: 0.02,
    });
    const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), groundMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.45;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);

    // Underground soil cross-section cutaway block beneath city
    const soilMat = new THREE.MeshStandardMaterial({
      color: 0x453224,
      roughness: 0.95,
      metalness: 0,
    });
    const baseBlock = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE + 1.4, 2.2, GRID_SIZE * TILE_SIZE + 1.4),
      soilMat
    );
    baseBlock.position.y = -1.45;
    this.scene.add(baseBlock);

    // East River / Discharge Canal
    const canalBed = new THREE.Mesh(
      new THREE.BoxGeometry(11, 1.5, 160),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })
    );
    canalBed.position.set(CITY_HALF + 6.2, -1.1, 0);
    this.scene.add(canalBed);

    // Canal embankments (concrete slope walls)
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.concrete,
      color: 0x94a3b8,
      roughness: 0.85,
    });
    const wallWest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 160), wallMat);
    wallWest.position.set(CITY_HALF + 0.55, -0.35, 0);
    this.scene.add(wallWest);

    const wallEast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 160), wallMat);
    wallEast.position.set(CITY_HALF + 11.7, -0.35, 0);
    this.scene.add(wallEast);

    const canalMat = new THREE.MeshStandardMaterial({
      map: this.textures.waterRipple,
      color: 0x0369a1,
      roughness: 0.14,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9,
    });
    this.canalWaterMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 160), canalMat);
    this.canalWaterMesh.rotation.x = -Math.PI / 2;
    this.canalWaterMesh.position.set(CITY_HALF + 6.1, -0.18, 0);
    this.scene.add(this.canalWaterMesh);

    // Distant perimeter tree groves & soft hills for horizon framing
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x356b43, roughness: 0.95 });
    const hillPositions = [
      [-48, -42, 22, 9],
      [-10, -56, 28, 12],
      [35, -52, 24, 10],
      [-55, 8, 20, 8],
      [-46, 48, 24, 9],
      [48, -6, 22, 7],
      [45, 42, 26, 9],
    ];
    for (const [x, z, r, h] of hillPositions) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
      hill.position.set(x, h / 2 - 1.5, z);
      hill.scale.set(1.3, 1, 1.0);
      this.scene.add(hill);
    }

    // Perimeter trees around city edge
    for (let i = 0; i < 18; i++) {
      const tree = createTreeGroup(i);
      const side = i % 3;
      if (side === 0) {
        tree.position.set(-CITY_HALF - 4 - (i % 4) * 3, -0.38, -22 + (i / 18) * 44);
      } else if (side === 1) {
        tree.position.set(-18 + (i % 8) * 5.2, -0.38, -CITY_HALF - 4 - (i % 2) * 3);
      } else {
        tree.position.set(-18 + (i % 8) * 5.2, -0.38, CITY_HALF + 4 + (i % 2) * 3);
      }
      this.scene.add(tree);
    }

    // Dynamic Floodwater Plane covering road network
    this.floodWaterMat = new THREE.MeshStandardMaterial({
      map: this.textures.waterRipple,
      color: 0x0284c7,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.floodWaterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_SIZE * TILE_SIZE, GRID_SIZE * TILE_SIZE),
      this.floodWaterMat
    );
    this.floodWaterMesh.rotation.x = -Math.PI / 2;
    this.floodWaterMesh.position.y = 0.28;
    this.floodWaterMesh.renderOrder = 5;
    this.scene.add(this.floodWaterMesh);
  }

  private buildCityGrid(): void {
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE - 0.04, 0.24, TILE_SIZE - 0.04);

    for (let row = 0; row < GRID_SIZE; row++) {
      const meshRow: THREE.Mesh[] = [];
      for (let col = 0; col < GRID_SIZE; col++) {
        const tile = this.gridState[row][col];
        const { x, z } = tileToWorld(col, row);

        let mat: THREE.MeshStandardMaterial;
        if (tile.kind === 'road_ew') {
          mat = new THREE.MeshStandardMaterial({
            map: this.textures.roadEW,
            roughness: 0.55,
            metalness: 0.1,
            transparent: true,
            opacity: 1,
          });
          this.roadMaterials.push(mat);
        } else if (tile.kind === 'road_ns') {
          mat = new THREE.MeshStandardMaterial({
            map: this.textures.roadNS,
            roughness: 0.55,
            metalness: 0.1,
            transparent: true,
            opacity: 1,
          });
          this.roadMaterials.push(mat);
        } else if (tile.kind === 'intersection') {
          mat = new THREE.MeshStandardMaterial({
            map: this.textures.intersection,
            roughness: 0.55,
            metalness: 0.1,
            transparent: true,
            opacity: 1,
          });
          this.roadMaterials.push(mat);
        } else if (tile.kind === 'park') {
          mat = new THREE.MeshStandardMaterial({
            map: this.textures.grass,
            color: 0x5fb066,
            roughness: 0.88,
            transparent: true,
            opacity: 1,
          });
          this.roadMaterials.push(mat);
        } else if (tile.kind === 'utility') {
          mat = new THREE.MeshStandardMaterial({
            map: this.textures.concrete,
            color: 0xfde68a,
            roughness: 0.72,
            transparent: true,
            opacity: 1,
          });
          this.roadMaterials.push(mat);
        } else {
          mat = new THREE.MeshStandardMaterial({
            map: this.textures.sidewalk,
            roughness: 0.78,
            transparent: true,
            opacity: 1,
          });
          this.roadMaterials.push(mat);
        }

        const mesh = new THREE.Mesh(tileGeo, mat);
        const yOff = tile.kind === 'road_ew' || tile.kind === 'road_ns' || tile.kind === 'intersection' ? -0.1 : 0.04;
        mesh.position.set(x, yOff, z);
        mesh.receiveShadow = true;
        mesh.userData = { col, row };
        this.scene.add(mesh);
        meshRow.push(mesh);

        // Add subtle guide frame on recommended engineering cells
        if (tile.recommendedFor) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(TILE_SIZE * 0.34, TILE_SIZE * 0.44, 4),
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.45,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.rotation.z = Math.PI / 4;
          ring.position.set(x, 0.2, z);
          this.hintRingGroup.add(ring);
        }

        // Buildings
        if (tile.kind === 'building') {
          const b = createBuildingGroup(
            tile.buildingStyle ?? 0,
            tile.buildingHeight ?? 5.5,
            this.textures
          );
          b.position.set(x, 0.16, z);
          // Rotate slightly to face road
          if (row < 4) b.rotation.y = 0;
          else b.rotation.y = Math.PI;
          this.scene.add(b);
        }

        // Park trees & lamps
        if (tile.kind === 'park' && !((row === 6 && col === 6) || (row === 6 && col === 7))) {
          const tree = createTreeGroup(row * 7 + col);
          tree.position.set(x - 0.9, 0.16, z - 0.8);
          this.scene.add(tree);
        }
        if (tile.kind === 'sidewalk' && (col + row) % 3 === 0) {
          const lamp = createStreetLamp();
          lamp.position.set(x + 1.25, 0.16, z + 1.15);
          this.scene.add(lamp);
        }
        if (tile.kind === 'sidewalk' && (col === 3 || col === 5) && (row === 3 || row === 6)) {
          const tree = createTreeGroup(col * 3 + row);
          tree.position.set(x - 1.15, 0.16, z + 0.9);
          this.scene.add(tree);
        }
      }
      this.tileMeshes.push(meshRow);
    }
  }

  private buildVehicles(): void {
    const palette = [0xef4444, 0xf8fafc, 0x3b82f6, 0xf59e0b, 0x10b981, 0x6366f1];
    const variants: ('sedan' | 'van' | 'pickup')[] = ['sedan', 'van', 'pickup'];

    // East-West 4-lane boulevard (row 4 = heading west, row 5 = heading east)
    const ewZRow4 = tileToWorld(0, 4).z;
    const ewZRow5 = tileToWorld(0, 5).z;

    for (let i = 0; i < 6; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneZ = dir === 1 ? ewZRow5 : ewZRow4;
      const v = createVehicle(palette[i % palette.length], variants[i % 3]);
      v.group.rotation.y = dir === 1 ? 0 : Math.PI;
      const pos = -CITY_HALF + 4 + (i * 6.5) % (GRID_SIZE * TILE_SIZE - 4);
      v.group.position.set(pos, 0.04, laneZ);
      this.scene.add(v.group);
      this.vehicles.push({
        ...v,
        axis: 'ew',
        dir,
        laneCoord: laneZ,
        pos,
        baseSpeed: 5.5 + (i % 3) * 1.4,
      });
    }

    // North-South Avenue (col 4)
    const nsX = tileToWorld(4, 0).x;
    for (let i = 0; i < 3; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneX = nsX + dir * -0.9;
      const v = createVehicle(palette[(i + 2) % palette.length], variants[(i + 1) % 3]);
      v.group.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
      const pos = -CITY_HALF + 6 + i * 12;
      v.group.position.set(laneX, 0.04, pos);
      this.scene.add(v.group);
      this.vehicles.push({
        ...v,
        axis: 'ns',
        dir,
        laneCoord: laneX,
        pos,
        baseSpeed: 4.8 + (i % 2) * 1.2,
      });
    }
  }

  private buildStormCloudsAndRain(): void {
    const cloudCoords = [
      [-16, 22, -10, 1.3],
      [4, 24, -12, 1.5],
      [18, 21, 0, 1.25],
      [-10, 23, 12, 1.4],
      [10, 22, 14, 1.35],
    ];
    for (const [x, y, z, s] of cloudCoords) {
      const c = createCloudGroup(s);
      c.position.set(x, y, z);
      this.scene.add(c);
      this.clouds.push(c);
    }

    // Rain particle streaks
    const rainCount = 950;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 68;
      const y = Math.random() * 28;
      const z = (Math.random() - 0.5) * 68;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x - 0.18;
      this.rainPositions[idx + 4] = y - 1.35;
      this.rainPositions[idx + 5] = z;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.65,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private buildMarkersAndGhost(): void {
    for (const zone of FLOOD_ZONES) {
      const marker = createFloodMarker(zone.id);
      const { x, z } = tileToWorld(zone.col, zone.row);
      marker.position.set(x, 0.25, z);
      this.scene.add(marker);
      this.markerMap.set(zone.id, marker);
    }

    this.ghostMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.ghostMesh = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.92, 0.55, TILE_SIZE * 0.92),
      this.ghostMat
    );
    this.ghostMesh.visible = false;
    this.ghostMesh.renderOrder = 15;
    this.scene.add(this.ghostMesh);
  }

  public syncEquipmentMeshes(grid: TileState[][]): void {
    this.gridState = grid;
    const activeKeys = new Set<string>();

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const tile = grid[r][c];
        const key = `${c},${r}`;
        if (tile.equipment === 'none') continue;
        activeKeys.add(key);

        let existing = this.equipmentMap.get(key);
        if (!existing || existing.type !== tile.equipment) {
          if (existing) {
            this.equipmentGroup.remove(existing.group);
            this.equipmentMap.delete(key);
          }
          const created = createEquipmentModel(tile.equipment, tile.clogged, this.textures);
          const { x, z } = tileToWorld(c, r);
          created.group.position.set(x, 0.14, z);
          this.equipmentGroup.add(created.group);
          this.equipmentMap.set(key, created);
          existing = created;
        }

        // Update debris state for clogged grates
        if (existing.debrisGroup) {
          existing.debrisGroup.visible = tile.clogged;
        }

        // Auto-toggle pipe connecting arms toward adjacent equipment
        if (existing.armMeshes) {
          const check = (nc: number, nr: number) =>
            nc >= 0 &&
            nc < GRID_SIZE &&
            nr >= 0 &&
            nr < GRID_SIZE &&
            grid[nr][nc].equipment !== 'none';
          const eastCanal = c === GRID_SIZE - 1;
          for (const arm of existing.armMeshes) {
            if (arm.dir === 'e') arm.mesh.visible = check(c + 1, r) || eastCanal;
            if (arm.dir === 'w') arm.mesh.visible = check(c - 1, r);
            if (arm.dir === 's') arm.mesh.visible = check(c, r + 1);
            if (arm.dir === 'n') arm.mesh.visible = check(c, r - 1);
          }
        }

        // Visual color cue: cyan = connected to outlet, amber = disconnected, red = clogged
        if (existing.baseGlowMat) {
          if (tile.clogged) {
            existing.baseGlowMat.color.setHex(0xef4444);
            existing.baseGlowMat.emissive.setHex(0xdc2626);
          } else if (tile.connectedToOutlet) {
            existing.baseGlowMat.color.setHex(0x38bdf8);
            existing.baseGlowMat.emissive.setHex(0x0284c7);
          } else {
            existing.baseGlowMat.color.setHex(0xf59e0b);
            existing.baseGlowMat.emissive.setHex(0xd97706);
          }
        }

        // Pump status lamp
        if (existing.statusLamp) {
          const lm = existing.statusLamp.material as THREE.MeshStandardMaterial;
          if (tile.connectedToOutlet) {
            lm.color.setHex(0x22c55e);
            lm.emissive.setHex(0x16a34a);
          } else {
            lm.color.setHex(0xf59e0b);
            lm.emissive.setHex(0xd97706);
          }
        }
      }
    }

    // Remove deleted meshes
    for (const [key, ref] of this.equipmentMap.entries()) {
      if (!activeKeys.has(key)) {
        this.equipmentGroup.remove(ref.group);
        this.equipmentMap.delete(key);
      }
    }
  }

  public syncVisualParams(params: {
    waterLevel: number;
    rainfall: number;
    stormClear: number;
    xrayMode: boolean;
    compareMode: ViewCompareMode;
    activeTool: ToolType;
    currentMission: 1 | 2 | 3 | 4;
    solvedZones: ('A' | 'B' | 'C')[];
    autoOrbit: boolean;
  }): void {
    this.waterLevel = params.waterLevel;
    this.rainfall = params.rainfall;
    this.stormClear = params.stormClear;
    this.xrayMode = params.xrayMode;
    this.compareMode = params.compareMode;
    this.activeTool = params.activeTool;
    this.currentMission = params.currentMission;
    this.solvedZones = new Set(params.solvedZones);
    this.autoShowcaseOrbit = params.autoOrbit;

    // Show flood zone beacons in Mission 1 (or unsolved zones)
    for (const [id, marker] of this.markerMap.entries()) {
      marker.visible = params.currentMission === 1 && !this.solvedZones.has(id) && !params.autoOrbit;
    }
    this.hintRingGroup.visible =
      !params.autoOrbit && (params.currentMission === 2 || params.currentMission === 3);

    if (params.activeTool === 'inspect') {
      this.ghostMesh.visible = false;
    }
  }

  public focusOnZone(zoneId: 'A' | 'B' | 'C'): void {
    const z = FLOOD_ZONES.find((f) => f.id === zoneId);
    if (!z) return;
    const pos = tileToWorld(z.col, z.row);
    this.desiredTarget.set(pos.x, 0, pos.z);
    this.desiredDist = 36;
  }

  public panBy(dx: number, dz: number): void {
    // Move relative to current camera yaw
    const sin = Math.sin(this.camYaw);
    const cos = Math.cos(this.camYaw);
    this.desiredTarget.x += (dx * cos + dz * sin);
    this.desiredTarget.z += (-dx * sin + dz * cos);
    this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -22, 24);
    this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -22, 22);
  }

  public rotateBy(dYaw: number): void {
    this.desiredYaw += dYaw;
  }

  public zoomBy(delta: number): void {
    this.desiredDist = THREE.MathUtils.clamp(this.desiredDist + delta, 20, 86);
  }

  public resetCamera(): void {
    this.desiredTarget.set(0, 0, 0);
    this.desiredYaw = Math.PI * 0.24;
    this.desiredPitch = 0.72;
    this.desiredDist = 56;
  }

  public installAtHoveredOrCenter(): void {
    if (this.hoveredTile) {
      this.callbacks.onTileClick(this.hoveredTile.col, this.hoveredTile.row);
      return;
    }
    const c = Math.round((this.targetPos.x + CITY_HALF) / TILE_SIZE - 0.5);
    const r = Math.round((this.targetPos.z + CITY_HALF) / TILE_SIZE - 0.5);
    if (c >= 0 && c < GRID_SIZE && r >= 0 && r < GRID_SIZE) {
      this.callbacks.onTileClick(c, r);
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    dom.addEventListener('touchmove', this.handleTouchMove, { passive: false });
  }

  private handleContextMenu = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDown = true;
    this.pointerDragged = false;
    this.startPointerX = e.clientX;
    this.startPointerY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.pointerDown) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      if (Math.hypot(e.clientX - this.startPointerX, e.clientY - this.startPointerY) > 6) {
        this.pointerDragged = true;
      }

      if (this.pointerDragged && !this.autoShowcaseOrbit) {
        this.desiredYaw -= dx * 0.0065;
        this.desiredPitch = THREE.MathUtils.clamp(this.desiredPitch + dy * 0.0055, 0.34, 1.25);
      }
    }

    // Throttle hover raycast
    const now = performance.now();
    if (now - this.lastRaycastMs < 45) return;
    this.lastRaycastMs = now;
    this.updateHover(e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.pointerDown) return;
    this.pointerDown = false;
    if (!this.pointerDragged && !this.autoShowcaseOrbit) {
      this.handleClick(e.clientX, e.clientY);
    }
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (this.autoShowcaseOrbit) return;
    this.zoomBy(e.deltaY * 0.032);
  };

  private handleTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      this.pinchDist = Math.hypot(dx, dy);
    }
  };

  private handleTouchMove = (e: TouchEvent) => {
    if (e.touches.length === 2 && !this.autoShowcaseOrbit) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (this.pinchDist > 0) {
        this.zoomBy((this.pinchDist - dist) * 0.14);
      }
      this.pinchDist = dist;
    }
  };

  private updatePointer(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickTile(clientX: number, clientY: number): { col: number; row: number } | null {
    this.updatePointer(clientX, clientY);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    if (!this.raycaster.ray.intersectPlane(this.pickPlane, _tmpVec)) return null;
    const col = Math.floor((_tmpVec.x + CITY_HALF) / TILE_SIZE);
    const row = Math.floor((_tmpVec.z + CITY_HALF) / TILE_SIZE);
    if (col < 0 || col >= GRID_SIZE || row < 0 || row >= GRID_SIZE) return null;
    return { col, row };
  }

  private updateHover(clientX: number, clientY: number): void {
    if (this.autoShowcaseOrbit || this.activeTool === 'inspect') {
      this.ghostMesh.visible = false;
      return;
    }
    const picked = this.pickTile(clientX, clientY);
    if (!picked) {
      this.ghostMesh.visible = false;
      this.hoveredTile = null;
      return;
    }
    this.hoveredTile = picked;
    const tile = this.gridState[picked.row][picked.col];
    const { x, z } = tileToWorld(picked.col, picked.row);
    this.ghostMesh.position.set(x, 0.36, z);
    this.ghostMesh.visible = true;

    let valid = true;
    if (this.activeTool === 'demolish') {
      valid = tile.equipment !== 'none';
    } else {
      valid = canPlaceEquipment(tile, this.activeTool).ok;
    }
    this.ghostMat.color.setHex(valid ? 0x22c55e : 0xef4444);
    this.ghostMat.emissive.setHex(valid ? 0x16a34a : 0xdc2626);
    this.callbacks.onHoverTile(picked.col, picked.row, valid);
  }

  private handleClick(clientX: number, clientY: number): void {
    this.updatePointer(clientX, clientY);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // Check Mission 1 floating zone beacons first
    if (this.currentMission === 1) {
      const visibleMarkers = Array.from(this.markerMap.values()).filter((m) => m.visible);
      if (visibleMarkers.length > 0) {
        const hits = this.raycaster.intersectObjects(visibleMarkers, true);
        if (hits.length > 0) {
          let obj: THREE.Object3D | null = hits[0].object;
          while (obj && !obj.userData.zoneId) obj = obj.parent;
          if (obj && obj.userData.zoneId) {
            this.callbacks.onZoneClick(obj.userData.zoneId as 'A' | 'B' | 'C');
            return;
          }
        }
      }
    }

    const picked = this.pickTile(clientX, clientY);
    if (!picked) return;

    // Also allow clicking directly near a flooded zone in Mission 1
    if (this.currentMission === 1 && this.activeTool === 'inspect') {
      for (const z of FLOOD_ZONES) {
        if (Math.hypot(picked.col - z.col, picked.row - z.row) <= 1.25) {
          this.callbacks.onZoneClick(z.id);
          return;
        }
      }
    }

    this.callbacks.onTileClick(picked.col, picked.row);
  }

  private updateCameraTransform(dt: number): void {
    if (this.autoShowcaseOrbit) {
      this.desiredYaw += dt * 0.14;
      this.desiredPitch = 0.62;
      this.desiredDist = 52;
      this.desiredTarget.set(0, 1, 0);
    } else {
      const panSpeed = 20 * dt;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.panBy(0, -panSpeed);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.panBy(0, panSpeed);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.panBy(-panSpeed, 0);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.panBy(panSpeed, 0);
    }

    const k = Math.min(1, 1 - Math.exp(-9 * dt));
    this.targetPos.lerp(this.desiredTarget, k);
    this.camYaw = THREE.MathUtils.lerp(this.camYaw, this.desiredYaw, k);
    this.camPitch = THREE.MathUtils.lerp(this.camPitch, this.desiredPitch, k);
    this.camDist = THREE.MathUtils.lerp(this.camDist, this.desiredDist, k);

    const horiz = Math.cos(this.camPitch) * this.camDist;
    this.camera.position.set(
      this.targetPos.x + Math.sin(this.camYaw) * horiz,
      this.targetPos.y + Math.sin(this.camPitch) * this.camDist,
      this.targetPos.z + Math.cos(this.camYaw) * horiz
    );
    this.camera.lookAt(this.targetPos);
  }

  private animateWorld(dt: number): void {
    this.simTime += dt;

    // Effective visual values (supports Before/After comparison override!)
    let effWater = this.waterLevel;
    let effRain = this.rainfall;
    let effClear = this.stormClear;

    if (this.compareMode === 'before') {
      effWater = 78;
      effRain = 95;
      effClear = 0;
    } else if (this.compareMode === 'after') {
      effWater = 0;
      effRain = 0;
      effClear = 1;
    }

    // Smooth sky / fog / sun mood transition (Storm -> Sunny)
    _tmpColor.copy(_stormSky).lerp(_sunnySky, effClear);
    (this.scene.background as THREE.Color).lerp(_tmpColor, Math.min(1, dt * 3.5));

    const fog = this.scene.fog as THREE.FogExp2;
    _tmpColor.copy(_stormFog).lerp(_sunnyFog, effClear);
    fog.color.lerp(_tmpColor, Math.min(1, dt * 3.5));
    fog.density = THREE.MathUtils.lerp(0.0088, 0.0038, effClear);

    _tmpColor.copy(_stormSun).lerp(_sunnySun, effClear);
    this.sunLight.color.lerp(_tmpColor, Math.min(1, dt * 3));
    this.sunLight.intensity = THREE.MathUtils.lerp(1.45, 2.55, effClear);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.82, 1.18, effClear);

    // Storm clouds drift & fade when clear
    this.clouds.forEach((cloud, i) => {
      cloud.position.x += (0.85 + (i % 3) * 0.25) * dt;
      if (cloud.position.x > 34) cloud.position.x = -34;
      cloud.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
          obj.material.opacity = THREE.MathUtils.lerp(0.88, 0.08, effClear);
          obj.material.color.setHex(effClear > 0.6 ? 0xf8fafc : 0x475569);
        }
      });
      cloud.visible = effClear < 0.94;
    });

    // Rain streak fall animation
    const rainActive = effRain > 2;
    this.rainLines.visible = rainActive;
    if (rainActive) {
      const speed = 18 + (effRain / 110) * 18;
      const mat = this.rainLines.material as THREE.LineBasicMaterial;
      mat.opacity = Math.min(0.75, 0.2 + (effRain / 110) * 0.55);
      const count = this.rainPositions.length / 6;
      for (let i = 0; i < count; i++) {
        const idx = i * 6;
        this.rainPositions[idx + 1] -= speed * dt;
        this.rainPositions[idx + 4] -= speed * dt;
        this.rainPositions[idx] -= 2.2 * dt;
        this.rainPositions[idx + 3] -= 2.2 * dt;
        if (this.rainPositions[idx + 1] < 0) {
          const y = 26 + Math.random() * 4;
          const x = (Math.random() - 0.5) * 68;
          this.rainPositions[idx] = x;
          this.rainPositions[idx + 1] = y;
          this.rainPositions[idx + 3] = x - 0.18;
          this.rainPositions[idx + 4] = y - 1.35;
        }
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    // Road floodwater plane height & ripple scroll
    const targetWaterY = effWater <= 1.5 ? -0.32 : 0.03 + (effWater / 100) * 0.56;
    this.floodWaterMesh.position.y = THREE.MathUtils.lerp(
      this.floodWaterMesh.position.y,
      targetWaterY,
      Math.min(1, dt * 4)
    );
    this.floodWaterMesh.visible = this.floodWaterMesh.position.y > -0.18;
    this.floodWaterMat.opacity = THREE.MathUtils.clamp((effWater / 100) * 0.68 + 0.12, 0, 0.72);
    this.textures.waterRipple.offset.x += dt * 0.09;
    this.textures.waterRipple.offset.y += dt * 0.05;

    // X-Ray Underground Cutaway fade
    const targetXray = this.xrayMode ? 1 : 0;
    this.xrayBlend = THREE.MathUtils.lerp(this.xrayBlend, targetXray, Math.min(1, dt * 6));
    const roadAlpha = 1 - this.xrayBlend * 0.64;
    for (const m of this.roadMaterials) {
      m.opacity = roadAlpha;
    }

    // Animate vehicles along roads (slow/stop + hazard lights during deep flood!)
    const floodSlowFactor = THREE.MathUtils.clamp(1 - effWater / 72, 0.06, 1);
    const hazardFlash = effWater >= 35 && Math.sin(this.simTime * 7) > 0;
    for (const v of this.vehicles) {
      v.pos += v.dir * v.baseSpeed * floodSlowFactor * dt;
      if (v.pos > CITY_HALF - 1) v.pos = -CITY_HALF + 1;
      if (v.pos < -CITY_HALF + 1) v.pos = CITY_HALF - 1;
      if (v.axis === 'ew') {
        v.group.position.x = v.pos;
      } else {
        v.group.position.z = v.pos;
      }
      // Lift slightly as water rises so they stay realistic on surface
      v.group.position.y = 0.04 + Math.min(0.14, effWater * 0.0016);
      for (const hz of v.hazards) {
        (hz.material as THREE.MeshStandardMaterial).emissiveIntensity = hazardFlash ? 2.2 : 0;
      }
      for (const hl of v.headlights) {
        (hl.material as THREE.MeshStandardMaterial).emissiveIntensity = effClear < 0.7 ? 1.3 : 0.1;
      }
    }

    // Animate drainage equipment (flowing water inside pipes/channels, pump impeller, discharge jet!)
    for (const [key, ref] of this.equipmentMap.entries()) {
      const [cStr, rStr] = key.split(',');
      const tile = this.gridState[Number(rStr)]?.[Number(cStr)];
      const flow = tile ? tile.flowRate : 0;
      const connected = Boolean(tile?.connectedToOutlet);
      const isActive = (effWater > 2 || effRain > 5 || this.compareMode === 'after') && connected;

      if (ref.type === 'pipe') {
        ref.flowNodes.forEach((n, idx) => {
          n.visible = flow > 0.15;
          if (idx < ref.flowNodes.length - 1) {
            const p = ((this.simTime * (1.5 + flow * 2.5) + idx * 0.4) % 1);
            n.position.x = 0.25 + p * (TILE_SIZE * 0.42);
          }
        });
      } else if (ref.type === 'grate') {
        ref.flowNodes.forEach((n, idx) => {
          n.visible = isActive && effWater > 3;
          const p = (this.simTime * 2.8 + idx * 0.33) % 1;
          n.position.y = 0.1 - p * 0.8;
        });
      } else if (ref.type === 'channel') {
        ref.flowNodes.forEach((n, idx) => {
          n.visible = isActive;
          const p = ((this.simTime * 1.4 + idx * 0.33) % 1) - 0.5;
          n.position.x = p * TILE_SIZE * 0.85;
        });
      } else if ((ref.type === 'chamber' || ref.type === 'retention') && ref.waterVolume) {
        const fill = THREE.MathUtils.clamp((effWater / 100) * 0.8 + (isActive ? 0.25 : 0.08), 0.1, 1);
        ref.waterVolume.scale.y = THREE.MathUtils.lerp(ref.waterVolume.scale.y, fill, Math.min(1, dt * 3));
      } else if (ref.type === 'pump') {
        const pumping = connected && (effWater > 2 || effRain > 5);
        if (ref.impeller) {
          ref.impeller.rotation.y += pumping ? dt * 11 : 0;
        }
        if (ref.dischargeJet) {
          ref.dischargeJet.visible = pumping;
          if (pumping) {
            const pulse = 0.9 + Math.sin(this.simTime * 18) * 0.14;
            ref.dischargeJet.scale.set(pulse, 1, pulse);
          }
        }
      }
    }

    // Animate Mission 1 floating zone beacons
    for (const marker of this.markerMap.values()) {
      if (!marker.visible) continue;
      const pin = marker.getObjectByName('beaconPin');
      const sprite = marker.getObjectByName('beaconSprite');
      const bob = Math.sin(this.simTime * 3.2) * 0.32;
      if (pin) {
        pin.position.y = 3.2 + bob;
        pin.rotation.y = this.simTime * 1.5;
      }
      if (sprite) {
        sprite.position.y = 4.95 + bob;
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.004, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;

    this.callbacks.onTick(dt);
    this.updateCameraTransform(dt);
    this.animateWorld(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('touchstart', this.handleTouchStart);
    dom.removeEventListener('touchmove', this.handleTouchMove);

    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }
}

export { EQUIPMENT_CATALOG };
