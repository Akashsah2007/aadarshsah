import { startTransition, useActionState, useCallback, useRef } from "react";
import { api, ApiError, formObject } from "@/lib/api";
import type { FormResult } from "@/lib/payloads";
import type { UploadedMedia } from "@/lib/types";
import { useRefresh } from "@/lib/useApi";
import { toast, useDirtyForm } from "./feedback";

/*
 * Admin operations, called from forms. Each one is a thin wrapper over the
 * Express API in server/admin-api.ts — the server re-checks the session and
 * validates everything; nothing here is trusted.
 */

export type { UploadedMedia };
export type LoginState = { error?: string };
export type ProjectFormState = FormResult;
export type ContentState = { ok?: boolean; message?: string; errors?: Record<string, string> };
export type SimpleState = { ok?: boolean; message?: string };
export type EmbedState = { ok?: boolean; error?: string };

const get = (fd: FormData, k: string) => String(fd.get(k) ?? "");

function problem(err: unknown): FormResult {
  if (err instanceof ApiError) {
    return {
      message: (err.data.message as string) || err.message,
      error: err.message,
      errors: err.data.errors as Record<string, string> | undefined,
    };
  }
  return { message: "Couldn't reach the server — check your connection and try again.", error: "Network error" };
}

/**
 * Wraps a FormData action so the page reloads its data afterwards. Failures
 * show an error toast; pass `success` to confirm the action with a toast too.
 */
export function useAdminAction() {
  const refresh = useRefresh();
  return useCallback(
    (fn: (fd: FormData) => Promise<unknown>, success?: string) => async (fd: FormData) => {
      try {
        await fn(fd);
        if (success) toast(success);
      } catch (err) {
        toast(problem(err).message ?? "Something went wrong.", "error");
      }
      refresh();
    },
    [refresh]
  );
}

/*
 * Like useActionState + <form action>, but submits via onSubmit so React 19
 * doesn't reset the form afterwards (an editor should keep what you typed).
 * Tracks unsaved changes (spread `formProps` on the form), reloads the page's
 * data on success and reports the outcome with a toast.
 */
