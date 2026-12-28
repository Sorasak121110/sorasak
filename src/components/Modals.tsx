import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Info,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Home,
} from 'lucide-react';
import {
  FloodZoneDef,
  getRankInfo,
  HOW_TO_PLAY_STEPS,
  HudSnapshot,
  ViewCompareMode,
} from '../game/types';

interface MainMenuProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  soundEnabled: boolean;
  onStart: () => void;
  onOpenHowTo: () => void;
  onOpenAbout: () => void;
  onToggleSound: () => void;
}

export const MainMenuOverlay: React.FC<MainMenuProps> = ({
  playerName,
  onPlayerNameChange,
  soundEnabled,
  onStart,
  onOpenHowTo,
  onOpenAbout,
  onToggleSound,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-slate-950/65 via-slate-950/40 to-slate-950/85 p-4 text-center">
      <div className="modal-in flex w-full max-w-2xl flex-col items-center">
        <p className="mb-2 text-xs sm:text-sm font-medium tracking-wide text-sky-200">
          เกมจำลอง 3 มิติเชิงวิศวกรรมโยธาเพื่อการเรียนรู้
        </p>

        <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
          FLOOD CITY 3D
        </h1>
        <h2 className="font-display mt-1 text-xl sm:text-3xl font-semibold text-amber-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
          ภารกิจวิศวกรพิชิตน้ำท่วม
        </h2>

        {/* Compact player name input */}
        <div className="mt-6 flex w-full max-w-xs flex-col items-start gap-1">
          <label htmlFor="playerName" className="text-xs font-medium text-slate-200">
            ชื่อผู้เล่น / วิศวกรโยธา
          </label>
          <input
            id="playerName"
            type="text"
            value={playerName}
            maxLength={32}
            onChange={(e) => onPlayerNameChange(e.target.value)}
            placeholder="กรอกชื่อของคุณ"
            className="w-full rounded-lg border border-slate-500/70 bg-slate-950/85 px-3 py-2 text-sm text-white placeholder-slate-400 outline-none focus:border-sky-400"
          />
        </div>

        {/* 4 Required Main Menu Buttons */}
        <div className="mt-5 flex w-full max-w-md flex-col gap-2.5 sm:grid sm:grid-cols-2">
          <button
            type="button"
            onClick={onStart}
            className="sm:col-span-2 flex items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-6 py-3.5 font-display text-lg font-bold text-slate-950 shadow-xl hover:bg-amber-300 active:scale-[0.98] transition-all"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>START GAME (เริ่มเกม)</span>
          </button>

          <button
            type="button"
            onClick={onOpenHowTo}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-500/70 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-sky-300" />
            <span>HOW TO PLAY (วิธีเล่น)</span>
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-500/70 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <Info className="w-4 h-4 text-cyan-300" />
            <span>ABOUT (เกี่ยวกับเกม)</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="sm:col-span-2 flex items-center justify-center gap-2 rounded-xl border border-slate-600/70 bg-slate-950/85 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-slate-900 transition-colors"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-emerald-400" />
                <span>SOUND ON (เปิดเสียงอยู่)</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-rose-400" />
                <span>SOUND OFF (ปิดเสียงอยู่)</span>
              </>
            )}
          </button>
        </div>

        {/* Creator Credits on Main Menu */}
        <div className="mt-8 rounded-lg border border-slate-600/50 bg-slate-950/80 px-5 py-2.5 text-sm text-slate-200">
          <span className="font-medium text-white">ชื่อ-สกุล: นายสรศักดิ์ อันทะศรี</span>
          <span className="mx-2 text-slate-500">·</span>
          <span className="font-medium text-sky-300">ชั้น: ม.4/12</span>
        </div>
      </div>
    </div>
  );
};

interface ModalFrameProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalFrame: React.FC<ModalFrameProps> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
    <div className="modal-in clean-scroll max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6 text-slate-100 shadow-2xl">
      <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <h3 className="font-display text-lg sm:text-xl font-bold text-white">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          aria-label="ปิดหน้าต่าง"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const HowToPlayModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalFrame title="วิธีเล่น (HOW TO PLAY)" onClose={onClose}>
    <ol className="space-y-2 text-sm text-slate-200">
      {HOW_TO_PLAY_STEPS.map((step, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sky-500/20 text-xs font-semibold text-sky-300">
            {i + 1}
          </span>
          <span>{step}</span>
        </li>
      ))}
    </ol>

    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-xs">
      <div className="rounded-lg bg-slate-950/70 p-3">
        <h4 className="font-display mb-1.5 font-semibold text-amber-300">การควบคุมบนคอมพิวเตอร์</h4>
        <ul className="space-y-1 text-slate-300">
          <li>W / S / A / D : เลื่อนมุมมองเมือง</li>
          <li>ลากเมาส์ : หมุนมุมมอง 3 มิติ</li>
          <li>ลูกกลิ้งเมาส์ : ซูมเข้า / ซูมออก</li>
          <li>คลิกซ้าย : เลือกสำรวจ / วางอุปกรณ์</li>
        </ul>
      </div>
      <div className="rounded-lg bg-slate-950/70 p-3">
        <h4 className="font-display mb-1.5 font-semibold text-cyan-300">การควบคุมบนโทรศัพท์มือถือ</h4>
        <ul className="space-y-1 text-slate-300">
          <li>กดปุ่ม “ปุ่มควบคุม” มุมขวาบนเพื่อเปิดแผงลูกศร</li>
          <li>ลากนิ้วเพื่อหมุนมุมกล้อง / บีบ 2 นิ้วเพื่อซูม</li>
          <li>แตะเลือกอุปกรณ์ด้านล่าง แล้วแตะบนเมืองเพื่อติดตั้ง</li>
        </ul>
      </div>
    </div>

    <div className="mt-5 flex justify-end">
      <button
        type="button"
        onClick={onClose}
        className="rounded-lg bg-sky-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
      >
        เข้าใจแล้ว
      </button>
    </div>
  </ModalFrame>
);

