import * as THREE from 'three';
import { CityTextures } from './textures';
import { EquipmentType, TILE_SIZE } from './types';

export interface EquipmentInstanceRef {
  group: THREE.Group;
  type: Exclude<EquipmentType, 'none'>;
  flowNodes: THREE.Mesh[];
  waterVolume?: THREE.Mesh;
  impeller?: THREE.Object3D;
  statusLamp?: THREE.Mesh;
  dischargeJet?: THREE.Mesh;
  debrisGroup?: THREE.Group;
  armMeshes?: { dir: 'n' | 's' | 'e' | 'w'; mesh: THREE.Object3D }[];
  baseGlowMat?: THREE.MeshStandardMaterial;
}

export interface VehicleRef {
  group: THREE.Group;
  axis: 'ew' | 'ns';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  baseSpeed: number;
  hazards: THREE.Mesh[];
  headlights: THREE.Mesh[];
}

export function createBuildingGroup(
  style: number,
  height: number,
  textures: CityTextures
): THREE.Group {
  const g = new THREE.Group();

  // Concrete foundation plinth
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
    metalness: 0.05,
  });
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(TILE_SIZE * 0.82, 0.35, TILE_SIZE * 0.82),
    plinthMat
  );
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  const facadeTex =
    style === 3
      ? textures.facadeOffice
      : style === 2
        ? textures.facadeShop
        : style === 1
          ? textures.facadeCool
          : textures.facadeWarm;

  const bodyW = style === 3 ? TILE_SIZE * 0.72 : TILE_SIZE * 0.76;
  const bodyD = style === 3 ? TILE_SIZE * 0.72 : TILE_SIZE * 0.72;
  const bodyMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: style === 3 ? 0.32 : 0.72,
    metalness: style === 3 ? 0.38 : 0.06,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, height, bodyD), bodyMat);
  body.position.y = 0.35 + height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Roof parapet & architectural detail
  const roofColor = style === 3 ? 0x334155 : style === 2 ? 0x0284c7 : style === 1 ? 0x475569 : 0xb45309;
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.65,
    metalness: style === 3 ? 0.3 : 0.05,
  });

  if (style === 0) {
    // Gabled residential house roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(TILE_SIZE * 0.56, 1.35, 4),
      roofMat
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.35 + height + 0.65;
    roof.castShadow = true;
    g.add(roof);
  } else {
    // Flat roof parapet rim
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW + 0.16, 0.28, bodyD + 0.16),
      roofMat
    );
    cap.position.y = 0.35 + height + 0.14;
    cap.castShadow = true;
    g.add(cap);

    // Rooftop mechanical / AC unit
    const acMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.5,
      metalness: 0.45,
    });
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.7), acMat);
    ac.position.set(0.45, 0.35 + height + 0.55, -0.35);
    ac.castShadow = true;
    g.add(ac);

    if (style === 3) {
      // Office glass crown + antenna mast
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(bodyW * 0.62, 1.0, bodyD * 0.62),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          roughness: 0.18,
          metalness: 0.75,
        })
      );
      crown.position.y = 0.35 + height + 0.78;
      g.add(crown);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.08, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 })
      );
      mast.position.y = 0.35 + height + 2.1;
      g.add(mast);
    }
  }

  // Shopfront awning accent for style 2
  if (style === 2) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.92, 0.18, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55, metalness: 0.05 })
    );
    awning.position.set(0, 1.45, bodyD / 2 + 0.28);
    awning.rotation.x = 0.22;
    g.add(awning);
  }

  // Small entrance canopy
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.0, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.6 })
  );
  door.position.set(0, 0.85, bodyD / 2 + 0.04);
  g.add(door);

  return g;
}

