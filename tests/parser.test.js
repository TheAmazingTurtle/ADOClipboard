import test from "node:test";
import assert from "node:assert/strict";
import { loadBrowserScript } from "./helpers.js";

const sandbox = loadBrowserScript("utils/url.js");
loadBrowserScript("utils/parser.js", sandbox);
const { ADOClipboardParser } = sandbox;

test("maps headers regardless of case and spacing", () => {
  assert.equal(
    JSON.stringify(ADOClipboardParser.mapHeaders([" Title ", "ID", "Work   Item Type"])),
    JSON.stringify({ id: 1, workItemType: 2, title: 0 })
  );
});

test("parses mixed rows in display order", () => {
  const rows = [
    {
      cells: ["22814", "User Story", "Notify Sales Admin When a New Client Project Is Posted"],
      links: ["https://dev.azure.com/example/project/_workitems/edit/22814"]
    },
    {
      cells: ["22790", "Bug", "Navigation Bar Disappears on Find Advisors Tab"],
      links: ["https://dev.azure.com/example/project/_workitems/edit/22790"]
    }
  ];

  const result = ADOClipboardParser.parseStructuredRows(
    ["ID", "Work Item Type", "Title"],
    rows,
    "https://dev.azure.com/example/project/_queries/query/123"
  );

  assert.equal(JSON.stringify(result.items.map((item) => `${item.type} ${item.id}`)), JSON.stringify(["User Story 22814", "Bug 22790"]));
  assert.equal(result.skippedCount, 0);
});

test("supports reordered columns and generated URLs", () => {
  const result = ADOClipboardParser.parseStructuredRows(
    ["Title", "ID", "Work Item Type"],
    [{ cells: ["Notify Sales Admin", "22814", "User Story"], links: [] }],
    "https://dev.azure.com/example/project/_queries/query/123"
  );

  assert.equal(
    JSON.stringify(result.items[0]),
    JSON.stringify({
      id: "22814",
      type: "User Story",
      title: "Notify Sales Admin",
      url: "https://dev.azure.com/example/project/_workitems/edit/22814"
    })
  );
});

test("skips invalid rows and removes duplicates by keeping the first occurrence", () => {
  const result = ADOClipboardParser.parseStructuredRows(
    ["ID", "Work Item Type", "Title"],
    [
      { cells: ["22814", "User Story", "First title"], links: ["https://dev.azure.com/example/project/_workitems/edit/22814"] },
      { cells: ["22814", "User Story", "Duplicate title"], links: ["https://dev.azure.com/example/project/_workitems/edit/22814"] },
      { cells: ["ABC", "Bug", "Invalid work item"], links: [] },
      { cells: ["22790", "Bug", ""], links: ["https://dev.azure.com/example/project/_workitems/edit/22790"] }
    ],
    "https://dev.azure.com/example/project/_queries/query/123"
  );

  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].title, "First title");
  assert.equal(result.skippedCount, 2);
});

test("uses Work Item when type is missing", () => {
  const result = ADOClipboardParser.parseStructuredRows(
    ["ID", "Title"],
    [{ cells: ["22814", "Notify Sales Admin"], links: [] }],
    "https://dev.azure.com/example/project/_queries/query/123"
  );

  assert.equal(result.items[0].type, "Work Item");
});

test("extracts displayed total result count", () => {
  assert.equal(
    ADOClipboardParser.extractDisplayedResultTotal({
      body: {
        textContent: "8 of 1070 work items"
      }
    }),
    1070
  );
});
