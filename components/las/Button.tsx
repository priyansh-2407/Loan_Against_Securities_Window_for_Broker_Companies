import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost";
type Size = "lg" | "md";

const base =
  "pressable inline-flex items-center justify-center gap-2 rounded-xl font-medium text-center disabled:opacity-40 disabled:cursor-not-allowed select-none";
const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary active:bg-primary-press",
  secondary: "bg-card text-ink border border-border active:bg-surface-muted",
  ghost: "text-primary active:bg-primary-tint",
};
const sizes: Record<Size, string> = {
  lg: "min-h-[52px] px-5 text-[1.0625rem] w-full",
  md: "min-h-11 px-4 text-[0.9375rem]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "lg", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({
  variant = "primary",
  size = "lg",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "lg",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
