(function (global) {
  const WORK_ITEM_PATH_PATTERN = /\/_workitems\/edit\/(\d+)(?:[/?#]|$)/i;

  function isAzureDevOpsUrl(url) {
    const parsed = safeParseUrl(url);
    return Boolean(parsed && parsed.protocol === "https:" && isAzureDevOpsHost(parsed.hostname));
  }

  function isValidWorkItemUrl(url, id) {
    const parsed = safeParseUrl(url);
    if (!parsed || parsed.protocol !== "https:" || !isAzureDevOpsHost(parsed.hostname)) {
      return false;
    }

    const match = parsed.pathname.match(WORK_ITEM_PATH_PATTERN);
    if (!match) {
      return false;
    }

    return !id || match[1] === String(id);
  }

  function extractWorkItemUrl(row, id) {
    if (!row?.querySelectorAll) {
      return "";
    }

    const anchors = Array.from(row.querySelectorAll("a[href]"));
    const match = anchors.find((anchor) => isValidWorkItemUrl(anchor.href, id));
    return match?.href || "";
  }

  function buildWorkItemUrl(pageUrl, id) {
    const parsed = safeParseUrl(pageUrl);
    const workItemId = String(id || "").trim();

    if (!parsed || !/^\d+$/.test(workItemId) || parsed.protocol !== "https:" || !isAzureDevOpsHost(parsed.hostname)) {
      return "";
    }

    const project = extractProjectSegment(parsed);
    if (!project) {
      return "";
    }

    if (parsed.hostname.toLowerCase() === "dev.azure.com") {
      const organization = getPathSegment(parsed, 0);
      if (!organization) {
        return "";
      }
      return `https://dev.azure.com/${organization}/${project}/_workitems/edit/${workItemId}`;
    }

    if (parsed.hostname.toLowerCase().endsWith(".visualstudio.com")) {
      return `https://${parsed.hostname}/${project}/_workitems/edit/${workItemId}`;
    }

    return "";
  }

  function normalizeAzureDevOpsUrl(url) {
    const parsed = safeParseUrl(url);
    if (!parsed || !isAzureDevOpsUrl(parsed.href)) {
      return "";
    }

    parsed.hash = "";
    return parsed.href;
  }

  function isAzureDevOpsHost(hostname) {
    const host = String(hostname || "").toLowerCase();
    return host === "dev.azure.com" || host.endsWith(".visualstudio.com");
  }

  function extractProjectSegment(parsed) {
    return parsed.hostname.toLowerCase() === "dev.azure.com" ? getPathSegment(parsed, 1) : getPathSegment(parsed, 0);
  }

  function getPathSegment(parsed, index) {
    return parsed.pathname.split("/").filter(Boolean)[index] || "";
  }

  function safeParseUrl(url) {
    try {
      return new URL(url);
    } catch (_error) {
      return null;
    }
  }

  const api = {
    isAzureDevOpsUrl,
    isValidWorkItemUrl,
    extractWorkItemUrl,
    buildWorkItemUrl,
    normalizeAzureDevOpsUrl,
    isAzureDevOpsHost
  };

  global.ADOClipboardUrl = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