export const AboutModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalFrame title="เกี่ยวกับเกม (ABOUT)" onClose={onClose}>
    <div className="space-y-4 text-sm text-slate-200">
      <div>
        <div className="text-xs text-slate-400">หัวข้อโครงงาน</div>
        <p className="mt-0.5 font-semibold text-white">
          การสร้างเกม 3 มิติเชิงวิศวกรรมในการแก้ไขปัญหาน้ำท่วมขังบนถนนเมื่อฝนตกหนัก
        </p>
      </div>

      <div>
        <div className="mb-1.5 text-xs text-slate-400">วัตถุประสงค์ของเกม</div>
        <ul className="space-y-1.5 text-slate-300">
          <li>1. เพื่อเรียนรู้สาเหตุของปัญหาน้ำท่วมขังบนถนน</li>
          <li>2. เพื่อฝึกการคิดวิเคราะห์และแก้ไขปัญหาด้วยกระบวนการทางวิศวกรรม</li>
          <li>3. เพื่อเรียนรู้การออกแบบระบบระบายน้ำ</li>
          <li>4. เพื่อฝึกการวางแผนใช้ทรัพยากรอย่างคุ้มค่า</li>
          <li>5. เพื่อสร้างความตระหนักเกี่ยวกับการป้องกันน้ำท่วมในชุมชน</li>
        </ul>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950/80 p-4">
        <div className="text-xs text-sky-300">ข้อมูลผู้จัดทำ</div>
        <div className="mt-1 font-display text-base font-bold text-white">
          ชื่อ-สกุล: นายสรศักดิ์ อันทะศรี
        </div>
        <div className="text-sm font-medium text-amber-300">ชั้น: ม.4/12</div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
        <div className="rounded-lg bg-slate-950/60 p-2.5">ภารกิจ 1 สำรวจปัญหา: 100 คะแนน</div>
        <div className="rounded-lg bg-slate-950/60 p-2.5">ภารกิจ 2 ออกแบบระบบ: 200 คะแนน</div>
        <div className="rounded-lg bg-slate-950/60 p-2.5">ภารกิจ 3 สร้างและเชื่อมต่อ: 300 คะแนน</div>
        <div className="rounded-lg bg-slate-950/60 p-2.5">ภารกิจ 4 ทดสอบฝนตกหนัก: 300 คะแนน</div>
        <div className="col-span-2 rounded-lg bg-slate-950/60 p-2.5 text-emerald-300">
          โบนัสการใช้ทรัพยากรอย่างคุ้มค่า: 100 คะแนน (รวมเต็ม 1,000 คะแนน)
        </div>
      </div>
    </div>
  </ModalFrame>
);

interface QuizModalProps {
  zone: FloodZoneDef;
  alreadySolved: boolean;
  onAnswer: (correct: boolean) => void;
  onClose: () => void;
}

