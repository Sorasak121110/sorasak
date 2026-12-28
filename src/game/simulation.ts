import {
  EQUIPMENT_CATALOG,
  EquipmentType,
  FLOOD_ZONES,
  GRID_SIZE,
  INITIAL_BUDGET,
  MissionProgress,
  PumpStatus,
  SystemHealth,
  TileKind,
  TileState,
} from './types';

export interface NetworkEvaluation {
  drainageCapacity: number;
  connectedCount: number;
  disconnectedCount: number;
  pumpStatus: PumpStatus;
  networkConnectedToZone: boolean;
  hint: string;
  equipmentCounts: Record<Exclude<EquipmentType, 'none'>, number>;
  installedCount: number;
  hasPumpAtOutlet: boolean;
  efficiency: number;
}

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function isRoadKind(kind: TileKind): boolean {
  return kind === 'road_ew' || kind === 'road_ns' || kind === 'intersection';
}

export function createInitialGrid(): TileState[][] {
  const grid: TileState[][] = [];

  for (let row = 0; row < GRID_SIZE; row++) {
    const line: TileState[] = [];
    for (let col = 0; col < GRID_SIZE; col++) {
      let kind: TileKind = 'sidewalk';
      let buildingStyle = (row * 3 + col * 5) % 4;
      let buildingHeight = 4 + ((row * 7 + col * 11) % 5) * 1.4;

      // Primary 4-lane East-West Boulevard (row 4 & row 5)
      const isMainEW = row === 4 || row === 5;
      // Secondary 2-lane North-South Avenue (col 4) & East canal service road (col 8)
      const isMainNS = col === 4;
      const isWestCross = col === 1 && row >= 1 && row <= 8;

      if (isMainEW && (isMainNS || isWestCross)) {
        kind = 'intersection';
      } else if (isMainEW) {
        kind = 'road_ew';
      } else if (isMainNS || isWestCross) {
        kind = 'road_ns';
      } else if (col === 9 && (row === 4 || row === 5 || row === 6 || row === 7)) {
        // East canal-side utility discharge strip (for pumps & retention)
        kind = 'utility';
      } else if (
        (row === 6 || row === 7) &&
        (col === 6 || col === 7 || col === 8)
      ) {
        // Civic retention park & drainage utility yard
        kind = col === 8 ? 'utility' : 'park';
      } else if ((row === 2 || row === 3) && (col === 2 || col === 3)) {
        kind = 'park';
      } else if (row === 3 || row === 6 || col === 3 || col === 5 || col === 8) {
        kind = 'sidewalk';
      } else {
        // City blocks with buildings
        if (
          (row <= 2 && col >= 5 && col <= 8) ||
          (row <= 1 && col <= 3) ||
          (row >= 7 && col >= 2 && col <= 3) ||
          (row >= 7 && col === 5) ||
          (row >= 8 && col >= 6 && col <= 8)
        ) {
          kind = 'building';
          if (col === 5 && row <= 2) {
            buildingStyle = 3; // tall office
            buildingHeight = 9.5;
          } else if (col === 6 && row <= 2) {
            buildingStyle = 2; // modern shop
            buildingHeight = 5.2;
          } else {
            buildingStyle = (col + row) % 3;
            buildingHeight = 3.8 + ((row * 3 + col * 5) % 4) * 1.1;
          }
        } else {
          kind = 'sidewalk';
        }
      }

      // Highlight gentle recommended slots for learners
      let recommendedFor: EquipmentType | undefined;
      if (row === 4 && col === 4) recommendedFor = 'grate';
      else if (row === 4 && col === 5) recommendedFor = 'pipe';
      else if (row === 4 && col === 6) recommendedFor = 'pipe';
      else if (row === 4 && col === 7) recommendedFor = 'chamber';
      else if (row === 4 && col === 8) recommendedFor = 'pipe';
      else if (row === 4 && col === 9) recommendedFor = 'pump';
      else if (row === 6 && col === 6) recommendedFor = 'retention';
      else if (row === 6 && col === 5) recommendedFor = 'channel';

      line.push({
        col,
        row,
        kind,
        equipment: 'none',
        clogged: false,
        connectedToOutlet: false,
        connectedToIntake: false,
        flowRate: 0,
        isPrebuilt: false,
        waterDepth: isRoadKind(kind) ? 58 : 8,
        buildingStyle,
        buildingHeight,
        recommendedFor,
      });
    }
    grid.push(line);
  }

  // Starter flawed city infrastructure visible in Mission 1
  // 1 clogged storm grate in Zone A (Market intersection)
  grid[4][4].equipment = 'grate';
  grid[4][4].clogged = true;
  grid[4][4].isPrebuilt = true;

  // 1 disconnected old pipe fragment in West Boulevard (Zone B)
  grid[4][2].equipment = 'pipe';
  grid[4][2].isPrebuilt = true;

  return grid;
}

