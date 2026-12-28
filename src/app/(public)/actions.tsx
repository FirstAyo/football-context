"use client";

import { useState, useSyncExternalStore } from "react";
import { Link2, Share2 } from "lucide-react";

const subscribe = () => () => {};

export function Share({ url, title }: { url: string; title: string }) {
  const [status, set] = useState("");
  const [fallback, setFallback] = useState(false);
  const canShare = useSyncExternalStore(
    subscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  return (
    <div className="reading-share">
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setFallback(false);
            set("Link copied.");
          } catch {
            setFallback(true);
            set("Select and copy the article address below.");
          }
        }}
      >
        <Link2 size={17} aria-hidden="true" /> Copy link
      </button>
      {canShare && (
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.share({ url, title });
            } catch (error) {
              if (
                !(error instanceof DOMException && error.name === "AbortError")
              )
                set("Could not share. You can still copy the link.");
            }
          }}
        >
          <Share2 size={16} aria-hidden="true" /> Share
        </button>
      )}
      <span className="reading-share-status" role="status">
        {status}
      </span>
      {fallback && (
        <input
          aria-label="Article address"
          value={url}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