export function createTreeGroup(seed = 0): THREE.Group {
  const g = new THREE.Group();
  const scale = 0.88 + (seed % 5) * 0.07;

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.92,
    metalness: 0,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.15, 7), trunkMat);
  trunk.position.y = 0.575;
  trunk.castShadow = true;
  g.add(trunk);

  const leafShades = [0x2f855a, 0x38a169, 0x276749, 0x48bb78];
  const leafColor = leafShades[seed % leafShades.length];
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: 0.78,
    metalness: 0.02,
  });

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), leafMat);
  c1.position.set(0, 1.45, 0);
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), leafMat);
  c2.position.set(0.32, 1.85, 0.18);
  c2.castShadow = true;
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), leafMat);
  c3.position.set(-0.28, 1.75, -0.2);
  g.add(c3);

  g.scale.setScalar(scale);
  return g;
}

export function createStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.78,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.25, 8), poleMat);
  base.position.y = 0.125;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.7, 6), poleMat);
  pole.position.y = 1.5;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.06), poleMat);
  arm.position.set(0.3, 2.82, 0);
  g.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  bulb.position.set(0.55, 2.76, 0);
  g.add(bulb);
  return g;
}

export function createVehicle(colorHex: number, variant: 'sedan' | 'van' | 'pickup'): Omit<VehicleRef, 'axis' | 'dir' | 'laneCoord' | 'pos' | 'baseSpeed'> {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.85,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.1,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.8,
  });

  const length = variant === 'van' ? 2.1 : variant === 'pickup' ? 2.0 : 1.75;
  const width = 0.88;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(length, 0.42, width), bodyMat);
  chassis.position.y = 0.38;
  chassis.castShadow = true;
  g.add(chassis);

  if (variant === 'van') {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(length * 0.9, 0.52, width * 0.92), bodyMat);
    cabin.position.set(-0.04, 0.82, 0);
    cabin.castShadow = true;
    g.add(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, width * 0.84), glassMat);
    windshield.position.set(length * 0.41, 0.83, 0);
    g.add(windshield);
  } else if (variant === 'pickup') {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, width * 0.88), bodyMat);
    cabin.position.set(0.18, 0.78, 0);
    cabin.castShadow = true;
    g.add(cabin);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, width * 0.8), glassMat);
    glass.position.set(0.18, 0.78, 0);
    g.add(glass);

    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.16, width * 0.76),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    bed.position.set(-0.55, 0.54, 0);
    g.add(bed);
  } else {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, width * 0.86), bodyMat);
    cabin.position.set(-0.08, 0.74, 0);
    cabin.castShadow = true;
    g.add(cabin);

    const windows = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, width * 0.78), glassMat);
    windows.position.set(-0.08, 0.74, 0);
    g.add(windows);
  }

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.16, 10);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.18, 8);
  rimGeo.rotateX(Math.PI / 2);
  const wx = length * 0.31;
  const wz = width * 0.46;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(sx * wx, 0.2, sz * wz);
      g.add(w);
      const r = new THREE.Mesh(rimGeo, rimMat);
      r.position.set(sx * wx, 0.2, sz * wz);
      g.add(r);
    }
  }

  // Headlights & Hazard lights
  const headlights: THREE.Mesh[] = [];
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.1,
  });
  for (const sz of [-0.28, 0.28]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.16), headMat);
    hl.position.set(length / 2 + 0.02, 0.42, sz);
    g.add(hl);
    headlights.push(hl);
  }

  const hazards: THREE.Mesh[] = [];
  for (const sz of [-0.32, 0.32]) {
    const hazMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
    });
    const hz = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.14), hazMat);
    hz.position.set(-length / 2 - 0.02, 0.42, sz);
    g.add(hz);
    hazards.push(hz);
  }

  return { group: g, headlights, hazards };
}

