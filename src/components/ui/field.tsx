import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

const control =
  "w-full rounded-xl border bg-white px-3.5 text-[15px] text-body placeholder:text-slate/70 transition-colors focus:outline-none focus:ring-4 focus:ring-serve/20 disabled:bg-mist disabled:text-slate";

function border(error?: string) {
  return error ? "border-danger focus:border-danger" : "border-line focus:border-pay";
}

type FieldProps = { label: string; name: string; error?: string; hint?: ReactNode; children: ReactNode; required?: boolean };

export function Field({ label, name, error, hint, children, required }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="block text-sm font-medium text-ink">
        {label}
        {required && <span className="text-danger" aria-hidden> *</span>}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-sm text-danger">{error}</p>
      ) : hint ? (
        <p className="text-sm text-slate">{hint}</p>
      ) : null}
    </div>
  );
}

type InputProps = ComponentProps<"input"> & { error?: string };

export function Input({ error, className, id, name, ...rest }: InputProps) {
  return (
    <input
      id={id ?? name}
      name={name}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${name}-error` : undefined}
      className={cn(control, "h-11", border(error), className)}
      {...rest}
    />
  );
}

type TextareaProps = ComponentProps<"textarea"> & { error?: string };

export function Textarea({ error, className, id, name, ...rest }: TextareaProps) {
  return (
    <textarea
      id={id ?? name}
      name={name}
      aria-invalid={error ? true : undefined}
      className={cn(control, "min-h-24 py-2.5", border(error), className)}
      {...rest}
    />
  );
}

type SelectProps = ComponentProps<"select"> & { error?: string };

export function Select({ error, className, id, name, children, ...rest }: SelectProps) {
  return (
    <select
      id={id ?? name}
      name={name}
      aria-invalid={error ? true : undefined}
      className={cn(
        control,
        "h-11 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%235b6b85%22 stroke-width=%222%22 viewBox=%220 0 24 24%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_0.75rem_center] bg-no-repeat pr-10",
        border(error),
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
}
