import type { ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'

const BASE =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-button border-[2.5px] px-5 py-2 font-heading text-lg font-bold leading-none select-none transition-transform duration-150 ease-out disabled:opacity-45'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border-ink bg-accent text-on-accent shadow-[0_2.5px_0_var(--qc-ink)] active:translate-y-[2.5px] active:shadow-none',
  secondary:
    'border-ink bg-surface text-ink shadow-[0_2.5px_0_var(--qc-ink)] active:translate-y-[2.5px] active:shadow-none',
  ghost: 'border-transparent bg-transparent text-ink underline-offset-4 hover:underline',
}

export function buttonClass(variant: ButtonVariant = 'primary', extra = ''): string {
  return `${BASE} ${VARIANTS[variant]} ${extra}`.trim()
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />
}

type ButtonLinkProps = LinkProps & { variant?: ButtonVariant; className?: string }

export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, className)} {...props} />
}
