import * as React from "react";
import { cn } from "@/lib/utils";

const base =
  "nx-t w-full rounded-lg border border-border bg-[#0a0a0a] px-3 text-sm text-foreground placeholder:text-muted hover:border-[#404040] focus-visible:border-[#737373] focus-visible:outline-none focus-visible:ring-0 disabled:opacity-50";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, "h-11 md:h-10", className)} {...props} />;
}
export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, "min-h-20 py-2.5", className)} {...props} />;
}
export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(base, "h-11 md:h-10", className)} {...props} />;
}
export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-sm font-medium text-foreground", className)} {...props} />;
}
