/* The online version's "Download" button: packs the game into ONE html file a player can
   double-click, with no folders and no unzipping. Nothing is pre-built, so the download always
   matches what is live.

   Only the online copy can do this: browsers don't let a page opened from disk read other files,
   so the button stays hidden there. Neither the button nor this script goes into the download.
   The fetch calls below read this site's own files, only after a click; nothing is sent. */
"use strict";

/**
 * Returns the page as a single self-contained document.
 * @param {string} pageHtml  the source of index.html
 * @param {(path: string) => Promise<string>} readFile  returns the text of a file the page names
 * @returns {Promise<string>}
 */
async function buildSingleFile(pageHtml, readFile) {
  // Drop the online-only parts first, so they are never read or copied.
  let page = pageHtml
    .replace(/\s*<button[^>]*\bdata-online-only\b[\s\S]*?<\/button>/g, "")
    .replace(/\s*<script[^>]*\bdata-online-only\b[^>]*><\/script>/g, "");

  const parts = [
    { pattern: /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g, tag: "style" },
    { pattern: /<script src="([^"]+)"><\/script>/g, tag: "script" },
  ];
  for (const { pattern, tag } of parts) {
    for (const [reference, path] of [...page.matchAll(pattern)]) {
      const content = await readFile(path);
      // A replacer function, because "$" in the code would otherwise be read as a pattern.
      page = page.replace(reference, () => `<${tag}>\n${content}\n</${tag}>`);
    }
  }
  return page;
}

// Skipped when the tests load this file outside a browser.
if (typeof document !== "undefined" && location.protocol.startsWith("http")) {
  const button = document.getElementById("btn-download");
  const label = button.querySelector(".download-label");

  /** Reads one of this site's files, failing loudly so a broken download is never saved. */
  const readSiteFile = async (path) => {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return response.text();
  };

  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      const page = await buildSingleFile(await readSiteFile(location.pathname), readSiteFile);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([page], { type: "text/html" }));
      link.download = DOWNLOAD_FILE_NAME;
      link.click();
      // Later, not at once: some browsers cancel the save if the address vanishes too soon.
      setTimeout(() => URL.revokeObjectURL(link.href), TOAST_MS);
      label.textContent = "Download";
      button.classList.remove("failed");
    } catch (error) {
      console.error(error);
      label.textContent = "Failed, try again";
      button.classList.add("failed");
    }
  });
}
