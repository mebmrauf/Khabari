"use client";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "../../i18n";

type Props = {
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
};

const SIZES = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };

// Accessible dialog: labelled for screen readers, closes on Escape or backdrop click,
// moves focus inside on open and back to the trigger on close
export default function Modal({ title, description, onClose, children, footer, size = "md" }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const t = useT();

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>("[data-autofocus], input, textarea, select, button:not([data-close])");
    (first || panel.current)?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  // Rendered at the end of <body>: inside an animated card, `fixed` would be relative to the card and get clipped
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-stone-900/50 sm:px-4" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
        className={`w-full ${SIZES[size]} bg-white rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col animate-slide-down outline-none`}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-3">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-stone-900">{title}</h2>
            {description && <p id={descriptionId} className="text-sm text-gray-500 mt-1">{description}</p>}
          </div>
          <button data-close onClick={onClose} className="btn-ghost !min-h-0 !p-2 -mr-2 -mt-1" aria-label={t("common.close")}>
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>
        <div className="px-5 sm:px-6 pb-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 sm:px-6 py-4 border-t border-stone-200 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
