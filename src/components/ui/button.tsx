import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "nx-t inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  {
    variants: {
      variant: {
        /** azione principale: bianca con testo nero */
        default: "bg-white text-black hover:bg-[#e5e5e5]",
        /** azione secondaria: superficie scura con bordo sottile */
        outline: "border border-border bg-[#0a0a0a] text-foreground hover:border-[#404040] hover:bg-[#141414]",
        ghost: "text-foreground hover:bg-white/[0.06]",
        danger: "bg-danger text-black hover:brightness-110",
        dark: "border border-border bg-[#111] text-foreground hover:bg-[#1a1a1a]",
        /** assistente AI: stessa grammatica dell'azione principale */
        ai: "bg-white text-black hover:bg-[#e5e5e5]",
        glass: "border border-border bg-[#0a0a0a] text-foreground hover:bg-[#141414]",
        light: "bg-white text-black hover:bg-[#e5e5e5]",
      },
      size: { default: "h-11 px-4 md:h-10", sm: "h-9 px-3 text-[0.8125rem] md:h-8", lg: "h-12 px-6 text-base md:h-11" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
export { buttonVariants };
