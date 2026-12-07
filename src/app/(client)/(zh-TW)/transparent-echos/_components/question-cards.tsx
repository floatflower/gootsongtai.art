"use client";

import { useState, type ReactNode } from "react";
import { BubbleChoices, type BubbleOption } from "./bubble-choices";
import { SoundPlayer } from "./sound-player";
import { StepSlider, StepSliderReadout } from "./step-slider";

const SLIDER_STEPS = 5;
/** 泡泡題最多可選幾個（第二題、第三題） */
const MAX_SOUND_RESPONSES = 2;
/** 第三題是單選 */
const MAX_SOUND_ACTIONS = 1;
/** 翻頁動畫時間（ms） */
const FLIP_DURATION = 900;
/** 進出確認頁的淡入淡出時間（ms） */
const FADE_DURATION = 600;

/** 卡片頂端常駐的流程列：目前所在的那一步文字較深、色塊停在它下方 */
const STAGES = ["Environment", "Reaction", "Action"] as const;
/** 流程列的色塊寬度，佔單一步驟欄寬的比例 */
const STAGE_PILL_RATIO = 0.6;

/** 第一道題目：每一列是一組相對的感受，滑桿左端是 min、右端是 max */
const ENVIRONMENT_SCALES = [
  { id: "temperature", category: "Temperature", min: "Cold", max: "Warm" },
  { id: "humidity", category: "Humidity", min: "Dry", max: "Humid" },
  { id: "air", category: "Air", min: "Still", max: "Moving" },
  { id: "weather", category: "Weather", min: "Stable", max: "Changeable" },
  { id: "sound", category: "Sound", min: "Quiet", max: "Noisy" },
] as const;

type ScaleId = (typeof ENVIRONMENT_SCALES)[number]["id"];

/** 第二道題目：聽到來源不明的聲音時的反應 */
const SOUND_RESPONSES: BubbleOption[] = [
  { id: "notice", label: "I notice it." },
  { id: "pause", label: "I pause." },
  { id: "source", label: "I look for its source." },
  { id: "alert", label: "I become alert." },
  { id: "curious", label: "I become curious." },
];

/** 第三道題目：會怎麼讓這個物件發出聲音 */
const SOUND_ACTIONS: BubbleOption[] = [
  { id: "strike", label: "Strike it." },
  { id: "rub", label: "Rub it." },
  { id: "roll", label: "Roll it." },
  { id: "blow", label: "Blow through it." },
  { id: "pour", label: "Pour something over it." },
  { id: "another", label: "Another way…" },
];

/** 預設停在正中間（0-based，5 格的中間是 2） */
const DEFAULT_VALUE = Math.floor((SLIDER_STEPS - 1) / 2);

const NAV_BUTTON =
  "cursor-pointer text-xs font-black uppercase tracking-[0.25em] text-neutral-700 transition-[color,opacity] hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-neutral-700";

/**
 * 題目卡疊在一起，換題時像一張雙面卡片繞著中間縱軸翻轉（Next 向右、Back 向左）。
 * 三題之後是確認頁（列出前面的選擇），進出確認頁用淡入淡出而不是翻轉。
 * 只有題目內容會翻；頂端的流程列與底部的 Back / Next 固定不動。
 * 需放在一個 `relative` 且有固定高度的容器裡，會填滿它。
 */
