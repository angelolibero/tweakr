import { defineTweaks, zT } from "../../tweakr/shared/schema";

export const tweaks = defineTweaks("Showcase", {
  description: {
    schema: zT.textarea({ maxLength: 500 }),
    value:
      "All zT.* kinds roundtripped through the deterministic loop.",
  },
  opacity: {
    schema: zT.percentage(),
    value: 47,
  },
  textAlign: {
    schema: zT.alignment("horizontal"),
    value: "right",
  },
  weight: {
    schema: zT.fontWeight(),
    value: "800",
  },
  curve: {
    schema: zT.easing(),
    value: "linear",
  },
  paddingX: {
    schema: zT.dimension({ min: 0, max: 96, step: 4, unit: "px" }),
    value: 48,
  },
});

export function Showcase() {
  const { description, opacity, textAlign, weight, curve, paddingX } =
    tweaks.values;

  return (
    <section
      className="rounded-2xl border border-neutral-800 bg-surface transition-opacity"
      style={{
        paddingLeft: paddingX,
        paddingRight: paddingX,
        paddingTop: 24,
        paddingBottom: 24,
        opacity: opacity / 100,
        textAlign: textAlign as React.CSSProperties["textAlign"],
        transitionTimingFunction: curve,
      }}
    >
      <p className="uppercase tracking-wider text-xs text-muted">
        zT.* showcase
      </p>
      <p
        className="mt-3 text-white text-base leading-relaxed"
        style={{ fontWeight: weight }}
      >
        {description}
      </p>
    </section>
  );
}
