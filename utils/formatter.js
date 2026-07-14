(function (global) {
  function formatWorkItemLabel(workItem) {
    const type = String(workItem?.type || "").trim() || "Work Item";
    return `${type} ${workItem?.id || ""}`.trim();
  }

  function formatWorkItemPlainText(workItem) {
    return `${formatWorkItemLabel(workItem)}: ${String(workItem?.title || "").trim()}`;
  }

  function formatWorkItemsPlainText(workItems) {
    return workItems.map(formatWorkItemPlainText).join("\n");
  }

  function formatWorkItemHtml(workItem) {
    const label = escapeHtml(formatWorkItemLabel(workItem));
    const title = escapeHtml(String(workItem?.title || "").trim());
    const url = escapeAttribute(String(workItem?.url || ""));
    return `<p><a href="${url}">${label}</a>: ${title}</p>`;
  }

  function formatWorkItemsHtml(workItems) {
    return workItems.map(formatWorkItemHtml).join("\n");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, "&#96;");
  }

  const api = {
    formatWorkItemLabel,
    formatWorkItemPlainText,
    formatWorkItemsPlainText,
    formatWorkItemHtml,
    formatWorkItemsHtml,
    escapeHtml,
    escapeAttribute
  };

  global.ADOClipboardFormatter = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
