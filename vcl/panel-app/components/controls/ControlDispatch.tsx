import { isAtomicEntry, isCompoundEntry, type TweakEntry } from "../../../shared/types";
import EnumControl from "./EnumControl";
import NumberControl from "./NumberControl";
import StringControl from "./StringControl";
import TextareaControl from "./TextareaControl";
import ColorControl from "./ColorControl";
import BooleanControl from "./BooleanControl";
import PercentageControl from "./PercentageControl";
import DimensionControl from "./DimensionControl";
import AlignmentControl from "./AlignmentControl";
import FontWeightControl from "./FontWeightControl";
import EasingControl from "./EasingControl";
import TokenRefControl from "./TokenRefControl";
import EdgesControl from "./EdgesControl";
import CornerRadiiControl from "./CornerRadiiControl";
import ShadowControl from "./ShadowControl";
import RangeControl from "./RangeControl";
import AspectRatioControl from "./AspectRatioControl";
import ResponsiveVariantControl from "./ResponsiveVariantControl";

export interface ControlDispatchProps {
  entry: TweakEntry;
}

export function ControlDispatch({ entry }: ControlDispatchProps) {
  if (isAtomicEntry(entry)) {
    switch (entry.kind) {
      case "enum":
        return <EnumControl entry={entry} />;
      case "number":
        return <NumberControl entry={entry} />;
      case "string":
        return <StringControl entry={entry} />;
      case "textarea":
        return <TextareaControl entry={entry} />;
      case "color":
        return <ColorControl entry={entry} />;
      case "boolean":
        return <BooleanControl entry={entry} />;
      case "percentage":
        return <PercentageControl entry={entry} />;
      case "dimension":
        return <DimensionControl entry={entry} />;
      case "alignment":
        return <AlignmentControl entry={entry} />;
      case "fontWeight":
        return <FontWeightControl entry={entry} />;
      case "easing":
        return <EasingControl entry={entry} />;
      case "tokenRef":
        return <TokenRefControl entry={entry} />;
    }
  }
  if (isCompoundEntry(entry)) {
    switch (entry.kind) {
      case "edges":
        return <EdgesControl entry={entry} />;
      case "cornerRadii":
        return <CornerRadiiControl entry={entry} />;
      case "shadow":
        return <ShadowControl entry={entry} />;
      case "range":
        return <RangeControl entry={entry} />;
      case "aspectRatio":
        return <AspectRatioControl entry={entry} />;
      case "responsiveVariant":
        return <ResponsiveVariantControl entry={entry} />;
    }
  }
  return (
    <div className="text-destructive text-xs">
      unsupported kind: {(entry as TweakEntry).kind}
    </div>
  );
}