export function createEquipmentModel(
  type: Exclude<EquipmentType, 'none'>,
  clogged: boolean,
  textures: CityTextures
): EquipmentInstanceRef {
  const group = new THREE.Group();
  const flowNodes: THREE.Mesh[] = [];

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concrete,
    color: 0xcbd5e1,
    roughness: 0.85,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.78,
  });
  const baseGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    transparent: true,
    opacity: 0.82,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });

  if (type === 'pipe') {
    // Underground concrete junction hub + 4 directional pipe arms (auto toggled by neighbors!)
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.9, 12), concreteMat);
    hub.position.y = -0.75;
    group.add(hub);

    // Translucent collar ring at road surface level showing underground network location
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 20), baseGlowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    const armMeshes: { dir: 'n' | 's' | 'e' | 'w'; mesh: THREE.Object3D }[] = [];
    const dirs: { dir: 'n' | 's' | 'e' | 'w'; dx: number; dz: number; rotY: number }[] = [
      { dir: 'e', dx: 1, dz: 0, rotY: 0 },
      { dir: 'w', dx: -1, dz: 0, rotY: Math.PI },
      { dir: 's', dx: 0, dz: 1, rotY: -Math.PI / 2 },
      { dir: 'n', dx: 0, dz: -1, rotY: Math.PI / 2 },
    ];

    for (const d of dirs) {
      const arm = new THREE.Group();
      const cylGeo = new THREE.CylinderGeometry(0.46, 0.46, TILE_SIZE * 0.52, 12);
      cylGeo.rotateZ(Math.PI / 2);
      const cyl = new THREE.Mesh(cylGeo, concreteMat);
      cyl.position.set(TILE_SIZE * 0.26, -0.75, 0);
      arm.add(cyl);

      // Bell joint collar ring
      const collarGeo = new THREE.TorusGeometry(0.5, 0.07, 8, 16);
      collarGeo.rotateY(Math.PI / 2);
      const collar = new THREE.Mesh(collarGeo, concreteMat);
      collar.position.set(TILE_SIZE * 0.42, -0.75, 0);
      arm.add(collar);

      // Animated water pulse node flowing along pipe top/inside
      const flowNode = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), waterMat.clone());
      flowNode.scale.set(1.5, 0.65, 0.85);
      flowNode.position.set(TILE_SIZE * 0.25, -0.45, 0);
      arm.add(flowNode);
      flowNodes.push(flowNode);

      arm.rotation.y = d.rotY;
      group.add(arm);
      armMeshes.push({ dir: d.dir, mesh: arm });
    }

    // Center water pulse node visible from isometric X-Ray view
    const centerFlow = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.22, 12), waterMat.clone());
    centerFlow.position.y = -0.25;
    group.add(centerFlow);
    flowNodes.push(centerFlow);

    return { group, type, flowNodes, armMeshes, baseGlowMat };
  }

  if (type === 'grate') {
    // Concrete curb frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.26, 1.35), concreteMat);
    frame.position.y = -0.02;
    group.add(frame);

    // Dark shaft drop beneath grate
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 1.15, 0.98),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 })
    );
    shaft.position.y = -0.58;
    group.add(shaft);

    // Cast-iron slatted grate bars
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 1.02), ironMat);
      bar.position.set(i * 0.2, 0.13, 0);
      group.add(bar);
    }

    // Subtle status border ring
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.06, 1.48), baseGlowMat);
    rim.position.y = 0.03;
    group.add(rim);

    // Animated falling intake water streaks
    for (let i = 0; i < 3; i++) {
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.65, 6), waterMat.clone());
      drop.position.set((i - 1) * 0.42, -0.2, 0);
      group.add(drop);
      flowNodes.push(drop);
    }

    // Debris leaves/trash group when clogged (Mission 1)
    const debrisGroup = new THREE.Group();
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.9 });
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.6 });
    for (let i = 0; i < 8; i++) {
      const debris = new THREE.Mesh(
        i % 2 === 0 ? new THREE.DodecahedronGeometry(0.16, 0) : new THREE.BoxGeometry(0.26, 0.12, 0.22),
        i % 3 === 0 ? bagMat : leafMat
      );
      debris.position.set(
        ((i % 4) - 1.5) * 0.34,
        0.22 + (i % 2) * 0.08,
        (Math.floor(i / 4) - 0.5) * 0.42
      );
      debris.rotation.set(i * 0.5, i * 0.9, 0.2);
      debrisGroup.add(debris);
    }
    debrisGroup.visible = clogged;
    group.add(debrisGroup);

    return { group, type, flowNodes, debrisGroup, baseGlowMat };
  }

  if (type === 'chamber') {
    // Underground concrete detention chamber
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.45, 2.35), concreteMat);
    box.position.y = -0.82;
    group.add(box);

    // Cutaway translucent water tank interior
    const waterVolume = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.0, 2.02), waterMat.clone());
    waterVolume.position.y = -0.78;
    group.add(waterVolume);

    // Steel manhole riser collar + lid on surface
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.85, 0.22, 16), concreteMat);
    rim.position.y = 0.09;
    rim.castShadow = true;
    group.add(rim);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.09, 16), ironMat);
    lid.position.y = 0.21;
    group.add(lid);

    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.07, 8, 22), baseGlowMat);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.16;
    group.add(glowRing);

    // Ladder accent inside
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.42), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.35 }));
    ladder.position.set(0.82, -0.5, 0);
    group.add(ladder);

    flowNodes.push(waterVolume);
    return { group, type, flowNodes, waterVolume, baseGlowMat };
  }

  if (type === 'channel') {
    // U-shaped roadside concrete drainage trench
    const floor = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.18, 1.15), concreteMat);
    floor.position.y = -0.15;
    group.add(floor);

    const wallN = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.46, 0.18), concreteMat);
    wallN.position.set(0, 0.06, -0.52);
    wallN.castShadow = true;
    group.add(wallN);

    const wallS = wallN.clone();
    wallS.position.z = 0.52;
    group.add(wallS);

    // Steel side safety bars
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 });
    const railN = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.06, 0.06), railMat);
    railN.position.set(0, 0.35, -0.52);
    group.add(railN);
    const railS = railN.clone();
    railS.position.z = 0.52;
    group.add(railS);

    // Water surface + moving streaks
    const waterVolume = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.24, 0.84), waterMat.clone());
    waterVolume.position.y = 0.02;
    group.add(waterVolume);

    for (let i = 0; i < 3; i++) {
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.06, 0.52),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.8 })
      );
      crest.position.set((i - 1) * 1.15, 0.16, 0);
      group.add(crest);
      flowNodes.push(crest);
    }

    return { group, type, flowNodes, waterVolume, baseGlowMat };
  }

  if (type === 'retention') {
    // Large sunken concrete retention pond / detention tank
    const outerRim = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.36, TILE_SIZE * 0.94), concreteMat);
    outerRim.position.y = 0.06;
    outerRim.castShadow = true;
    outerRim.receiveShadow = true;
    group.add(outerRim);

    const basinFloor = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.78, 0.85, TILE_SIZE * 0.78),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
    );
    basinFloor.position.y = -0.3;
    group.add(basinFloor);

    // Animated rising/falling water body inside tank
    const waterVolume = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.78, 0.65, TILE_SIZE * 0.78),
      new THREE.MeshStandardMaterial({
        map: textures.waterRipple,
        color: 0x0ea5e9,
        roughness: 0.12,
        metalness: 0.18,
        transparent: true,
        opacity: 0.88,
      })
    );
    waterVolume.position.y = -0.02;
    group.add(waterVolume);

    // Safety perimeter railing posts
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.7, roughness: 0.3 });
    for (const s of [-1, 1]) {
      const railX = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.92, 0.07, 0.07), railMat);
      railX.position.set(0, 0.56, s * (TILE_SIZE * 0.44));
      group.add(railX);
      const railZ = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, TILE_SIZE * 0.92), railMat);
      railZ.position.set(s * (TILE_SIZE * 0.44), 0.56, 0);
      group.add(railZ);
    }

    // Corner bollards
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 6), baseGlowMat);
        post.position.set(sx * TILE_SIZE * 0.44, 0.35, sz * TILE_SIZE * 0.44);
        group.add(post);
      }
    }

    // Inlet pipe stub on west face
    const inlet = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.7, 10), ironMat);
    inlet.rotation.z = Math.PI / 2;
    inlet.position.set(-TILE_SIZE * 0.41, 0.06, 0);
    group.add(inlet);

    flowNodes.push(waterVolume);
    return { group, type, flowNodes, waterVolume, baseGlowMat };
  }

  // Pump Station (เครื่องสูบน้ำ)
  const pad = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.88, 0.32, TILE_SIZE * 0.88), concreteMat);
  pad.position.y = 0.16;
  pad.castShadow = true;
  pad.receiveShadow = true;
  group.add(pad);

  // Industrial motor housing
  const motorMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.65,
  });
  const motorBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.35, 1.55), motorMat);
  motorBody.position.set(-0.25, 1.0, 0);
  motorBody.castShadow = true;
  group.add(motorBody);

  // Yellow safety stripe band
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.22, 1.6),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.2 })
  );
  band.position.set(-0.25, 0.52, 0);
  group.add(band);

  // Suction pipe manifold
  const intakeCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.15, 12), ironMat);
  intakeCyl.position.set(-0.95, 0.42, 0.55);
  group.add(intakeCyl);

  // Spinning impeller / fan turbine mounted on roof/side
  const impeller = new THREE.Group();
  impeller.position.set(-0.25, 1.78, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), ironMat);
  impeller.add(hub);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.22), bladeMat);
    blade.rotation.y = (i * Math.PI) / 4;
    impeller.add(blade);
  }
  group.add(impeller);

  // Status beacon lamp
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const statusLamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), lampMat);
  statusLamp.position.set(0.45, 1.88, -0.45);
  group.add(statusLamp);

  // Discharge chute pointing East toward the canal
  const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 2.25, 12), ironMat);
  chute.rotation.z = Math.PI / 2;
  chute.position.set(1.25, 0.92, 0);
  chute.castShadow = true;
  group.add(chute);

  // Animated water jet blasting into canal when running
  const dischargeJet = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 2.6, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.85,
      roughness: 0.1,
    })
  );
  dischargeJet.rotation.z = -Math.PI / 2 - 0.22;
  dischargeJet.position.set(3.15, 0.52, 0);
  dischargeJet.visible = false;
  group.add(dischargeJet);

  return { group, type, flowNodes, impeller, statusLamp, dischargeJet, baseGlowMat };
}

