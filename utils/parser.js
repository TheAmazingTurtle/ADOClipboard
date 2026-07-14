(function (global) {
  const REQUIRED_HEADER_KEYS = {
    id: ["id"],
    workItemType: ["work item type", "type"],
    title: ["title"]
  };

  function parseAzureDevOpsQueryResults(root, pageUrl) {
    const grid = findResultGrid(root);

    if (!grid) {
      return failure("No Azure DevOps query results were found.");
    }

    const { headers, rows } = extractGridRows(grid);

    if (headers.length === 0 || rows.length === 0) {
      return failure("No Azure DevOps query results were found.");
    }

    const headerMap = mapHeaders(headers);

    if (headerMap.id === undefined) {
      return failure("The query must include the ID column.");
    }

    if (headerMap.title === undefined) {
      return failure("The query must include the Title column.");
    }

    const parsed = parseStructuredRows(headers, rows, pageUrl, headerMap);

    if (parsed.items.length === 0 && parsed.skippedCount === 0) {
      return failure("No Azure DevOps query results were found.");
    }

    return {
      success: true,
      items: parsed.items,
      skippedCount: parsed.skippedCount,
      warning: buildVirtualizationWarning(root, parsed.items.length)
    };
  }

  function findResultGrid(root) {
    const candidates = Array.from(root.querySelectorAll('[role="grid"], table, [role="table"]'));
    return candidates.find((candidate) => {
      const headerText = Array.from(candidate.querySelectorAll('[role="columnheader"], th'))
        .map(getText)
        .join(" ");
      const text = headerText || getText(candidate);
      return /\bid\b/i.test(text) && /title/i.test(text);
    }) || null;
  }

  function extractGridRows(grid) {
    if (grid.matches?.("table")) {
      return extractTableRows(grid);
    }

    return extractRoleGridRows(grid);
  }

  function extractTableRows(table) {
    const headerElements = Array.from(table.querySelectorAll("thead th"));
    const headers = headerElements.length > 0
      ? headerElements.map(getText)
      : Array.from(table.querySelectorAll("tr:first-child th, tr:first-child td")).map(getText);

    const bodyRows = Array.from(table.querySelectorAll("tbody tr"));
    const rows = (bodyRows.length > 0 ? bodyRows : Array.from(table.querySelectorAll("tr")).slice(1))
      .map((row) => ({
        element: row,
        cells: Array.from(row.querySelectorAll("td, th")).map(getText),
        links: extractCandidateLinks(row)
      }));

    return { headers, rows };
  }

  function extractRoleGridRows(grid) {
    const allRows = Array.from(grid.querySelectorAll('[role="row"]'));
    const headerRow = allRows.find((row) => row.querySelector('[role="columnheader"]'));
    const headers = headerRow ? Array.from(headerRow.querySelectorAll('[role="columnheader"]')).map(getText) : [];
    const rows = allRows
      .filter((row) => row !== headerRow)
      .map((row) => ({
        element: row,
        cells: Array.from(row.querySelectorAll('[role="gridcell"], [role="cell"], td')).map(getText),
        links: extractCandidateLinks(row),
        typeHint: getTypeHint(row)
      }))
      .filter((row) => row.cells.length > 0 || row.links.length > 0);

    return { headers, rows };
  }

  function parseStructuredRows(headers, rows, pageUrl, providedHeaderMap) {
    const headerMap = providedHeaderMap || mapHeaders(headers);
    const seenIds = new Set();
    let skippedCount = 0;

    const items = [];

    for (const row of rows) {
      const id = normalizeCell(row.cells?.[headerMap.id] || "").match(/\d+/)?.[0] || "";
      const title = normalizeCell(row.cells?.[headerMap.title] || "");
      const type = normalizeCell(row.cells?.[headerMap.workItemType] || row.typeHint || "") || "Work Item";

      if (!/^\d+$/.test(id) || !title) {
        skippedCount += 1;
        continue;
      }

      if (seenIds.has(id)) {
        continue;
      }

      const rowUrl = findValidUrl(row.links || [], id);
      const generatedUrl = global.ADOClipboardUrl?.buildWorkItemUrl(pageUrl, id) || "";
      const url = rowUrl || generatedUrl;

      if (!global.ADOClipboardUrl?.isValidWorkItemUrl(url, id)) {
        skippedCount += 1;
        continue;
      }

      seenIds.add(id);
      items.push({ id, type, title, url });
    }

    return { items, skippedCount };
  }

  function mapHeaders(headers) {
    const normalizedHeaders = headers.map(normalizeHeader);
    const headerMap = {};

    for (const [key, variants] of Object.entries(REQUIRED_HEADER_KEYS)) {
      const index = normalizedHeaders.findIndex((header) => variants.includes(header));
      if (index >= 0) {
        headerMap[key] = index;
      }
    }

    return headerMap;
  }

  function normalizeHeader(value) {
    return normalizeCell(value).toLowerCase().replace(/\s+/g, " ");
  }

  function normalizeCell(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function extractCandidateLinks(row) {
    return Array.from(row.querySelectorAll?.('a[href]') || [])
      .map((anchor) => anchor.href || anchor.getAttribute("href"))
      .filter(Boolean);
  }

  function findValidUrl(urls, id) {
    return urls.find((url) => global.ADOClipboardUrl?.isValidWorkItemUrl(url, id)) || "";
  }

  function getText(element) {
    return normalizeCell(element?.innerText || element?.textContent || "");
  }

  function getTypeHint(row) {
    const labeled = Array.from(row.querySelectorAll?.("[aria-label], [title], img[alt]") || []);
    const text = labeled.map((element) => element.getAttribute("aria-label") || element.getAttribute("title") || element.getAttribute("alt") || "").join(" ");
    const match = text.match(/\b(User Story|Bug|Task|Feature|Epic|Issue|Test Case)\b/i);
    return match ? match[1] : "";
  }

  function buildVirtualizationWarning(root, loadedCount) {
    const visibleText = getText(root.body || root);
    const countMatches = Array.from(visibleText.matchAll(/\b(\d{1,6})\s+(?:results|work items|items)\b/gi));
    const totals = countMatches.map((match) => Number(match[1])).filter((value) => Number.isInteger(value) && value > loadedCount);
    if (totals.length === 0) {
      return null;
    }

    return "Additional results may require scrolling.";
  }

  function extractDisplayedResultTotal(root) {
    const visibleText = getText(root.body || root);
    const ofMatch = visibleText.match(/\b\d{1,6}\s+of\s+(\d{1,6})\s+(?:work items|results|items)\b/i);
    if (ofMatch) {
      return Number(ofMatch[1]);
    }

    const totalMatch = visibleText.match(/\b(\d{1,6})\s+(?:work items|results|items)\b/i);
    return totalMatch ? Number(totalMatch[1]) : 0;
  }

  function failure(error) {
    return {
      success: false,
      items: [],
      skippedCount: 0,
      warning: null,
      error
    };
  }

  const api = {
    parseAzureDevOpsQueryResults,
    parseStructuredRows,
    extractDisplayedResultTotal,
    mapHeaders,
    normalizeHeader,
    normalizeCell
  };

  global.ADOClipboardParser = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
