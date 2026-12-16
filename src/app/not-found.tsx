import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      className="wrap"
      style={{ paddingBlock: "5rem" }}
      tabIndex={-1}
    >
      <p className="eyebrow">404 · Page not found</p>
      <h1>Off the pitch.</h1>
      <p>This page isn’t available in the foundation preview.</p>
      <Link className="text-link" href="/">
        Return home <span aria-hidden="true">↗</span>
      </Link>
    </main>
  );
}
