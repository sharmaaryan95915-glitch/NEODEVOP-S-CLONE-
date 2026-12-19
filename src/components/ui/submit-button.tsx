"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "./button";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof Button> & { pendingText?: string; pending?: boolean };

export function SubmitButton({ children, pendingText, disabled, pending: forced, ...rest }: Props) {
  const pending = useFormStatus().pending || Boolean(forced);
  return (
    <Button type="submit" disabled={pending || disabled} aria-busy={pending} {...rest}>
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}
