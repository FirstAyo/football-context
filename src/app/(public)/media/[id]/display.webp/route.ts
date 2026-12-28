import { publicImageResponse } from "@/server/editorial/public-media";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return publicImageResponse((await params).id, "display");
}
