"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  articleInput,
  recoverableDraftInput,
  type ArticleInput,
} from "@/lib/editorial/content";
import {
  encryptRecovery,
  decryptRecovery,
  clearEditorialRecovery,
  type RecoveryMaterial,
  type RecoveryEnvelope,
} from "@/lib/editorial/recovery";
import type { ArticleDetail } from "./types";
const recoveryPayload = z
  .object({
    article: recoverableDraftInput,
    version: z.number().int().positive().nullable(),
    id: z.uuid().nullable(),
  })
  .strict();
export function useDraft({
  prefix,
  initial,
  id: initialId,
  version: initialVersion,
  enabled,
  valid = true,
}: {
  prefix: string;
  initial: ArticleInput;
  id: string | null;
  version: number | null;
  enabled: boolean;
  valid?: boolean;
}) {
  const [form, setForm] = useState(initial);
  const [id, setId] = useState(initialId);
  const [version, setVersion] = useState(initialVersion);
  const [savedHash, setSavedHash] = useState(JSON.stringify(initial));
  const [state, setState] = useState("ready");
  const [error, setError] = useState("");
  const [lastSaved, setLastSaved] = useState("");
  const [locked, setLocked] = useState(false);
  const [conflict, setConflict] = useState<ArticleDetail | null>(null);
  const [candidate, setCandidate] = useState<z.infer<
    typeof recoveryPayload
  > | null>(null);
  const [recoveryStatus, setRecoveryStatus] = useState(
    "Initializing session recovery…",
  );
  const current = useRef({ form, id, version });
  const dirtyRef = useRef(false);
  const busy = useRef(false);
  const material = useRef<RecoveryMaterial | null>(null);
  const retry = useRef<{
    hash: string;
    id: string | null;
    version: number | null;
    mutationId: string;
  } | null>(null);
  const allowNavigation = useRef(false);
  const hash = JSON.stringify(form);
  const dirty = hash !== savedHash || !valid;
  useEffect(() => {
    current.current = { form, id, version };
    dirtyRef.current = dirty;
  }, [form, id, version, dirty]);
  const clearRecovery = useCallback(() => {
    try {
      if (material.current)
        sessionStorage.removeItem(
          "editorial-recovery:" + material.current.scope,
        );
    } catch {
      /* No storage guarantee is claimed. */
    }
  }, []);
  const loseAccess = useCallback(() => {
    material.current = null;
    clearEditorialRecovery();
    setLocked(true);
    setError(
      "Your session or permissions changed. Sign in again before accessing this draft.",
    );
  }, []);
  useEffect(() => {
    if (!enabled || locked) return;
    let active = true;
    const controller = new AbortController();
    const endpoint =
      prefix + "/api/editorial/recovery" + (id ? "?article=" + id : "");
    async function authorize(recover: boolean) {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if ([401, 403].includes(response.status)) {
          if (active) loseAccess();
          return;
        }
        if (!response.ok) throw new Error();
        const value: RecoveryMaterial = await response.json();
        if (!active) return;
        material.current = value;
        setRecoveryStatus("Encrypted recovery is scoped to this session.");
        if (recover) {
          try {
            const key = "editorial-recovery:" + value.scope;
            for (const storedKey of Object.keys(sessionStorage).filter((k) =>
              k.startsWith("editorial-recovery:"),
            )) {
              const raw = sessionStorage.getItem(storedKey);
              if (raw) {
                const item = JSON.parse(raw) as RecoveryEnvelope;
                if (new Date(item.expiresAt).getTime() <= Date.now())
                  sessionStorage.removeItem(storedKey);
              }
            }
            const stored = sessionStorage.getItem(key);
            if (stored) {
              const envelope = JSON.parse(stored) as RecoveryEnvelope;
              if (envelope.ciphertext.length > 1000000) throw new Error();
              const payload = recoveryPayload.parse(
                await decryptRecovery(value, envelope),
              );
              if (JSON.stringify(payload.article) !== JSON.stringify(initial))
                setCandidate(payload);
              else sessionStorage.removeItem(key);
            }
          } catch {
            setRecoveryStatus(
              "No compatible recovery could be loaded. Server autosave remains available.",
            );
          }
        }
      } catch {
        if (active && !controller.signal.aborted)
          setRecoveryStatus(
            "Local recovery is unavailable; keep this tab open until server save succeeds.",
          );
      }
    }
    void authorize(true);
    const focus = () => void authorize(false);
    const visibility = () => {
      if (document.visibilityState === "visible") void authorize(false);
    };
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("studio-session")
        : null;
    if (channel)
      channel.onmessage = (event) => {
        if (event.data === "signed-out") loseAccess();
      };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("studio-logout", loseAccess);
    return () => {
      active = false;
      controller.abort();
      channel?.close();
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("studio-logout", loseAccess);
      material.current = null;
    };
  }, [enabled, id, prefix, loseAccess, locked, initial]);
  useEffect(() => {
    if (!enabled || !dirty || candidate || locked) return;
    const timer = setTimeout(() => {
      const key = material.current;
      if (!key) return;
      const payload = {
        article: current.current.form,
        id: current.current.id,
        version: current.current.version,
      };
      void encryptRecovery(key, payload)
        .then((envelope) => {
          if (material.current?.scope !== key.scope) return;
          try {
            const keys = Object.keys(sessionStorage).filter((k) =>
              k.startsWith("editorial-recovery:"),
            );
            if (
              keys.length >= 5 &&
              !keys.includes("editorial-recovery:" + key.scope)
            )
              sessionStorage.removeItem(keys[0]);
            sessionStorage.setItem(
              "editorial-recovery:" + key.scope,
              JSON.stringify(envelope),
            );
            setRecoveryStatus(
              "Unsaved edits encrypted in this tab for the current session.",
            );
          } catch {
            setRecoveryStatus(
              "Browser recovery storage is full or unavailable. Keep this tab open until save succeeds.",
            );
          }
        })
        .catch(() =>
          setRecoveryStatus(
            "Local encryption failed. Server autosave remains available.",
          ),
        );
    }, 500);
    return () => clearTimeout(timer);
  }, [form, dirty, candidate, enabled, locked]);
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current && !allowNavigation.current) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, []);
  const save = useCallback(
    async (reason: "manual" | "autosave" = "manual") => {
      if (!enabled || busy.current || locked) return null;
      if (!valid) {
        setState("incomplete");
        setError(
          "Complete the content and association validation shown in the editor before saving. Your changes have not been saved.",
        );
        return null;
      }
      const submitted = current.current;
      let parsed: ArticleInput;
      try {
        parsed = articleInput.parse(submitted.form);
      } catch (failure) {
        setState("incomplete");
        if (reason === "manual")
          setError(
            failure instanceof z.ZodError
              ? `${failure.issues[0]?.path.join(".")}: ${failure.issues[0]?.message}`
              : failure instanceof Error
                ? failure.message
                : "Complete required draft fields before saving.",
          );
        return null;
      }
      const submittedHash = JSON.stringify(submitted.form);
      const prior = retry.current;
      const attempt =
        prior &&
        prior.hash === submittedHash &&
        prior.id === submitted.id &&
        prior.version === submitted.version
          ? prior
          : {
              hash: submittedHash,
              id: submitted.id,
              version: submitted.version,
              mutationId: crypto.randomUUID(),
            };
      retry.current = attempt;
      const payload = {
        id: submitted.id,
        version: submitted.version,
        reason,
        mutationId: attempt.mutationId,
        article: parsed,
      };
      const body = JSON.stringify(payload);
      if (new TextEncoder().encode(body).length > 524288) {
        setError(
          "The complete draft exceeds the 512 KB request limit. Reduce content or references.",
        );
        setState("failed");
        return null;
      }
      busy.current = true;
      setState("saving");
      setError("");
      try {
        const response = await fetch(prefix + "/api/editorial/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        const result = await response.json();
        if ([401, 403].includes(response.status)) {
          loseAccess();
          return null;
        }
        if (!response.ok) {
          if (
            response.status === 409 &&
            result.code === "conflict" &&
            submitted.id
          ) {
            const latest = await fetch(
              prefix + "/api/editorial/articles/" + submitted.id,
            );
            if (latest.ok) setConflict(await latest.json());
            setState("conflict");
            setError(result.error);
            return null;
          }
          throw new Error(
            result.error ??
              "Save failed. Retry retains the same save identifier.",
          );
        }
        clearRecovery();
        retry.current = null;
        current.current = {
          ...current.current,
          id: result.id,
          version: result.version,
        };
        setId(result.id);
        setVersion(result.version);
        setSavedHash(submittedHash);
        setLastSaved(result.updatedAt);
        setState("ready");
        if (!submitted.id)
          history.replaceState(null, "", prefix + "/articles/" + result.id);
        return {
          ...result,
          settled: JSON.stringify(current.current.form) === submittedHash,
        };
      } catch (failure) {
        setState("failed");
        setError(
          failure instanceof Error
            ? failure.message
            : "Save failed. Your local edits are retained.",
        );
        return null;
      } finally {
        busy.current = false;
      }
    },
    [prefix, enabled, valid, locked, loseAccess, clearRecovery],
  );
  useEffect(() => {
    if (
      !dirty ||
      !valid ||
      !enabled ||
      locked ||
      ["conflict", "failed", "incomplete", "reviewed"].includes(state)
    )
      return;
    const timer = setTimeout(() => void save("autosave"), 2000);
    return () => clearTimeout(timer);
  }, [form, dirty, enabled, valid, locked, state, save]);
  const recover = () => {
    if (!candidate) return;
    setForm(candidate.article);
    setVersion(candidate.version);
    current.current = {
      form: candidate.article,
      id,
      version: candidate.version,
    };
    setCandidate(null);
    setState("ready");
    setError("");
  };
  const discard = () => {
    clearRecovery();
    setCandidate(null);
  };
  const useServer = () => {
    if (!conflict) return;
    setForm(conflict.snapshot);
    setVersion(conflict.version);
    current.current = {
      form: conflict.snapshot,
      id: conflict.id,
      version: conflict.version,
    };
    setSavedHash(JSON.stringify(conflict.snapshot));
    setConflict(null);
    setState("ready");
    setError("");
    clearRecovery();
  };
  const reviewAgainstLatest = () => {
    if (!conflict) return;
    setVersion(conflict.version);
    current.current = { ...current.current, version: conflict.version };
    setConflict(null);
    setState("reviewed");
    setError(
      "Reviewed edits are now based on the displayed server version. Save explicitly; another concurrent change will still be rejected.",
    );
  };
  const updateForm: typeof setForm = useCallback((value) => {
    setForm(value);
    setState((previous) =>
      ["failed", "incomplete"].includes(previous) ? "ready" : previous,
    );
  }, []);
  return {
    form,
    setForm: updateForm,
    id,
    version,
    dirty,
    state,
    error,
    lastSaved,
    locked,
    conflict,
    setConflict,
    candidate,
    recover,
    discard,
    recoveryStatus,
    save,
    useServer,
    reviewAgainstLatest,
    clearRecovery,
    prepareNavigation: () => {
      allowNavigation.current = true;
    },
  };
}
