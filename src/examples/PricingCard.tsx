import { defineTweaks, z } from "../../tweakr/shared/schema";

export const tweaks = defineTweaks("PricingCard", {
  title: {
    schema: z.string(),
    value: "Pro",
  },
  price: {
    schema: z.string(),
    value: "$29/asd",
  },
  highlight: {
    schema: z.boolean(),
    value: true,
  },
  accentColor: {
    schema: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    value: "#00ffaa",
  },
  paddingY: {
    schema: z.number().min(16).max(48).step(4),
    value: 48,
  },
});

export function PricingCard() {
  const { title, price, highlight, accentColor, paddingY } = tweaks.values;
  return (
    <div
      className="rounded-2xl border-2 bg-surface text-white"
      style={{
        borderColor: highlight ? accentColor : "#262626",
        paddingTop: paddingY,
        paddingBottom: paddingY,
        paddingLeft: 28,
        paddingRight: 28,
      }}
    >
      <p
        className="text-sm uppercase tracking-wider"
        style={{ color: accentColor }}
      >
        {title}
      </p>
      <p className="mt-2 text-4xl font-bold">{price}</p>
      <ul className="mt-6 space-y-2 text-sm text-muted">
        <li>· Unlimited projects</li>
        <li>· Deterministic edits</li>
        <li>· No AI tokens billed</li>
      </ul>
    </div>
  );
}
