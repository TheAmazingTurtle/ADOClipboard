(function () {
  if (window.__ADOClipboardContentLoaded) {
    return;
  }

  const RECORD_INTERVAL_MS = 1200;
  const RECORD_THROTTLE_MS = 900;

  const recorder = {
    active: false,
    itemsById: new Map(),
    skippedCount: 0,
    totalCount: 0,
    startedUrl: "",
    startedQuerySignature: "",
    intervalId: null,
    pendingRecordTimer: null,
    lastRecordTime: 0
  };

  const messageListener = (message, _sender, sendResponse) => {
    if (message?.type === "ADOCLIPBOARD_GET_WORK_ITEMS") {
      sendResponse(getWorkItemsForCopy());
      return true;
    }

    if (message?.type === "ADOCLIPBOARD_START_RECORDING") {
      sendResponse(startRecording());
      return true;
    }

    if (message?.type === "ADOCLIPBOARD_STOP_RECORDING") {
      stopRecording("Recording stopped.");
      sendResponse(getRecordingStatus());
      return true;
    }

    if (message?.type === "ADOCLIPBOARD_CLEAR_RECORDING") {
      clearRecording();
      sendResponse(getRecordingStatus());
      return true;
    }

    if (message?.type === "ADOCLIPBOARD_GET_RECORDING_STATUS") {
      sendResponse(getRecordingStatus());
      return true;
    }

    return false;
  };

  chrome.runtime.onMessage.addListener(messageListener);
  window.__ADOClipboardContentLoaded = true;
  window.__ADOClipboardContentCleanup = cleanup;

  function getWorkItemsForCopy() {
    if (recorder.itemsById.size > 0) {
      const items = getRecordedItems();
      return {
        success: true,
        items,
        skippedCount: recorder.skippedCount,
        warning: recorder.active
          ? "Recording is still running. Copied the items recorded so far."
          : `Copied ${items.length} recorded work items.`,
        source: "recording",
        recording: getRecordingStatus()
      };
    }

    return parseCurrentRows();
  }

  function startRecording() {
    const parsed = parseCurrentRows();

    if (!parsed.success) {
      showRecordingBadge(parsed.error || "No Azure DevOps query results were found.", "error");
      return parsed;
    }

    stopRecording(null, { keepBadge: false });
    recorder.active = true;
    recorder.itemsById = new Map();
    recorder.skippedCount = 0;
    recorder.totalCount = ADOClipboardParser.extractDisplayedResultTotal(document);
    recorder.startedUrl = location.href;
    recorder.startedQuerySignature = getQuerySignature();

    recordVisibleRows();

    recorder.intervalId = window.setInterval(() => {
      if (queryChanged()) {
        stopRecording("Recording stopped because the query changed.");
        return;
      }

      scheduleRecordVisibleRows();
    }, RECORD_INTERVAL_MS);

    document.addEventListener("click", handlePotentialQueryRerun, true);
    document.addEventListener("scroll", handleRecordingActivity, true);
    document.addEventListener("keyup", handleRecordingActivity, true);
    window.addEventListener("beforeunload", cleanup);

    updateRecordingBadge();
    return getRecordingStatus();
  }

  function stopRecording(message, options = {}) {
    const wasActive = recorder.active;
    recorder.active = false;

    if (recorder.intervalId) {
      window.clearInterval(recorder.intervalId);
      recorder.intervalId = null;
    }

    if (recorder.pendingRecordTimer) {
      window.clearTimeout(recorder.pendingRecordTimer);
      recorder.pendingRecordTimer = null;
    }

    document.removeEventListener("click", handlePotentialQueryRerun, true);
    document.removeEventListener("scroll", handleRecordingActivity, true);
    document.removeEventListener("keyup", handleRecordingActivity, true);

    if (wasActive && recorder.itemsById.size > 0 && !options.keepBadge) {
      showRecordingStoppedPrompt(message);
    } else if (message && !options.keepBadge) {
      showRecordingBadge(message, wasActive ? "neutral" : "success");
    } else if (!options.keepBadge) {
      updateRecordingBadge();
    }
  }

  function clearRecording() {
    stopRecording(null, { keepBadge: true });
    recorder.itemsById.clear();
    recorder.skippedCount = 0;
    recorder.totalCount = 0;
    recorder.startedUrl = "";
    recorder.startedQuerySignature = "";
    removeRecordingBadge();
  }

  function recordVisibleRows() {
    recorder.pendingRecordTimer = null;
    recorder.lastRecordTime = Date.now();

    const parsed = parseCurrentRows();

    if (!parsed.success) {
      return;
    }

    recorder.totalCount = ADOClipboardParser.extractDisplayedResultTotal(document) || recorder.totalCount;
    recorder.skippedCount = Math.max(recorder.skippedCount, parsed.skippedCount || 0);

    for (const item of parsed.items || []) {
      recorder.itemsById.set(String(item.id), item);
    }

    if (recorder.totalCount > 0 && recorder.itemsById.size >= recorder.totalCount) {
      stopRecording(`Recording complete. ${recorder.itemsById.size} work items recorded.`);
      return;
    }

    updateRecordingBadge();
  }

  function scheduleRecordVisibleRows() {
    if (!recorder.active || recorder.pendingRecordTimer) {
      return;
    }

    const elapsed = Date.now() - recorder.lastRecordTime;
    const delay = Math.max(0, RECORD_THROTTLE_MS - elapsed);

    recorder.pendingRecordTimer = window.setTimeout(recordVisibleRows, delay);
  }

  function parseCurrentRows() {
    try {
      return ADOClipboardParser.parseAzureDevOpsQueryResults(document, location.href);
    } catch (error) {
      console.error("ADOClipboard parser failed", error);
      return {
        success: false,
        items: [],
        skippedCount: 0,
        warning: null,
        error: "No Azure DevOps query results were found."
      };
    }
  }

  function getRecordedItems() {
    return Array.from(recorder.itemsById.values())
      .sort((a, b) => Number(a.id) - Number(b.id));
  }

  function getRecordingStatus() {
    return {
      success: true,
      recording: {
        active: recorder.active,
        count: recorder.itemsById.size,
        totalCount: recorder.totalCount,
        skippedCount: recorder.skippedCount,
        complete: recorder.totalCount > 0 && recorder.itemsById.size >= recorder.totalCount
      }
    };
  }

  function queryChanged() {
    return location.href !== recorder.startedUrl || getQuerySignature() !== recorder.startedQuerySignature;
  }

  function getQuerySignature() {
    const grid = document.querySelector('[role="grid"], table, [role="table"]');
    const headerText = grid ? Array.from(grid.querySelectorAll('[role="columnheader"], th')).map((header) => header.textContent?.trim()).join("|") : "";
    return headerText;
  }

  function handlePotentialQueryRerun(event) {
    const text = event.target?.textContent || "";
    const label = event.target?.getAttribute?.("aria-label") || "";
    if (/\brun query\b/i.test(`${text} ${label}`)) {
      stopRecording("Recording stopped because the query was run again.");
    }
  }

  function handleRecordingActivity() {
    scheduleRecordVisibleRows();
  }

  function updateRecordingBadge() {
    if (!recorder.active && recorder.itemsById.size === 0) {
      removeRecordingBadge();
      return;
    }

    const total = recorder.totalCount ? ` of ${recorder.totalCount}` : "";
    const state = recorder.active ? "Recording" : "Recorded";
    showRecordingBadge(`${state}: ${recorder.itemsById.size}${total} work items seen.`, recorder.active ? "active" : "success");
  }

  function showRecordingBadge(message, tone) {
    let badge = document.getElementById("ado-clipboard-recording-badge");

    if (!badge) {
      badge = document.createElement("div");
      badge.id = "ado-clipboard-recording-badge";
      badge.setAttribute("role", "status");
      badge.style.position = "fixed";
      badge.style.right = "18px";
      badge.style.bottom = "18px";
      badge.style.zIndex = "2147483647";
      badge.style.maxWidth = "420px";
      badge.style.padding = "12px 14px";
      badge.style.borderRadius = "6px";
      badge.style.boxShadow = "0 12px 32px rgba(15, 23, 42, 0.24)";
      badge.style.font = "14px/1.4 Segoe UI, system-ui, sans-serif";
      badge.style.color = "#ffffff";
      document.body.appendChild(badge);
    }

    badge.textContent = message;
    badge.style.background = tone === "error" ? "#a4262c" : tone === "active" ? "#0f6cbd" : "#107c10";
  }

  function removeRecordingBadge() {
    document.getElementById("ado-clipboard-recording-badge")?.remove();
  }

  function cleanup() {
    stopRecording(null, { keepBadge: true });
    chrome.runtime.onMessage.removeListener(messageListener);
    window.removeEventListener("beforeunload", cleanup);
    removeRecordingBadge();
  }

  function showRecordingStoppedPrompt(stopMessage) {
    const count = recorder.itemsById.size;
    const itemWord = count === 1 ? "work item" : "work items";
    showRecordingBadge(`${stopMessage || "Recording stopped."} ${count} recorded ${itemWord} are ready. Open ADOClipboard and press Copy Work Items.`, "success");
  }
})();
