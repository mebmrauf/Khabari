"use client";
import { useT } from "../../i18n";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import Modal from "./Modal";

type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type PromptOptions = { title: string; message?: string; label?: string; placeholder?: string; defaultValue?: string; confirmLabel?: string; required?: boolean; multiline?: boolean; inputType?: string };

type DialogApi = {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
};

type Pending =
  | { kind: "confirm"; options: ConfirmOptions }
  | { kind: "prompt"; options: PromptOptions };

const DialogContext = createContext<DialogApi | null>(null);

// In-app replacements for window.confirm / window.prompt, styled like the rest of the site
export function DialogProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [pending, setPending] = useState<Pending | null>(null);
  const [value, setValue] = useState("");
  const resolver = useRef<(result: boolean | string | null) => void>(() => {});

  const open = useCallback((next: Pending) => new Promise<boolean | string | null>(resolve => {
    resolver.current = resolve;
    setValue(next.kind === "prompt" ? next.options.defaultValue ?? "" : "");
    setPending(next);
  }), []);

  const close = (result: boolean | string | null) => {
    setPending(null);
    resolver.current(result);
  };

  const api: DialogApi = {
    confirm: useCallback((options) => open({ kind: "confirm", options }) as Promise<boolean>, [open]),
    prompt: useCallback((options) => open({ kind: "prompt", options }) as Promise<string | null>, [open]),
  };

  const cancel = () => close(pending?.kind === "confirm" ? false : null);
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pending?.kind === "prompt") {
      if (pending.options.required && !value.trim()) return;
      close(value.trim());
    } else {
      close(true);
    }
  };

  return (
    <DialogContext.Provider value={api}>
      {children}
      {pending && (
        <Modal
          title={t(pending.options.title)}
          description={pending.options.message ? t(pending.options.message) : undefined}
          onClose={cancel}
          size="sm"
          footer={
            <>
              <button type="button" onClick={cancel} className="btn-secondary">
                {t(pending.kind === "confirm" ? pending.options.cancelLabel || "Cancel" : "Cancel")}
              </button>
              <button
                type="submit"
                form="dialog-form"
                data-autofocus={pending.kind === "confirm" ? true : undefined}
                className={pending.kind === "confirm" && pending.options.danger ? "btn-danger" : "btn-primary"}
              >
                {t(pending.options.confirmLabel || "OK")}
              </button>
            </>
          }
        >
          <form id="dialog-form" onSubmit={submit}>
            {pending.kind === "prompt" && (
              <label className="block">
                {pending.options.label && <span className="field-label">{t(pending.options.label)}</span>}
                {pending.options.multiline ? (
                  <textarea rows={3} value={value} onChange={e => setValue(e.target.value)} placeholder={pending.options.placeholder ? t(pending.options.placeholder) : undefined} required={pending.options.required} className="input-field resize-none" />
                ) : (
                  <input type={pending.options.inputType || "text"} value={value} onChange={e => setValue(e.target.value)} placeholder={pending.options.placeholder ? t(pending.options.placeholder) : undefined} required={pending.options.required} className="input-field" step="any" />
                )}
              </label>
            )}
          </form>
        </Modal>
      )}
    </DialogContext.Provider>
  );
}

export const useDialog = () => {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error("useDialog must be used inside DialogProvider");
  return ctx;
};
