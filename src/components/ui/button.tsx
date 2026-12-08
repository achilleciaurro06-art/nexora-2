import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "nx-t inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px",
  {
    variants: {
      variant: {
        /** azione principale: la più luminosa (gradiente viola→blu, riflesso, pixel a destra, glow) */
        default: "nx-btn-primary nx-px nx-ai-hover relative text-white hover:-translate-y-px",
        /** azione secondaria: superficie rialzata, discreta */
        outline: "nx-btn-soft text-foreground hover:-translate-y-px",
        ghost: "text-foreground hover:bg-white/[0.07]",
        danger: "bg-gradient-to-b from-[#f59aa8] to-[#ee6f84] text-on-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_rgba(240,128,145,0.3)] hover:-translate-y-px hover:brightness-110",
        dark: "bg-carbon text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_12px_rgba(0,0,0,0.4)] hover:bg-carbon-2",
        /** assistente AI: come l'azione principale, con scia luminosa al passaggio */
        ai: "nx-btn-primary nx-px nx-ai-hover relative text-white hover:-translate-y-px",
        /** su fondi scuri: vetro luminoso */
        glass: "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-sm hover:-translate-y-px hover:bg-white/[0.2]",
        /** azione principale su fondi molto scuri: bianco ghiaccio pieno */
        light: "bg-[#eaf0ff] font-semibold text-[#1b2a6e] shadow-[0_2px_10px_rgba(0,0,0,0.35),0_0_18px_rgba(125,160,255,0.25)] hover:-translate-y-px hover:bg-white",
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
