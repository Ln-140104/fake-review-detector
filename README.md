# ReviewGuard – Fake Review Detector

A browser extension + Flask backend that uses a fine-tuned RoBERTa model to detect
computer-generated fake reviews on e-commerce sites (Amazon, Flipkart, Myntra).

---

## Project Structure

```
fake_review_project/
├── corrected_notebook/
│   └── MGT3009_FakeReview_CORRECTED.ipynb   ← Train & export your model here
│
├── backend/
│   ├── app.py                                ← Flask API server
│   ├── requirements.txt
│   └── fake_review_model/                    ← Saved after running Colab (you create this)
│       ├── config.json
│       ├── model.safetensors
│       └── tokenizer files...
│
└── extension/
    ├── manifest.json
    ├── background.js
    ├── content.js
    ├── popup.html
    ├── popup.js
    ├── styles.css
    └── icons/
        ├── icon16.png
        ├── icon48.png
        └── icon128.png
```

---

## Step 1 – Train the Model (Google Colab)

1. Upload `final_labeled_fake_reviews.csv` to your Colab session.
2. Open `MGT3009_FakeReview_CORRECTED.ipynb` in Colab.
3. Run all cells. Training takes ~20–40 minutes on a T4 GPU (free Colab).
4. At the end, the model is saved to `./fake_review_model/`.
5. Download the entire `fake_review_model/` folder (zip it first):
   ```python
   import shutil
   shutil.make_archive("fake_review_model", "zip", "fake_review_model")
   ```
6. Place the unzipped folder at `backend/fake_review_model/`.

---

## Step 2 – Run the Backend API

```bash
cd backend
pip install -r requirements.txt
python app.py
```

The server starts at `http://localhost:5000`.

Test it:
```bash
curl -X POST http://localhost:5000/predict \
  -H "Content-Type: application/json" \
  -d '{"text": "Amazing product! Works exactly as described. Very happy."}'
```

Expected response:
```json
{"label": "GENUINE", "confidence": 0.1234}
```

---

## Step 3 – Add Extension Icons

Create simple PNG icons (or use any free icon tool):
- `extension/icons/icon16.png`  – 16×16 px
- `extension/icons/icon48.png`  – 48×48 px
- `extension/icons/icon128.png` – 128×128 px

A shield emoji (🛡️) rendered to PNG works great as a placeholder.

---

## Step 4 – Load Extension in Chrome (Developer Mode)

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `extension/` folder
5. The ReviewGuard extension icon appears in your toolbar

---

## Step 5 – Using the Extension

1. Make sure `python app.py` is running in the background.
2. Go to any supported product page on Amazon or Flipkart.
3. Click the ReviewGuard icon → click **Scan reviews on this page**.
4. Each review gets annotated:
   - ⚠️ **Possibly Fake** (red badge)
   - ✅ **Likely Genuine** (green badge)

---

## Step 6 – Publishing to Chrome Web Store

### Prerequisites
- Google Developer account: https://chrome.google.com/webstore/developer/dashboard
- One-time registration fee: **$5 USD**

### Prepare the Package
```bash
cd extension
zip -r ReviewGuard_v1.0.zip . -x "*.DS_Store"
```

### Submission Steps
1. Log in to the Chrome Web Store Developer Dashboard.
2. Click **Add new item** → upload `ReviewGuard_v1.0.zip`.
3. Fill in:
   - **Name**: ReviewGuard – Fake Review Detector
   - **Description**: Analyses product reviews using AI and flags computer-generated fake reviews.
   - **Category**: Productivity
   - **Screenshots**: Take 1280×800 screenshots showing the badges on Amazon.
4. Under **Privacy**, explain that you POST review text to localhost (your own server).
5. Submit for review. Chrome review takes 1–3 business days.

### ⚠️ Important note for publishing
The extension currently calls `localhost:5000`. For a public release you need to:
1. Host your Flask backend on a cloud server (e.g., AWS EC2, Google Cloud Run, Render.com).
2. Update `BACKEND_URL` in `content.js` and `popup.js` to your public HTTPS URL.
3. Update `host_permissions` in `manifest.json` to include your server domain.

---

## Corrections Made to Original Notebook

| # | Issue | Fix Applied |
|---|-------|-------------|
| 1 | `evaluation_strategy` missing from TrainingArguments | Added `evaluation_strategy="epoch"` |
| 2 | `save_strategy` missing — best model never saved | Added `save_strategy="epoch"` + `load_best_model_at_end=True` |
| 3 | `f1_score` called without `average` parameter | Added `average="binary"` |
| 4 | Duplicate `predict_probs` function in cells 13 & 14 | Kept single clean version |
| 5 | Label mapping tries to convert already-integer labels | Simplified to `df["label"].astype(int)` |
| 6 | `model.save_pretrained()` never called | Added save step so backend can load the model |
| 7 | `accelerate` not in pip install | Added — required by HuggingFace Trainer |
| 8 | Empty reviews not dropped | Added `df[df["review"].str.len() > 0]` filter |
| 9 | DataFrame index not reset before HF Dataset conversion | Added `.reset_index(drop=True)` |

---

## Supported Sites

| Site | Status |
|------|--------|
| Amazon.com | ✅ Supported |
| Amazon.in  | ✅ Supported |
| Flipkart   | ✅ Supported |
| Myntra     | ✅ Supported |

To add more sites, extend `SITE_CONFIGS` in `content.js` with the correct CSS selectors.

##Setup
Model weights: https://huggingface.co/LakshmiNarayanan04/fake-review-detector
