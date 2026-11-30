"use client";

import { useFormStatus } from "react-dom";
import { SpinnerIcon } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";

/** A submit button that knows when its form is in flight, so it cannot be pressed twice. */
export function PendingButton({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" aria-disabled={pending} disabled={pending} {...props}>
      {pending && <SpinnerIcon />}
      {children}
    </Button>
  );
}
