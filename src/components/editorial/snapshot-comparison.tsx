import type { ArticleInput } from "@/lib/editorial/content";
import { documentFacts } from "@/lib/editorial/content";
export function SnapshotComparison({
  left,
  right,
}: {
  left: ArticleInput;
  right: ArticleInput;
}) {
  const changes = Object.keys(left).filter(
    (key) =>
      JSON.stringify(left[key as keyof ArticleInput]) !==
      JSON.stringify(right[key as keyof ArticleInput]),
  );
  const metadata = (snapshot: ArticleInput) => {
    const { body, ...rest } = snapshot;
    void body;
    return rest;
  };
  return (
    <div className="snapshot-comparison">
      <p>
        {changes.length
          ? `Changed fields: ${changes.join(", ")}`
          : "No content or metadata differences detected."}
      </p>
      <div>
        <section>
          <h3>Current / server</h3>
          <strong>{left.title || "Untitled draft"}</strong>
          <pre>{documentFacts(structuredClone(left.body)).plainText}</pre>
        </section>
        <section>
          <h3>Selected / local</h3>
          <strong>{right.title || "Untitled draft"}</strong>
          <pre>{documentFacts(structuredClone(right.body)).plainText}</pre>
        </section>
      </div>
      <details>
        <summary>Compare complete metadata snapshots</summary>
        <div className="metadata-comparison">
          <pre>{JSON.stringify(metadata(left), null, 2)}</pre>
          <pre>{JSON.stringify(metadata(right), null, 2)}</pre>
        </div>
      </details>
    </div>
  );
}
