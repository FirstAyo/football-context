import Link from "next/link";

export function Brand({ name }: { name: string }) {
  return (
    <Link className="brand" href="/" aria-label={`${name} home`}>
      <span className="brand-mark" aria-hidden="true">
        <span />
      </span>
      <span>
        {name}
        <span className="brand-caption">An independent perspective</span>
      </span>
    </Link>
  );
}
