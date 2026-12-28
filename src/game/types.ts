export type ScreenMode = 'menu' | 'playing' | 'summary';

export type ModalType = 'none' | 'howto' | 'about' | 'quiz';

export type TileKind =
  | 'road_ew'
  | 'road_ns'
  | 'intersection'
  | 'sidewalk'
  | 'building'
  | 'park'
  | 'utility'
  | 'outlet';

export type EquipmentType =
  | 'none'
  | 'pipe'
  | 'grate'
  | 'chamber'
  | 'pump'
  | 'channel'
  | 'retention';

export type ToolType = 'inspect' | 'demolish' | Exclude<EquipmentType, 'none'>;

export type PumpStatus = 'off' | 'standby' | 'running' | 'disconnected';

export type SystemHealth = 'normal' | 'warning' | 'flood';

export type ViewCompareMode = 'live' | 'before' | 'after';

export interface FloodZoneDef {
  id: 'A' | 'B' | 'C';
  name: string;
  shortName: string;
  col: number;
  row: number;
  radius: number;
  causeLabel: string;
  question: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
}

export interface TileState {
  col: number;
  row: number;
  kind: TileKind;
  equipment: EquipmentType;
  clogged: boolean;
  connectedToOutlet: boolean;
  connectedToIntake: boolean;
  flowRate: number; // 0..1 visual flow animation strength
  isPrebuilt: boolean;
  waterDepth: number; // local visual depth 0..100 cm
  buildingStyle?: number;
  buildingHeight?: number;
  recommendedFor?: EquipmentType;
}

export interface EquipmentSpec {
  id: Exclude<EquipmentType, 'none'>;
  name: string;
  shortName: string;
  cost: number;
  capacity: number; // L/s when connected
  description: string;
  placementHint: string;
  allowedKinds: TileKind[];
  color: string;
}

export const GRID_SIZE = 10;
export const TILE_SIZE = 4;
export const INITIAL_BUDGET = 1_000_000;
export const MAX_SCORE = 1000;

export const EQUIPMENT_CATALOG: Record<Exclude<EquipmentType, 'none'>, EquipmentSpec> = {
  pipe: {
    id: 'pipe',
    name: 'ท่อระบายน้ำ',
    shortName: 'ท่อใต้ดิน',
    cost: 40_000,
    capacity: 15,
    description: 'ท่อคอนกรีตใต้ถนน เชื่อมต่อส่งน้ำจากตะแกรงไปยังบ่อพักและเครื่องสูบน้ำ',
    placementHint: 'วางได้บนถนน ทางเท้า และพื้นที่ระบบ',
    allowedKinds: ['road_ew', 'road_ns', 'intersection', 'sidewalk', 'utility', 'park'],
    color: '#94a3b8',
  },
  grate: {
    id: 'grate',
    name: 'ตะแกรงรับน้ำฝน',
    shortName: 'ตะแกรงรับน้ำ',
    cost: 30_000,
    capacity: 22,
    description: 'ดักรับน้ำฝนจากผิวจราจรลงสู่ระบบท่อใต้ดิน (ติดตั้งทับจุดอุดตันได้)',
    placementHint: 'วางได้บนถนนและทางแยก',
    allowedKinds: ['road_ew', 'road_ns', 'intersection'],
    color: '#38bdf8',
  },
  chamber: {
    id: 'chamber',
    name: 'บ่อพักน้ำ',
    shortName: 'บ่อพักน้ำ',
    cost: 60_000,
    capacity: 30,
    description: 'รวบรวมน้ำจากหลายทิศทางและพักตะกอนก่อนส่งต่อไปยังเครื่องสูบน้ำ',
    placementHint: 'วางได้บนถนน ทางเท้า สวน หรือพื้นที่ระบบ',
    allowedKinds: ['road_ew', 'road_ns', 'intersection', 'sidewalk', 'utility', 'park'],
    color: '#0ea5e9',
  },
  channel: {
    id: 'channel',
    name: 'รางระบายน้ำ',
    shortName: 'รางข้างถนน',
    cost: 45_000,
    capacity: 26,
    description: 'รางคอนกรีตรูปตัวยูข้างถนน ช่วยเร่งระบายน้ำผิวดินไปสู่บ่อพักหรือคลอง',
    placementHint: 'วางได้บนทางเท้า สวน หรือพื้นที่ระบบ',
    allowedKinds: ['sidewalk', 'utility', 'park', 'road_ew', 'road_ns'],
    color: '#22d3ee',
  },
  retention: {
    id: 'retention',
    name: 'บ่อกักเก็บน้ำ',
    shortName: 'บ่อกักเก็บ',
    cost: 120_000,
    capacity: 50,
    description: 'หน่วงและกักเก็บน้ำฝนชั่วคราว ช่วยลดระดับน้ำท่วมช่วงฝนตกหนักสุดขีด',
    placementHint: 'วางได้ในสวนสาธารณะ ทางเท้ากว้าง หรือพื้นที่ระบบ',
    allowedKinds: ['park', 'utility', 'sidewalk'],
    color: '#0284c7',
  },
  pump: {
    id: 'pump',
    name: 'เครื่องสูบน้ำ',
    shortName: 'เครื่องสูบน้ำ',
    cost: 150_000,
    capacity: 95,
    description: 'สูบน้ำจากระบบระบายออกสู่คลองระบายน้ำฝั่งตะวันออกอย่างรวดเร็ว',
    placementHint: 'วางได้ในพื้นที่ระบบหรือริมคลองฝั่งตะวันออก (คอลัมน์ 8-9)',
    allowedKinds: ['utility', 'sidewalk', 'park', 'road_ew', 'road_ns'],
    color: '#f59e0b',
  },
};

