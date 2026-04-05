"""
Flask REST API for Movie Recommendation System.
Loads pre-trained similarity model and serves recommendations via HTTP.
On first run in production, downloads model artifacts from cloud storage.
"""

import os
import pickle
import urllib.request
from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

# ---------------------------------------------------------------------------
# Model artifact download (for production / Render deployment)
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MOVIES_PATH = os.path.join(BASE_DIR, 'movies.pkl')
SIMILARITY_PATH = os.path.join(BASE_DIR, 'similarity.pkl')

# Set these env vars on Render dashboard if you host models on cloud storage.
# Leave empty to skip download (models must already be present in the image).
MOVIES_URL = os.environ.get('MOVIES_PKL_URL', '')
SIMILARITY_URL = os.environ.get('SIMILARITY_PKL_URL', '')


def download_if_missing(url: str, dest: str, label: str):
    """Download a file from a URL if it doesn't exist locally."""
    if os.path.exists(dest):
        print(f"[startup] {label} already present, skipping download.")
        return
    if not url:
        raise FileNotFoundError(
            f"[startup] {label} not found at {dest} and no download URL configured. "
            f"Set the corresponding environment variable on Render."
        )
    print(f"[startup] Downloading {label} from {url} ...")
    try:
        urllib.request.urlretrieve(url, dest)
        print(f"[startup] {label} downloaded successfully ({os.path.getsize(dest) // 1024 // 1024} MB).")
    except Exception as e:
        raise RuntimeError(f"[startup] Failed to download {label}: {e}")


# Download models if they are missing (production) or use local (dev)
download_if_missing(MOVIES_URL, MOVIES_PATH, 'movies.pkl')
download_if_missing(SIMILARITY_URL, SIMILARITY_PATH, 'similarity.pkl')

# ---------------------------------------------------------------------------
# Load model artifacts on startup
# ---------------------------------------------------------------------------
print("[startup] Loading model artifacts into memory...")
movies = pickle.load(open(MOVIES_PATH, 'rb'))
similarity = pickle.load(open(SIMILARITY_PATH, 'rb'))
print(f"[startup] Model loaded. {len(movies)} movies ready.")


@app.route('/', methods=['GET'])
def index():
    """Serve the Movie Recommender UI."""
    return render_template('index.html')


@app.route('/api/info', methods=['GET'])
def api_info():
    """API information."""
    return jsonify({
        "service": "Movie Recommendation API",
        "version": "1.0.0",
        "endpoints": {
            "GET /": "UI Home Page",
            "GET /api/info": "API information",
            "GET /health": "Health check",
            "POST /recommend": "Get movie recommendations"
        },
        "usage": {
            "method": "POST",
            "url": "/recommend",
            "body": {"title": "Inception", "count": 10}
        }
    })


@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint for Kubernetes liveness/readiness probes."""
    return jsonify({
        "status": "healthy",
        "model_loaded": True,
        "total_movies": len(movies)
    })


@app.route('/recommend', methods=['POST'])
def recommend():
    """
    Recommend similar movies.

    Request JSON: {"title": "Inception", "count": 10}
    Response JSON: {"query": "...", "matched_title": "...", "recommendations": [...]}
    """
    data = request.get_json(silent=True)
    if not data or 'title' not in data:
        return jsonify({"error": "Provide a JSON body with a 'title' field."}), 400

    title = data['title']
    count = min(data.get('count', 10), 20)

    # Exact match first, then partial
    if isinstance(movies, dict):
        import pandas as pd
        movies_df = pd.DataFrame(movies)
    else:
        movies_df = movies

    matches = movies_df[movies_df['title'].str.lower() == title.lower()]
    if matches.empty:
        matches = movies_df[movies_df['title'].str.lower().str.contains(
            title.lower(), na=False)]
    if matches.empty:
        return jsonify({"error": f"Movie '{title}' not found in database."}), 404

    idx = matches.index[0]
    scores = list(enumerate(similarity[idx]))
    scores = sorted(scores, key=lambda x: x[1], reverse=True)[1:count + 1]

    results = []
    for rank, (movie_idx, score) in enumerate(scores, 1):
        row = movies_df.iloc[movie_idx]
        movie_id = row.get('movie_id', row.get('id', -1))
        results.append({
            "rank": rank,
            "title": row['title'],
            "movie_id": int(movie_id),
            "similarity_score": round(float(score), 4)
        })

    return jsonify({
        "query": title,
        "matched_title": movies_df.iloc[idx]['title'],
        "recommendations": results
    })


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
