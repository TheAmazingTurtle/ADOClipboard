(function () {
  const copyButton = document.getElementById("copyButton");
  const recordButton = document.getElementById("recordButton");
  const stopButton = document.getElementById("stopButton");
  const clearButton = document.getElementById("clearButton");
  const statusElement = document.getElementById("status");

  const STATUS = {
    unsupportedPage: "Open an Azure DevOps Query results page before using ADOClipboard.",
    unableToAccess: "ADOClipboard could not access the current tab.",
    noResults: "No Azure DevOps query results were found.",
    noValidRows: "No valid work item rows were found.",
    clipboardFailure: "The work items were found, but they could not be copied to the clipboard."
  };

  copyButton.addEventListener("click", copyWorkItems);
  recordButton.addEventListener("click", startRecording);
  stopButton.addEventListener("click", stopRecording);
  clearButton.addEventListener("click", clearRecording);
  refreshRecordingStatus();

  async function copyWorkItems() {
    setLoading(copyButton, true, "Copying...");
    setStatus("Copying...", "neutral");

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab || !tab.id || !ADOClipboardUrl.isAzureDevOpsUrl(tab.url || "")) {
        setStatus(STATUS.unsupportedPage, "error");
        return;
      }

      await ensureContentScript(tab.id);
      const response = await chrome.tabs.sendMessage(tab.id, { type: "ADOCLIPBOARD_GET_WORK_ITEMS" });

      if (!response || !response.success) {
        setStatus(response?.error || STATUS.noResults, "error");
        return;
      }

      const items = Array.isArray(response.items) ? response.items : [];

      if (items.length === 0) {
        setStatus(response.skippedCount > 0 ? STATUS.noValidRows : STATUS.noResults, "error");
        return;
      }

      const html = ADOClipboardFormatter.formatWorkItemsHtml(items);
      const plainText = ADOClipboardFormatter.formatWorkItemsPlainText(items);
      let copiedRichText;
      try {
        copiedRichText = await writeClipboard(html, plainText);
      } catch (error) {
        console.error("ADOClipboard clipboard write failed", error);
        setStatus(STATUS.clipboardFailure, "error");
        return;
      }

      setStatus(buildSuccessMessage(items.length, response.skippedCount || 0, response.warning, copiedRichText), copiedRichText ? "success" : "neutral");
      renderRecordingStatus(response.recording);
    } catch (error) {
      console.error("ADOClipboard copy failed", error);
      setStatus(STATUS.unableToAccess, "error");
    } finally {
      setLoading(copyButton, false, "Copy Work Items");
    }
  }

  async function startRecording() {
    setLoading(recordButton, true, "Starting...");
    setStatus("Recording visible work items. Scroll through the query results to capture more.", "neutral");

    try {
      const tab = await getAzureDevOpsTab();
      if (!tab) {
        setStatus(STATUS.unsupportedPage, "error");
        return;
      }

      await ensureContentScript(tab.id);
      const response = await chrome.tabs.sendMessage(tab.id, { type: "ADOCLIPBOARD_START_RECORDING" });
      if (!response?.success) {
        setStatus(response?.error || STATUS.noResults, "error");
        return;
      }

      renderRecordingStatus(response.recording);
    } catch (error) {
      console.error("ADOClipboard recording failed", error);
      setStatus(STATUS.unableToAccess, "error");
    } finally {
      setLoading(recordButton, false, "Record Long Query");
    }
  }

  async function stopRecording() {
    await sendRecordingCommand("ADOCLIPBOARD_STOP_RECORDING");
  }

  async function clearRecording() {
    await sendRecordingCommand("ADOCLIPBOARD_CLEAR_RECORDING");
  }

  async function refreshRecordingStatus() {
    try {
      const tab = await getAzureDevOpsTab();
      if (!tab) {
        return;
      }

      await ensureContentScript(tab.id);
      const response = await chrome.tabs.sendMessage(tab.id, { type: "ADOCLIPBOARD_GET_RECORDING_STATUS" });
      renderRecordingStatus(response?.recording);
    } catch (_error) {
      // Popup can open on non-Azure pages; keep the initial status quiet.
    }
  }

  async function sendRecordingCommand(type) {
    try {
      const tab = await getAzureDevOpsTab();
      if (!tab) {
        setStatus(STATUS.unsupportedPage, "error");
        return;
      }

      await ensureContentScript(tab.id);
      const response = await chrome.tabs.sendMessage(tab.id, { type });
      renderRecordingStatus(response?.recording);
    } catch (error) {
      console.error("ADOClipboard recording command failed", error);
      setStatus(STATUS.unableToAccess, "error");
    }
  }

  async function getAzureDevOpsTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.id || !ADOClipboardUrl.isAzureDevOpsUrl(tab.url || "")) {
      return null;
    }

    return tab;
  }

  async function ensureContentScript(tabId) {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["utils/formatter.js", "utils/url.js", "utils/parser.js", "content/content.js"]
    });
  }

  async function writeClipboard(html, plainText) {
    if (navigator.clipboard?.write && window.ClipboardItem) {
      try {
        const clipboardItem = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plainText], { type: "text/plain" })
        });
        await navigator.clipboard.write([clipboardItem]);
        return true;
      } catch (error) {
        console.warn("Rich clipboard write failed; trying plain text fallback", error);
      }
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(plainText);
      return false;
    }

    throw new Error(STATUS.clipboardFailure);
  }

  function buildSuccessMessage(count, skippedCount, warning, copiedRichText) {
    const itemWord = count === 1 ? "work item" : "work items";
    let message = `${count} ${itemWord} copied`;

    if (!copiedRichText) {
      message += " as plain text. Hyperlinks could not be preserved.";
    } else {
      message += ".";
    }

    if (skippedCount > 0) {
      const rowWord = skippedCount === 1 ? "row was" : "rows were";
      message += ` ${skippedCount} incomplete ${rowWord} skipped.`;
    }

    if (warning) {
      message += ` ${warning}`;
    }

    return message;
  }

  function renderRecordingStatus(recording) {
    if (!recording) {
      return;
    }

    const total = recording.totalCount ? ` of ${recording.totalCount}` : "";

    recordButton.hidden = recording.active;
    stopButton.hidden = !recording.active;
    clearButton.hidden = recording.count === 0 && !recording.active;

    if (!recording.active && recording.count === 0) {
      setStatus("Ready to copy Azure DevOps work items.", "neutral");
      return;
    }

    if (recording.active) {
      setStatus(`Recording: ${recording.count}${total} work items seen. Keep scrolling the query results.`, "neutral");
      return;
    }

    if (recording.count > 0) {
      setStatus(`Recorded ${recording.count}${total} work items. Copy Work Items will use the recorded list sorted by ID.`, "success");
    }
  }

  function setLoading(button, isLoading, text) {
    button.disabled = isLoading;
    button.textContent = text;
  }

  function setStatus(message, tone) {
    statusElement.textContent = message;
    statusElement.className = `status ${tone === "error" || tone === "success" ? tone : ""}`.trim();
  }
})();
