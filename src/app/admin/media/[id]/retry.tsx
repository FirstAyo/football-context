"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function RetryVariants({ id, expected, prefix }: { id: string; expected: string | null; prefix: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  return <div className="site-actions">
    <button type="button" className="a-button" disabled={pending || Boolean(notice)}
      onClick={async () => {
        setPending(true);
        try {
          const response = await fetch(prefix + "/api/editorial/media-variants", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, expected }),
          });
          setNotice(response.ok ? "Image processing queued." : "Could not queue image processing. Reload to see the current status.");
          router.refresh();
        } catch {
          setNotice("Network error. Reload and try again.");
        } finally { setPending(false); }
      }}>{expected ? "Retry failed variants" : "Generate responsive variants"}</button>
    {notice && <p role="status">{notice}</p>}
  </div>;
}
