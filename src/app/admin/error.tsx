"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="admin-error" tabIndex={-1}>
      <p>Editorial studio</p>
      <h1>The workspace is temporarily unavailable.</h1>
      <p>
        Your request could not be completed. Try again, or return to the
        previous page. If this continues, contact your platform owner.
      </p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
