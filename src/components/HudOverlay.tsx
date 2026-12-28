import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  Gamepad2,
  HelpCircle,
  Home,
  Layers,
  Play,
  RotateCcw,
  RotateCw,
  Trash2,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  AlertTriangle,
  OctagonAlert,
  Hammer,
} from 'lucide-react';
import {
  EQUIPMENT_CATALOG,
  EQUIPMENT_ORDER,
  EquipmentType,
  FLOOD_ZONES,
  HudSnapshot,
  ToolType,
  ViewCompareMode,
} from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onSelectTool: (tool: ToolType) => void;
  onToggleXray: () => void;
  onSetCompare: (mode: ViewCompareMode) => void;
  onTestSystem: () => void;
  onToggleSound: () => void;
  onOpenHowTo: () => void;
  onGoMenu: () => void;
  onFocusZone: (zoneId: 'A' | 'B' | 'C') => void;
  onPan: (dx: number, dz: number) => void;
  onRotate: (dYaw: number) => void;
  onZoom: (delta: number) => void;
  onResetCamera: () => void;
  onInstallCenter: () => void;
  onAdvanceMission?: () => void;
}

function getEquipmentIcon(id: Exclude<EquipmentType, 'none'>) {
  switch (id) {
    case 'pipe':
      return <Layers className="w-4 h-4" />;
    case 'grate':
      return <Waves className="w-4 h-4" />;
    case 'chamber':
      return <Droplets className="w-4 h-4" />;
    case 'channel':
      return <ArrowRight className="w-4 h-4" />;
    case 'retention':
      return <CloudRain className="w-4 h-4" />;
    case 'pump':
      return <RotateCw className="w-4 h-4" />;
  }
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onSelectTool,
  onToggleXray,
  onSetCompare,
  onTestSystem,
  onToggleSound,
  onOpenHowTo,
  onGoMenu,
  onFocusZone,
  onPan,
  onRotate,
  onZoom,
  onResetCamera,
  onInstallCenter,
}) => {
  const [dockOpen, setDockOpen] = useState(true);
  const [touchOpen, setTouchOpen] = useState(false);

  const healthMeta =
    hud.systemHealth === 'normal'
      ? {
          label: 'ปกติ',
          cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/60',
          icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
        }
      : hud.systemHealth === 'warning'
        ? {
            label: 'เฝ้าระวัง',
            cls: 'text-amber-300 border-amber-500/40 bg-amber-950/60',
            icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
          }
        : {
            label: 'น้ำท่วม',
            cls: 'text-rose-300 border-rose-500/40 bg-rose-950/60',
            icon: <OctagonAlert className="w-3.5 h-3.5 shrink-0" />,
          };

  const pumpLabel =
    hud.pumpStatus === 'running'
      ? { text: 'ทำงานปกติ', cls: 'text-emerald-300' }
      : hud.pumpStatus === 'standby'
        ? { text: 'รอเชื่อมจุดน้ำท่วม', cls: 'text-amber-300' }
        : hud.pumpStatus === 'disconnected'
          ? { text: 'ยังไม่เชื่อมคลอง', cls: 'text-rose-300' }
          : { text: 'ยังไม่ติดตั้ง', cls: 'text-slate-400' };

  const missionTitle =
    hud.mission.currentMission === 1
      ? 'ด่าน 1/4: สำรวจปัญหาน้ำท่วม'
      : hud.mission.currentMission === 2
        ? 'ด่าน 2/4: ออกแบบระบบระบายน้ำ'
        : hud.mission.currentMission === 3
          ? 'ด่าน 3/4: ก่อสร้างและทดสอบระบบ'
          : 'ด่าน 4/4: ทดสอบฝนตกหนัก';

  const missionProgressPct = Math.min(100, Math.round((hud.score / 1000) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* TOP BAR: Status Metrics + Quick Controls */}
      <div className="flex flex-col gap-1.5 p-2.5 sm:p-3">
        <div className="pointer-events-auto mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 shadow-lg">
          {/* Left: Real-time Hydro Status Metrics */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <CloudRain className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-slate-400">ปริมาณฝน</span>
              <span className="font-mono-num font-semibold text-white">{Math.round(hud.rainfall)} mm/ชม.</span>
            </div>

            <div className={`flex items-center gap-1.5 rounded-md border px-2 py-0.5 whitespace-nowrap ${healthMeta.cls}`}>
              {healthMeta.icon}
              <span>ระดับน้ำ</span>
              <span className="font-mono-num font-semibold">{hud.waterLevel.toFixed(1)} ซม.</span>
              <span>· {healthMeta.label}</span>
            </div>

            <div className="hidden md:flex items-center gap-1.5 whitespace-nowrap">
              <Waves className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">ระบายได้</span>
              <span className="font-mono-num font-semibold text-cyan-200">
                {hud.drainageCapacity}/{hud.requiredCapacity} L/s
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-1.5 whitespace-nowrap">
              <Wrench className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-400">อุปกรณ์</span>
              <span className="font-mono-num font-semibold text-white">{hud.installedCount} ชิ้น</span>
            </div>

            <div className="hidden xl:flex items-center gap-1.5 whitespace-nowrap">
              <RotateCw className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-400">เครื่องสูบ:</span>
              <span className={`font-semibold ${pumpLabel.cls}`}>{pumpLabel.text}</span>
            </div>
          </div>

          {/* Right: Budget, Score, Sound, Menu */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="whitespace-nowrap text-right">
              <span className="hidden sm:inline text-slate-400 mr-1.5">งบ</span>
              <span className="font-mono-num font-semibold text-emerald-300">
                {hud.budget.toLocaleString('th-TH')} ฿
              </span>
            </div>

            <div className="h-4 w-px bg-slate-700" aria-hidden="true" />

            <div className="whitespace-nowrap">
              <span className="hidden sm:inline text-slate-400 mr-1.5">คะแนน</span>
              <span className="font-display font-mono-num text-sm font-bold text-amber-300">
                {hud.score}
              </span>
              <span className="font-mono-num text-slate-400">/1,000</span>
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              title={hud.soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors shrink-0"
            >
              {hud.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
            </button>
            <button
              type="button"
              onClick={onOpenHowTo}
              title="วิธีเล่น"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onGoMenu}
              title="หน้าหลัก"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 transition-colors shrink-0"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Second slim bar: Mission objective & View Toggles */}
        <div className="pointer-events-auto mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-950/88 px-3 py-1.5 text-xs">
            <span className="font-display font-semibold text-sky-300 whitespace-nowrap">
              {missionTitle}
            </span>
            <div className="hidden sm:block h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-all duration-300"
                style={{ width: `${missionProgressPct}%` }}
              />
            </div>

            {hud.mission.currentMission === 1 && (
              <div className="flex items-center gap-1.5">
                {FLOOD_ZONES.map((z) => {
                  const done = hud.mission.solvedZones.includes(z.id);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => onFocusZone(z.id)}
                      className={`px-2 py-0.5 rounded font-medium whitespace-nowrap transition-colors ${
                        done
                          ? 'bg-emerald-900/70 text-emerald-300 border border-emerald-500/40'
                          : 'bg-rose-900/70 text-rose-200 border border-rose-500/40 hover:bg-rose-800/80'
                      }`}
                    >
                      {done ? `✓ โซน ${z.id}` : `สำรวจโซน ${z.id}`}
                    </button>
                  );
                })}
              </div>
            )}

            {hud.mission.currentMission === 2 && (
              <span className="text-slate-300 whitespace-nowrap">
                ท่อ {hud.equipmentCounts.pipe}/2 · ตะแกรง {hud.equipmentCounts.grate}/1 · บ่อพัก {hud.equipmentCounts.chamber}/1 · ราง {hud.equipmentCounts.channel}/1 · กักเก็บ {hud.equipmentCounts.retention}/1 · ปั๊ม {hud.equipmentCounts.pump}/1
              </span>
            )}

            {(hud.mission.currentMission === 3 || hud.mission.currentMission === 4) && (
              <span className="text-slate-300 max-w-[44ch] truncate">
                {hud.networkHint}
              </span>
            )}
          </div>

          {/* Right view controls: X-Ray underground + Before/After + Mobile controls toggle */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleXray}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                hud.xrayMode
                  ? 'border-cyan-400 bg-cyan-950/90 text-cyan-200'
                  : 'border-slate-700 bg-slate-950/88 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>มุมมองใต้ดิน</span>
            </button>

            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950/88 p-0.5 text-[11px]">
              {(
                [
                  { id: 'before', label: 'ก่อนแก้' },
                  { id: 'live', label: 'จริง' },
                  { id: 'after', label: 'หลังแก้' },
                ] as { id: ViewCompareMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSetCompare(m.id)}
                  className={`px-2 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                    hud.compareMode === m.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setTouchOpen((v) => !v)}
              title="ปุ่มควบคุมมือถือ"
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                touchOpen
                  ? 'border-amber-400 bg-amber-950/80 text-amber-200'
                  : 'border-slate-700 bg-slate-950/88 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ปุ่มควบคุม</span>
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE / TOUCH ON-SCREEN CONTROLS (optional drawer on bottom-left/right corners) */}
      {touchOpen && (
        <div className="pointer-events-auto fixed bottom-36 sm:bottom-28 left-3 right-3 z-20 flex items-end justify-between gap-2">
          {/* Directional Pan Pad */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-700 bg-slate-950/90 p-1.5 shadow-lg">
            <div />
            <button
              type="button"
              onClick={() => onPan(0, -4.5)}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
              aria-label="เดินหน้า"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />
            <button
              type="button"
              onClick={() => onPan(-4.5, 0)}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
              aria-label="ซ้าย"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-sky-300 border border-slate-700 active:bg-slate-800"
              aria-label="รีเซ็ตมุมกล้อง"
            >
              <Compass className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onPan(4.5, 0)}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
              aria-label="ขวา"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div />
            <button
              type="button"
              onClick={() => onPan(0, 4.5)}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
              aria-label="ถอยหลัง"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <div />
          </div>

          {/* Camera Rotate, Zoom & Install */}
          <div className="flex flex-col items-end gap-1.5 rounded-xl border border-slate-700 bg-slate-950/90 p-1.5 shadow-lg">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onRotate(-0.35)}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
                aria-label="หมุนซ้าย"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onRotate(0.35)}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
                aria-label="หมุนขวา"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onZoom(-7)}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
                aria-label="ซูมเข้า"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onZoom(7)}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-white active:bg-sky-600"
                aria-label="ซูมออก"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={onInstallCenter}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white active:bg-emerald-500"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>ติดตั้ง</span>
            </button>
          </div>
        </div>
      )}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK */}
      <div className="mx-auto flex w-full max-w-[1040px] flex-col items-center px-2 pb-2.5">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700 bg-slate-950/92 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'ซ่อนแผงอุปกรณ์' : 'แสดงแผงอุปกรณ์'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto clean-scroll flex w-full items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-700/90 bg-slate-950/92 p-2 shadow-2xl">
            {/* Inspect Tool */}
            <button
              type="button"
              onClick={() => onSelectTool('inspect')}
              className={`flex min-w-[66px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-2 py-2 text-[11px] transition-colors ${
                hud.selectedTool === 'inspect'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span className="font-medium whitespace-nowrap">สำรวจ</span>
              <span className="text-[10px] text-slate-400">คลิกดู</span>
            </button>

            <div className="h-10 w-px shrink-0 bg-slate-800" aria-hidden="true" />

            {/* 6 Equipment Catalog Items */}
            {EQUIPMENT_ORDER.map((eqId) => {
              const spec = EQUIPMENT_CATALOG[eqId];
              const active = hud.selectedTool === eqId;
              const affordable = hud.budget >= spec.cost;
              return (
                <button
                  key={eqId}
                  type="button"
                  onClick={() => onSelectTool(eqId)}
                  title={`${spec.name}: ${spec.description} (${spec.placementHint})`}
                  className={`flex min-w-[82px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/25 text-white'
                      : affordable
                        ? 'border-slate-700/80 bg-slate-900 text-slate-200 hover:bg-slate-800'
                        : 'border-slate-800 bg-slate-950 text-slate-500 opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    {getEquipmentIcon(eqId)}
                    <span className="font-semibold whitespace-nowrap">{spec.shortName}</span>
                  </div>
                  <span className="font-mono-num text-[10px] text-emerald-300">
                    {(spec.cost / 1000).toLocaleString('th-TH')}k ฿
                  </span>
                </button>
              );
            })}

            {/* Demolish Tool */}
            <button
              type="button"
              onClick={() => onSelectTool('demolish')}
              title="รื้อถอนอุปกรณ์ (คืนเงิน 75%)"
              className={`flex min-w-[66px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-2 py-2 text-[11px] transition-colors ${
                hud.selectedTool === 'demolish'
                  ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                  : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span className="font-medium whitespace-nowrap">รื้อถอน</span>
              <span className="text-[10px] text-rose-300">คืน 75%</span>
            </button>

            <div className="h-10 w-px shrink-0 bg-slate-800" aria-hidden="true" />

            {/* TEST SYSTEM Primary Action Button */}
            <button
              type="button"
              onClick={onTestSystem}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 font-display text-xs sm:text-sm font-bold whitespace-nowrap shadow-md transition-colors ${
                hud.mission.testActive
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>TEST SYSTEM</span>
            </button>
          </div>
        )}

        {/* Selected tool subtle single-line hint */}
        {dockOpen && hud.selectedTool !== 'inspect' && (
          <div className="mt-1 rounded bg-slate-950/85 px-2.5 py-0.5 text-[11px] text-slate-300">
            {hud.selectedTool === 'demolish'
              ? 'คลิกที่อุปกรณ์ที่ต้องการรื้อถอน (คืนงบประมาณ 75%)'
              : `${EQUIPMENT_CATALOG[hud.selectedTool].name}: ${EQUIPMENT_CATALOG[hud.selectedTool].placementHint}`}
          </div>
        )}
      </div>
    </div>
  );
};
