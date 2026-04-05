# Movie Recommendation System — Full Implementation Plan

**Goal**: Build a content-based movie recommender from raw TMDB CSVs through a Jupyter notebook, wrap it in a Flask API, containerize with Docker, and deploy on Kubernetes with autoscaling, health checks, and visualization.

## Current State

| Asset | Status |
|-------|--------|
| `data/tmdb_5000_movies.csv` (5.7 MB) | ✅ Present |
| `data/tmdb_5000_credits.csv` (40 MB) | ✅ Present |
| `execution/artifacts/movies.pkl` | ✅ Present (pre-built) |
| `execution/artifacts/similarity.pkl` | ✅ Present (pre-built) |
| Notebook / Flask API / Docker / K8s | ❌ Not yet created |

## Target Folder Structure

```
Movie Recommendation System/
├── data/
│   ├── tmdb_5000_movies.csv
│   └── tmdb_5000_credits.csv
├── notebook/
│   └── movie_recommender.ipynb        ← Phases 1-4, 10 (EDA + model + viz)
├── app/
│   ├── app.py                         ← Phase 5 (Flask API)
│   ├── model.pkl                      ← Serialized similarity matrix + movie list
│   └── requirements.txt               ← Flask app dependencies
├── Dockerfile                         ← Phase 6
├── k8s/
│   ├── deployment.yaml                ← Phase 7
│   ├── service.yaml                   ← Phase 7
│   └── hpa.yaml                       ← Phase 8
├── requirements.txt                   ← Global notebook/dev dependencies
├── Instruction.md
└── .gitignore
```

---

## Proposed Changes

### Phase 1 — Environment Setup

#### [NEW] [requirements.txt](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/requirements.txt)
Root-level requirements for the notebook/data-science environment:
```
pandas
numpy
scikit-learn
matplotlib
seaborn
wordcloud
flask
gunicorn
```
- Will create/activate the existing `.venv` and `pip install -r requirements.txt`.

---

### Phases 2–4 + 10 — Jupyter Notebook (EDA → Model → Viz)

#### [NEW] [movie_recommender.ipynb](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/notebook/movie_recommender.ipynb)

> [!NOTE]
> Since `.ipynb` cannot be edited after creation, we'll build a comprehensive Python script and then provide it as a ready-to-run notebook.

The notebook will contain these sections as markdown + code cells:

| Section | What it does |
|---------|-------------|
| **1. Imports & Setup** | Import pandas, numpy, ast, sklearn, matplotlib, seaborn |
| **2. Data Loading** | Load both CSVs, merge on `title` |
| **3. EDA** | Shape, dtypes, null counts, `vote_average` histogram, genre distribution bar chart |
| **4. Feature Engineering** | Parse JSON columns (`genres`, `keywords`, `cast`, `crew`) with `ast.literal_eval`, extract top-3 cast + director, build `tags` column |
| **5. Vectorization** | `CountVectorizer(max_features=5000, stop_words='english')` on `tags`, compute `cosine_similarity` matrix |
| **6. Recommender Function** | `recommend(movie_title)` → top 10 similar movies |
| **7. Test Recommendations** | Test with "Inception", "The Dark Knight", "The Avengers" |
| **8. Save Model** | Pickle the movie DataFrame and similarity matrix to `app/model.pkl` |
| **9. Visualization** | Genre frequency bar chart, similarity heatmap (subset), word cloud of tags, styled recommendations DataFrame |

---

### Phase 5 — Flask REST API

#### [NEW] [app.py](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/app/app.py)
- Loads `model.pkl` on startup (movie list + similarity matrix)
- `GET /health` → `{"status": "healthy"}` (for K8s probes)
- `POST /recommend` → accepts `{"title": "Inception"}`, returns top 10 similar movies as JSON
- Error handling for unknown movie titles

#### [NEW] [app/requirements.txt](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/app/requirements.txt)
```
flask==3.1.1
gunicorn==23.0.0
numpy
pandas
scikit-learn
```

---

### Phase 6 — Docker

#### [NEW] [Dockerfile](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/Dockerfile)
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY app/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ .
EXPOSE 5000
CMD ["gunicorn", "-b", "0.0.0.0:5000", "app:app"]
```

---

### Phase 7 — Kubernetes Deployment

#### [NEW] [deployment.yaml](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/k8s/deployment.yaml)
- 3 replicas of the Flask container
- Resource requests: 256Mi memory, 250m CPU
- Resource limits: 512Mi memory, 500m CPU
- Liveness & readiness probes on `/health` (Phase 9 integrated here)

#### [NEW] [service.yaml](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/k8s/service.yaml)
- LoadBalancer service exposing port 80 → container port 5000

---

### Phase 8 — Autoscaling

#### [NEW] [hpa.yaml](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/k8s/hpa.yaml)
- HorizontalPodAutoscaler targeting the deployment
- Min replicas: 2, Max replicas: 10
- Scales on CPU utilization at 50% threshold

---

### Phase 9 — Health Checks
Integrated directly into `deployment.yaml` (livenessProbe + readinessProbe) and `app.py` (`/health` endpoint).

---

### Housekeeping

#### [NEW/UPDATE] [.gitignore](file:///c:/Users/Lenovo/OneDrive/Documents/Desktop/Movie%20Recommendation%20System/.gitignore)
```
.venv/
.tmp/
__pycache__/
*.pyc
*.pkl
.env
.ipynb_checkpoints/
```

---

## User Review Required

> [!IMPORTANT]
> **Docker Image Name**: The K8s deployment YAML needs a container image reference (e.g., `your-dockerhub-user/movie-recommender:latest`). I'll use a placeholder `movie-recommender:latest` — you can update this with your actual Docker Hub username or ECR URI before deploying.

> [!IMPORTANT]
> **Notebook format**: Since `.ipynb` files cannot be edited by my tools after creation, I'll generate a **complete, ready-to-run notebook** in one shot. Alternatively, I can create a `.py` script that you can run. Which do you prefer?

> [!WARNING]
> **Pickle files**: The existing `execution/artifacts/similarity.pkl` (184 MB) and `movies.pkl` (127 KB) appear to be from a previous session. The notebook will regenerate fresh pickles into `app/model.pkl`. The old files will remain untouched.

## Open Questions

1. **Docker Hub username** — Do you have a Docker Hub account/username you'd like me to use in the image tag? Otherwise I'll use `movie-recommender:latest` as a local-only image.
2. **Notebook vs Python script** — Do you want a `.ipynb` notebook file or a `.py` script (or both)?
3. **TMDB API key** — The visualization phase can optionally fetch movie posters via TMDB API. Do you have an API key, or should I skip poster fetching?

## Verification Plan

### Automated Tests
1. Run the notebook/script end-to-end to verify model building
2. Start the Flask app locally and test:
   ```bash
   curl -X POST http://localhost:5000/recommend -H "Content-Type: application/json" -d '{"title": "Inception"}'
   curl http://localhost:5000/health
   ```
3. Validate K8s YAML syntax with `kubectl apply --dry-run=client`

### Manual Verification
- Build Docker image and run container locally
- Apply K8s manifests to Minikube/cluster
- Visual inspection of notebook charts and heatmaps
