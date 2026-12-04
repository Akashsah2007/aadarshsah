import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";

/*
 * A file that isn't in the nearby CDN cache yet can time out on its first fetch while the edge
 * pulls it from storage. Retrying the same URL a few seconds later usually finds it cached, so
 * only give up (failed) after a couple of tries. Images reload by remounting (use `attempt` as
 * their key); videos re-request in place, so autoplay observers keep working.
 */
export function useRetry(tries = 2) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const count = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onError = useCallback(
    (e?: SyntheticEvent<HTMLImageElement | HTMLVideoElement>) => {
      if (count.current >= tries) return setFailed(true);
      count.current++;
      const el = e?.currentTarget;
      timer.current = window.setTimeout(() => {
        if (el instanceof HTMLVideoElement) {
          el.load();
          if (el.muted) el.play().catch(() => {});
        } else setAttempt((a) => a + 1);
      }, 2500 * count.current);
    },
    [tries]
  );
  return { attempt, failed, onError };
}
