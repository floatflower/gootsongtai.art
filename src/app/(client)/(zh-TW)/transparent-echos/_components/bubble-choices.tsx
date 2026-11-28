"use client";

import { useRef, type PointerEvent } from "react";

/** 泡泡在容器中的位置（中心點，%）與大小，依選項數量決定排列 */
const LAYOUTS: Record<
  number,
  { size: string; positions: { x: number; y: number }[] }
> = {
  // 2 - 2：顆數少、文字較長，泡泡放大一點
  4: {
    size: "size-[clamp(7rem,36vmin,11rem)]",
    positions: [
      { x: 26, y: 24 },
      { x: 74, y: 24 },
      { x: 26, y: 76 },
      { x: 74, y: 76 },
    ],
  },
  // 2 - 1 - 2 的梅花排列
  5: {
    size: "size-[clamp(6rem,28vmin,9.5rem)]",
    positions: [
      { x: 22, y: 20 },
      { x: 78, y: 20 },
      { x: 50, y: 50 },
      { x: 22, y: 80 },
      { x: 78, y: 80 },
    ],
  },
};

/** 每顆泡泡的漂浮節奏錯開，看起來才不會整齊劃一 */
const FLOATS = [
  { duration: 6.5, delay: 0 },
  { duration: 7.8, delay: -2.1 },
  { duration: 5.9, delay: -1.2 },
  { duration: 8.4, delay: -3.4 },
  { duration: 7.1, delay: -0.6 },
];

/** 滑鼠影響範圍（px）與推開 / 吸引的強度 */
const INFLUENCE_RADIUS = 220;
const REPEL_DISTANCE = 22;
const ATTRACT_RATIO = 0.18;

export type BubbleOption = { id: string; label: string };

/**
 * 漂浮泡泡複選題：`selected` 依點選順序排列（第一個就是「第一反應」），最多 `max` 個。
 * 滑鼠靠近時：被指到的泡泡會被吸過去並放大、高光跟著游標走；周圍的泡泡會被推開。
 * 目前支援 4 或 5 個選項（見 LAYOUTS）。
 */
