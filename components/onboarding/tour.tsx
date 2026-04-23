'use client';

import * as React from 'react';
import { markTourSeen } from '@/actions/onboarding';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

interface TourStep {
  selector: string; // CSS selector of the element to highlight
  title: string;
  description: string;
  position: 'bottom' | 'top' | 'left' | 'right';
}

const STEPS: TourStep[] = [
  {
    selector: 'a[href="/hoy"]',
    title: 'Registra tus horas',
    description: 'Aquí registras tus horas diarias. Haz clic para ir al formulario de registro.',
    position: 'bottom',
  },
  {
    selector: '[data-tour="copy-yesterday"]',
    title: 'Copia de ayer',
    description: 'Ahorra tiempo duplicando las entradas del día anterior con un solo clic.',
    position: 'bottom',
  },
  {
    selector: '[data-tour="notification-bell"]',
    title: 'Notificaciones',
    description: 'Recibirás notificaciones cuando te aprueben u orienten sobre tus registros.',
    position: 'bottom',
  },
];

export function OnboardingTour() {
  const [step, setStep] = React.useState(0);
  const [visible, setVisible] = React.useState(true);
  const [rect, setRect] = React.useState<DOMRect | null>(null);

  const currentStep = STEPS[step];

  // Locate the target element and compute its bounding rect
  React.useEffect(() => {
    if (!visible || !currentStep) return;

    const el = document.querySelector(currentStep.selector);
    if (el) {
      setRect(el.getBoundingClientRect());
    } else {
      setRect(null);
    }
  }, [step, visible, currentStep]);

  async function handleDismiss() {
    setVisible(false);
    await markTourSeen();
  }

  async function handleNext() {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      await handleDismiss();
    }
  }

  if (!visible) return null;

  return (
    <>
      {/* Dark overlay */}
      <div
        className="fixed inset-0 z-40 bg-zinc-950/70 backdrop-blur-[1px]"
        onClick={handleDismiss}
        aria-hidden="true"
      />

      {/* Highlight cutout — positioned around the target element */}
      {rect && (
        <div
          className="fixed z-50 ring-2 ring-zinc-300 rounded-md pointer-events-none"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }}
          aria-hidden="true"
        />
      )}

      {/* Tooltip card */}
      <div
        className="fixed z-50 w-72 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl p-4"
        style={tooltipPosition(rect, currentStep?.position ?? 'bottom')}
        role="dialog"
        aria-modal="true"
        aria-label={`Tour paso ${step + 1} de ${STEPS.length}`}
      >
        {/* Close */}
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-2 right-2 text-zinc-500 hover:text-zinc-300"
          aria-label="Saltar tour"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Step indicators */}
        <div className="flex gap-1 mb-3">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-zinc-300' : 'bg-zinc-700'}`}
            />
          ))}
        </div>

        <p className="text-sm font-semibold text-zinc-100 mb-1">{currentStep?.title}</p>
        <p className="text-xs text-zinc-400 mb-4">{currentStep?.description}</p>

        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={handleDismiss}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Saltar
          </button>
          <Button size="sm" onClick={handleNext} className="text-xs">
            {step < STEPS.length - 1 ? 'Siguiente' : 'Empezar'}
          </Button>
        </div>
      </div>
    </>
  );
}

/**
 * Compute tooltip CSS position relative to the viewport.
 * Falls back to center if no rect is available.
 */
function tooltipPosition(
  rect: DOMRect | null,
  position: TourStep['position'],
): React.CSSProperties {
  const GAP = 12;
  const TOOLTIP_W = 288; // w-72

  if (!rect) {
    return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
  }

  if (position === 'bottom') {
    return {
      top: rect.bottom + GAP,
      left: Math.min(
        Math.max(rect.left + rect.width / 2 - TOOLTIP_W / 2, 8),
        window.innerWidth - TOOLTIP_W - 8,
      ),
    };
  }

  if (position === 'top') {
    return {
      top: rect.top - GAP - 160, // approx tooltip height
      left: Math.min(
        Math.max(rect.left + rect.width / 2 - TOOLTIP_W / 2, 8),
        window.innerWidth - TOOLTIP_W - 8,
      ),
    };
  }

  if (position === 'right') {
    return { top: rect.top, left: rect.right + GAP };
  }

  // left
  return { top: rect.top, left: rect.left - TOOLTIP_W - GAP };
}
