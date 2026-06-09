import { defineTweaks, z } from "../../tweakr/shared/schema";

export const tweaks = defineTweaks("FeatureGrid", {
  heading: {
    schema: z.string(),
    value: "Why Tweakr is different",
  },
  columns: {
    schema: z.number().min(1).max(4).step(1),
    value: 2,
  },
  gap: {
    schema: z.number().min(8).max(48).step(4),
    value: 24,
  },
  showIcons: {
    schema: z.boolean(),
    value: true,
  },
});

const FEATURES = [
  {
    icon: "◆",
    title: "Curated levers",
    body: "Only declared tweaks are editable. The constraint is the feature — it prevents drift and keeps control surfaces intentional.",
  },
  {
    icon: "⚡",
    title: "Zero-token edits",
    body: "No AI call in the path. Every edit rewrites the exact source byte. Instant, free, no rate limits, no hallucinations.",
  },
  {
    icon: "↻",
    title: "Self-maintaining",
    body: "The schema lives inside the component file. Rename it, delete it — the tweaks go with it. Zero drift.",
  },
  {
    icon: "✱",
    title: "AI-orchestrated",
    body: "Ask your agent to add a new lever once. After that, it runs deterministically forever — with no further AI in the loop.",
  },
];

export function FeatureGrid() {
  const { heading, columns, gap, showIcons } = tweaks.values;
  return (
    <section>
      <h2 className="text-3xl font-bold mb-8 text-white">{heading}</h2>
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gap,
        }}
      >
        {FEATURES.map((f, i) => (
          <div
            key={i}
            className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-6 text-white"
          >
            {showIcons && (
              <div className="text-4xl mb-4 text-primary leading-none">{f.icon}</div>
            )}
            <p className="font-semibold text-white mb-2">{f.title}</p>
            <p className="text-sm text-neutral-400 leading-relaxed">{f.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
