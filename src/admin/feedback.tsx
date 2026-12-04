import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from "react";
import { useBlocker } from "react-router";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

/*
 * Admin feedback, usable from anywhere (hooks or plain functions):
 *   toast("Saved")            — a short message in the corner, announced to screen readers
 *   await confirmDialog({...}) — an on-brand modal instead of window.confirm
 *   useDirtyForm()            — marks a form as having unsaved changes; leaving the page asks first
 */

/* ---------- Toasts ---------- */

export type ToastTone = "ok" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; run: () => void };
}

let toasts: Toast[] = [];
let nextId = 1;
const toastListeners = new Set<() => void>();
const emitToasts = () => toastListeners.forEach((l) => l());

export function toast(message: string, tone: ToastTone = "ok", action?: Toast["action"]) {
  const t: Toast = { id: nextId++, message, tone, action };
  // A success supersedes earlier errors (e.g. a retry that worked).
  const kept = tone === "ok" ? toasts.filter((x) => x.tone !== "error") : toasts;
  toasts = [...kept.slice(-3), t];
  emitToasts();
  window.setTimeout(() => dismissToast(t.id), tone === "error" ? 8000 : action ? 7000 : 3800);
}

function dismissToast(id: number) {
  if (!toasts.some((t) => t.id === id)) return;
  toasts = toasts.filter((t) => t.id !== id);
  emitToasts();
}

const subscribeToasts = (l: () => void) => {
  toastListeners.add(l);
  return () => toastListeners.delete(l);
};

function Toasts() {
  const list = useSyncExternalStore(subscribeToasts, () => toasts);
  return (
    <div className="a-toasts" role="status" aria-live="polite">
      {list.map((t) => {
        const Icon = t.tone === "error" ? AlertTriangle : t.tone === "info" ? Info : CheckCircle2;
        return (
          <div key={t.id} className={`a-toast a-toast--${t.tone}`}>
            <Icon aria-hidden="true" />
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="a-toast-action"
                onClick={() => {
                  t.action!.run();
                  dismissToast(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className="a-toast-close" aria-label="Dismiss" onClick={() => dismissToast(t.id)}>
              <X />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Confirm dialog ---------- */

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

let pending: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null = null;
const confirmListeners = new Set<() => void>();

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  pending?.resolve(false);
  return new Promise((resolve) => {
    pending = { ...options, resolve };
    confirmListeners.forEach((l) => l());
  });
}

const subscribeConfirm = (l: () => void) => {
  confirmListeners.add(l);
  return () => confirmListeners.delete(l);
};

function ConfirmHost() {
  const current = useSyncExternalStore(subscribeConfirm, () => pending);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const close = useCallback((ok: boolean) => {
    if (!pending) return;
    const p = pending;
    pending = null;
    confirmListeners.forEach((l) => l());
    p.resolve(ok);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (current && !d.open) d.showModal();
    if (!current && d.open) d.close();
  }, [current]);

  return (
    <dialog
      ref={ref}
      className="a-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        close(false);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close(false); // click on the backdrop
      }}
    >
      {current && (
        <div className="a-dialog-body">
          <h2 id={titleId}>{current.title}</h2>
          {current.message && <p>{current.message}</p>}
          <div className="a-dialog-actions">
            <button type="button" className="a-btn a-btn--ghost" onClick={() => close(false)} autoFocus={current.danger}>
              {current.cancelLabel ?? "Cancel"}
            </button>
            <button
              type="button"
              className={`a-btn ${current.danger ? "a-btn--danger-solid" : "a-btn--primary"}`}
              onClick={() => close(true)}
              autoFocus={!current.danger}
            >
              {current.confirmLabel ?? "Confirm"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/* ---------- Unsaved changes ---------- */

const dirtyForms = new Set<string>();
const dirtyListeners = new Set<() => void>();
let dirtyVersion = 0;
const emitDirty = () => {
  dirtyVersion++;
  dirtyListeners.forEach((l) => l());
};
const subscribeDirty = (l: () => void) => {
  dirtyListeners.add(l);
  return () => dirtyListeners.delete(l);
};
let busyUploads = 0;
const hasUnsaved = () => dirtyForms.size > 0 || busyUploads > 0;

/** Uploads in progress count as unsaved work: leaving the page would cancel them. */
export function trackUpload(delta: 1 | -1) {
  busyUploads = Math.max(0, busyUploads + delta);
  emitDirty();
}

/**
 * Spread `formProps` onto a <form>; any typing marks it dirty until `markClean()`
 * (call it after a successful save). Unmounting forgets the form.
 */
export function useDirtyForm() {
  const id = useId();
  const dirty = useSyncExternalStore(subscribeDirty, () => dirtyForms.has(id));
  const markDirty = useCallback(() => {
    if (dirtyForms.has(id)) return;
    dirtyForms.add(id);
    emitDirty();
  }, [id]);
  const markClean = useCallback(() => {
    if (dirtyForms.delete(id)) emitDirty();
  }, [id]);
  useEffect(() => () => void (dirtyForms.delete(id) && emitDirty()), [id]);
  // List editors add/remove rows with type="button" buttons, which fire no input event.
  const onClick = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('button[type="button"]:not([data-clean])')) markDirty();
    },
    [markDirty]
  );
  return { dirty, markDirty, markClean, formProps: { onInput: markDirty, onClick } };
}

/** Asks before navigating away (in-app or closing the tab) while any form has unsaved changes. */
function UnsavedGuard() {
  useSyncExternalStore(subscribeDirty, () => dirtyVersion);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsaved() &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search)
  );

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    confirmDialog({
      title: busyUploads > 0 ? "Stop the upload and leave?" : "Leave without saving?",
      message:
        busyUploads > 0
          ? "A file is still uploading. Leaving now cancels it."
          : "You have changes that haven't been saved. They'll be lost if you leave now.",
      confirmLabel: "Leave without saving",
      cancelLabel: "Keep editing",
      danger: true,
    }).then((ok) => {
      if (ok) {
        dirtyForms.clear();
        busyUploads = 0;
        emitDirty();
        blocker.proceed();
      } else blocker.reset();
    });
  }, [blocker]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsaved()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);
  return null;
}

/* Ctrl/Cmd+S saves the form you're in (or the one with unsaved changes) instead of saving the web page. */
function SaveShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      const here = (document.activeElement as HTMLElement | null)?.closest("form");
      const form = here ?? document.querySelector<HTMLFormElement>(".a-savebar.is-dirty")?.closest("form");
      const submit = form?.querySelector<HTMLButtonElement>('.a-savebar button, button:not([type="button"])');
      if (form && submit && !submit.disabled) form.requestSubmit(submit);
      else toast("Nothing to save.", "info");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}

/** Mounted once by the admin layout. */
export function FeedbackHost() {
  return (
    <>
      <Toasts />
      <ConfirmHost />
      <UnsavedGuard />
      <SaveShortcut />
    </>
  );
}

/** Where a form stands, for its save bar. */
export const saveStatus = (dirty: boolean, pending: boolean) =>
  pending ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved";
