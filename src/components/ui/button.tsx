import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "nx-t inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-px",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-card hover:-translate-y-px hover:bg-primary-hover hover:shadow-[0_6px_16px_rgba(122,48,242,0.45)]",
        outline: "border border-input bg-card text-foreground shadow-card hover:-translate-y-px hover:border-primary hover:bg-subtle hover:shadow-md",
        ghost: "text-foreground hover:bg-foreground/[0.06]",
        danger: "bg-danger text-white shadow-card hover:opacity-90",
        dark: "bg-carbon text-white hover:bg-carbon-2",
        /** assistente AI: accento blu elettrico, riconoscibile ma non invadente */
        ai: "nx-ai-hover relative border border-primary bg-gradient-to-r from-primary to-blue text-white shadow-card hover:-translate-y-px hover:brightness-110 hover:shadow-[0_6px_16px_rgba(23,87,230,0.45)]",
        /** su fondi scuri: vetro con bordo luminoso */
        glass: "border border-white/35 bg-white/[0.08] text-white backdrop-blur-sm hover:-translate-y-px hover:border-cyan/70 hover:bg-white/[0.16]",
        /** azione principale su fondi scuri: bianco pieno */
        light: "bg-white font-semibold text-primary shadow-[0_2px_10px_rgba(0,0,0,0.25)] hover:-translate-y-px hover:bg-[#f1ebff] hover:shadow-[0_6px_18px_rgba(28,200,232,0.35)]",
      },
      size: { default: "h-10 px-4", sm: "h-8 px-3 text-xs", lg: "h-11 px-6 text-[0.95rem]" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
export { buttonVariants };