export function BubbleChoices({
  options,
  selected,
  onChange,
  max = 3,
}: {
  options: readonly BubbleOption[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  max?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const full = selected.length >= max;
  const layout = LAYOUTS[options.length] ?? LAYOUTS[5];

  const toggle = (id: string) => {
    if (selected.includes(id)) onChange(selected.filter((s) => s !== id));
    else if (!full) onChange([...selected, id]);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const slots =
      containerRef.current?.querySelectorAll<HTMLElement>("[data-slot]");
    slots?.forEach((slot) => {
      // slot 本身不會位移，用它的中心當作泡泡的「原位」
      const rect = slot.getBoundingClientRect();
      const radius = rect.width / 2;
      const dx = e.clientX - (rect.left + radius);
      const dy = e.clientY - (rect.top + radius);
      const dist = Math.hypot(dx, dy);

      let tx = 0;
      let ty = 0;
      if (dist < radius) {
        tx = dx * ATTRACT_RATIO;
        ty = dy * ATTRACT_RATIO;
      } else if (dist < INFLUENCE_RADIUS) {
        const force = (1 - dist / INFLUENCE_RADIUS) * REPEL_DISTANCE;
        tx = (-dx / dist) * force;
        ty = (-dy / dist) * force;
      }
      slot.style.setProperty("--tx", `${tx.toFixed(1)}px`);
      slot.style.setProperty("--ty", `${ty.toFixed(1)}px`);
      // 高光位置（相對泡泡本身的 %）
      slot.style.setProperty("--mx", `${50 + (dx / radius) * 35}%`);
      slot.style.setProperty("--my", `${50 + (dy / radius) * 35}%`);
    });
  };

  const onPointerLeave = () => {
    containerRef.current
      ?.querySelectorAll<HTMLElement>("[data-slot]")
      .forEach((slot) => {
        for (const v of ["--tx", "--ty", "--mx", "--my"])
          slot.style.removeProperty(v);
      });
  };

  return (
    <div
      ref={containerRef}
      role="group"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative mx-auto h-[min(50dvh,26rem)] w-full max-w-xl"
    >
      <style>{`
        @keyframes te-bubble-float {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          25% { transform: translate3d(5px, -9px, 0) rotate(1.5deg); }
          50% { transform: translate3d(-4px, -14px, 0) rotate(-1deg); }
          75% { transform: translate3d(-7px, -5px, 0) rotate(1deg); }
        }
        @keyframes te-bubble-pop {
          0% { transform: scale(1); }
          40% { transform: scale(1.14); }
          70% { transform: scale(0.96); }
          100% { transform: scale(1); }
        }
        @keyframes te-bubble-ring {
          from { transform: scale(1); opacity: 0.55; }
          to { transform: scale(1.55); opacity: 0; }
        }
        .te-bubble-float { animation: te-bubble-float var(--float-duration) ease-in-out var(--float-delay) infinite; }
        .te-bubble-slot:hover .te-bubble-float { animation-play-state: paused; }
        .te-bubble-pop { animation: te-bubble-pop 450ms ease-out; }
        .te-bubble-ring { animation: te-bubble-ring 600ms ease-out forwards; }
        @media (prefers-reduced-motion: reduce) {
          .te-bubble-float, .te-bubble-pop, .te-bubble-ring { animation: none; }
        }
      `}</style>

      {options.slice(0, layout.positions.length).map((option, i) => {
        const order = selected.indexOf(option.id);
        const isSelected = order !== -1;
        const disabled = full && !isSelected;
        return (
          <div
            key={option.id}
            data-slot
            className={`te-bubble-slot absolute -translate-x-1/2 -translate-y-1/2 ${layout.size}`}
            style={{
              left: `${layout.positions[i].x}%`,
              top: `${layout.positions[i].y}%`,
            }}
          >
            {/* 滑鼠推開 / 吸引的位移 */}
            <div
              className="size-full transition-transform duration-500 ease-out"
              style={{
                transform: "translate3d(var(--tx, 0px), var(--ty, 0px), 0)",
              }}
            >
              {/* 漂浮 */}
              <div
                className="te-bubble-float size-full"
                style={
                  {
                    "--float-duration": `${FLOATS[i].duration}s`,
                    "--float-delay": `${FLOATS[i].delay}s`,
                  } as React.CSSProperties
                }
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-disabled={disabled}
                  onClick={() => toggle(option.id)}
                  className={`group relative flex size-full items-center justify-center rounded-full border p-3 text-center text-[11px] font-bold leading-snug outline-none transition-[scale,box-shadow,opacity,color] duration-300 ease-out focus-visible:ring-2 focus-visible:ring-[#4fa3c4] focus-visible:ring-offset-2 active:scale-95 sm:text-sm ${
                    isSelected
                      ? "te-bubble-pop cursor-pointer border-white/60 text-white shadow-[0_14px_30px_rgba(79,163,196,0.45),inset_0_-8px_16px_rgba(0,0,0,0.08)] hover:scale-110"
                      : disabled
                        ? "cursor-not-allowed border-white/60 text-neutral-500 opacity-40 shadow-[0_6px_14px_rgba(0,0,0,0.06)]"
                        : "cursor-pointer border-white/80 text-neutral-700 shadow-[0_10px_24px_rgba(0,0,0,0.10),inset_0_-8px_16px_rgba(79,163,196,0.10)] hover:scale-110 hover:shadow-[0_18px_36px_rgba(79,163,196,0.30),inset_0_-8px_16px_rgba(79,163,196,0.16)]"
                  }`}
                  style={{
                    background: isSelected
                      ? "radial-gradient(circle at var(--mx, 30%) var(--my, 25%), rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 40%), linear-gradient(135deg, #4fa3c4 0%, #93dfc0 100%)"
                      : "radial-gradient(circle at var(--mx, 30%) var(--my, 25%), rgba(255,255,255,1) 0%, rgba(255,255,255,0.55) 38%, rgba(147,223,192,0.28) 100%)",
                  }}
                >
                  <span className="relative">{option.label}</span>

                  {isSelected && (
                    <>
                      {/* 選取瞬間向外擴散的圈 */}
                      <span
                        aria-hidden
                        className="te-bubble-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#4fa3c4]"
                      />
                      {/* 選取順序：1 = 第一反應 */}
                      <span
                        aria-label={`Choice ${order + 1}`}
                        className="absolute right-[8%] top-[8%] flex size-5 items-center justify-center rounded-full bg-white text-[10px] font-black text-[#4fa3c4] shadow-sm sm:size-6 sm:text-xs"
                      >
                        {order + 1}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
