import { defineTweaks, z } from "../../tweakr/shared/schema";
import { GITHUB_URL, STACKBLITZ_URL } from "../links";

export const tweaks = defineTweaks("Hero", {
  title: {
    schema: z.string(),
    value: "Tweakr",
  },
  tagline: {
    schema: z.string(),
    value: "Visual tweaks that edit your real code.",
  },
  align: {
    schema: z.enum(["left", "center"]),
    value: "center",
  },
  paddingY: {
    schema: z.number().min(48).max(160).step(8),
    value: 96,
  },
  showBadge: {
    schema: z.boolean(),
    value: true,
  },
  ctaLabel: {
    schema: z.string(),
    value: "Get started",
  },
});

export function Hero() {
  const { title, tagline, align, paddingY, showBadge, ctaLabel } = tweaks.values;
  return (
    <section
      className={`text-white ${align === "center" ? "text-center" : "text-left"}`}
      style={{ paddingTop: paddingY, paddingBottom: paddingY }}
    >
      {showBadge && (
        <span className="inline-block mb-6 px-3 py-1 text-xs font-mono uppercase tracking-widest border border-primary/50 text-primary rounded-full">
          v0 · open source
        </span>
      )}
      <h1 className="text-7xl font-bold tracking-tight leading-none">{title}</h1>
      <p className="mt-6 text-xl text-neutral-400 max-w-2xl mx-auto leading-relaxed">
        {tagline}
      </p>
      <p className="mt-3 text-sm text-neutral-600 max-w-xl mx-auto">
        No AI. No tokens. Every edit rewrites the exact byte in source — deterministic, instant, free.
      </p>
      <div
        className={`mt-10 flex gap-3 flex-wrap ${align === "center" ? "justify-center" : "justify-start"}`}
      >
        <a
          href={STACKBLITZ_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-block px-6 py-2.5 text-sm font-semibold bg-primary text-white rounded-lg hover:opacity-90 transition-opacity"
        >
          {ctaLabel} →
        </a>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-block px-6 py-2.5 text-sm font-semibold border border-neutral-700 text-neutral-300 rounded-lg hover:border-neutral-500 hover:text-white transition-all"
        >
          View on GitHub
        </a>
      </div>
    </section>
  );
}
