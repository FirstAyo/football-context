import "server-only";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { z } from "zod";
import { avifWidths, webpWidths, renditionName, type Rendition } from "@/lib/image-variants";
const integer = (
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
) =>
  z.coerce
    .number()
    .int()
    .min(min)
    .max(max)
    .parse(value ?? fallback);
export function mediaConfig() {
  const endpoint = new URL(
    process.env.MEDIA_S3_ENDPOINT ?? "http://storage:3900",
  );
  if (
    !["https:", "http:"].includes(endpoint.protocol) ||
    endpoint.username ||
    endpoint.password ||
    (endpoint.protocol === "http:" && endpoint.hostname !== "storage")
  )
    throw new Error("Private storage endpoint unavailable");
  const key = process.env.MEDIA_S3_ACCESS_KEY,
    secret = process.env.MEDIA_S3_SECRET_KEY,
    bucket = process.env.MEDIA_S3_BUCKET;
  if (!key || !secret || !bucket || !/^[a-z0-9-]{3,63}$/.test(bucket))
    throw new Error("Private storage configuration unavailable");
  return {
    endpoint: endpoint.origin,
    bucket,
    key,
    secret,
    region: process.env.MEDIA_S3_REGION ?? "garage",
    maxBytes: integer(
      process.env.MEDIA_UPLOAD_MAX_BYTES,
      12582912,
      1024,
      12582912,
    ),
    maxPixels: integer(process.env.MEDIA_MAX_PIXELS, 25000000, 10000, 50000000),
    maxDimension: integer(process.env.MEDIA_MAX_DIMENSION, 10000, 100, 20000),
    quota: integer(
      process.env.MEDIA_QUOTA_BYTES,
      1073741824,
      1048576,
      1099511627776,
    ),
    retainMaster: process.env.MEDIA_RETAIN_MASTER === "true",
  };
}
let client: S3Client | undefined;
export function storageClient() {
  const config = mediaConfig();
  return (client ??= new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: { accessKeyId: config.key, secretAccessKey: config.secret },
    forcePathStyle: true,
    maxAttempts: 2,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    requestHandler: {
      connectionTimeout: 1500,
      requestTimeout: 5000,
      throwOnRequestTimeout: true,
    },
  }));
}
export const storageKey = (
  id: string,
  variant: "display" | "thumb" | "master",
) => `media/${z.uuid().parse(id)}/${variant}.webp`;
export async function putImage(
  id: string,
  variant: "display" | "thumb" | "master",
  body: Uint8Array,
) {
  await storageClient().send(
    new PutObjectCommand({
      Bucket: mediaConfig().bucket,
      Key: storageKey(id, variant),
      Body: body,
      ContentType: "image/webp",
      CacheControl: "private, no-store",
    }),
  );
}
export async function getImage(
  id: string,
  variant: "display" | "thumb" | "master",
) {
  const result = await storageClient().send(
    new GetObjectCommand({
      Bucket: mediaConfig().bucket,
      Key: storageKey(id, variant),
    }),
  );
  if (!result.Body) throw new Error("Image unavailable");
  return result.Body.transformToByteArray();
}
export async function removeImages(id: string) {
  for (const variant of ["display", "thumb", "master"] as const)
    await storageClient().send(
      new DeleteObjectCommand({
        Bucket: mediaConfig().bucket,
        Key: storageKey(id, variant),
      }),
    );
  for (const format of ["webp", "avif"] as const)
    for (const width of format === "webp" ? webpWidths : avifWidths)
      await storageClient().send(new DeleteObjectCommand({
        Bucket: mediaConfig().bucket,
        Key: variantKey(id, { format, width }),
      }));
}
const variantKey = (id: string, variant: Pick<Rendition, "format" | "width">) =>
  `media/${z.uuid().parse(id)}/${renditionName(variant)}`;

export async function putVariant(id: string, variant: Rendition, body: Uint8Array) {
  await storageClient().send(new PutObjectCommand({
    Bucket: mediaConfig().bucket, Key: variantKey(id, variant), Body: body,
    ContentType: "image/" + variant.format, CacheControl: "private, no-store",
  }));
}

export async function getVariant(id: string, variant: Rendition) {
  const result = await storageClient().send(new GetObjectCommand({
    Bucket: mediaConfig().bucket, Key: variantKey(id, variant),
  }));
  if (!result.Body || result.ContentLength !== variant.bytes) throw new Error("Variant unavailable");
  return result.Body.transformToByteArray();
}
export const checkStorage = () =>
  storageClient().send(new HeadBucketCommand({ Bucket: mediaConfig().bucket }));
export async function verifyMediaObjects(ids: readonly string[]) {
  for (let offset = 0; offset < ids.length; offset += 4)
    await Promise.all(
      ids.slice(offset, offset + 4).flatMap((id) =>
        (["display", "thumb"] as const).map((variant) =>
          storageClient().send(
            new HeadObjectCommand({
              Bucket: mediaConfig().bucket,
              Key: storageKey(id, variant),
            }),
          ),
        ),
      ),
    );
}
export interface MediaStorage {
  put: (
    id: string,
    variant: "display" | "thumb" | "master",
    bytes: Uint8Array,
  ) => Promise<void>;
  get: (
    id: string,
    variant: "display" | "thumb" | "master",
  ) => Promise<Uint8Array>;
  remove: (id: string) => Promise<void>;
}
export const objectStorage: MediaStorage = {
  put: putImage,
  get: getImage,
  remove: removeImages,
};
