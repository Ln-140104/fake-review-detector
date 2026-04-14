/**
 * popup.js – logic for the extension popup UI
 */

const BACKEND_URL = "http://localhost:5000";

const SUPPORTED_SITES = {
  "amazon.com": "Amazon",
  "amazon.in":  "Amazon India",
  "flipkart.com": "Flipkart",
  "myntra.com":   "Myntra"
};

// ── Check backend health ──────────────────────────────────────────────────────
async function checkBackend() {
  const dot    = document.getElementById("api-dot");
  const status = document.getElementById("api-status");
  try {
    const res = await fetch(`${BACKEND_URL}/health`, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      dot.className    = "dot dot--green";
      status.textContent = "Online ✓";
      return true;
    }
  } catch (_) {}
  dot.className    = "dot dot--red";
  status.textContent = "Offline ✗";
  return false;
}

// ── Detect current tab's site ─────────────────────────────────────────────────
async function detectSite() {
  const [tab]  = await chrome.tabs.query({ active: true, currentWindow: true });
  const url    = new URL(tab.url);
  const host   = url.hostname.replace("www.", "");
  const siteEl = document.getElementById("site-name");

  for (const [domain, name] of Object.entries(SUPPORTED_SITES)) {
    if (host.includes(domain)) {
      siteEl.textContent = name;
      return tab;
    }
  }
  siteEl.textContent = "Not supported";
  return tab;
}

// ── Scan button ───────────────────────────────────────────────────────────────
document.getElementById("scan-btn").addEventListener("click", async () => {
  const online = await checkBackend();
  if (!online) {
    alert("Backend is offline. Please start the Flask server first:\n\npython backend/app.py");
    return;
  }
  const tab = await detectSite();
  // Inject content script manually (for pages already open)
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content.js"]
  });
  window.close();
});

// ── Init ──────────────────────────────────────────────────────────────────────
checkBackend();
detectSite();