export function QuestionCards() {
  const [current, setCurrent] = useState(0);
  // 記住上一步，用來判斷這次切換是翻轉還是淡入淡出
  const [previous, setPrevious] = useState(0);
  const goTo = (index: number) => {
    setPrevious(current);
    setCurrent(index);
  };

  const [environment, setEnvironment] = useState<Record<ScaleId, number>>(
    () =>
      Object.fromEntries(
        ENVIRONMENT_SCALES.map((s) => [s.id, DEFAULT_VALUE]),
      ) as Record<ScaleId, number>,
  );
  const [soundResponses, setSoundResponses] = useState<string[]>([]);
  const [soundActions, setSoundActions] = useState<string[]>([]);

  const cards: ReactNode[] = [
    <Card
      key="environment"
      title="What kind of environment taught you how to listen?"
      subtitle="What did that environment feel like?"
    >
      <ul className="flex flex-col gap-4 sm:gap-6">
        {ENVIRONMENT_SCALES.map((scale) => (
          <li key={scale.id}>
            <p className="mb-1.5 text-center text-[10px] font-black uppercase tracking-[0.3em] text-neutral-400">
              {scale.category}
            </p>
            <div className="grid grid-cols-2 items-center gap-x-6 gap-y-2 text-xs font-bold uppercase tracking-[0.15em] sm:grid-cols-[8rem_1fr_8rem] sm:text-sm">
              <span className="sm:text-right">{scale.min}</span>
              <span className="text-right sm:order-3 sm:text-left">
                {scale.max}
              </span>
              <div className="col-span-2 sm:order-2 sm:col-span-1">
                <StepSlider
                  value={environment[scale.id]}
                  onChange={(value) =>
                    setEnvironment((prev) => ({ ...prev, [scale.id]: value }))
                  }
                  steps={SLIDER_STEPS}
                  label={`${scale.category}: ${scale.min} — ${scale.max}`}
                  minLabel={scale.min}
                  maxLabel={scale.max}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>,

    <Card
      key="sound"
      title="How do you react before knowing its source?"
      subtitle="Select your immediate (multiple) reactions."
    >
      <BubbleChoices
        options={SOUND_RESPONSES}
        selected={soundResponses}
        onChange={setSoundResponses}
        max={MAX_SOUND_RESPONSES}
        center={<SoundPlayer active={current === 1} />}
      />
    </Card>,

    <Card
      key="action"
      title="How would you make this object produce sound?"
      subtitle="The object is silent. Choose one way to make it sound."
    >
      <BubbleChoices
        options={SOUND_ACTIONS}
        selected={soundActions}
        onChange={setSoundActions}
        max={MAX_SOUND_ACTIONS}
        center={
          // TODO: 之後換成依作答暫時生成的物件，目前先用問號代替
          <div
            role="img"
            aria-label="Unknown object"
            className="flex size-[clamp(4.5rem,20vmin,7rem)] items-center justify-center rounded-full bg-linear-to-br from-[#4fa3c4] to-[#93dfc0] text-2xl text-white shadow-[0_10px_24px_rgba(79,163,196,0.4)] sm:text-4xl"
          >
            <i aria-hidden className="fa-solid fa-question" />
          </div>
        }
      />
    </Card>,
  ];

  /** 泡泡題才顯示「已選 / 上限」 */
  /** 泡泡題目前選了幾個（第一題是滑桿，沒有這個數字） */
  const chosenCount =
    current === 1
      ? soundResponses.length
      : current === 2
        ? soundActions.length
        : null;

  /** 泡泡題至少要選一個才能往下 */
  const canProceed = chosenCount === null || chosenCount > 0;

  const reviewIndex = cards.length;
  const lastQuestion = cards.length - 1;
  const onReview = current === reviewIndex;
  /** 這次切換是否進出確認頁（淡入淡出），否則是題目之間的翻轉 */
  const fading = onReview || previous === reviewIndex;
  /** 題目卡的翻轉位置：在確認頁時停在最後一題 */
  const flipIndex = Math.min(current, lastQuestion);

  /** 淡入時立刻顯示；淡出時等動畫跑完才隱藏。翻轉則在轉到 90° 的那一刻切換 */
  const visibilityTransition = (visible: boolean) =>
    `visibility 0s linear ${fading ? (visible ? 0 : FADE_DURATION) : FLIP_DURATION / 2}ms`;

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-neutral-700">
      {/* 流程列：固定不翻。上排是步驟名稱，下排軌道裡的色塊滑到目前步驟的正下方 */}
      <div className="relative z-10 mb-6 w-full max-w-md px-6 sm:mb-10">
        <ol className="mb-2.5 grid grid-cols-3 text-center text-[10px] font-semibold uppercase tracking-[0.25em] sm:text-xs">
          {STAGES.map((stage, i) => (
            <li
              key={stage}
              aria-current={i === current ? "step" : undefined}
              className={`transition-colors duration-500 ${
                i === current ? "text-neutral-800" : "text-neutral-400"
              }`}
            >
              {stage}
            </li>
          ))}
        </ol>
        <div
          aria-hidden
          className="relative h-5 rounded-full bg-white shadow-[0_6px_14px_rgba(0,0,0,0.12)]"
        >
          <div className="absolute inset-[5px] rounded-full bg-[#e4e4ea] shadow-[inset_0_1px_3px_rgba(0,0,0,0.18)]">
            <div
              className="absolute inset-y-0 rounded-full bg-linear-to-r from-[#4fa3c4] to-[#93dfc0] shadow-[0_3px_8px_rgba(79,163,196,0.45)] motion-reduce:transition-none"
              style={{
                // 題目進行中：色塊佔該步驟欄寬的 60%、置中；到確認頁時填滿整條，表示三題都完成
                left: onReview
                  ? "0%"
                  : `${((current + (1 - STAGE_PILL_RATIO) / 2) / STAGES.length) * 100}%`,
                width: onReview
                  ? "100%"
                  : `${(STAGE_PILL_RATIO / STAGES.length) * 100}%`,
                transition:
                  "left 600ms cubic-bezier(0.65, 0, 0.35, 1), width 600ms cubic-bezier(0.65, 0, 0.35, 1)",
              }}
            />
          </div>
        </div>
      </div>

      {/* 題目卡：全部疊在同一格，高度取最高的那張 */}
      <div className="grid w-full [perspective:2400px]">
        {cards.map((card, i) => {
          const visible = i === current;
          return (
            <div
              key={i}
              inert={!visible}
              className="col-start-1 row-start-1 flex items-center justify-center px-6 [backface-visibility:hidden] motion-reduce:transition-none md:px-16"
              style={{
                // 像一張雙面卡片繞著中間縱軸轉：已答過的轉到 +180°、還沒到的在 -180°。
                // 緩動曲線左右對稱，所以動畫一半時剛好轉到 90°（側面），
                // 在那一刻切換 visibility，前一題消失、下一題出現。
                // 不能只靠 backface-visibility：卡片裡有自己動畫的元素（泡泡）會穿透顯示。
                transform: `rotateY(${Math.sign(flipIndex - i) * 180}deg)`,
                // 最後一題進確認頁時不翻，原地淡出
                opacity: onReview && i === lastQuestion ? 0 : 1,
                visibility: visible ? "visible" : "hidden",
                transition: `transform ${FLIP_DURATION}ms cubic-bezier(0.65, 0, 0.35, 1), opacity ${FADE_DURATION}ms ease, ${visibilityTransition(visible)}`,
              }}
            >
              {card}
            </div>
          );
        })}

        {/* 確認頁 */}
        <div
          inert={!onReview}
          className="col-start-1 row-start-1 flex items-center justify-center px-6 motion-reduce:transition-none md:px-16"
          style={{
            opacity: onReview ? 1 : 0,
            visibility: onReview ? "visible" : "hidden",
            transition: `opacity ${FADE_DURATION}ms ease, ${visibilityTransition(onReview)}`,
          }}
        >
          <div className="flex w-full max-w-3xl flex-col divide-y divide-neutral-300">
            <ReviewSection index={1} title="Environment">
              <ul className="flex flex-col gap-3">
                {ENVIRONMENT_SCALES.map((scale) => (
                  <li
                    key={scale.id}
                    className="grid grid-cols-[5.5rem_1fr_7.5rem] items-center gap-3 text-left text-xs font-bold uppercase tracking-[0.15em] sm:grid-cols-[7rem_14rem_1fr] sm:gap-4 sm:text-sm"
                  >
                    <span>{scale.min}</span>
                    <StepSliderReadout
                      value={environment[scale.id]}
                      steps={SLIDER_STEPS}
                      label={`${scale.min} — ${scale.max}`}
                    />
                    <span>{scale.max}</span>
                  </li>
                ))}
              </ul>
            </ReviewSection>

            <ReviewSection index={2} title="Reaction">
              <ChoiceList options={SOUND_RESPONSES} selected={soundResponses} />
            </ReviewSection>

            <ReviewSection index={3} title="Action">
              <ChoiceList
                options={SOUND_ACTIONS}
                selected={soundActions}
                numbered={false}
              />
            </ReviewSection>
          </div>
        </div>
      </div>

      {/* Back / Next：固定不翻 */}
      <div className="relative z-10 mt-6 grid w-full max-w-3xl grid-cols-3 items-center px-6 sm:mt-10 md:px-0">
        <div className="justify-self-start">
          {current > 0 && (
            <button
              type="button"
              onClick={() => goTo(current - 1)}
              className={NAV_BUTTON}
            >
              <span aria-hidden>←</span> Back
            </button>
          )}
        </div>
        <div className="justify-self-center">
          {/* 只有複選題需要顯示「已選 / 上限」 */}
          {current === 1 && (
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-neutral-400">
              {soundResponses.length} / {MAX_SOUND_RESPONSES}
            </span>
          )}
        </div>
        <div className="justify-self-end">
          {onReview ? (
            // TODO: Generate 的行為待定，目前沒有動作
            <button
              type="button"
              className="cursor-pointer rounded-full bg-neutral-800 px-6 py-3 text-xs font-black uppercase tracking-[0.25em] text-white transition-colors hover:bg-neutral-700"
            >
              Generate
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goTo(current + 1)}
              disabled={!canProceed}
              className={NAV_BUTTON}
            >
              {current === lastQuestion ? "Fin" : "Next"}{" "}
              <span aria-hidden>→</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="w-full max-w-3xl">
      <h2 className="text-center text-xl font-bold leading-snug sm:text-3xl">
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-center text-sm italic leading-relaxed text-neutral-500 sm:text-base">
        {subtitle}
      </p>
      <div className="mt-6 sm:mt-10">{children}</div>
    </div>
  );
}

/** 確認頁的一列：左邊是題目名稱，右邊是該題的選擇 */
function ReviewSection({
  index,
  title,
  children,
}: {
  index: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3 py-5 sm:grid-cols-[9rem_1fr] sm:items-center sm:gap-8 sm:py-6">
      <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-neutral-500 sm:text-xs">
        {index} {title}
      </h3>
      <div>{children}</div>
    </section>
  );
}

/**
 * 泡泡題的選擇：選中的依點選順序排在前面並標上編號，
 * 沒選中的排在後面，用很淡的樣式顯示（類似 disabled）。
 */
function ChoiceList({
  options,
  selected,
  numbered = true,
}: {
  options: readonly BubbleOption[];
  selected: readonly string[];
  /** 複選題顯示點選順序；單選題不需要 */
  numbered?: boolean;
}) {
  const chosen = selected.flatMap(
    (id) => options.find((o) => o.id === id) ?? [],
  );
  const rest = options.filter((o) => !selected.includes(o.id));

  return (
    <ul className="flex flex-wrap gap-2 text-xs font-semibold sm:text-sm">
      {chosen.map((option, order) => (
        <li
          key={option.id}
          className={`flex items-center gap-2 rounded-full bg-linear-to-r from-[#4fa3c4] to-[#93dfc0] py-1.5 pr-4 text-white shadow-[0_4px_10px_rgba(79,163,196,0.3)] ${
            numbered ? "pl-1.5" : "pl-4"
          }`}
        >
          {numbered && (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-black text-[#4fa3c4]">
              {order + 1}
            </span>
          )}
          <span>{option.label}</span>
        </li>
      ))}
      {rest.map((option) => (
        <li
          key={option.id}
          className="rounded-full border border-neutral-300 px-4 py-1.5 text-neutral-400 opacity-50"
        >
          <span className="sr-only">Not selected: </span>
          {option.label}
        </li>
      ))}
    </ul>
  );
}
