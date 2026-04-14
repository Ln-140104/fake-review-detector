/**
 * content.js
 * Injected into supported e-commerce pages.
 * Finds review elements, sends them to the backend, and annotates results.
 */

const BACKEND_URL = "http://localhost:5000";

// ── Site-specific selectors ───────────────────────────────────────────────────
const SITE_CONFIGS = {
  amazon: {
    hostname:  /amazon\.(com|in)/,
    reviewContainer: '[data-hook="review"]',
    reviewText:      '[data-hook="review-body"] span',
    reviewTitle:     '[data-hook="review-title"] span:last-child'
  },
  flipkart: {
    hostname:  /flipkart\.com/,
    reviewContainer: "._27M-vq",
    reviewText:      ".t-common",
    reviewTitle:     "._2-N8zT"
  }
};

// ── Badge helpers ─────────────────────────────────────────────────────────────
function createBadge(label, confidence) {
  const badge = document.createElement("div");
  badge.className = `rg-badge rg-badge--${label.toLowerCase()}`;
  badge.innerHTML = `
    <span class="rg-badge__icon">${label === "FAKE" ? "⚠️" : "✅"}</span>
    <span class="rg-badge__label">${label === "FAKE" ? "Possibly Fake" : "Likely Genuine"}</span>
    <span class="rg-badge__conf">${Math.round(confidence * 100)}% confidence</span>
  `;
  return badge;
}

function markLoading(container) {
  const el = document.createElement("div");
  el.className = "rg-badge rg-badge--loading";
  el.textContent = "Analysing…";
  container.prepend(el);
  return el;
}

// ── Core analysis logic ───────────────────────────────────────────────────────
async function analyseReview(titleText, bodyText) {
  const combined = `${titleText} ${bodyText}`.trim();
  if (!combined) return null;

  try {
    const response = await fetch(`${BACKEND_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: combined })
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (err) {
    console.warn("[ReviewGuard] API error:", err.message);
    return null;
  }
}

function detectSite() {
  const host = window.location.hostname;
  for (const [, config] of Object.entries(SITE_CONFIGS)) {
    if (config.hostname.test(host)) return config;
  }
  return null;
}

async function processReviews() {
  const config = detectSite();
  if (!config) return;

  const containers = document.querySelectorAll(config.reviewContainer);
  if (!containers.length) return;

  // Send reviews in batch for efficiency
  const reviews = [];
  containers.forEach(container => {
    const titleEl = container.querySelector(config.reviewTitle);
    const bodyEl  = container.querySelector(config.reviewText);
    reviews.push({
      container,
      title: titleEl ? titleEl.textContent.trim() : "",
      body:  bodyEl  ? bodyEl.textContent.trim()  : ""
    });
  });

  // Show loading badges
  const loaders = reviews.map(r => markLoading(r.container));

  try {
    const response = await fetch(`${BACKEND_URL}/predict_batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reviews: reviews.map(r => `${r.title} ${r.body}`.trim())
      })
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const results = await response.json();

    results.forEach((result, idx) => {
      loaders[idx].remove();
      const badge = createBadge(result.label, result.confidence);
      reviews[idx].container.prepend(badge);
    });

  } catch (err) {
    console.warn("[ReviewGuard] Batch API error:", err.message);
    loaders.forEach(l => l.remove());
  }
}

// ── Observe page for dynamic review loading (SPA behaviour) ──────────────────
let debounceTimer = null;
const observer = new MutationObserver(() => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(processReviews, 800);
});

observer.observe(document.body, { childList: true, subtree: true });

// Initial run
processReviews();
