'use client';

import * as React from 'react';
import { useTransition } from 'react';
import { useFormStatus } from 'react-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { ButtonProps } from '@/components/ui/button';

// ─── FormSubmit ───────────────────────────────────────────────────────────────

interface FormSubmitProps {
  // Accepts any action that returns { error?, success?, data? }
  // success can be true or boolean (auth.ts uses boolean)
  action: (fd: FormData) => Promise<{ error?: string; success?: boolean; data?: unknown }>;
  children: React.ReactNode;
  onSuccess?: (result: { success?: boolean; data?: unknown }) => void;
  className?: string;
}

/**
 * Wraps a form with useTransition for optimistic pending state + toast feedback.
 * Submit lock prevents accidental double-submits.
 *
 * Usage:
 *   <FormSubmit action={createTimeEntry} onSuccess={() => router.refresh()}>
 *     <Input name="date" />
 *     <SubmitButton>Registrar</SubmitButton>
 *   </FormSubmit>
 */
export function FormSubmit({ action, children, onSuccess, className }: FormSubmitProps) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const form = event.currentTarget;

    startTransition(async () => {
      try {
        const result = await action(formData);
        if (result?.error) {
          toast.error(result.error);
        } else if (result?.success) {
          toast.success('Guardado correctamente');
          onSuccess?.(result);
          form.reset();
        }
      } catch (err) {
        // Server redirects throw — that's expected and fine.
        // Only surface genuine errors.
        const msg = err instanceof Error ? err.message : 'Error inesperado';
        // NEXT_REDIRECT and NEXT_NOT_FOUND are expected throws from redirect()
        if (!msg.includes('NEXT_REDIRECT') && !msg.includes('NEXT_NOT_FOUND')) {
          toast.error(msg);
        }
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={className}
      data-pending={isPending ? 'true' : undefined}
    >
      <PendingContext.Provider value={isPending}>
        {children}
      </PendingContext.Provider>
    </form>
  );
}

// ─── Pending context ──────────────────────────────────────────────────────────

const PendingContext = React.createContext<boolean>(false);

// ─── SubmitButton ─────────────────────────────────────────────────────────────

/**
 * Submit button that reads pending state from both:
 * 1. FormSubmit's useTransition context (for client-side action wrapping)
 * 2. useFormStatus (for native form actions)
 */
export function SubmitButton({
  children,
  pendingText = 'Guardando…',
  className,
  variant,
  size,
  ...props
}: ButtonProps & { pendingText?: string }) {
  const transitionPending = React.useContext(PendingContext);
  // useFormStatus only works inside a <form> with a native action;
  // in FormSubmit we intercept onSubmit so we rely on the context.
  const { pending: formStatusPending } = useFormStatus();
  const isPending = transitionPending || formStatusPending;

  return (
    <Button
      type="submit"
      disabled={isPending}
      className={className}
      variant={variant}
      size={size}
      {...props}
    >
      {isPending ? pendingText : children}
    </Button>
  );
}
