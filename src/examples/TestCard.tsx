import { defineTweaks, z } from "../../tweakr/shared/schema";

export const tweaks = defineTweaks("TestCard", {
  // visual style of the outer card
  variant: {
    schema: z.enum(["default", "outline"]),
    value: "outline",
  },
  /* gap between rows, kept on a 4-px grid */
  verticalSpacing: {
    schema: z.number().min(0).max(64).step(4),
    value: 40,
  },
  // accent for h2 + outline border
  accentColor: {
    schema: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    value: "#3ef73b",
  },
  title: {
    schema: z.string(),
    value: "Comments OK", // user-facing headline
  },
  /**
   * borderRadius — added by the agent in Check 4 of Step 0.
   * Multi-line block comment to stress the parser.
   */
  borderRadius: {
    schema: z.number().min(0).max(24).step(2),
    value: 12,
  },
});

export function TestCard() {
  const { variant, verticalSpacing, accentColor, title, borderRadius } =
    tweaks.values;

  return (
    <div
      className={variant === "outline" ? "border-2 border-current" : ""}
      style={{ padding: verticalSpacing, color: accentColor, borderRadius }}
    >
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="text-sm opacity-70">
        Step 0 proves this card's values can be edited from the panel.
      </p>
    </div>
  );
}
