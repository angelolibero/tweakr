import * as React from "react";
import { cn } from "../../lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-8 w-full rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[12px] text-foreground transition-colors placeholder:text-muted-foreground hover:bg-white/[0.06] hover:border-white/15 focus-visible:outline-none focus-visible:border-primary/60 focus-visible:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
