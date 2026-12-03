"use client";

import { useEffect, useRef, useState } from "react";

/** 在荷蘭錄下的聲音；每次造訪隨機挑一個播放 */
const SOUNDS = [
  "albert-heijn-induction-sound",
  "carrion-crows",
  "eindhoven-pedestrian-signal-01",
  "eindhoven-pedestrian-signal-02",
  "eindhoven-kerkklokken-sint-catharinakerk",
  "jumbo-induction-sound",
].map((name) => `/audio/transparent-echos/${name}.mp3`);

/**
 * 播放 / 暫停按鈕：第一次按下時從六個音檔隨機挑一個，之後都播同一個（不揭露是哪個聲音）。
 * 播放時圓形會由左至右慢慢被填滿，表示播放進度；播完後清空。
 * `active` 為 false（離開這一題）時自動暫停。
 */
export function SoundPlayer({ active }: { active: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);

  // 播放中每一格更新進度。timeupdate 事件一秒只有幾次，填色會一頓一頓的，所以用 rAF 直接改寬度
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && fillRef.current && audio.duration > 0)
        fillRef.current.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // 離開這一題或元件卸載時停止播放
  useEffect(() => {
    if (!active) audioRef.current?.pause();
  }, [active]);
  useEffect(() => () => audioRef.current?.pause(), []);

  const toggle = () => {
    if (!audioRef.current) {
      // 在點擊當下才挑檔案：隨機值不能出現在 server render，否則 hydration 會對不上
      const audio = new Audio(
        SOUNDS[Math.floor(Math.random() * SOUNDS.length)],
      );
      audio.addEventListener("play", () => setPlaying(true));
      audio.addEventListener("pause", () => setPlaying(false));
      audio.addEventListener("ended", () => {
        setPlaying(false);
        // 播完清空進度，下次從頭開始
        if (fillRef.current) fillRef.current.style.width = "0%";
      });
      audioRef.current = audio;
    }
    const audio = audioRef.current;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
    else audio.pause();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={playing ? "Pause sound" : "Play sound"}
      aria-pressed={playing}
      className="relative flex size-[clamp(4.5rem,20vmin,7rem)] cursor-pointer items-center justify-center rounded-full border border-white/80 bg-white text-xl text-neutral-700 shadow-[0_10px_24px_rgba(0,0,0,0.14)] outline-none transition-[scale,box-shadow] duration-300 ease-out hover:scale-110 hover:shadow-[0_16px_32px_rgba(79,163,196,0.35)] focus-visible:ring-2 focus-visible:ring-[#4fa3c4] focus-visible:ring-offset-2 active:scale-95 sm:text-3xl"
    >
      {/* 播放進度：由左至右把圓形填滿（外層負責把填色裁成圓形） */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
      >
        <span
          ref={fillRef}
          className="absolute inset-y-0 left-0 bg-linear-to-r from-[#4fa3c4] to-[#93dfc0]"
          style={{ width: "0%" }}
        />
      </span>

      {/* 播放中向外擴散的聲波 */}
      {playing &&
        [0, 1].map((n) => (
          <span
            key={n}
            aria-hidden
            className="te-sound-wave pointer-events-none absolute inset-0 rounded-full border-2 border-[#4fa3c4]"
            style={{ animationDelay: `${n * 0.9}s` }}
          />
        ))}
      <style>{`
        @keyframes te-sound-wave {
          from { transform: scale(1); opacity: 0.5; }
          to { transform: scale(1.7); opacity: 0; }
        }
        .te-sound-wave { animation: te-sound-wave 1.8s ease-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .te-sound-wave { animation: none; opacity: 0; }
        }
      `}</style>
      <i
        aria-hidden
        className={`fa-solid relative ${playing ? "fa-pause" : "fa-music"}`}
      />
    </button>
  );
}
