"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { workspacePath } from "@/lib/admin-navigation";
export function useEditorialCommand(
  prefix: string,
  domain: "editorial" | "football" = "editorial",
) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function send(
    operation: string,
    data: unknown,
    message = "Changes saved.",
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        workspacePath(prefix, "/api/" + domain + "/" + operation),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Request failed. Check permissions and details.",
        );
      setNotice(message);
      router.refresh();
      return result;
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Request failed; retry safely.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  }
  return {
    send,
    busy,
    error,
    notice,
    fail: (message: string) => setError(message),
    clear: () => {
      setError("");
      setNotice("");
    },
  };
}
