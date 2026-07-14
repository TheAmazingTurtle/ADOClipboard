import test from "node:test";
import assert from "node:assert/strict";
import { loadBrowserScript } from "./helpers.js";

const { ADOClipboardFormatter } = loadBrowserScript("utils/formatter.js");

test("formats a User Story as plain text and HTML", () => {
  const item = {
    id: "22814",
    type: "User Story",
    title: "Notify Sales Admin When a New Client Project Is Posted",
    url: "https://dev.azure.com/example/project/_workitems/edit/22814"
  };

  assert.equal(
    ADOClipboardFormatter.formatWorkItemPlainText(item),
    "User Story 22814: Notify Sales Admin When a New Client Project Is Posted"
  );
  assert.equal(
    ADOClipboardFormatter.formatWorkItemHtml(item),
    '<p><a href="https://dev.azure.com/example/project/_workitems/edit/22814">User Story 22814</a>: Notify Sales Admin When a New Client Project Is Posted</p>'
  );
});

test("formats a Bug", () => {
  assert.equal(
    ADOClipboardFormatter.formatWorkItemPlainText({
      id: "22790",
      type: "Bug",
      title: "Navigation Bar Disappears on Find Advisors Tab",
      url: "https://dev.azure.com/example/project/_workitems/edit/22790"
    }),
    "Bug 22790: Navigation Bar Disappears on Find Advisors Tab"
  );
});

test("escapes special characters without including the title in the link", () => {
  const html = ADOClipboardFormatter.formatWorkItemHtml({
    id: "22814",
    type: "User Story",
    title: 'Fix "Send Invoice" action & email formatting <test>',
    url: "https://dev.azure.com/example/project/_workitems/edit/22814"
  });

  assert.equal(
    html,
    '<p><a href="https://dev.azure.com/example/project/_workitems/edit/22814">User Story 22814</a>: Fix &quot;Send Invoice&quot; action &amp; email formatting &lt;test&gt;</p>'
  );
});

test("uses Work Item when type is missing", () => {
  assert.equal(
    ADOClipboardFormatter.formatWorkItemPlainText({
      id: "22814",
      type: "",
      title: "Notify Sales Admin",
      url: "https://dev.azure.com/example/project/_workitems/edit/22814"
    }),
    "Work Item 22814: Notify Sales Admin"
  );
});
