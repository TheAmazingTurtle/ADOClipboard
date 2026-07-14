import test from "node:test";
import assert from "node:assert/strict";
import { loadBrowserScript } from "./helpers.js";

const { ADOClipboardUrl } = loadBrowserScript("utils/url.js");

test("accepts only Azure DevOps HTTPS hosts", () => {
  assert.equal(ADOClipboardUrl.isAzureDevOpsUrl("https://dev.azure.com/org/project/_queries/query/123"), true);
  assert.equal(ADOClipboardUrl.isAzureDevOpsUrl("https://org.visualstudio.com/project/_queries/query/123"), true);
  assert.equal(ADOClipboardUrl.isAzureDevOpsUrl("http://dev.azure.com/org/project"), false);
  assert.equal(ADOClipboardUrl.isAzureDevOpsUrl("https://example.com/org/project"), false);
});

test("validates work item URLs and matching IDs", () => {
  const url = "https://dev.azure.com/example/project/_workitems/edit/22814";
  assert.equal(ADOClipboardUrl.isValidWorkItemUrl(url, "22814"), true);
  assert.equal(ADOClipboardUrl.isValidWorkItemUrl(url, "22790"), false);
  assert.equal(ADOClipboardUrl.isValidWorkItemUrl("https://dev.azure.com/example/project/_queries", "22814"), false);
});

test("builds dev.azure.com work item URLs preserving encoded path segments", () => {
  assert.equal(
    ADOClipboardUrl.buildWorkItemUrl("https://dev.azure.com/example/Project%20Alpha/_queries/query/abc", "22814"),
    "https://dev.azure.com/example/Project%20Alpha/_workitems/edit/22814"
  );
});

test("builds visualstudio.com work item URLs", () => {
  assert.equal(
    ADOClipboardUrl.buildWorkItemUrl("https://example.visualstudio.com/Project%20Alpha/_queries/query/abc", "22790"),
    "https://example.visualstudio.com/Project%20Alpha/_workitems/edit/22790"
  );
});

test("does not build malformed URLs", () => {
  assert.equal(ADOClipboardUrl.buildWorkItemUrl("https://example.com/project", "22814"), "");
  assert.equal(ADOClipboardUrl.buildWorkItemUrl("https://dev.azure.com/example/project", "ABC"), "");
});
