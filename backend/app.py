"""
backend/app.py
Flask REST API — loads fine-tuned RoBERTa weights from local folder
but falls back to the base roberta-base tokenizer from HuggingFace
if tokenizer files are missing from the saved model directory.
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import torch
import os
from transformers import RobertaTokenizer, RobertaForSequenceClassification

# ── Config ───────────────────────────────────────────────────────────────────
MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fake_review_model")
MAX_LENGTH = 128
THRESHOLD  = 0.5
# ─────────────────────────────────────────────────────────────────────────────

if not os.path.isdir(MODEL_PATH):
    raise FileNotFoundError(
        f"\n\n[ReviewGuard] Model folder not found at:\n  {MODEL_PATH}\n\n"
        "Train the model in Colab first, then download and unzip fake_review_model/ "
        "into your backend/ folder."
    )

app = Flask(__name__)
CORS(app)

# ── Load tokenizer ────────────────────────────────────────────────────────────
# The tokenizer files (vocab.json, merges.txt) may be missing if the Colab
# save was incomplete. We check and fall back to roberta-base automatically.
TOKENIZER_FILES = {"vocab.json", "merges.txt", "tokenizer.json"}
saved_files     = set(os.listdir(MODEL_PATH))

if TOKENIZER_FILES.issubset(saved_files):
    print("Loading tokenizer from local folder:", MODEL_PATH)
    tokenizer = RobertaTokenizer.from_pretrained(MODEL_PATH)
else:
    missing = TOKENIZER_FILES - saved_files
    print(f"Tokenizer files missing from local folder: {missing}")
    print("Falling back to roberta-base tokenizer from HuggingFace (safe to use)...")
    tokenizer = RobertaTokenizer.from_pretrained("roberta-base")

# ── Load model weights ────────────────────────────────────────────────────────
print("Loading model weights from:", MODEL_PATH)
model  = RobertaForSequenceClassification.from_pretrained(MODEL_PATH)
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model.to(device)
model.eval()
print("Model ready on", device)


def predict_single(text: str) -> dict:
    inputs = tokenizer(
        text,
        padding="max_length",
        truncation=True,
        max_length=MAX_LENGTH,
        return_tensors="pt"
    )
    inputs = {k: v.to(device) for k, v in inputs.items()}

    with torch.no_grad():
        logits = model(**inputs).logits
        probs  = torch.softmax(logits, dim=1)[0]

    fake_prob = probs[1].item()
    label     = "FAKE" if fake_prob >= THRESHOLD else "GENUINE"
    return {"label": label, "confidence": round(fake_prob, 4)}


@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json(force=True)
    if not data or "text" not in data:
        return jsonify({"error": "Missing 'text' field"}), 400
    text = str(data["text"]).strip()
    if not text:
        return jsonify({"error": "Empty review text"}), 400
    return jsonify(predict_single(text))


@app.route("/predict_batch", methods=["POST"])
def predict_batch():
    data = request.get_json(force=True)
    if not data or "reviews" not in data:
        return jsonify({"error": "Missing 'reviews' field"}), 400
    reviews = data["reviews"]
    if not isinstance(reviews, list):
        return jsonify({"error": "'reviews' must be a list"}), 400
    return jsonify([predict_single(r) for r in reviews])


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
