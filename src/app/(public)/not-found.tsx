import Link from "next/link";
import { Reader } from "./stories";
export default function PublicNotFound() {
  return (
    <Reader>
      <div className="empty-reader">
        <h1>Page not found</h1>
        <p>This page is unavailable.</p>
        <Link href="/">Return home</Link>
      </div>
    </Reader>
  );
}
