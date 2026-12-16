"use client";
import { Dialog } from "../admin/primitives";
import { MediaBrowser, type MediaItem } from "./media-browser";
export function MediaPicker({
  prefix,
  onSelect,
  onClose,
}: {
  prefix: string;
  onSelect: (asset: MediaItem) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title="Choose a private image" onClose={onClose}>
      <div className="media-picker-content">
        <p>
          Only authorized private images are available. Selection does not
          publish or expose the file.
        </p>
        <MediaBrowser prefix={prefix} onSelect={onSelect} />
      </div>
    </Dialog>
  );
}