export function createInitialMissionProgress(): MissionProgress {
  return {
    currentMission: 1,
    solvedZones: [],
    m1Awarded: false,
    m2Awarded: false,
    m3Awarded: false,
    m4Awarded: false,
    bonusAwarded: false,
    m3TestPassed: false,
    m4TestPassed: false,
    stormTimer: 0,
    testActive: false,
  };
}

export function canPlaceEquipment(tile: TileState, tool: Exclude<EquipmentType, 'none'>): { ok: boolean; reason?: string } {
  if (tile.kind === 'building') {
    return { ok: false, reason: 'ไม่สามารถวางทับอาคารได้ กรุณาเลือกถนน ทางเท้า หรือพื้นที่ระบบ' };
  }
  const spec = EQUIPMENT_CATALOG[tool];
  if (!spec.allowedKinds.includes(tile.kind)) {
    return { ok: false, reason: `วาง${spec.name}ไม่ได้: ${spec.placementHint}` };
  }
  // If replacing a clogged starter grate with a new grate, allow it as cleaning/upgrading!
  if (tile.equipment === tool && !(tile.clogged && tool === 'grate')) {
    return { ok: false, reason: `ตำแหน่งนี้ติดตั้ง${spec.name}อยู่แล้ว` };
  }
  if (tile.equipment !== 'none' && !(tile.clogged && tool === 'grate')) {
    return { ok: false, reason: 'ตำแหน่งนี้มีอุปกรณ์อยู่แล้ว ใช้ปุ่มรื้อถอนก่อนเปลี่ยน' };
  }
  return { ok: true };
}

