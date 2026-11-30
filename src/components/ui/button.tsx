import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "nx-t inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-px",
  {
    variants: {
      variant: {
        default: "nx-grad-brand nx-edge text-primary-foreground shadow-[0_4px_14px_rgba(105,54,223,0.38)] hover:-translate-y-px hover:brightness-110 hover:shadow-[0_8px_22px_rgba(77,88,230,0.5)]",
        outline: "border border-input bg-card text-foreground shadow-card hover:-translate-y-px hover:border-primary hover:bg-subtle hover:shadow-md",
        ghost: "text-foreground hover:bg-foreground/[0.06]",
        danger: "bg-danger text-white shadow-card hover:opacity-90",
        dark: "bg-carbon text-white hover:bg-carbon-2",
        /** assistente AI: accento blu elettrico, riconoscibile ma non invadente */
        ai: "nx-ai-hover nx-grad-fusion nx-edge relative border border-primary text-white shadow-[0_4px_14px_rgba(105,54,223,0.35)] hover:-translate-y-px hover:brightness-110 hover:shadow-[0_6px_16px_rgba(40,120,235,0.45)]",
        /** su fondi scuri: vetro con bordo luminoso */
        glass: "border border-white/35 bg-white/[0.08] text-white backdrop-blur-sm hover:-translate-y-px hover:border-aqua/80 hover:bg-white/[0.16]",
        /** azione principale su fondi scuri: bianco pieno */
        light: "bg-white font-semibold text-primary shadow-[0_2px_10px_rgba(0,0,0,0.25)] hover:-translate-y-px hover:bg-[#f0eeff] hover:shadow-[0_6px_18px_rgba(63,210,228,0.4)]",
      },
      size: { default: "h-11 px-4 md:h-10", sm: "h-9 px-3 text-xs md:h-8", lg: "h-12 px-6 text-[0.95rem] md:h-11" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
export { buttonVariants };
