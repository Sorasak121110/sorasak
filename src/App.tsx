import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from './game/audio';
import { FloodCityEngine } from './game/FloodCityEngine';
import {
  canPlaceEquipment,
  computeBudgetBonus,
  computeSystemHealth,
  createInitialGrid,
  createInitialMissionProgress,
  evaluateNetwork,
  getRainfallForMission,
  getRequiredCapacityForMission,
  INITIAL_BUDGET,
  isMission2RequirementsMet,
} from './game/simulation';
import {
  EQUIPMENT_CATALOG,
  FLOOD_ZONES,
  HudSnapshot,
  ModalType,
  ScreenMode,
  TileState,
  ToastMessage,
  ToolType,
  ViewCompareMode,
} from './game/types';
import { HudOverlay } from './components/HudOverlay';
import {
  AboutModal,
  HowToPlayModal,
  MainMenuOverlay,
  SummaryOverlay,
  ZoneQuizModal,
} from './components/Modals';

interface GameCoreState {
  screen: ScreenMode;
  playerName: string;
  grid: TileState[][];
  budget: number;
  score: number;
  budgetBonus: number;
  waterLevel: number;
  rainfall: number;
  stormClear: number;
  selectedTool: ToolType;
  xrayMode: boolean;
  compareMode: ViewCompareMode;
  mission: ReturnType<typeof createInitialMissionProgress>;
  soundEnabled: boolean;
}

const STORAGE_NAME_KEY = 'floodcity3d_player_name';

function buildInitialCore(playerName: string, soundEnabled: boolean): GameCoreState {
  return {
    screen: 'menu',
    playerName,
    grid: createInitialGrid(),
    budget: INITIAL_BUDGET,
    score: 0,
    budgetBonus: 0,
    waterLevel: 58,
    rainfall: 68,
    stormClear: 0,
    selectedTool: 'inspect',
    xrayMode: false,
    compareMode: 'live',
    mission: createInitialMissionProgress(),
    soundEnabled,
  };
}

