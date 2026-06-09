import { defineTweaks, z } from "../../tweakr/shared/schema";
import { GITHUB_URL } from "../links";

export const tweaks = defineTweaks("CTABanner", {
  heading: {
    schema: z.string(),
    value: "Built for the AI era.",
  },
  body: {
    schema: z.string(),
    value: "Your agent generates UI. Tweakr lets you fine-tune it — without burning tokens or reading code.",
  },
  accentColor: {
    schema: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    value: "#7c3aed",
  },
  buttonLabel: {
    schema: z.string(),
    value: "View on GitHub",
  },
  paddingY: {
    schema: z.number().min(48).max(128).step(8),
    value: 80,
  },
});

export function CTABanner() {
  const { heading, body, accentColor, buttonLabel, paddingY } = tweaks.values;
  return (
    <section
      className="text-center rounded-2xl bg-neutral-900/30"
      style={{
        paddingTop: paddingY,
        paddingBottom: paddingY,
        paddingLeft: 40,
        paddingRight: 40,
        border: `2px solid ${accentColor}33`,
        boxShadow: `0 0 60px ${accentColor}18`,
      }}
    >
      <h2 className="text-4xl font-bold text-white mb-4">{heading}</h2>
      <p className="text-neutral-400 max-w-xl mx-auto text-base leading-relaxed mb-8">
        {body}
      </p>
      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-block px-8 py-3 text-sm font-semibold text-white rounded-lg hover:opacity-90 transition-opacity"
        style={{ backgroundColor: accentColor }}
      >
        {buttonLabel} →
      </a>
    </section>
  );
}
