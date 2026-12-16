import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import { Editor } from "@tiptap/core";
import { editorialExtensions } from "../../src/lib/editorial/extensions";
import { parseDocument } from "../../src/lib/editorial/content";
test("actual editor table JSON and captions survive strict document validation", async () => {
  const window = new Window();
  Object.assign(globalThis, { window, document: window.document });
  Object.defineProperty(globalThis, "navigator", {
    value: window.navigator,
    configurable: true,
  });
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: editorialExtensions((id) => "/media/" + id),
    content: { type: "doc", content: [{ type: "paragraph" }] },
  });
  try {
    editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true });
    editor.commands.updateAttributes("table", {
      caption: "Pressing responsibilities",
    });
    const document = parseDocument(editor.getJSON());
    assert.equal(
      document.content?.[0].attrs?.caption,
      "Pressing responsibilities",
    );
    assert.equal(
      document.content?.[0].content?.[0].content?.[0].attrs?.align,
      null,
    );
    assert.match(
      editor.getHTML(),
      /<caption>Pressing responsibilities<\/caption>/,
    );
    assert.throws(() =>
      parseDocument({
        ...document,
        content: [
          {
            ...document.content![0],
            content: [
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    attrs: { align: "url(javascript:alert(1))" },
                    content: [{ type: "paragraph" }],
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
  } finally {
    editor.destroy();
    await window.happyDOM.close();
  }
});