export function evaluateNetwork(grid: TileState[][], requiredCapacity: number): NetworkEvaluation {
  const counts: Record<Exclude<EquipmentType, 'none'>, number> = {
    pipe: 0,
    grate: 0,
    chamber: 0,
    channel: 0,
    retention: 0,
    pump: 0,
  };

  let installedCount = 0;

  // Reset connectivity flags
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t = grid[r][c];
      t.connectedToOutlet = false;
      t.connectedToIntake = false;
      t.flowRate = 0;
      if (t.equipment !== 'none') {
        if (!t.isPrebuilt || !t.clogged) {
          counts[t.equipment]++;
          if (!t.isPrebuilt) installedCount++;
        }
      }
    }
  }

  // BFS backward from outlet-side pumps or equipment touching the East river canal (col === 9)
  const queueOutlet: TileState[] = [];
  let hasPumpAtOutlet = false;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t = grid[r][c];
      if (t.equipment === 'none' || t.clogged) continue;
      // Direct canal discharge if pump is placed at col 8..9 OR channel/pipe touches col 9
      const atEastCanal = c === GRID_SIZE - 1 || (t.equipment === 'pump' && c >= GRID_SIZE - 2);
      if (atEastCanal) {
        if (t.equipment === 'pump') hasPumpAtOutlet = true;
        t.connectedToOutlet = true;
        queueOutlet.push(t);
      }
    }
  }

  while (queueOutlet.length > 0) {
    const cur = queueOutlet.shift()!;
    for (const [dc, dr] of DIRS) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      if (nc < 0 || nc >= GRID_SIZE || nr < 0 || nr >= GRID_SIZE) continue;
      const nb = grid[nr][nc];
      if (nb.equipment === 'none' || nb.clogged || nb.connectedToOutlet) continue;
      nb.connectedToOutlet = true;
      queueOutlet.push(nb);
    }
  }

  // BFS forward from intake nodes (grates, channels) to check if water enters network
  const queueIntake: TileState[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t = grid[r][c];
      if (t.equipment === 'grate' || t.equipment === 'channel') {
        if (!t.clogged) {
          t.connectedToIntake = true;
          queueIntake.push(t);
        }
      }
    }
  }

  while (queueIntake.length > 0) {
    const cur = queueIntake.shift()!;
    for (const [dc, dr] of DIRS) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      if (nc < 0 || nc >= GRID_SIZE || nr < 0 || nr >= GRID_SIZE) continue;
      const nb = grid[nr][nc];
      if (nb.equipment === 'none' || nb.clogged || nb.connectedToIntake) continue;
      nb.connectedToIntake = true;
      queueIntake.push(nb);
    }
  }

  let drainageCapacity = 0;
  let connectedCount = 0;
  let disconnectedCount = 0;
  let activePumpCount = 0;
  let networkConnectedToZone = false;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t = grid[r][c];
      if (t.equipment === 'none' || t.clogged) continue;

      if (t.connectedToOutlet) {
        connectedCount++;
        const spec = EQUIPMENT_CATALOG[t.equipment];
        // Retention & pump give full bonus when connected to outlet; intake gives bonus when near road
        let cap = spec.capacity;
        if (t.equipment === 'chamber' && t.connectedToIntake) cap *= 1.2;
        if (t.equipment === 'pump') {
          activePumpCount++;
          // Bonus pumping power if linked to at least one intake line
          cap = t.connectedToIntake ? spec.capacity : spec.capacity * 0.45;
        }
        drainageCapacity += cap;
        t.flowRate = t.connectedToIntake || hasPumpAtOutlet ? 1 : 0.45;

        // Check if any flood zone has a connected intake/chamber/pipe within radius
        if (t.equipment === 'grate' || t.equipment === 'channel' || t.equipment === 'chamber') {
          for (const z of FLOOD_ZONES) {
            const dist = Math.hypot(t.col - z.col, t.row - z.row);
            if (dist <= z.radius + 0.6) {
              networkConnectedToZone = true;
            }
          }
        }
      } else {
        disconnectedCount++;
        t.flowRate = 0.08;
      }
    }
  }

  let pumpStatus: PumpStatus = 'off';
  if (counts.pump === 0) {
    pumpStatus = 'off';
  } else if (activePumpCount > 0 && networkConnectedToZone) {
    pumpStatus = 'running';
  } else if (activePumpCount > 0) {
    pumpStatus = 'standby';
  } else {
    pumpStatus = 'disconnected';
  }

  let hint = 'ระบบเชื่อมต่อสมบูรณ์ พร้อมสูบระบายน้ำออกสู่คลองตะวันออก';
  if (counts.pump === 0) {
    hint = 'ยังไม่มีเครื่องสูบน้ำ กรุณาติดตั้งเครื่องสูบน้ำที่พื้นที่ระบบริมคลองฝั่งตะวันออก (คอลัมน์ 8-9)';
  } else if (!hasPumpAtOutlet) {
    hint = 'เครื่องสูบน้ำยังไม่ได้วางติดคลองฝั่งตะวันออก หรือยังไม่เชื่อมต่อไปยังขอบคลอง';
  } else if (counts.grate === 0 && counts.channel === 0) {
    hint = 'กรุณาติดตั้งตะแกรงรับน้ำฝนบนถนน หรือรางระบายน้ำข้างถนนเพื่อรับน้ำฝนเข้าสู่ระบบ';
  } else if (!networkConnectedToZone) {
    hint = 'ท่อยังไม่เชื่อมต่อจากจุดน้ำท่วม (ตะแกรง/ราง) ไปถึงเครื่องสูบน้ำ กรุณาวางท่อหรือบ่อพักเชื่อมต่อกัน';
  } else if (disconnectedCount > 0) {
    hint = `พบอุปกรณ์ที่ยังไม่เชื่อมต่อกับระบบหลักจำนวน ${disconnectedCount} จุด เชื่อมท่อเพิ่มเพื่อเพิ่มประสิทธิภาพ`;
  } else if (drainageCapacity < requiredCapacity) {
    hint = `กำลังระบายน้ำยังไม่เพียงพอ (${Math.round(drainageCapacity)}/${requiredCapacity} L/s) เพิ่มบ่อกักเก็บน้ำ รางระบาย หรือท่อเพิ่มเติม`;
  }

  const efficiency = Math.min(
    100,
    Math.round((drainageCapacity / Math.max(1, requiredCapacity)) * 100)
  );

  return {
    drainageCapacity: Math.round(drainageCapacity),
    connectedCount,
    disconnectedCount,
    pumpStatus,
    networkConnectedToZone,
    hint,
    equipmentCounts: counts,
    installedCount,
    hasPumpAtOutlet,
    efficiency,
  };
}

export function isMission2RequirementsMet(counts: Record<Exclude<EquipmentType, 'none'>, number>): boolean {
  return (
    counts.pipe >= 2 &&
    counts.grate >= 1 &&
    counts.chamber >= 1 &&
    counts.channel >= 1 &&
    counts.retention >= 1 &&
    counts.pump >= 1
  );
}

export function computeSystemHealth(waterLevel: number): SystemHealth {
  if (waterLevel < 15) return 'normal';
  if (waterLevel < 40) return 'warning';
  return 'flood';
}

export function computeBudgetBonus(remainingBudget: number): number {
  if (remainingBudget >= 350_000) return 100;
  if (remainingBudget >= 200_000) return 70;
  if (remainingBudget >= 100_000) return 40;
  if (remainingBudget > 0) return 20;
  return 0;
}

export function getRequiredCapacityForMission(mission: 1 | 2 | 3 | 4): number {
  if (mission <= 2) return 160;
  if (mission === 3) return 220;
  return 290;
}

export function getRainfallForMission(mission: 1 | 2 | 3 | 4, m4Complete: boolean): number {
  if (m4Complete) return 0;
  switch (mission) {
    case 1:
      return 68;
    case 2:
      return 24;
    case 3:
      return 74;
    case 4:
      return 112;
  }
}

export { INITIAL_BUDGET };