export const EQUIPMENT_ORDER: Exclude<EquipmentType, 'none'>[] = [
  'pipe',
  'grate',
  'chamber',
  'channel',
  'retention',
  'pump',
];

export const FLOOD_ZONES: FloodZoneDef[] = [
  {
    id: 'A',
    name: 'โซน A: แยกตลาดกลางเมือง',
    shortName: 'แยกตลาดกลาง',
    col: 4,
    row: 4,
    radius: 2,
    causeLabel: 'ท่อระบายน้ำอุดตัน',
    question: 'จากการสำรวจพบเศษขยะและใบไม้ปิดทับตะแกรงรับน้ำริมถนน ทำให้มีน้ำขังสูงบริเวณแยกตลาดกลางเมือง สาเหตุหลักคือข้อใด?',
    options: [
      { id: 'clogged', text: 'ท่อระบายน้ำและตะแกรงรับน้ำอุดตัน' },
      { id: 'no_sun', text: 'แสงแดดส่องไม่ถึงพื้นถนน' },
      { id: 'too_many_trees', text: 'ต้นไม้ริมทางเท้ามีจำนวนมากเกินไป' },
      { id: 'road_paint', text: 'สีเส้นจราจรไม่สะท้อนแสง' },
    ],
    correctOptionId: 'clogged',
    explanation: 'ขยะและใบไม้ที่อุดตันตะแกรงทำให้ความสามารถในการรับน้ำลงท่อลดลงอย่างมาก จนน้ำล้นท่วมขังผิวจราจร ต้องทำความสะอาดและติดตั้งตะแกรงรับน้ำใหม่',
  },
  {
    id: 'B',
    name: 'โซน B: ถนนสายหลักฝั่งตะวันตก',
    shortName: 'ถนนตะวันตก',
    col: 1,
    row: 4,
    radius: 2,
    causeLabel: 'ระบบระบายน้ำไม่เพียงพอ',
    question: 'ถนน 4 เลนฝั่งตะวันตกมีปริมาณน้ำหลากมากแต่มีท่อระบายน้ำขนาดเล็กและไม่เชื่อมต่อกัน สาเหตุหลักคือข้อใด?',
    options: [
      { id: 'insufficient', text: 'ระบบระบายน้ำไม่เพียงพอและขาดการเชื่อมต่อ' },
      { id: 'car_color', text: 'รถยนต์บนถนนมีขนาดใหญ่เกินไป' },
      { id: 'sky_color', text: 'ท้องฟ้ามีเมฆสีเทาเข้ม' },
      { id: 'sidewalk_flat', text: 'ทางเท้ามีความกว้างเกินไป' },
    ],
    correctOptionId: 'insufficient',
    explanation: 'เมื่อฝนตกหนัก ระบบท่อขนาดเล็กหรือไม่เชื่อมต่อไม่สามารถลำเลียงน้ำออกได้ทัน ต้องเสริมท่อระบายน้ำ รางระบายน้ำ และบ่อพักน้ำให้ต่อเนื่องกัน',
  },
  {
    id: 'C',
    name: 'โซน C: ชุมชนและทางออกคลองฝั่งตะวันออก',
    shortName: 'ริมคลองตะวันออก',
    col: 8,
    row: 5,
    radius: 2,
    causeLabel: 'ไม่มีพื้นที่กักเก็บน้ำ',
    question: 'พื้นที่ฝั่งตะวันออกใกล้คลองระบายน้ำไม่สามารถเร่งระบายน้ำช่วงฝนตกหนักได้ทัน เนื่องจากขาดโครงสร้างสำคัญข้อใด?',
    options: [
      { id: 'no_storage', text: 'ไม่มีพื้นที่กักเก็บน้ำและเครื่องสูบน้ำไม่ทำงาน' },
      { id: 'too_many_lamps', text: 'เสาไฟถนนสว่างเกินไป' },
      { id: 'tall_buildings', text: 'อาคารสำนักงานมีความสูงหลายชั้น' },
      { id: 'crosswalk', text: 'มีทางม้าลายข้ามถนนหลายจุด' },
    ],
    correctOptionId: 'no_storage',
    explanation: 'บ่อกักเก็บน้ำช่วยหน่วงน้ำฝนไม่ให้ทะลักเข้าถนนพร้อมกัน และเครื่องสูบน้ำช่วยเร่งระบายน้ำออกสู่คลองเมื่อระดับน้ำสูง',
  },
];

