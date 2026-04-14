/**
 * background.js – Manifest V3 service worker
 * Handles extension lifecycle events.
 */

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") {
    console.log("[ReviewGuard] Extension installed.");
  }
});

// Listen for messages from content scripts (future use: caching, stats)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "PING") {
    sendResponse({ type: "PONG" });
  }
  return true; // keep channel open for async responses
});
