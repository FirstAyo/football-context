"use client";
import { useSyncExternalStore } from "react";
function subscribe(callback: () => void) {
  window.addEventListener("studio-preference", callback);
  window.addEventListener("storage", callback);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener("studio-preference", callback);
    window.removeEventListener("storage", callback);
    media.removeEventListener("change", callback);
  };
}
export function usePreference(key: string, fallback: string) {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    () => fallback,
  );
  return [
    value,
    (next: string) => {
      try {
        localStorage.setItem(key, next);
      } catch {
        /* Preferences remain optional. */
      }
      window.dispatchEvent(new Event("studio-preference"));
    },
  ] as const;
}
export function useTheme() {
  const [preference, setPreference] = usePreference("studio-theme", "system");
  const system = useSyncExternalStore(
    subscribe,
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => false,
  );
  return {
    preference,
    setPreference,
    theme: preference === "system" ? (system ? "dark" : "light") : preference,
  };
}