function makeHudSnapshot(core: GameCoreState): HudSnapshot {
  const requiredCapacity = getRequiredCapacityForMission(core.mission.currentMission);
  const evalRes = evaluateNetwork(core.grid, requiredCapacity);
  const missionsCompleted =
    (core.mission.m1Awarded ? 1 : 0) +
    (core.mission.m2Awarded ? 1 : 0) +
    (core.mission.m3Awarded ? 1 : 0) +
    (core.mission.m4Awarded ? 1 : 0);

  return {
    screen: core.screen,
    playerName: core.playerName.trim() || 'วิศวกรโยธา',
    score: core.score,
    budgetBonus: core.budgetBonus,
    budget: core.budget,
    spent: INITIAL_BUDGET - core.budget,
    rainfall: core.rainfall,
    waterLevel: core.waterLevel,
    drainageCapacity: evalRes.drainageCapacity,
    requiredCapacity,
    installedCount: evalRes.installedCount,
    connectedCount: evalRes.connectedCount,
    disconnectedCount: evalRes.disconnectedCount,
    equipmentCounts: evalRes.equipmentCounts,
    pumpStatus: evalRes.pumpStatus,
    systemHealth: computeSystemHealth(core.waterLevel),
    efficiency: evalRes.efficiency,
    missionsCompleted,
    mission: { ...core.mission, solvedZones: [...core.mission.solvedZones] },
    networkConnectedToZone: evalRes.networkConnectedToZone,
    networkHint: evalRes.hint,
    selectedTool: core.selectedTool,
    xrayMode: core.xrayMode,
    compareMode: core.compareMode,
    stormClearProgress: core.stormClear,
    soundEnabled: core.soundEnabled,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FloodCityEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const toastIdRef = useRef(0);
  const hudSyncTimerRef = useRef(0);

  const initialName = (() => {
    try {
      return window.localStorage.getItem(STORAGE_NAME_KEY) || 'วิศวกรโยธา';
    } catch {
      return 'วิศวกรโยธา';
    }
  })();

  const coreRef = useRef<GameCoreState>(buildInitialCore(initialName, true));
  const [hud, setHud] = useState<HudSnapshot>(() => makeHudSnapshot(coreRef.current));
  const [modal, setModal] = useState<ModalType>('none');
  const [activeZoneId, setActiveZoneId] = useState<'A' | 'B' | 'C' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = ++toastIdRef.current;
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2350);
  }, []);

  const pushHud = useCallback(() => {
    const core = coreRef.current;
    setHud(makeHudSnapshot(core));
    engineRef.current?.syncVisualParams({
      waterLevel: core.waterLevel,
      rainfall: core.rainfall,
      stormClear: core.stormClear,
      xrayMode: core.xrayMode,
      compareMode: core.compareMode,
      activeTool: core.selectedTool,
      currentMission: core.mission.currentMission,
      solvedZones: core.mission.solvedZones,
      autoOrbit: core.screen === 'menu',
    });
  }, []);

  const handleZoneClick = useCallback(
    (zoneId: 'A' | 'B' | 'C') => {
      const core = coreRef.current;
      if (core.screen !== 'playing') return;
      soundRef.current?.unlock();
      soundRef.current?.playClick();
      setActiveZoneId(zoneId);
      setModal('quiz');
      engineRef.current?.focusOnZone(zoneId);
    },
    []
  );

  const handleTileClick = useCallback(
    (col: number, row: number) => {
      const core = coreRef.current;
      if (core.screen !== 'playing') return;
      soundRef.current?.unlock();

      const tile = core.grid[row]?.[col];
      if (!tile) return;

      // Inspect mode -> check if clicking a flood zone or existing clogged drain
      if (core.selectedTool === 'inspect') {
        if (tile.clogged) {
          soundRef.current?.playClick();
          showToast('พบตะแกรงอุดตัน! เลือก "ตะแกรงรับน้ำฝน" เพื่อติดตั้งทดแทน', 'warning');
          return;
        }
        if (tile.equipment !== 'none') {
          const spec = EQUIPMENT_CATALOG[tile.equipment];
          const status = tile.connectedToOutlet ? 'เชื่อมต่อระบบหลักแล้ว' : 'ยังไม่เชื่อมต่อคลองระบายน้ำ';
          showToast(`${spec.name} · ${status}`, tile.connectedToOutlet ? 'info' : 'warning');
          return;
        }
        return;
      }

      // Demolish tool -> refund 75%
      if (core.selectedTool === 'demolish') {
        if (tile.equipment === 'none') {
          showToast('ช่องนี้ไม่มีอุปกรณ์ให้รื้อถอน', 'warning');
          return;
        }
        const refund = tile.isPrebuilt ? 0 : Math.round(EQUIPMENT_CATALOG[tile.equipment].cost * 0.75);
        tile.equipment = 'none';
        tile.clogged = false;
        tile.isPrebuilt = false;
        core.budget += refund;
        soundRef.current?.playRemove();
        evaluateNetwork(core.grid, getRequiredCapacityForMission(core.mission.currentMission));
        engineRef.current?.syncEquipmentMeshes(core.grid);
        showToast(refund > 0 ? `รื้อถอนสำเร็จ คืนงบ ${refund.toLocaleString('th-TH')} ฿` : 'รื้อถอนสิ่งกีดขวางสำเร็จ', 'info');
        pushHud();
        return;
      }

      // Place equipment
      const tool = core.selectedTool;
      const check = canPlaceEquipment(tile, tool);
      if (!check.ok) {
        soundRef.current?.playError();
        showToast(check.reason || 'ไม่สามารถวางตำแหน่งนี้ได้', 'error');
        return;
      }

      const spec = EQUIPMENT_CATALOG[tool];
      if (core.budget < spec.cost) {
        soundRef.current?.playError();
        showToast(`งบประมาณไม่เพียงพอ (ต้องการ ${spec.cost.toLocaleString('th-TH')} ฿)`, 'error');
        return;
      }

      tile.equipment = tool;
      tile.clogged = false;
      tile.isPrebuilt = false;
      core.budget -= spec.cost;

      const evalRes = evaluateNetwork(core.grid, getRequiredCapacityForMission(core.mission.currentMission));
      engineRef.current?.syncEquipmentMeshes(core.grid);
      soundRef.current?.playInstall();
      showToast(`ติดตั้งสำเร็จ: ${spec.name}`, 'success');

      // Check Mission 2 completion (award 200 pts ONCE)
      if (!core.mission.m2Awarded && isMission2RequirementsMet(evalRes.equipmentCounts)) {
        core.mission.m2Awarded = true;
        core.score += 200;
        if (core.mission.currentMission === 2) {
          core.mission.currentMission = 3;
          core.rainfall = getRainfallForMission(3, false);
        }
        soundRef.current?.playCorrect();
        window.setTimeout(() => {
          showToast('ภารกิจที่ 2 สำเร็จ! +200 คะแนน · เข้าสู่ด่าน 3 ก่อสร้างและทดสอบระบบ', 'success');
        }, 700);
      }

      pushHud();
    },
    [pushHud, showToast]
  );

  const handleEngineTick = useCallback(
    (dt: number) => {
      const core = coreRef.current;

      // Update ambience sound smoothly
      const pumpOn =
        core.screen === 'playing' &&
        evaluateNetwork(core.grid, getRequiredCapacityForMission(core.mission.currentMission)).pumpStatus === 'running';
      soundRef.current?.updateAmbience(core.rainfall / 110, pumpOn);

      if (core.screen === 'menu') {
        // Gentle flooded showcase
        core.waterLevel = 62;
        core.rainfall = 76;
        core.stormClear = 0;
        return;
      }

      if (core.screen === 'summary') {
        core.stormClear = Math.min(1, core.stormClear + dt * 0.8);
        core.rainfall = 0;
        core.waterLevel = Math.max(0, core.waterLevel - dt * 12);
        engineRef.current?.syncVisualParams({
          waterLevel: core.waterLevel,
          rainfall: core.rainfall,
          stormClear: core.stormClear,
          xrayMode: core.xrayMode,
          compareMode: core.compareMode,
          activeTool: core.selectedTool,
          currentMission: core.mission.currentMission,
          solvedZones: core.mission.solvedZones,
          autoOrbit: false,
        });
        return;
      }

      // Live Hydraulic Balance Simulation
      const reqCap = getRequiredCapacityForMission(core.mission.currentMission);
      const evalRes = evaluateNetwork(core.grid, reqCap);
      const inflowRate = core.rainfall * 0.11; // cm/sec equivalent inflow
      const effectiveDrainRate = evalRes.drainageCapacity * 0.042; // cm/sec equivalent drainage

      if (core.mission.m4Awarded) {
        // Sun comes out after victory!
        core.rainfall = Math.max(0, core.rainfall - dt * 45);
        core.stormClear = Math.min(1, core.stormClear + dt * 0.45);
        core.waterLevel = Math.max(0, core.waterLevel - dt * 14);
      } else {
        const net = inflowRate - effectiveDrainRate;
        const speedMult = core.mission.testActive ? 1.85 : 0.42;
        core.waterLevel = Math.max(0, Math.min(92, core.waterLevel + net * speedMult * dt));

        // Mission 3 active test pass detection
        if (
          core.mission.currentMission === 3 &&
          core.mission.testActive &&
          !core.mission.m3Awarded &&
          evalRes.networkConnectedToZone &&
          evalRes.hasPumpAtOutlet
        ) {
          if (core.waterLevel <= 28 || (evalRes.drainageCapacity >= reqCap && core.waterLevel <= 40)) {
            core.mission.m3Awarded = true;
            core.mission.m3TestPassed = true;
            core.mission.testActive = false;
            core.score += 300;
            core.mission.currentMission = 4;
            core.rainfall = getRainfallForMission(4, false);
            core.waterLevel = Math.max(core.waterLevel, 48); // new cloudburst surge!
            soundRef.current?.playCorrect();
            showToast('ภารกิจที่ 3 สำเร็จ! +300 คะแนน · เตรียมรับมือพายุฝนตกหนักด่าน 4', 'success');
            pushHud();
          }
        }

        // Mission 4 heavy storm test pass detection
        if (
          core.mission.currentMission === 4 &&
          core.mission.testActive &&
          !core.mission.m4Awarded
        ) {
          core.mission.stormTimer += dt;
          if (
            evalRes.networkConnectedToZone &&
            evalRes.hasPumpAtOutlet &&
            evalRes.drainageCapacity >= reqCap * 0.9 &&
            core.waterLevel <= 14 &&
            core.mission.stormTimer >= 2.2
          ) {
            core.mission.m4Awarded = true;
            core.mission.m4TestPassed = true;
            core.mission.testActive = false;
            core.score += 300;
            if (!core.mission.bonusAwarded) {
              core.mission.bonusAwarded = true;
              const bonus = computeBudgetBonus(core.budget);
              core.budgetBonus = bonus;
              core.score += bonus;
            }
            core.compareMode = 'live';
            core.xrayMode = false;
            core.rainfall = 0;
            soundRef.current?.playVictory();
            showToast('แก้ไขปัญหาน้ำท่วมสำเร็จ! ท้องฟ้าแจ่มใสแล้ว', 'success');
            pushHud();
            window.setTimeout(() => {
              coreRef.current.screen = 'summary';
              pushHud();
            }, 2200);
          }
        }
      }

      // Throttle React HUD re-renders (~6 Hz) while 3D stays 60fps smooth
      hudSyncTimerRef.current += dt;
      if (hudSyncTimerRef.current >= 0.16) {
        hudSyncTimerRef.current = 0;
        engineRef.current?.syncVisualParams({
          waterLevel: core.waterLevel,
          rainfall: core.rainfall,
          stormClear: core.stormClear,
          xrayMode: core.xrayMode,
          compareMode: core.compareMode,
          activeTool: core.selectedTool,
          currentMission: core.mission.currentMission,
          solvedZones: core.mission.solvedZones,
          autoOrbit: false,
        });
        setHud(makeHudSnapshot(core));
      }
    },
    [pushHud, showToast]
  );

  // Mount Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    soundRef.current = new SoundEngine();

    const engine = new FloodCityEngine(mountRef.current, coreRef.current.grid, {
      onTileClick: (c, r) => handleTileClick(c, r),
      onZoneClick: (z) => handleZoneClick(z),
      onHoverTile: () => {},
      onTick: (dt) => handleEngineTick(dt),
    });
    engineRef.current = engine;
    pushHud();

    return () => {
      engine.dispose();
      engineRef.current = null;
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, [handleEngineTick, handleTileClick, handleZoneClick, pushHud]);

  const handleStartGame = () => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    const core = coreRef.current;
    const name = core.playerName.trim() || 'วิศวกรโยธา';
    try {
      window.localStorage.setItem(STORAGE_NAME_KEY, name);
    } catch {
      // Ignore storage error
    }
    const fresh = buildInitialCore(name, core.soundEnabled);
    fresh.screen = 'playing';
    fresh.selectedTool = 'inspect';
    coreRef.current = fresh;
    engineRef.current?.syncEquipmentMeshes(fresh.grid);
    engineRef.current?.resetCamera();
    setModal('none');
    pushHud();
    showToast('เริ่มภารกิจที่ 1: คลิกที่หมุด A, B, C เพื่อสำรวจสาเหตุน้ำท่วม', 'info');
  };

  const handleAnswerZone = (zoneId: 'A' | 'B' | 'C', correct: boolean) => {
    const core = coreRef.current;
    if (!correct) {
      soundRef.current?.playError();
      return;
    }
    soundRef.current?.playCorrect();
    if (!core.mission.solvedZones.includes(zoneId)) {
      core.mission.solvedZones.push(zoneId);
    }

    if (core.mission.solvedZones.length === 3 && !core.mission.m1Awarded) {
      core.mission.m1Awarded = true;
      core.score += 100;
      core.mission.currentMission = 2;
      core.rainfall = getRainfallForMission(2, false);
      core.xrayMode = true; // Auto-reveal underground pipes for design stage!
      core.selectedTool = 'pipe';
      window.setTimeout(() => {
        showToast('ภารกิจที่ 1 สำเร็จ! +100 คะแนน · เข้าสู่ด่าน 2 ออกแบบระบบระบายน้ำ', 'success');
      }, 450);
    }
    pushHud();
  };

  const handleTestSystem = () => {
    soundRef.current?.unlock();
    const core = coreRef.current;
    if (core.screen !== 'playing') return;

    const reqCap = getRequiredCapacityForMission(core.mission.currentMission);
    const evalRes = evaluateNetwork(core.grid, reqCap);
    core.compareMode = 'live';

    if (core.mission.currentMission === 1) {
      soundRef.current?.playError();
      showToast('กรุณาสำรวจจุดน้ำท่วม A, B, C ให้ครบก่อนทดสอบระบบ', 'warning');
      return;
    }

    if (!evalRes.hasPumpAtOutlet) {
      soundRef.current?.playError();
      core.mission.testActive = false;
      showToast('ระบบยังไม่พร้อม: กรุณาติดตั้งเครื่องสูบน้ำริมคลองฝั่งตะวันออก (คอลัมน์ 8-9)', 'error');
      pushHud();
      return;
    }

    if (!evalRes.networkConnectedToZone) {
      soundRef.current?.playError();
      core.mission.testActive = false;
      showToast('ท่อยังไม่เชื่อมต่อจากจุดน้ำท่วมไปยังเครื่องสูบน้ำ กรุณาวางท่อหรือบ่อพักเพิ่ม', 'warning');
      pushHud();
      return;
    }

    soundRef.current?.playWaterFlow();
    core.mission.testActive = true;
    core.mission.stormTimer = 0;

    if (core.mission.currentMission === 2 && !core.mission.m2Awarded) {
      showToast('กำลังทดสอบการไหลของน้ำ... ติดตั้งอุปกรณ์ให้ครบทุกชนิดเพื่อรับ 200 คะแนน', 'info');
    } else if (core.mission.currentMission === 3) {
      core.rainfall = getRainfallForMission(3, false);
      showToast('เริ่มทดสอบระบบระบายน้ำ! น้ำกำลังไหลเข้าท่อและถูกสูบออกสู่คลอง', 'info');
    } else if (core.mission.currentMission === 4) {
      core.rainfall = getRainfallForMission(4, false);
      core.waterLevel = Math.max(core.waterLevel, 55);
      if (evalRes.drainageCapacity < reqCap * 0.9) {
        showToast(
          `พายุเข้าแล้ว! กำลังระบายปัจจุบัน ${evalRes.drainageCapacity}/${reqCap} L/s แนะนำเพิ่มบ่อกักเก็บหรือท่อ`,
          'warning'
        );
      } else {
        showToast('พายุฝนตกหนักกำลังทดสอบระบบ! สังเกตระดับน้ำที่ลดลง', 'info');
      }
    }
    pushHud();
  };

  const handleToggleSound = () => {
    soundRef.current?.unlock();
    const next = !coreRef.current.soundEnabled;
    coreRef.current.soundEnabled = next;
    soundRef.current?.setEnabled(next);
    if (next) soundRef.current?.playClick();
    pushHud();
  };

  const handleSelectTool = (tool: ToolType) => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    coreRef.current.selectedTool = tool;
    // Automatically show underground view when selecting underground equipment
    if (tool === 'pipe' || tool === 'chamber') {
      coreRef.current.xrayMode = true;
    }
    pushHud();
  };

  const handleToggleXray = () => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    coreRef.current.xrayMode = !coreRef.current.xrayMode;
    pushHud();
  };

  const handleSetCompare = (mode: ViewCompareMode) => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    coreRef.current.compareMode = mode;
    pushHud();
  };

  const handleGoMenu = () => {
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    coreRef.current.screen = 'menu';
    coreRef.current.compareMode = 'live';
    coreRef.current.xrayMode = false;
    setModal('none');
    pushHud();
  };

  const handlePlayerNameChange = (name: string) => {
    coreRef.current.playerName = name;
    setHud(makeHudSnapshot(coreRef.current));
  };

  const activeZone = activeZoneId ? FLOOD_ZONES.find((z) => z.id === activeZoneId) || null : null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Dedicated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Main Menu Overlay */}
      {hud.screen === 'menu' && (
        <MainMenuOverlay
          playerName={hud.playerName}
          onPlayerNameChange={handlePlayerNameChange}
          soundEnabled={hud.soundEnabled}
          onStart={handleStartGame}
          onOpenHowTo={() => {
            soundRef.current?.unlock();
            soundRef.current?.playClick();
            setModal('howto');
          }}
          onOpenAbout={() => {
            soundRef.current?.unlock();
            soundRef.current?.playClick();
            setModal('about');
          }}
          onToggleSound={handleToggleSound}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.screen === 'playing' && (
        <HudOverlay
          hud={hud}
          onSelectTool={handleSelectTool}
          onToggleXray={handleToggleXray}
          onSetCompare={handleSetCompare}
          onTestSystem={handleTestSystem}
          onToggleSound={handleToggleSound}
          onOpenHowTo={() => setModal('howto')}
          onGoMenu={handleGoMenu}
          onFocusZone={(id) => {
            engineRef.current?.focusOnZone(id);
            handleZoneClick(id);
          }}
          onPan={(dx, dz) => engineRef.current?.panBy(dx, dz)}
          onRotate={(dYaw) => engineRef.current?.rotateBy(dYaw)}
          onZoom={(delta) => engineRef.current?.zoomBy(delta)}
          onResetCamera={() => engineRef.current?.resetCamera()}
          onInstallCenter={() => engineRef.current?.installAtHoveredOrCenter()}
        />
      )}

      {/* Mission Completed Summary Screen */}
      {hud.screen === 'summary' && (
        <SummaryOverlay
          hud={hud}
          onSetCompare={handleSetCompare}
          onPlayAgain={handleStartGame}
          onMainMenu={handleGoMenu}
        />
      )}

      {/* Modals */}
      {modal === 'howto' && <HowToPlayModal onClose={() => setModal('none')} />}
      {modal === 'about' && <AboutModal onClose={() => setModal('none')} />}
      {modal === 'quiz' && activeZone && (
        <ZoneQuizModal
          zone={activeZone}
          alreadySolved={hud.mission.solvedZones.includes(activeZone.id)}
          onAnswer={(correct) => handleAnswerZone(activeZone.id, correct)}
          onClose={() => {
            setModal('none');
            setActiveZoneId(null);
          }}
        />
      )}

      {/* Floating Feedback Toast */}
      {toast && (
        <div
          key={toast.id}
          className={`toast-anim pointer-events-none fixed left-1/2 top-24 z-40 rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold shadow-xl whitespace-nowrap ${
            toast.tone === 'success'
              ? 'border-emerald-400 bg-emerald-950/95 text-emerald-100'
              : toast.tone === 'error'
                ? 'border-rose-400 bg-rose-950/95 text-rose-100'
                : toast.tone === 'warning'
                  ? 'border-amber-400 bg-amber-950/95 text-amber-100'
                  : 'border-sky-400 bg-slate-950/95 text-sky-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
