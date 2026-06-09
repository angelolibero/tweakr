import { defineTweaks, z } from "../../tweakr/shared/schema";

export const tweaks = defineTweaks("Button", {
  label: {
    schema: z.string(),
    value: "It's a Test",
  },
  variant: {
    schema: z.enum(["primary", "secondary", "ghost"]),
    value: "primary",
  },
  size: {
    schema: z.enum(["sm", "md", "lg"]),
    value: "sm",
  },
  rounded: {
    schema: z.number().min(0).max(32).step(2),
    value: 32,
  },
});

const SIZE_CLASSES: Record<string, string> = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-base",
  lg: "px-6 py-3 text-lg",
};

const VARIANT_CLASSES: Record<string, string> = {
  primary: "bg-primary text-white hover:opacity-90",
  secondary: "bg-secondary text-white hover:opacity-90",
  ghost:
    "bg-transparent text-primary border border-primary hover:bg-primary/10",
};

export function Button() {
  const { label, variant, size, rounded } = tweaks.values;
  return (
    <button
      className={`font-semibold transition-opacity ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]}`}
      style={{ borderRadius: rounded }}
    >
      {label}
    </button>
  );
}
