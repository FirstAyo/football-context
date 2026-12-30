import { publicVariantResponse } from "@/server/editorial/public-media";
type Context = { params: Promise<{ id: string; variant: string }> };
export async function GET(request: Request, { params }: Context) {
  const { id, variant } = await params;
  return publicVariantResponse(request, id, variant);
}
export const HEAD = GET;
