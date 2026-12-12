import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the user asked the OS for less motion. Live-updates if the setting changes. */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

export type ModelStatus = "checking" | "ready" | "missing";

/**
 * The Vite dev server (and the SPA rewrite in production) answers 200 + index.html for a
 * missing file, so a plain `res.ok` check is not enough. Read only the first bytes and look
 * for the binary glTF magic "glTF".
 */
async function probeGlb(url: string, signal: AbortSignal) {
  try {
    const res = await fetch(url, { signal, cache: "no-store" });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || type.includes("text/html")) {
      await res.body?.cancel();
      return false;
    }
    const reader = res.body?.getReader();
    if (!reader) return type.includes("gltf");
    const { value } = await reader.read();
    await reader.cancel();
    if (!value || value.length < 4) return false;
    return String.fromCharCode(value[0], value[1], value[2], value[3]) === "glTF";
  } catch {
    return false;
  }
}

/** Checks if the glb exists. In dev it keeps checking every few seconds until it appears. */
export function useModelAvailability(url: string, retryMs = 5000): ModelStatus {
  const [status, setStatus] = useState<ModelStatus>("checking");

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;

    const check = async () => {
      const found = await probeGlb(url, controller.signal);
      if (controller.signal.aborted) return;
      setStatus(found ? "ready" : "missing");
      if (!found && import.meta.env.DEV) timer = window.setTimeout(check, retryMs);
    };
    void check();

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [url, retryMs]);

  return status;
}

/** Resolves when a web font is ready (or after a timeout), so canvas text uses the right font. */
export function useFontReady(font: string, timeoutMs = 1500) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const done = () => {
      if (alive) setReady(true);
    };
    const timer = window.setTimeout(done, timeoutMs);
    document.fonts.load(font).then(done, done);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [font, timeoutMs]);

  return ready;
}

/** Ref that always holds the latest value, for stable callbacks. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