export const ZoneQuizModal: React.FC<QuizModalProps> = ({
  zone,
  alreadySolved,
  onAnswer,
  onClose,
}) => {
  const [selected, setSelected] = useState<string | null>(
    alreadySolved ? zone.correctOptionId : null
  );
  const [submitted, setSubmitted] = useState(alreadySolved);
  const isCorrect = selected === zone.correctOptionId;

  const handleSubmit = () => {
    if (!selected) return;
    setSubmitted(true);
    onAnswer(selected === zone.correctOptionId);
  };

  return (
    <ModalFrame title={`สำรวจพื้นที่น้ำท่วม · ${zone.name}`} onClose={onClose}>
      <p className="text-sm leading-relaxed text-slate-200">{zone.question}</p>

      <div className="mt-4 space-y-2">
        {zone.options.map((opt) => {
          const isPicked = selected === opt.id;
          const isAnswer = opt.id === zone.correctOptionId;
          let cls = 'border-slate-700 bg-slate-950/60 text-slate-200 hover:bg-slate-800';
          if (submitted && isAnswer) {
            cls = 'border-emerald-400 bg-emerald-950/70 text-emerald-200';
          } else if (submitted && isPicked && !isAnswer) {
            cls = 'border-rose-400 bg-rose-950/70 text-rose-200';
          } else if (isPicked) {
            cls = 'border-sky-400 bg-sky-950/70 text-white';
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={submitted && isCorrect}
              onClick={() => {
                if (!submitted || !isCorrect) {
                  setSelected(opt.id);
                  setSubmitted(false);
                }
              }}
              className={`w-full rounded-xl border px-4 py-3 text-left text-sm transition-colors ${cls}`}
            >
              {opt.text}
            </button>
          );
        })}
      </div>

      {submitted && (
        <div
          className={`mt-4 rounded-xl border p-3.5 text-sm ${
            isCorrect
              ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-100'
              : 'border-rose-500/40 bg-rose-950/50 text-rose-100'
          }`}
        >
          <div className="font-semibold flex items-center gap-1.5">
            {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-300" />}
            <span>
              {isCorrect
                ? 'วิเคราะห์ถูกต้อง! สาเหตุ: ' + zone.causeLabel
                : 'ยังไม่ถูกต้อง ลองวิเคราะห์จากสภาพพื้นที่อีกครั้ง'}
            </span>
          </div>
          {isCorrect && <p className="mt-1 text-xs leading-relaxed text-emerald-200/90">{zone.explanation}</p>}
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-2">
        <span className="text-xs text-slate-400">
          สำรวจครบ 3 จุด (A, B, C) รับ 100 คะแนน
        </span>
        {submitted && isCorrect ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            กลับไปสำรวจต่อ
          </button>
        ) : (
          <button
            type="button"
            disabled={!selected}
            onClick={handleSubmit}
            className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
          >
            ส่งคำตอบ
          </button>
        )}
      </div>
    </ModalFrame>
  );
};

interface SummaryProps {
  hud: HudSnapshot;
  onSetCompare: (m: ViewCompareMode) => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const SummaryOverlay: React.FC<SummaryProps> = ({
  hud,
  onSetCompare,
  onPlayAgain,
  onMainMenu,
}) => {
  const rank = getRankInfo(hud.score);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="modal-in w-full max-w-lg rounded-2xl border border-emerald-500/40 bg-slate-950/94 p-6 text-center text-slate-100 shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
          <Award className="w-8 h-8" />
        </div>

        <h2 className="font-display text-3xl font-bold tracking-tight text-white">
          MISSION COMPLETED!
        </h2>
        <p className="mt-1 text-sm text-emerald-300">
          เมืองของคุณสามารถแก้ไขปัญหาน้ำท่วมได้สำเร็จ!
        </p>

        {/* Rank Banner */}
        <div className="mt-4 rounded-xl border border-amber-400/40 bg-amber-950/35 px-4 py-3">
          <div className="text-xs text-amber-200/80">ระดับผลการประเมิน</div>
          <div className="font-display text-2xl font-bold text-amber-300">{rank.label}</div>
          <p className="mt-0.5 text-xs text-amber-100/85">{rank.desc}</p>
        </div>

        {/* Summary Stats */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 text-left text-xs">
          <div className="rounded-lg bg-slate-900 p-3">
            <div className="text-slate-400">ชื่อผู้เล่น</div>
            <div className="mt-0.5 text-sm font-semibold text-white truncate">{hud.playerName}</div>
          </div>
          <div className="rounded-lg bg-slate-900 p-3">
            <div className="text-slate-400">คะแนนรวม</div>
            <div className="mt-0.5 font-display font-mono-num text-lg font-bold text-amber-300">
              {hud.score} / 1,000
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 p-3">
            <div className="text-slate-400">จำนวนภารกิจที่สำเร็จ</div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-emerald-300">
              {hud.missionsCompleted} / 4 ภารกิจ
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 p-3">
            <div className="text-slate-400">ประสิทธิภาพระบบระบายน้ำ</div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-cyan-300">
              {hud.efficiency}%
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 p-3">
            <div className="text-slate-400">จำนวนอุปกรณ์ที่ติดตั้ง</div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-white">
              {hud.installedCount} ชิ้น
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 p-3">
            <div className="text-slate-400">โบนัสประหยัดงบ</div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-emerald-300">
              +{hud.budgetBonus} คะแนน
            </div>
          </div>
        </div>

        {/* Before / After visual comparison right on the victory overlay */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs">
          <span className="text-slate-400">เปรียบเทียบเมือง 3 มิติ:</span>
          <button
            type="button"
            onClick={() => onSetCompare('before')}
            className={`rounded-md px-3 py-1 font-medium ${
              hud.compareMode === 'before'
                ? 'bg-rose-500 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            ก่อนแก้ไข
          </button>
          <button
            type="button"
            onClick={() => onSetCompare('after')}
            className={`rounded-md px-3 py-1 font-medium ${
              hud.compareMode === 'after'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            หลังแก้ไข
          </button>
        </div>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 font-display text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            <RotateCcw className="w-4 h-4" />
            <span>PLAY AGAIN</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 font-display text-sm font-bold text-white hover:bg-slate-700"
          >
            <Home className="w-4 h-4" />
            <span>MAIN MENU</span>
          </button>
        </div>

        <p className="mt-4 text-[11px] text-slate-400">
          จัดทำโดย นายสรศักดิ์ อันทะศรี · ชั้น ม.4/12
        </p>
      </div>
    </div>
  );
};
