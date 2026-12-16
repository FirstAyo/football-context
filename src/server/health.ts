/** Injectable boundary: tests exercise failures without contacting any database. */
export async function healthResponse(
  check: () => Promise<void>,
): Promise<Response> {
  try {
    await check();
    return Response.json(
      { status: "healthy", database: "available" },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return Response.json(
      { status: "unhealthy", database: "unavailable" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
