import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { S3Client, CreateBucketCommand } from "@aws-sdk/client-s3";
import {
  getImage,
  mediaConfig,
  checkStorage,
} from "../src/server/editorial/storage";
if (process.env.DEPLOYMENT_ENV !== "test")
  throw new Error("Isolated test only");
const { id, hash } = JSON.parse(
  readFileSync(".test-fixtures/storage-persistence.json", "utf8"),
);
await checkStorage();
assert.equal(
  createHash("sha256")
    .update(await getImage(id, "display"))
    .digest("hex"),
  hash,
);
const config = mediaConfig();
const client = new S3Client({
  endpoint: config.endpoint,
  region: config.region,
  forcePathStyle: true,
  credentials: { accessKeyId: config.key, secretAccessKey: config.secret },
  maxAttempts: 1,
});
await assert.rejects(
  client.send(
    new CreateBucketCommand({ Bucket: "forbidden-test-" + Date.now() }),
  ),
  (error) =>
    (error as { $metadata?: { httpStatusCode: number } }).$metadata
      ?.httpStatusCode === 403,
);
client.destroy();
console.log(
  "PASS: private image hash survived storage restart; application key cannot create buckets.",
);
