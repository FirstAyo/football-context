import { readFileSync } from "node:fs";
for (const name of [
  "@tiptap/core",
  "@tiptap/react",
  "@tiptap/pm",
  "@tiptap/starter-kit",
  "@tiptap/extension-table",
  "@tiptap/html",
  "@tiptap/markdown",
  "happy-dom",
  "@aws-sdk/client-s3",
  "sharp",
  "sanitize-html",
  "@types/sanitize-html",
]) {
  const info = JSON.parse(
    readFileSync(`node_modules/${name}/package.json`, "utf8"),
  );
  console.log(`${name} ${info.version} ${info.license}`);
}
