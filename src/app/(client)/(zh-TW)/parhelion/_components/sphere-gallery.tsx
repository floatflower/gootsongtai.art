"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

interface SphereGalleryProps {
  locale?: "zh" | "en";
}

/** 兩顆球交換位置（各繞半圈）的時間（ms） */
const ORBIT_DURATION = 1100;

/** 軌道形狀，單位是球直徑的百分比 */
const ORBIT = {
  /** 繞行途中左右擺出去的幅度 */
  swing: 95,
  /** 後方位置相對前方的偏移：往右、往上 */
  backX: 55,
  backY: -40,
};

/** 後方那顆球的樣子（前方為 scale 1 / opacity 1 / 不模糊） */
const BACK = { scale: 0.55, opacity: 0.4, blur: 2.5 };

const SPHERES = [
  {
    id: "dawn",
    image: "/images/parhelion/sphere01.png",
    glow: "#f1f294",
    time: "07:00–08:00",
    name: { zh: "貓霧光 bâ-bū-á-kng", en: "Bâ-bū-á-kng Daybreak" },
    place: {
      zh: "花蓮－國立東華大學",
      en: "NDHU National Dong Hwa University, Hualien",
    },
  },
  {
    id: "dusk",
    image: "/images/parhelion/sphere02.png",
    glow: "#ffafb2",
    time: "17:00–18:00",
    name: { zh: "暗雯光 àm-bûn-á-kng", en: "Àm-bûn-á-kng Twilight" },
    place: {
      zh: "臺南－臺南藝術大學",
      en: "TNNUA Tainan National University of the Arts, Tainan",
    },
  },
] as const;

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * 依球在軌道上的角度算出它的樣式。
 * theta = 0 在正前方中間；theta = π 在後方（右上、縮小、半透明）。
 */
function sphereStyle(theta: number): CSSProperties {
  // 1 = 最前、0 = 最後
  const front = (1 + Math.cos(theta)) / 2;
  const back = 1 - front;
  const x = Math.sin(theta) * ORBIT.swing + back * ORBIT.backX;
  const y = back * ORBIT.backY;
  const blur = lerp(BACK.blur, 0, front);
  return {
    transform: `translate(-50%, -50%) translate(${x.toFixed(2)}%, ${y.toFixed(2)}%) scale(${lerp(BACK.scale, 1, front).toFixed(3)})`,
    opacity: lerp(BACK.opacity, 1, front),
    // 轉到軌道後半圈時疊到另一顆後面
    zIndex: Math.cos(theta) >= 0 ? 2 : 1,
    filter: `blur(${blur.toFixed(2)}px) drop-shadow(0 ${(14 * front).toFixed(1)}px ${(24 * front).toFixed(1)}px rgba(0,0,0,${(0.35 * front).toFixed(2)}))`,
  };
}

/**
 * 貓霧光／暗雯光兩顆球像一對衛星：選中的在前方中間，另一顆半透明退到後方。
 * 點任一顆，兩顆沿同一方向各繞半圈交換位置。
 */
export function SphereGallery({ locale = "zh" }: SphereGalleryProps) {
  /** 已經交換過幾次；每次交換整個軌道多轉半圈（永遠同方向） */
  const [turns, setTurns] = useState(0);
  /** 軌道目前的旋轉角度（弧度），動畫期間逐格更新 */
  const [phi, setPhi] = useState(0);
  const phiRef = useRef(0);

  const selected = turns % 2;
  const active = SPHERES[selected];

  useEffect(() => {
    const from = phiRef.current;
    const to = turns * Math.PI;
    if (from === to) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reduceMotion ? 0 : ORBIT_DURATION;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      phiRef.current = lerp(from, to, easeInOut(t));
      setPhi(phiRef.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [turns]);

  return (
    <section className="relative z-[2] px-6 md:px-16 py-4 max-w-5xl mx-auto w-full">
      <style>{`
        @keyframes parhelion-ripple {
          0%   { transform: translate(-50%, -50%) scale(0.6); opacity: 0.5; }
          85%  { opacity: 0; }
          100% { transform: translate(-50%, -50%) scale(2.2); opacity: 0; }
        }
        @keyframes parhelion-sphere-float {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-3.5%); }
        }
        @keyframes parhelion-info-in {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .parhelion-sphere-float { animation: parhelion-sphere-float 6s ease-in-out infinite; }
        .parhelion-info-in { animation: parhelion-info-in 0.5s ease-out 0.45s both; }
        @media (prefers-reduced-motion: reduce) {
          .parhelion-sphere-float, .parhelion-info-in, .parhelion-ripple { animation: none !important; }
        }
      `}</style>

      <p className="text-sm font-bold leading-[1.9] text-white mb-4 md:mb-8">
        {locale === "en"
          ? "05. March. 2022 (Set.) Awakening of Insects"
          : "2022.03.05 驚蟄（六）"}
      </p>

      {/* 舞台：--d 是前方那顆球的直徑，其他尺寸都以它為基準 */}
      <div
        className="relative mx-auto"
        style={
          {
            "--d": "clamp(9rem, min(44vw, 34vh), 18rem)",
            width: "100%",
            height: "calc(var(--d) * 1.45)",
          } as CSSProperties
        }
      >
        {/* 選中那顆球後面的光暈與水波紋，顏色跟著切換 */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[58%] rounded-full"
          style={{
            width: "calc(var(--d) * 1.25)",
            height: "calc(var(--d) * 1.25)",
            transform: "translate(-50%, -50%)",
            background: active.glow,
            opacity: 0.45,
            filter: "blur(36px)",
            transition: "background 0.9s ease",
          }}
        />
        {[0, 1, 2].map((n) => (
          <div
            key={n}
            aria-hidden
            className="parhelion-ripple pointer-events-none absolute left-1/2 top-[58%] rounded-full"
            style={{
              width: "var(--d)",
              height: "var(--d)",
              border: `14px solid ${active.glow}`,
              filter: "blur(8px)",
              animation: "parhelion-ripple 4.5s ease-out infinite",
              animationDelay: `${n * 1.5}s`,
              transition: "border-color 0.9s ease",
            }}
          />
        ))}

        {SPHERES.map((sphere, i) => {
          const isFront = i === selected;
          return (
            <button
              key={sphere.id}
              type="button"
              onClick={() => setTurns((t) => t + 1)}
              aria-pressed={isFront}
              aria-label={sphere.name[locale]}
              className="group absolute left-1/2 top-[58%] cursor-pointer select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              style={{
                width: "var(--d)",
                height: "var(--d)",
                background: "none",
                border: "none",
                padding: 0,
                willChange: "transform, opacity, filter",
                ...sphereStyle(phi + i * Math.PI),
              }}
            >
              <span
                className="parhelion-sphere-float block size-full"
                style={{ animationDelay: `${i * -3}s` }}
              >
                <img
                  src={sphere.image}
                  alt=""
                  draggable={false}
                  className="size-full object-contain transition-transform duration-300 ease-out group-hover:scale-105"
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* 選中那顆球的資料，交換時重新淡入 */}
      <div
        key={active.id}
        aria-live="polite"
        className="parhelion-info-in mt-4 flex flex-col items-center text-center text-white md:mt-8"
      >
        <p className="text-sm md:text-2xl font-bold">{active.name[locale]}</p>
        <p className="text-[10px] md:text-base font-semibold text-white/80 pt-2 md:pt-4">
          {active.time}
        </p>
        <p className="text-[10px] md:text-base font-bold leading-tight pt-0.5 md:pt-1">
          {active.place[locale]}
        </p>
      </div>
    </section>
  );
}
