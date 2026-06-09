import { defineTweaks, zT } from "../../tweakr/shared/schema";

export const tweaks = defineTweaks("Compound", {
  padding: {
    schema: zT.edges({ min: 0, max: 64, step: 4 }),
    value: { top: 24, right: 32, bottom: 24, left: 32 },
  },
  corners: {
    schema: zT.cornerRadii({ min: 0, max: 32, step: 2 }),
    value: { tl: 16, tr: 16, br: 16, bl: 16 },
  },
  shadow: {
    schema: zT.shadow(),
    value: { x: 0, y: 4, blur: 16, spread: 0, color: "#c929cc" },
  },
  contentRange: {
    schema: zT.range({ min: 0, max: 100, step: 1 }),
    value: { min: 41, max: 87 },
  },
  aspect: {
    schema: zT.aspectRatio(),
    value: { w: 16, h: 9 },
  },
  responsivePadding: {
    schema: zT.responsiveVariant({ min: 0, max: 64, step: 4 }),
    value: { mobile: 8, tablet: 16, desktop: 32 },
  },
  themeAccent: {
    schema: zT.tokenRef("colors"),
    value: "accent",
  },
});

export function Compound() {
  const {
    padding,
    corners,
    shadow,
    contentRange,
    aspect,
    responsivePadding,
    themeAccent,
  } = tweaks.values;

  return (
    <section
      className="bg-surface text-white"
      style={{
        paddingTop: padding.top,
        paddingRight: padding.right,
        paddingBottom: padding.bottom,
        paddingLeft: padding.left,
        borderTopLeftRadius: corners.tl,
        borderTopRightRadius: corners.tr,
        borderBottomRightRadius: corners.br,
        borderBottomLeftRadius: corners.bl,
        boxShadow: `${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.spread}px ${shadow.color}`,
        border: "1px solid var(--color-" + themeAccent + ")",
      }}
    >
      <p className="uppercase tracking-wider text-xs text-muted">
        zT.* compound showcase
      </p>

      <div
        className="mt-4 flex items-center justify-center rounded-lg bg-neutral-900 text-sm text-muted"
        style={{ aspectRatio: aspect.w + " / " + aspect.h }}
      >
        aspect {aspect.w} : {aspect.h}
      </div>

      <div className="mt-4 flex items-center gap-3 text-sm">
        <span className="uppercase tracking-wider text-xs text-muted">
          range
        </span>
        <span
          className="rounded-full px-3 py-1 text-white"
          style={{ background: "var(--color-" + themeAccent + ")" }}
        >
          {contentRange.min}–{contentRange.max}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-xs text-center">
        <div className="rounded-md bg-neutral-900 py-2">
          <p className="uppercase tracking-wider text-muted">mobile</p>
          <p className="mt-1 text-white">{responsivePadding.mobile}px</p>
        </div>
        <div className="rounded-md bg-neutral-900 py-2">
          <p className="uppercase tracking-wider text-muted">tablet</p>
          <p className="mt-1 text-white">{responsivePadding.tablet}px</p>
        </div>
        <div className="rounded-md bg-neutral-900 py-2">
          <p className="uppercase tracking-wider text-muted">desktop</p>
          <p className="mt-1 text-white">{responsivePadding.desktop}px</p>
        </div>
      </div>
    </section>
  );
}
