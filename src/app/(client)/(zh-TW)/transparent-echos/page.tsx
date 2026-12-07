import type { Metadata } from "next";
import { SnapEnabler } from "./_components/snap-enabler";
import { FluidBackground } from "./_components/fluid-background";
import { QuestionCards } from "./_components/question-cards";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Transparent Echoes | Gôo tsong-tāi",
  description:
    "《偶像轉生計劃 Idoruru》——吳宗岱聯合展覽，探討擬社會互動（Parasocial Interaction）與媒介對當代身分認同的影響。2025，臺中。",
  openGraph: {
    title: "Transparent Echoes | Gôo tsong-tāi",
    description:
      "《偶像轉生計劃 Idoruru》——吳宗岱聯合展覽，探討擬社會互動（Parasocial Interaction）與媒介對當代身分認同的影響。2025，臺中。",
    url: "https://gootsongtai.art/transparent-echos",
    siteName: "Gôo tsong-tāi",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "https://gootsongtai.art/images/idoruru/cover.avif",
        width: 1600,
        alt: "偶像轉生計劃 Idoruru",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Transparent Echoes | Gôo tsong-tāi",
    description:
      "《偶像轉生計劃 Idoruru》——吳宗岱聯合展覽，探討擬社會互動（Parasocial Interaction）與媒介對當代身分認同的影響。2025，臺中。",
    images: ["https://gootsongtai.art/images/idoruru/cover.avif"],
  },
  alternates: {
    canonical: "https://gootsongtai.art/transparent-echos",
  },
};

const navRoutes = routes.filter((r) => r.id !== "transparent-echos");

export default function TransparentEchosPage() {
  return (
    <div className="relative min-h-screen font-sans">
      <SnapEnabler />

      {/* 固定背景：下面是靜態圖（後備），上面是會被游標推開的流體版本 */}
      <div
        className="fixed inset-0 -z-20 bg-cover bg-center"
        style={{
          backgroundColor: "#dfe6ee",
          backgroundImage: "url('/images/transparent-echos/page-bg.webp')",
        }}
      />
      <FluidBackground src="/images/transparent-echos/page-bg.webp" />

      {/* Nav */}
      <nav
        className="fixed top-0 left-0 right-0 z-50 px-8 py-6 pb-8 flex justify-end gap-8"
        style={{
          background:
            "linear-gradient(to bottom, rgba(255,255,255,0.6) 0%, transparent 100%)",
        }}
      >
        {navRoutes.map((r) => (
          <a
            key={r.id}
            href={r.path}
            className="text-xs font-black tracking-[0.25em] uppercase text-stone-700 hover:text-stone-800 transition-colors"
          >
            {r.name}
          </a>
        ))}
      </nav>

      {/* Slide 1 — 標準字 */}
      <section className="snap-start relative z-[2] h-screen flex items-center justify-center">
        <img
          src="/images/transparent-echos/title.webp"
          alt="Transparent Echoes"
          className="w-full h-full object-contain"
        />
      </section>

      {/* Slide 2 — 引言 */}
      <section className="snap-start relative z-[2] h-screen flex items-center justify-center px-6 md:px-16">
        <div className="w-full max-w-5xl border-l-4 border-neutral-300 px-8 py-4 flex flex-col gap-1">
          <p className="text-base sm:text-lg font-semibold leading-[2] text-neutral-700">
            After arriving in the Netherlands, I began noticing everyday sounds
            that were familiar to people living here but unfamiliar and
            surprising to me.
          </p>
        </div>
      </section>

      {/* Slide 3 — 楔子 */}
      <section className="snap-start relative z-[2] h-screen flex items-center justify-center px-6">
        <div className="relative flex items-center justify-center gap-2 max-w-xl lg:max-w-none px-4">
          <span
            className="select-none text-neutral-300 shrink-0"
            style={{
              fontSize: "10rem",
              lineHeight: 0.4,
              fontFamily: "var(--font-parisienne)",
              transform: "translateX(-2rem)",
            }}
            aria-hidden="true"
          >
            {"“"}
          </span>
          <p
            className="text-xl sm:text-2xl font-bold text-neutral-700 leading-[2] relative italic text-center lg:whitespace-nowrap"
            style={{ transform: "translateY(-4rem)" }}
          >
            I preserve the sounds I encounter in the Netherlands within a
            transparent.
          </p>
          <span
            className="select-none text-neutral-300 shrink-0"
            style={{
              fontSize: "10rem",
              lineHeight: 0.4,
              fontFamily: "var(--font-parisienne)",
              transform: "translateX(-1rem)",
            }}
            aria-hidden="true"
          >
            {"”"}
          </span>
        </div>
      </section>

      {/* Slide 4 — 互動問答 */}
      <section className="snap-start relative z-[2] h-screen overflow-hidden">
        <QuestionCards />
      </section>

      {/* Slide 5 — 內容 */}
      <section className="snap-start relative z-[2] h-screen flex items-center justify-center px-6 md:px-16">
        <div className="w-full max-w-5xl flex flex-col gap-10">
          <p className="text-base font-semibold leading-[2] text-black">
            I often experience my surroundings in the Netherlands as very quiet.
            Because the overall field of sound feels sparse, distant sounds
            become clearer: conversations across the street, crows calling,
            leaves rustling in the wind, and electronic signals from public
            facilities.
          </p>
          <p className="text-base font-semibold leading-[2] text-black">
            Their novelty does not necessarily prove that the Netherlands is
            objectively quieter. It may come from listening experiences I did
            not have in Taiwan, such as barcode scanners, pedestrian crossing
            signals, and unfamiliar environmental sounds.
          </p>
          <p className="text-base font-semibold leading-[2] text-black">
            The cold also changed the rhythm of my breathing. The wind passing
            my ears, my footsteps on fallen leaves, and even my own breath made
            my body feel unfamiliar to me.
          </p>
        </div>
      </section>
    </div>
  );
}
