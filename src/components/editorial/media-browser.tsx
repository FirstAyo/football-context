"use client";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type SubmitEvent,
  type DragEvent,
} from "react";
import Image from "next/image";
import {
  UploadCloud,
  FolderPlus,
  Grid2X2,
  List,
  ImageIcon,
} from "lucide-react";
import {
  Dialog,
  EmptyState,
  Field,
  Menu,
  Pagination,
  SearchField,
  Status,
  Table,
} from "../admin/primitives";
import type { MediaList } from "./types";
import { useEditorialCommand } from "./commands";
import { EditorialFeedback, size, date, pageHref } from "./shared";
export type MediaItem = MediaList["rows"][number];
const subscribeReady = () => () => {};
const readySnapshot = () => true;
const serverReadySnapshot = () => false;
export function MediaBrowser({
  prefix,
  initialData,
  onSelect,
}: {
  prefix: string;
  initialData?: MediaList;
  onSelect?: (asset: MediaItem) => void;
}) {
  const command = useEditorialCommand(prefix);
  const ready = useSyncExternalStore(
    subscribeReady,
    readySnapshot,
    serverReadySnapshot,
  );
  const [remote, setRemote] = useState<MediaList | null>(null);
  const data = remote ?? initialData;
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState("");
  const [view, setView] = useState("grid");
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [confirmation, setConfirmation] = useState<{
    id: string;
    action: string;
  } | null>(null);
  const [folders, setFolders] = useState(false);
  const [progress, setProgress] = useState<{
    name: string;
    value: number;
    processing: boolean;
  } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const requestSequence = useRef(0);
  useEffect(() => {
    if (initialData) return;
    const controller = new AbortController();
    fetch(prefix + "/api/editorial/media", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            "Private media is unavailable or your session changed.",
          );
        return response.json();
      })
      .then((result) => {
        setRemote(result);
        setLoading(false);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(
            failure instanceof Error ? failure.message : "Media unavailable",
          );
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [initialData, prefix]);
  async function load(query: Record<string, string | number> = {}) {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams(
        Object.entries(query).map(([key, value]) => [key, String(value)]),
      );
      const response = await fetch(prefix + "/api/editorial/media?" + params);
      if (!response.ok)
        throw new Error(
          "Unable to load private images. Check your access or retry.",
        );
      const next = await response.json();
      if (sequence === requestSequence.current) setRemote(next);
    } catch (failure) {
      if (sequence === requestSequence.current)
        setError(
          failure instanceof Error ? failure.message : "Media unavailable",
        );
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }
  function queryForm(event: SubmitEvent<HTMLFormElement>) {
    if (!onSelect) return;
    event.preventDefault();
    void load(
      Object.fromEntries(new FormData(event.currentTarget)) as Record<
        string,
        string
      >,
    );
  }
  async function upload(files: FileList | File[] | null) {
    if (!files || !data) return;
    const selected = Array.from(files);
    if (selected.length > 10) {
      setError("Choose at most 10 images per upload batch.");
      return;
    }
    setError("");
    let uploadError = "";
    for (const file of selected) {
      if (file.size > data.limits.maxBytes) {
        uploadError = `${file.name} exceeds the ${size(data.limits.maxBytes)} upload limit.`;
        break;
      }
      setProgress({ name: file.name, value: 0, processing: false });
      try {
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          const folder = data.query.folder
            ? "?folder=" + encodeURIComponent(data.query.folder)
            : "";
          xhr.open("POST", prefix + "/api/editorial/upload" + folder);
          xhr.setRequestHeader("Content-Type", "application/octet-stream");
          xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name));
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable)
              setProgress({
                name: file.name,
                value: Math.round((event.loaded / event.total) * 100),
                processing: event.loaded === event.total,
              });
          };
          xhr.onerror = () =>
            reject(
              new Error(
                "Upload connection failed. Retry; duplicate detection prevents a second identical asset.",
              ),
            );
          xhr.onload = () => {
            let result;
            try {
              result = JSON.parse(xhr.responseText);
            } catch {
              reject(new Error("Upload did not return a valid result."));
              return;
            }
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error(result.error ?? "Upload failed."));
          };
          xhr.send(file);
        });
      } catch (failure) {
        uploadError =
          failure instanceof Error ? failure.message : "Upload failed";
        break;
      }
    }
    setProgress(null);
    if (fileInput.current) fileInput.current.value = "";
    if (uploadError) setError(uploadError);
    else await load({ ...data.query, page: 1 });
  }
  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (data?.canUpload && !progress) void upload(event.dataTransfer.files);
  }
  return (
    <div className="media-browser" aria-busy={loading} data-ready={ready}>
      <EditorialFeedback command={command} />
      {error && (
        <p className="a-alert error" role="alert">
          {error}
        </p>
      )}
      {data?.canUpload && (
        <div
          className="media-upload-zone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={drop}
        >
          <UploadCloud size={24} aria-hidden="true" />
          <div>
            <strong>Bring your own original imagery.</strong>
            <p>
              Drop up to 10 images, or choose files. JPEG, PNG, WebP and AVIF ·{" "}
              {size(data.limits.maxBytes)} maximum each.
            </p>
            <p>
              Images are decoded, re-encoded and stripped of sensitive metadata.
              Record attribution and rights after upload.
            </p>
          </div>
          <button
            className="a-button"
            type="button"
            disabled={!ready || Boolean(progress)}
            onClick={() => fileInput.current?.click()}
          >
            Choose images
          </button>
          <input
            className="sr-only"
            ref={fileInput}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            aria-label="Upload images"
            disabled={!ready || Boolean(progress)}
            onChange={(event) => void upload(event.target.files)}
          />
        </div>
      )}
      {progress && (
        <div className="upload-progress" role="status">
          <span>
            {progress.name}:{" "}
            {progress.processing
              ? "Processing safely…"
              : `${progress.value}% uploaded`}
          </span>
          <progress
            max={100}
            value={progress.value}
            aria-label="Image upload progress"
          />
        </div>
      )}
      <form
        className="a-filters"
        method="get"
        action={prefix + "/media"}
        onSubmit={queryForm}
      >
        <SearchField
          value={data?.query.q}
          placeholder="Search images or alternative text"
        />
        <label>
          <span className="sr-only">Media folder</span>
          <select name="folder" defaultValue={data?.query.folder ?? ""}>
            <option value="">All folders</option>
            {data?.folders.map((folder) => (
              <option value={folder.id} key={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Media state</span>
          <select name="status" defaultValue={data?.query.status ?? "active"}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="pending">Pending cleanup</option>
            <option value="all">All states</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Media sort</span>
          <select name="sort" defaultValue={data?.query.sort ?? "newest"}>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="name">Name A–Z</option>
            <option value="size">Largest files</option>
          </select>
        </label>
        <button className="a-button" disabled={loading}>
          Apply
        </button>
        <div className="media-view-switch">
          <button
            type="button"
            className="a-icon"
            aria-label="Grid view"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            <Grid2X2 size={17} />
          </button>
          <button
            type="button"
            className="a-icon"
            aria-label="List view"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            <List size={17} />
          </button>
        </div>
        {data?.canManageFolders && (
          <button
            className="a-button"
            type="button"
            onClick={() => setFolders(true)}
          >
            <FolderPlus size={15} /> Folders
          </button>
        )}
      </form>
      {!data && loading ? (
        <p role="status">Loading private images…</p>
      ) : !data?.rows.length ? (
        <EmptyState title="A library for imagery you have the right to use.">
          No images match these filters. Upload an original image or adjust your
          search; no external image is fetched automatically.
        </EmptyState>
      ) : view === "grid" ? (
        <div className="media-grid">
          {data.rows.map((asset) => (
            <article className="media-card" key={asset.id}>
              <button
                className="media-card-main"
                type="button"
                aria-label={`${onSelect ? "Select" : "Edit"} image ${asset.name}`}
                disabled={asset.state !== "ready"}
                onClick={() => (onSelect ? onSelect(asset) : setEditing(asset))}
              >
                <div className="media-thumbnail">
                  {asset.state === "ready" ? (
                    <Image
                      unoptimized
                      src={
                        prefix +
                        `/api/editorial/media/${asset.id}/file?variant=thumb`
                      }
                      width={asset.width || 512}
                      height={asset.height || 320}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <ImageIcon size={30} />
                  )}
                </div>
                <strong>{asset.name}</strong>
                <span>
                  {asset.width} × {asset.height} · {size(asset.bytes)}
                </span>
                <span>{asset.usage} retained references</span>
              </button>
              <div className="media-card-bottom">
                {!onSelect && <a href={prefix + "/media/" + asset.id}>Image delivery</a>}
                <Status good={asset.state === "ready" && !asset.archivedAt}>
                  {asset.state !== "ready"
                    ? asset.state
                    : asset.archivedAt
                      ? "Archived"
                      : "Private"}
                </Status>
                {asset.canManage && (
                  <MediaActions
                    asset={asset}
                    onEdit={() => setEditing(asset)}
                    onConfirm={(action) =>
                      setConfirmation({ id: asset.id, action })
                    }
                  />
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="a-panel">
          <Table
            caption="Private media assets"
            headings={[
              "Image",
              "Dimensions & size",
              "References",
              "Created",
              "Actions",
            ]}
          >
            {data.rows.map((asset) => (
              <tr key={asset.id}>
                <td>
                  <button
                    className="a-text-button"
                    onClick={() =>
                      onSelect ? onSelect(asset) : setEditing(asset)
                    }
                    disabled={asset.state !== "ready"}
                  >
                    {asset.name}
                  </button>
                  <small>{asset.alt || "Alternative text not added"}</small>
                </td>
                <td>
                  {asset.width} × {asset.height}
                  <small>{size(asset.bytes)}</small>
                </td>
                <td>{asset.usage}</td>
                <td>{date(asset.createdAt)}</td>
                <td>
                  {asset.canManage && (
                    <MediaActions
                      asset={asset}
                      onEdit={() => setEditing(asset)}
                      onConfirm={(action) =>
                        setConfirmation({ id: asset.id, action })
                      }
                    />
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </section>
      )}
      {data &&
        (onSelect ? (
          <nav className="a-pagination" aria-label="Image result pages">
            <span>
              {data.total} results · Page {data.query.page}
            </span>
            <div>
              <button
                className="a-button"
                type="button"
                disabled={loading || data.query.page <= 1}
                onClick={() =>
                  load({ ...data.query, page: data.query.page - 1 })
                }
              >
                Previous
              </button>
              <button
                className="a-button"
                type="button"
                disabled={loading || data.query.page * 24 >= data.total}
                onClick={() =>
                  load({ ...data.query, page: data.query.page + 1 })
                }
              >
                Next
              </button>
            </div>
          </nav>
        ) : (
          <Pagination
            total={data.total}
            size={24}
            page={data.query.page}
            href={(page) => pageHref(prefix, "media", data.query, page)}
          />
        ))}
      {editing && data && (
        <MediaDetails
          asset={editing}
          folders={data.folders}
          prefix={prefix}
          command={command}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load(data.query);
          }}
        />
      )}
      {confirmation && (
        <Dialog
          title="Confirm private media action"
          onClose={() => setConfirmation(null)}
        >
          <div className="a-form">
            <p>
              {["delete", "cleanup"].includes(confirmation.action)
                ? "Files referenced by articles, retained revisions, author portraits or collection images cannot be deleted. A failed storage cleanup keeps a retryable record and reserved quota."
                : "Archiving hides the image from new selection and preserves existing content and revisions."}
            </p>
            {command.error && <p role="alert">{command.error}</p>}
            <button
              className="a-button primary"
              disabled={command.busy}
              onClick={async () => {
                if (
                  await command.send(
                    "media-actions",
                    confirmation,
                    "Media action completed.",
                  )
                ) {
                  setConfirmation(null);
                  await load(data?.query);
                }
              }}
            >
              Confirm action
            </button>
          </div>
        </Dialog>
      )}
      {folders && data && (
        <FolderManager
          folders={data.folders}
          command={command}
          onClose={() => setFolders(false)}
          onChanged={() => load(data.query)}
        />
      )}
    </div>
  );
}
function MediaActions({
  asset,
  onEdit,
  onConfirm,
}: {
  asset: MediaItem;
  onEdit: () => void;
  onConfirm: (action: string) => void;
}) {
  return (
    <Menu label={`Manage image ${asset.name}`}>
      {asset.state === "ready" ? (
        <>
          <button onClick={onEdit}>Edit metadata & rights</button>
          <button
            onClick={() => onConfirm(asset.archivedAt ? "restore" : "archive")}
          >
            {asset.archivedAt ? "Restore image" : "Archive image"}
          </button>
          <button onClick={() => onConfirm("delete")}>
            Delete unused image
          </button>
        </>
      ) : (
        <button onClick={() => onConfirm("cleanup")}>
          Retry pending cleanup
        </button>
      )}
    </Menu>
  );
}
function MediaDetails({
  asset,
  folders,
  prefix,
  command,
  onClose,
  onSaved,
}: {
  asset: MediaItem;
  folders: MediaList["folders"];
  prefix: string;
  command: ReturnType<typeof useEditorialCommand>;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = {
      name: String(form.get("name")),
      alt: String(form.get("alt")),
      caption: String(form.get("caption")),
      credit: String(form.get("credit")),
      sourceUrl: String(form.get("sourceUrl")),
      license: String(form.get("license")),
      rights: String(form.get("rights")),
      folderId: String(form.get("folderId") ?? "") || null,
    };
    if (
      await command.send(
        "media-save",
        { id: asset.id, data },
        "Image metadata saved; article-specific overrides remain independent.",
      )
    )
      await onSaved();
  }
  return (
    <Dialog title="Private image details" onClose={onClose}>
      <div className="media-detail-preview">
        <Image
          unoptimized
          src={prefix + `/api/editorial/media/${asset.id}/file`}
          width={asset.width}
          height={asset.height}
          alt={asset.alt}
        />
      </div>
      <form className="a-form" onSubmit={submit}>
        <p>
          {asset.sourceWidth} × {asset.sourceHeight} source · {asset.width} ×{" "}
          {asset.height} display · {size(asset.bytes)} stored ·{" "}
          {asset.retainedMaster
            ? "Sanitized full-resolution master retained"
            : "No full-resolution master retained"}
        </p>
        <Field label="Image name">
          <input
            name="name"
            defaultValue={asset.name}
            required
            maxLength={160}
            readOnly={!asset.canManage}
          />
        </Field>
        <Field label="Reusable alternative text">
          <textarea
            name="alt"
            defaultValue={asset.alt}
            maxLength={500}
            rows={2}
            readOnly={!asset.canManage}
          />
        </Field>
        <Field label="Caption">
          <textarea
            name="caption"
            defaultValue={asset.caption}
            maxLength={1000}
            rows={3}
            readOnly={!asset.canManage}
          />
        </Field>
        <Field label="Photographer / credit">
          <input
            name="credit"
            defaultValue={asset.credit}
            maxLength={300}
            readOnly={!asset.canManage}
          />
        </Field>
        <Field label="Source URL">
          <input
            name="sourceUrl"
            defaultValue={asset.sourceUrl}
            type="url"
            maxLength={2048}
            readOnly={!asset.canManage}
          />
        </Field>
        <Field label="License">
          <input
            name="license"
            defaultValue={asset.license}
            maxLength={300}
            readOnly={!asset.canManage}
          />
        </Field>
        <Field label="Usage rights">
          <textarea
            name="rights"
            defaultValue={asset.rights}
            maxLength={1000}
            rows={3}
            readOnly={!asset.canManage}
          />
        </Field>
        <Field label="Folder">
          <select
            name="folderId"
            defaultValue={asset.folderId ?? ""}
            disabled={!asset.canManage}
          >
            <option value="">Unfiled</option>
            {folders.map((folder) => (
              <option value={folder.id} key={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </Field>
        <p>
          {asset.usage} current or historical references protect this asset.
        </p>
        {asset.articles.length > 0 && (
          <ul>
            {asset.articles.map((item) => (
              <li key={item.id}>
                <a href={prefix + "/articles/" + item.id}>{item.title}</a>
              </li>
            ))}
          </ul>
        )}
        {command.error && <p role="alert">{command.error}</p>}
        {asset.canManage && (
          <button className="a-button primary" disabled={command.busy}>
            Save image metadata
          </button>
        )}
      </form>
    </Dialog>
  );
}
function FolderManager({
  folders,
  command,
  onClose,
  onChanged,
}: {
  folders: MediaList["folders"];
  command: ReturnType<typeof useEditorialCommand>;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [current, setCurrent] = useState("");
  const [name, setName] = useState("");
  const [remove, setRemove] = useState(false);
  return (
    <Dialog title="Media folders" onClose={onClose}>
      <form
        className="a-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (
            await command.send(
              "folder-actions",
              current
                ? { action: "rename", id: current, name }
                : { action: "create", name },
              "Folder saved.",
            )
          ) {
            setCurrent("");
            setName("");
            await onChanged();
          }
        }}
      >
        <Field label="Folder">
          <select
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
              setName(
                folders.find((folder) => folder.id === event.target.value)
                  ?.name ?? "",
              );
            }}
          >
            <option value="">Create a new folder</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Folder name">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            required
          />
        </Field>
        {command.error && <p role="alert">{command.error}</p>}
        <div className="dialog-actions">
          {current && (
            <button
              className="a-button"
              type="button"
              onClick={() => setRemove(true)}
            >
              Delete empty folder
            </button>
          )}
          <button className="a-button primary" disabled={command.busy}>
            Save folder
          </button>
        </div>
      </form>
      {remove && (
        <Dialog
          title="Delete this empty folder?"
          onClose={() => setRemove(false)}
        >
          <div className="a-form">
            <p>
              Folders containing images cannot be deleted. No files are moved or
              removed automatically.
            </p>
            <button
              className="a-button primary"
              disabled={command.busy}
              onClick={async () => {
                if (
                  await command.send(
                    "folder-actions",
                    { action: "delete", id: current },
                    "Empty folder deleted.",
                  )
                ) {
                  setRemove(false);
                  setCurrent("");
                  setName("");
                  await onChanged();
                }
              }}
            >
              Confirm folder deletion
            </button>
          </div>
        </Dialog>
      )}
    </Dialog>
  );
}
