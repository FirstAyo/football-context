import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Image from "next/image";
import { z } from "zod";
import { AdminShell } from "@/components/admin/shell";
import { editorialPageContext } from "@/server/editorial/pages";
import { renditionDetails } from "@/server/editorial/media";
import { EditorialError } from "@/server/editorial/policy";
import { AccessError } from "@/server/identity/guards";
import { articlePath, canonicalPage } from "@/lib/search-policy";
import { RetryVariants } from "./retry";
import "../../site/site.css";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { shell, config } = await editorialPageContext("media");
  const model = await renditionDetails(await headers(), id).catch((error: unknown) => {
    if (error instanceof AccessError || error instanceof EditorialError) notFound();
    throw error;
  });
  const { asset, job, eligible, uses, canRetry } = model;
  return <AdminShell data={shell} name={config.name} prefix={config.adminPrefix} authPath={config.authPath}>
    <section className="site-workspace">
      <header className="site-title">
        <div><p>Media Library</p><h1>{asset.name}</h1></div>
        <a className="a-button" href={config.adminPrefix + "/media"}>Back to media</a>
      </header>
      <div className="site-image-details">
        <section>
          {asset.state === "ready" && <Image unoptimized style={{ maxWidth: "100%", height: "auto" }}
            src={config.adminPrefix + "/api/editorial/media/" + id + "/file"} alt={asset.alt}
            width={asset.width} height={asset.height} />}
          {asset.caption && <p>{asset.caption}</p>}
          {asset.credit && <p>Credit · {asset.credit}</p>}
        </section>
        <section>
          <h2>Image delivery</h2>
          <p>{eligible ? "Eligible published reference" : "Private delivery only"}</p>
          <p>Source dimensions · {asset.sourceWidth} × {asset.sourceHeight}</p>
          <p>{asset.retainedMaster ? "Private normalized master retained." : "Normalized display and thumbnail retained. Upload bytes were not retained."}</p>
          <p>Baseline storage · {asset.bytes.toLocaleString("en")} bytes</p>
          <h2>Responsive variants</h2>
          <p>{job?.state ?? "Awaiting generation"}</p>
          {job?.items.length ? (
            <ul className="site-history">{job.items.map((variant) =>
              <li key={variant.format + variant.width}>
                {variant.width} × {variant.height} · {variant.format.toUpperCase()} · {variant.bytes.toLocaleString("en")} bytes · Ready
              </li>)}</ul>
          ) : <p>The existing eligible display and thumbnail remain available while variants are pending.</p>}
          {canRetry && <RetryVariants key={job?.updatedAt.toISOString() ?? "new"} id={id} expected={job?.updatedAt.toISOString() ?? null} prefix={config.adminPrefix} />}
          {job?.state === "queued" && <a href={config.adminPrefix + "/media/" + id}>Refresh status</a>}
          <h2>Published article references</h2>
          {uses.length ? <ul>{uses.map(({ slug, title }) =>
            <li key={slug}><a href={canonicalPage(articlePath(slug))}>{title}</a></li>)}</ul> : <p>No published article references are currently eligible.</p>}
        </section>
      </div>
    </section>
  </AdminShell>;
}
