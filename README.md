# ADOClipboard

ADOClipboard is a small browser extension for copying Azure DevOps query results into Microsoft Word.

It turns Azure DevOps work items into clean Word-friendly lines like:

```text
User Story 22814: Notify Sales Admin When a New Client Project Is Posted
Bug 22790: Navigation Bar Disappears on Find Advisors Tab
```

The `User Story 22814` or `Bug 22790` part is copied as a clickable link. The title stays as normal text.

## What You Need

Use one of these browsers:

- Google Chrome
- Microsoft Edge
- Brave
- Another Chromium-based browser that supports Manifest V3

Your Azure DevOps query should show these columns:

- `ID`
- `Title`
- `Work Item Type`, recommended

If `Work Item Type` is missing, ADOClipboard uses `Work Item {ID}: {Title}`.

## Install ADOClipboard

### Chrome or Brave

1. Download or unzip the ADOClipboard folder.
2. Open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked**.
5. Select the ADOClipboard folder.
6. Pin ADOClipboard to your browser toolbar.

### Microsoft Edge

1. Download or unzip the ADOClipboard folder.
2. Open `edge://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked**.
5. Select the ADOClipboard folder.
6. Pin ADOClipboard to your browser toolbar.

## Copy A Short Query

Use this when the query only has a small number of visible results.

1. Open your Azure DevOps query.
2. Make sure the query includes `ID`, `Title`, and ideally `Work Item Type`.
3. Click **Run query**.
4. Click the ADOClipboard icon in your browser toolbar.
5. Click **Copy Work Items**.
6. Paste into Microsoft Word.

## Copy A Long Query

Azure DevOps only renders part of a long query at a time. For large result sets, use recording.

1. Open your Azure DevOps query.
2. Click the ADOClipboard icon.
3. Click **Record Long Query**.
4. Scroll through the query results in Azure DevOps.
5. Watch the small recording badge in the bottom-right corner.
6. Recording stops automatically when the recorded count equals the total result count.
7. When the badge says recording is complete, open ADOClipboard again.
8. Click **Copy Work Items**.
9. Paste into Microsoft Word.

Recorded work items are:

- Deduplicated by work item ID.
- Copied sorted by ID in increasing order.
- Kept locally in the current Azure DevOps page.

Recording stops if you leave the query, change the page, or run the query again.

## What Gets Copied

ADOClipboard copies both rich text and plain text.

Rich text example:

```html
<p><a href="https://dev.azure.com/example/project/_workitems/edit/22814">User Story 22814</a>: Notify Sales Admin When a New Client Project Is Posted</p>
```

Visible output in Word:

```text
User Story 22814: Notify Sales Admin When a New Client Project Is Posted
Bug 22790: Navigation Bar Disappears on Find Advisors Tab
```

Raw URLs are not shown in the pasted text.

## Important Notes

ADOClipboard does not call Azure DevOps APIs. It reads the query rows that Azure DevOps displays in the browser.

For very long queries, this is why recording exists: it records work items as they appear while you scroll.

## Troubleshooting

### The extension says the page is unsupported

Make sure the active tab is an Azure DevOps page under:

- `https://dev.azure.com/...`
- `https://{organization}.visualstudio.com/...`

### No results were found

Run the query first and make sure results are visible on the page.

### It says the ID or Title column is missing

Add the missing column to your Azure DevOps query, then run the query again.

### Long query did not copy everything

Use **Record Long Query**, then scroll through the results until the recording count reaches the total count.

### Hyperlinks are not preserved

The browser may have blocked rich clipboard access. ADOClipboard will try to copy plain text as a fallback.

## Privacy

ADOClipboard works locally in your browser.

- No server is used.
- No analytics are collected.
- No work item data is sent anywhere.
- No work item data is permanently stored.
- No remote JavaScript is loaded.

## Credits

Created by Kent Francis Genilo, also known as TheAmazingTurtle.

Built with help from Codex.

## For Developers

The extension is plain HTML, CSS, and JavaScript. No build step is required.

Run tests with:

```bash
npm test
```

Regenerate icons with:

```bash
npm run generate-icons
```

Project layout:

```text
ado-clipboard/
├── manifest.json
├── popup/
├── content/
├── utils/
├── tests/
├── fixtures/
├── icons/
├── scripts/
├── README.md
└── LICENSE
```