export interface MissionProgress {
  currentMission: 1 | 2 | 3 | 4;
  solvedZones: ('A' | 'B' | 'C')[];
  m1Awarded: boolean;
  m2Awarded: boolean;
  m3Awarded: boolean;
  m4Awarded: boolean;
  bonusAwarded: boolean;
  m3TestPassed: boolean;
  m4TestPassed: boolean;
  stormTimer: number; // seconds elapsed in mission 4 active storm test
  testActive: boolean;
}

export interface HudSnapshot {
  screen: ScreenMode;
  playerName: string;
  score: number;
  budgetBonus: number;
  budget: number;
  spent: number;
  rainfall: number; // mm/hr
  waterLevel: number; // cm average across road network
  drainageCapacity: number; // L/s
  requiredCapacity: number; // L/s
  installedCount: number;
  connectedCount: number;
  disconnectedCount: number;
  equipmentCounts: Record<Exclude<EquipmentType, 'none'>, number>;
  pumpStatus: PumpStatus;
  systemHealth: SystemHealth;
  efficiency: number; // 0..100 %
  missionsCompleted: number;
  mission: MissionProgress;
  networkConnectedToZone: boolean;
  networkHint: string;
  selectedTool: ToolType;
  xrayMode: boolean;
  compareMode: ViewCompareMode;
  stormClearProgress: number; // 0 = full storm, 1 = sunny clear
  soundEnabled: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'warning' | 'info' | 'error';
}

export const RANK_BANDS = [
  { min: 900, label: 'วิศวกรยอดเยี่ยม', desc: 'ออกแบบระบบระบายน้ำได้สมบูรณ์แบบ คุ้มค่าทรัพยากรสูงสุด' },
  { min: 700, label: 'วิศวกรฝีมือดี', desc: 'แก้ไขปัญหาน้ำท่วมได้สำเร็จ ระบบทำงานอย่างมีประสิทธิภาพ' },
  { min: 500, label: 'วิศวกรมือใหม่', desc: 'เข้าใจพื้นฐานการระบายน้ำ ควรปรับปรุงการเชื่อมต่อเพิ่มเติม' },
  { min: 0, label: 'ต้องพัฒนาระบบเพิ่มเติม', desc: 'ลองวางท่อ บ่อพัก และเครื่องสูบน้ำให้เชื่อมต่อถึงคลองระบายน้ำ' },
];

export function getRankInfo(score: number) {
  for (const band of RANK_BANDS) {
    if (score >= band.min) return band;
  }
  return RANK_BANDS[RANK_BANDS.length - 1];
}

export const HOW_TO_PLAY_STEPS = [
  'กด START GAME เพื่อเริ่มเล่น',
  'สำรวจเมืองและค้นหาจุดที่มีน้ำท่วมขัง',
  'วิเคราะห์สาเหตุของปัญหาน้ำท่วม',
  'เลือกอุปกรณ์ก่อสร้างที่เหมาะสม',
  'วางท่อระบายน้ำและอุปกรณ์ให้เชื่อมต่อกัน',
  'ติดตั้งเครื่องสูบน้ำและบ่อพักน้ำ',
  'กดปุ่ม TEST SYSTEM เพื่อทดสอบระบบ',
  'สังเกตระดับน้ำว่าลดลงหรือไม่',
  'ปรับปรุงระบบหากยังมีน้ำท่วม',
  'ทำภารกิจให้ครบเพื่อรับคะแนนเต็ม 1,000 คะแนน',
];