export function useSubmit<S extends { ok?: boolean; message?: string }>(
  action: (prev: S, fd: FormData) => Promise<S>,
  initial: S,
  successMessage = "Saved."
) {
  const refresh = useRefresh();
  const { dirty, markClean, formProps } = useDirtyForm();
  const formRef = useRef<HTMLFormElement | null>(null);
  const [state, dispatch, pending] = useActionState<S, FormData>(async (prev, fd) => {
    const result = (await action(prev as S, fd)) as S;
    if (result.ok) {
      markClean();
      refresh();
      toast(result.message || successMessage);
    } else {
      if (result.message) toast(result.message, "error");
      // Take the editor straight to the first field that needs fixing.
      requestAnimationFrame(() => {
        const bad = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], .has-error input, .has-error textarea, .has-error select');
        bad?.closest("details")?.setAttribute("open", "");
        bad?.focus();
        bad?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    }
    return result;
  }, initial as Awaited<S>);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    formRef.current = e.currentTarget;
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return { state, onSubmit, pending, dirty, formProps, markClean } as const;
}

/* ---------- Auth ---------- */

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  try {
    await api("/api/admin/login", { body: { username: get(fd, "username"), password: get(fd, "password") } });
  } catch (err) {
    return { error: err instanceof ApiError ? err.message : "Couldn't reach the server." };
  }
  const next = get(fd, "next");
  location.assign(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
  return {};
}

export async function logout() {
  await api("/api/admin/logout", { body: {} }).catch(() => {});
  location.assign("/admin/login");
}

/* ---------- Projects ---------- */

export async function saveProject(_prev: ProjectFormState, fd: FormData): Promise<ProjectFormState> {
  const id = get(fd, "id");
  try {
    return id
      ? await api<FormResult>(`/api/admin/projects/${id}`, { method: "PUT", body: formObject(fd) })
      : await api<FormResult>("/api/admin/projects", { body: formObject(fd) });
  } catch (err) {
    return problem(err);
  }
}

/** Puts a YouTube / Vimeo video on the site in one step. */
export async function addVideo(video: { url: string; title: string; category: string; gym: boolean }): Promise<{ ok?: boolean; id?: number; href?: string; error?: string }> {
  try {
    return await api<{ ok: boolean; id: number; href: string }>("/api/admin/videos", { body: video });
  } catch (err) {
    return { error: problem(err).message };
  }
}

export const deleteProject = (id: number) => api(`/api/admin/projects/${id}`, { method: "DELETE" });

export const restoreProject = (id: number) => api(`/api/admin/projects/${id}/restore`, { body: {} });

/** Deletes a project and offers "Undo" in the toast (it waits in the trash for 30 days). */
export async function deleteProjectWithUndo(id: number, title: string, onDeleted: () => void, onRestored = onDeleted) {
  await deleteProject(id);
  toast(`“${title}” deleted.`, "ok", {
    label: "Undo",
    run: () =>
      restoreProject(id)
        .then(() => {
          toast(`“${title}” restored.`);
          onRestored();
        })
        .catch(() => toast("Couldn't restore it.", "error")),
  });
  onDeleted();
}

export const toggleProjectFlag = (fd: FormData) =>
  api(`/api/admin/projects/${get(fd, "id")}/flag`, { body: { flag: get(fd, "flag"), value: get(fd, "value") } });

/* ---------- Media ---------- */

export const reorderProjects = (ids: number[]) => api("/api/admin/projects/order", { body: { ids } });

/** `replace` swaps out the current final work instead of moving it into the gallery. */
export async function addProjectMedia(projectId: number, slot: "primary" | "gallery", m: UploadedMedia, replace = false) {
  try {
    return await api<{ ok: boolean; error?: string }>(`/api/admin/projects/${projectId}/media`, {
      body: { ...m, slot, replace },
    });
  } catch (err) {
    return { ok: false, error: problem(err).message };
  }
}

export async function addEmbed(
  projectId: number,
  _prev: EmbedState,
  fd: FormData,
  opts: { slot?: "primary" | "gallery"; replace?: boolean } = {}
): Promise<EmbedState> {
  try {
    return await api<EmbedState>(`/api/admin/projects/${projectId}/embed`, {
      body: { url: get(fd, "url"), shape: get(fd, "shape"), ...opts },
    });
  } catch (err) {
    return { error: problem(err).message };
  }
}

export const reorderGallery = (projectId: number, ids: number[]) =>
  api(`/api/admin/projects/${projectId}/gallery-order`, { body: { ids } });

export const updateMediaAction = (fd: FormData) =>
  api(`/api/admin/media/${get(fd, "id")}`, { method: "PATCH", body: { alt: get(fd, "alt"), caption: get(fd, "caption") } });

/** Deletes a file with an Undo, and says plainly what changed on the project page. */
export const deleteMediaWithUndo = async (id: number, after: () => void) => {
  const res = await api<{ ok: boolean; unpublished?: boolean; promoted?: boolean }>(`/api/admin/media/${id}`, { method: "DELETE" });
  const note = res.unpublished
    ? "File deleted — that was the last one, so the project is a draft again."
    : res.promoted
      ? "File deleted — the next file is now the final work."
      : "File deleted.";
  toast(note, "ok", {
    label: "Undo",
    run: () =>
      api(`/api/admin/media/${id}/restore`, { body: {} })
        .then(() => {
          toast(res.unpublished ? "File restored. Publish the project again when you're ready." : "File restored.");
          after();
        })
        .catch(() => toast("Couldn't restore the file.", "error")),
  });
  after();
};

export const markEnquiryRead = (id: number) => updateEnquiry(id, { status: "read" });
export const revokeOtherSessions = () => api<FormResult>("/api/admin/sessions/revoke-others", { body: {} });
export const purgeProject = (id: number) => api(`/api/admin/projects/${id}?forever=1`, { method: "DELETE" });
export const purgeEnquiry = (id: number) => api(`/api/admin/enquiries/${id}?forever=1`, { method: "DELETE" });
export const restoreProjects = (ids: number[]) => api<{ ok: boolean; changed: number }>("/api/admin/projects/restore", { body: { ids } });

export const setPrimaryMediaAction = (fd: FormData) => api(`/api/admin/media/${get(fd, "id")}/primary`, { body: {} });

export const moveMediaAction = (fd: FormData) =>
  api(`/api/admin/media/${get(fd, "id")}/move`, { body: { dir: Number(get(fd, "dir")) } });

/* ---------- Section media ---------- */

export async function setSectionMedia(target: string, m: UploadedMedia) {
  try {
    return await api<{ ok: boolean; error?: string }>(`/api/admin/sections/${encodeURIComponent(target)}/media`, { body: m });
  } catch (err) {
    return { ok: false, error: problem(err).message };
  }
}

export async function setSectionEmbed(target: string, _prev: EmbedState, fd: FormData): Promise<EmbedState> {
  try {
    return await api<EmbedState>(`/api/admin/sections/${encodeURIComponent(target)}/embed`, {
      body: { url: get(fd, "url"), shape: get(fd, "shape") },
    });
  } catch (err) {
    return { error: problem(err).message };
  }
}

export const clearSectionMedia = (fd: FormData) =>
  api(`/api/admin/sections/${encodeURIComponent(get(fd, "target"))}/media`, { method: "DELETE" });

/* ---------- Content ---------- */

export async function saveContentAction(_prev: ContentState, fd: FormData): Promise<ContentState> {
  const { section, ...all } = formObject(fd);
  // A section's page also holds the site's wording for it, in fields named "copy.…" (see CopyFields).
  const fields: Record<string, string> = {};
  const copy: Record<string, string> = {};
  for (const [name, value] of Object.entries(all)) {
    if (name.startsWith("copy.")) copy[name.slice(5)] = value;
    else fields[name] = value;
  }
  const save = (key: string, body: Record<string, string>) =>
    api<ContentState>(`/api/admin/content/${encodeURIComponent(key)}`, { method: "PUT", body });
  try {
    const result = section === "copy" ? null : await save(section, fields);
    return Object.keys(copy).length || !result ? await save("copy", copy) : result;
  } catch (err) {
    const p = problem(err);
    return { message: p.message, errors: p.errors } as ContentState;
  }
}

/* ---------- Enquiries ---------- */

export const updateEnquiry = (id: number, patch: { status?: string; notes?: string }) =>
  api(`/api/admin/enquiries/${id}`, { method: "PATCH", body: patch });

export const deleteEnquiry = (id: number) => api(`/api/admin/enquiries/${id}`, { method: "DELETE" });

export const bulkEnquiries = (ids: number[], change: { status: string } | { delete: true }) =>
  api<{ ok: boolean; changed: number }>("/api/admin/enquiries/bulk", { body: { ids, ...change } });

export const restoreEnquiries = (ids: number[]) =>
  api<{ ok: boolean; changed: number }>("/api/admin/enquiries/restore", { body: { ids } });

/** Puts deleted enquiries back, with a confirmation toast. */
export const undoEnquiryDelete = (ids: number[], after: () => void) => ({
  label: "Undo",
  run: () =>
    restoreEnquiries(ids)
      .then((r) => {
        toast(`Restored ${r.changed} enquir${r.changed === 1 ? "y" : "ies"}.`);
        after();
      })
      .catch(() => toast("Couldn't restore.", "error")),
});

export async function saveMailConfigAction(_prev: FormResult, fd: FormData): Promise<FormResult> {
  try {
    return await api<FormResult>("/api/admin/mail-config", { method: "PUT", body: formObject(fd) });
  } catch (err) {
    return problem(err);
  }
}

export const clearMailConfig = () => api("/api/admin/mail-config", { method: "DELETE" });

/* ---------- Settings ---------- */

export async function changePasswordAction(_prev: SimpleState, fd: FormData): Promise<SimpleState> {
  try {
    return await api<SimpleState>("/api/admin/password", {
      body: { current: get(fd, "current"), next: get(fd, "next"), confirm: get(fd, "confirm") },
    });
  } catch (err) {
    return { message: problem(err).message };
  }
}

export async function sendTestEmailAction(): Promise<SimpleState> {
  try {
    return await api<SimpleState>("/api/admin/test-email", { body: {} });
  } catch (err) {
    return { message: problem(err).message };
  }
}

export const deleteSamples = () => api<{ ok: boolean; removed: number; ids: number[] }>("/api/admin/samples", { method: "DELETE" });

/** Removes the sample projects (to the trash), with Undo in the toast. */
export async function removeSamplesWithUndo(after: () => void) {
  try {
    const res = await deleteSamples();
    toast(`Removed ${res.removed} sample project${res.removed === 1 ? "" : "s"}.`, "ok", {
      label: "Undo",
      run: () =>
        restoreProjects(res.ids)
          .then(() => {
            toast("Samples restored.");
            after();
          })
          .catch(() => toast("Couldn't restore them.", "error")),
    });
  } catch {
    toast("Couldn't remove the samples.", "error");
  }
  after();
}
