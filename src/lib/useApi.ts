import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, ApiError } from "./api";

/*
 * Loads JSON from the API for the current path. `reload()` fetches again (after a save);
 * stale responses for an old path are ignored.
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ key: string; version: number; data?: T; error?: ApiError }>({ key: "", version: -1 });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let alive = true;
    api<T>(path)
      .then((data) => alive && setState({ key: path, version, data }))
      .catch((err) => alive && setState({ key: path, version, error: err instanceof ApiError ? err : new ApiError(String(err), 0) }));
    return () => {
      alive = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.key === path;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    /** True only on first load of a path; reloads keep showing the previous data. */
    loading: !current,
    reload,
  };
}

/* Admin pages share their reload function with the forms inside them. */
export const RefreshContext = createContext<() => void>(() => {});
export const useRefresh = () => useContext(RefreshContext);
