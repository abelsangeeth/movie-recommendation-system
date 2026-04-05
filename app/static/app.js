document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const searchForm = document.getElementById('search-form');
    const movieInput = document.getElementById('movie-input');
    const countInput = document.getElementById('count-input');
    const countValue = document.getElementById('count-value');
    const searchBtn = document.getElementById('search-btn');
    const trendingChips = document.querySelectorAll('.chip');
    
    const resultsSection = document.getElementById('results-section');
    const loadingDiv = document.getElementById('loading');
    const recommendationsGrid = document.getElementById('recommendations-grid');
    const queryTitleDisplay = document.getElementById('query-title');
    const resultsCountDisplay = document.getElementById('results-count');
    
    const apiStatus = document.getElementById('api-status');
    const pulseDot = document.querySelector('.pulse-dot');

    // Initialize
    checkHealth();
    
    // Event Listeners
    countInput.addEventListener('input', (e) => {
        countValue.textContent = e.target.value;
    });

    trendingChips.forEach(chip => {
        chip.addEventListener('click', () => {
            movieInput.value = chip.dataset.title;
            searchForm.dispatchEvent(new Event('submit'));
        });
    });

    searchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const title = movieInput.value.trim();
        const count = parseInt(countInput.value, 10);
        
        if (!title) return;

        searchBtn.disabled = true;
        showLoading();
        
        try {
            const response = await fetch('/recommend', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ title, count })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                throw new Error(errorData?.error || 'Movie not found or server error.');
            }

            const data = await response.json();
            renderResults(title, data);
        } catch (error) {
            renderError(error.message);
        } finally {
            searchBtn.disabled = false;
        }
    });

    // API Health Check
    async function checkHealth() {
        try {
            const response = await fetch('/health');
            if (response.ok) {
                const data = await response.json();
                pulseDot.classList.add('online');
                pulseDot.classList.remove('offline');
                apiStatus.textContent = `Service Healthy · ${data.total_movies || ''} movies loaded`;
            } else {
                setOffline();
            }
        } catch (e) {
            setOffline();
        }
    }

    function setOffline() {
        pulseDot.classList.remove('online');
        pulseDot.classList.add('offline');
        apiStatus.textContent = 'Service Offline';
    }

    // UI Updates
    function showLoading() {
        resultsSection.classList.remove('hidden');
        loadingDiv.classList.remove('hidden');
        recommendationsGrid.innerHTML = '';
        queryTitleDisplay.textContent = movieInput.value.trim();
        resultsCountDisplay.textContent = '0';
    }

    function renderError(message) {
        loadingDiv.classList.add('hidden');
        recommendationsGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; color: var(--clr-tertiary); padding: 2rem;">
                <h3>Error finding recommendations</h3>
                <p>${message}</p>
            </div>
        `;
    }

    function renderResults(originalQuery, data) {
        loadingDiv.classList.add('hidden');
        
        if (!data.recommendations || data.recommendations.length === 0) {
            renderError("No recommendations found.");
            return;
        }

        queryTitleDisplay.textContent = data.matched_title || originalQuery;
        resultsCountDisplay.textContent = data.recommendations.length;
        
        const fragment = document.createDocumentFragment();

        data.recommendations.forEach((movie, index) => {
            const el = document.createElement('div');
            el.className = 'movie-card';
            // Stagger animation delay
            el.style.animationDelay = `${index * 60}ms`;
            
            // Calculate score properties
            const scorePercent = Math.round(movie.similarity_score * 100);
            let scoreClass = 'score-mid';
            if (scorePercent >= 80) scoreClass = 'score-high';
            else if (scorePercent < 50) scoreClass = 'score-low';
            
            // SVG Circle math (radius 18, circumference ~113)
            const circumference = 2 * Math.PI * 18;
            const offset = circumference - (scorePercent / 100) * circumference;

            el.innerHTML = `
                <div class="poster-placeholder">
                    <div class="poster-gradient"></div>
                    <!-- Generative fallback for poster -->
                    <div class="poster-title">${movie.title}</div>
                </div>
                <div class="card-content">
                    <div class="card-header">
                        <h3 class="card-title">${movie.title}</h3>
                        <span class="rank-badge">#${movie.rank}</span>
                    </div>
                    
                    <div class="score-container ${scoreClass}">
                        <div class="score-ring">
                            <svg class="score-svg" viewBox="0 0 44 44">
                                <circle class="score-bg" cx="22" cy="22" r="18"/>
                                <circle class="score-progress" cx="22" cy="22" r="18" 
                                    stroke-dasharray="${circumference}" 
                                    style="stroke-dashoffset: ${circumference};"/>
                            </svg>
                            <span class="score-text">${scorePercent}%</span>
                        </div>
                        <span class="score-label">Similarity</span>
                    </div>
                </div>
            `;
            
            fragment.appendChild(el);

            // Animate stroke dash offset after element is added
            setTimeout(() => {
                const progressCircle = el.querySelector('.score-progress');
                if (progressCircle) {
                    progressCircle.style.strokeDashoffset = offset;
                }
            }, 50);
        });

        recommendationsGrid.appendChild(fragment);
    }
});
