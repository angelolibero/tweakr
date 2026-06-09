import { defineTweaks, z } from "../../tweakr/shared/schema";

export const tweaks = defineTweaks("HowItWorks", {
  heading: {
    schema: z.string(),
    value: "How it works",
  },
  accentColor: {
    schema: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    value: "#7c3aed",
  },
  showNumbers: {
    schema: z.boolean(),
    value: true,
  },
});

const STEPS: { num: string; title: string; body: string; code: string | null }[] = [
  {
    num: "01",
    title: "Declare",
    body: "Add a defineTweaks() call to any component. Each field becomes a typed, self-describing lever.",
    code: `export const tweaks = defineTweaks('Hero', {
  title:    { schema: z.string(),  value: 'Tweakr' },
  paddingY: { schema: z.number().min(0).max(160).step(8), value: 96 },
});`,
  },
  {
    num: "02",
    title: "Edit",
    body: "Open the Tweakr panel. Every declared tweak renders as the right control — slider, picker, toggle, input. Change a value.",
    code: null,
  },
  {
    num: "03",
    title: "Rewrites",
    body: "The dev bridge locates the exact byte range in your source file and overwrites it. HMR fires. No AI. No tokens. No wait.",
    code: null,
  },
];

export function HowItWorks() {
  const { heading, accentColor, showNumbers } = tweaks.values;
  return (
    <section>
      <h2 className="text-3xl font-bold mb-8 text-white">{heading}</h2>
      <div className="grid md:grid-cols-3 gap-6">
        {STEPS.map((step, i) => (
          <div
            key={i}
            className="rounded-xl border bg-neutral-900/50 p-6 relative overflow-hidden"
            style={{ borderColor: accentColor + "33" }}
          >
            {/* large ghost number — color change is unmissable */}
            {showNumbers && (
              <div
                className="absolute -top-2 -right-1 text-8xl font-black leading-none select-none pointer-events-none"
                style={{ color: accentColor, opacity: 0.12 }}
              >
                {step.num}
              </div>
            )}
            {/* small label */}
            {showNumbers && (
              <div
                className="text-xs font-mono font-bold mb-4 tracking-widest"
                style={{ color: accentColor }}
              >
                {step.num}
              </div>
            )}
            <h3 className="text-lg font-semibold text-white mb-2">{step.title}</h3>
            <p className="text-sm text-neutral-400 leading-relaxed">{step.body}</p>
            {step.code && (
              <pre className="mt-4 text-[11px] leading-relaxed text-neutral-500 bg-neutral-950 rounded-lg p-3 overflow-x-auto font-mono whitespace-pre-wrap">
                {step.code}
              </pre>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