export function createCloudGroup(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.95,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
  });
  const puffs = [
    { x: 0, y: 0, z: 0, r: 2.2 },
    { x: -1.9, y: -0.2, z: 0.4, r: 1.6 },
    { x: 2.0, y: -0.15, z: -0.3, r: 1.7 },
    { x: 0.8, y: 0.45, z: 1.0, r: 1.5 },
    { x: -0.8, y: 0.35, z: -0.9, r: 1.4 },
  ];
  for (const p of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 1), mat);
    m.position.set(p.x, p.y, p.z);
    m.scale.set(1.2, 0.62, 1.0);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

export function createFloodMarker(label: 'A' | 'B' | 'C'): THREE.Group {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 10, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  g.add(ring);

  // Floating diamond beacon pin
  const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), ringMat.clone());
  pin.position.y = 3.2;
  pin.scale.set(0.85, 1.2, 0.85);
  pin.name = 'beaconPin';
  g.add(pin);

  // Crisp letter badge canvas texture
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 62px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 68);

  const spriteTex = new THREE.CanvasTexture(c);
  spriteTex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex, depthTest: false }));
  sprite.position.y = 4.95;
  sprite.scale.set(1.85, 1.85, 1);
  sprite.renderOrder = 20;
  sprite.name = 'beaconSprite';
  g.add(sprite);

  g.userData.zoneId = label;
  return g;
}
