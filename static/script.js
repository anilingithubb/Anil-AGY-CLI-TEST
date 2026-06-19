// App State
let state = {
    notes: [],
    bookmarks: new Set(),
    activeFilter: 'all',
    searchQuery: '',
    bookmarkedOnly: false,
    loading: false
};

// DOM Elements
const elements = {
    feedList: document.getElementById('feed-list'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search'),
    typeFilters: document.getElementById('type-filters'),
    bookmarkFilter: document.getElementById('bookmark-filter'),
    refreshBtn: document.getElementById('refresh-btn'),
    dataSource: document.getElementById('data-source'),
    lastSync: document.getElementById('last-sync'),
    feedSummary: document.getElementById('feed-summary'),
    emptyState: document.getElementById('empty-state'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    statusBanner: document.getElementById('status-banner'),
    statusBannerText: document.getElementById('status-banner-text'),
    
    // Metrics
    metricTotal: document.getElementById('metric-total'),
    metricFeatures: document.getElementById('metric-features'),
    metricChanges: document.getElementById('metric-changes'),
    metricIssues: document.getElementById('metric-issues'),
    
    // Filter Badge Counts
    countAll: document.getElementById('count-all'),
    countFeature: document.getElementById('count-feature'),
    countAnnouncement: document.getElementById('count-announcement'),
    countChange: document.getElementById('count-change'),
    countIssue: document.getElementById('count-issue'),
    countDeprecation: document.getElementById('count-deprecation'),
    countBookmarks: document.getElementById('count-bookmarks')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    loadBookmarks();
    setupEventListeners();
    fetchFeed();
});

// Load Bookmarks from LocalStorage
function loadBookmarks() {
    const saved = localStorage.getItem('bq_release_bookmarks');
    if (saved) {
        try {
            state.bookmarks = new Set(JSON.parse(saved));
        } catch (e) {
            console.error('Error parsing bookmarks', e);
            state.bookmarks = new Set();
        }
    }
    updateBookmarkFilterCount();
}

// Save Bookmarks to LocalStorage
function saveBookmarks() {
    localStorage.setItem('bq_release_bookmarks', JSON.stringify([...state.bookmarks]));
    updateBookmarkFilterCount();
}

// Set up UI Event Listeners
function setupEventListeners() {
    // Search input handler
    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.toLowerCase().trim();
        elements.clearSearchBtn.style.display = state.searchQuery ? 'flex' : 'none';
        renderFeed();
    });

    // Clear search
    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearchBtn.style.display = 'none';
        elements.searchInput.focus();
        renderFeed();
    });

    // Sidebar Category Filter Chips
    elements.typeFilters.querySelectorAll('[data-type]').forEach(btn => {
        btn.addEventListener('click', () => {
            elements.typeFilters.querySelectorAll('[data-type]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.activeFilter = btn.getAttribute('data-type');
            renderFeed();
        });
    });

    // Bookmarked Only Toggle
    elements.bookmarkFilter.addEventListener('click', () => {
        state.bookmarkedOnly = !state.bookmarkedOnly;
        if (state.bookmarkedOnly) {
            elements.bookmarkFilter.classList.add('active');
        } else {
            elements.bookmarkFilter.classList.remove('active');
        }
        renderFeed();
    });

    // Refresh Button Click (Fetches Fresh Data from Feed)
    elements.refreshBtn.addEventListener('click', () => {
        if (!state.loading) {
            fetchFeed(true);
        }
    });

    // Reset Filters button inside Empty State
    elements.resetFiltersBtn.addEventListener('click', () => {
        state.searchQuery = '';
        state.activeFilter = 'all';
        state.bookmarkedOnly = false;
        
        elements.searchInput.value = '';
        elements.clearSearchBtn.style.display = 'none';
        elements.bookmarkFilter.classList.remove('active');
        
        elements.typeFilters.querySelectorAll('[data-type]').forEach(b => {
            b.classList.remove('active');
            if (b.getAttribute('data-type') === 'all') {
                b.classList.add('active');
            }
        });
        
        renderFeed();
    });
}

// Fetch Feed data from Python Flask API
async function fetchFeed(forceRefresh = false) {
    state.loading = true;
    showLoadingSkeletons();
    
    // Animate spinner on sync button
    const icon = elements.refreshBtn.querySelector('.refresh-icon');
    if (icon) icon.classList.add('spinning');
    elements.refreshBtn.querySelector('span').textContent = 'Syncing...';
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success) {
            state.notes = result.data;
            
            // Format Last Synced date
            if (result.last_fetched) {
                const fetchTime = new Date(result.last_fetched);
                elements.lastSync.textContent = fetchTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + fetchTime.toLocaleDateString();
            }
            
            // Update Source info (Cache vs Fresh)
            if (result.source === 'cache') {
                elements.dataSource.textContent = 'Cached';
                elements.dataSource.style.color = 'var(--text-secondary)';
                showBanner('Displaying cached release notes. Click Sync to fetch live updates.', 'info');
            } else if (result.source === 'fresh') {
                elements.dataSource.textContent = 'Live Feed';
                elements.dataSource.style.color = 'var(--color-feature)';
                showBanner('Successfully synchronized latest release notes from Google Cloud!', 'success');
            } else if (result.source.startsWith('fallback')) {
                elements.dataSource.textContent = 'Local Cache (Offline)';
                elements.dataSource.style.color = 'var(--color-issue)';
                showBanner('Failed to fetch live feed. Showing offline cached data.', 'warning');
            }
            
            calculateMetrics();
        } else {
            showBanner(`API Error: ${result.error}`, 'error');
            elements.dataSource.textContent = 'Error';
            elements.dataSource.style.color = 'var(--color-issue)';
        }
    } catch (error) {
        showBanner(`Network Connection Error: ${error.message}`, 'error');
        elements.dataSource.textContent = 'Offline';
        elements.dataSource.style.color = 'var(--color-issue)';
    } finally {
        state.loading = false;
        if (icon) icon.classList.remove('spinning');
        elements.refreshBtn.querySelector('span').textContent = 'Sync Notes';
        
        // Remove banner after 6 seconds if it's info or success
        if (elements.statusBanner.classList.contains('banner-success') || elements.statusBanner.classList.contains('banner-info')) {
            setTimeout(() => {
                elements.statusBanner.style.display = 'none';
            }, 6000);
        }
    }
    
    // Render the feed now that state.loading is false
    renderFeed();
}

// Generate Skeleton Loader HTML
function showLoadingSkeletons() {
    elements.emptyState.style.display = 'none';
    let skeletonHtml = '';
    for (let i = 0; i < 4; i++) {
        skeletonHtml += `
            <div class="skeleton-card">
                <div class="skeleton-node"></div>
                <div class="skeleton-content">
                    <div class="skeleton-header">
                        <div class="skeleton-badge skeleton-line"></div>
                        <div class="skeleton-date skeleton-line"></div>
                    </div>
                    <div class="skeleton-line" style="width: 90%;"></div>
                    <div class="skeleton-line" style="width: 85%;"></div>
                    <div class="skeleton-line" style="width: 40%;"></div>
                </div>
            </div>
        `;
    }
    elements.feedList.innerHTML = skeletonHtml;
}

// Calculate Metrics and Side Menu badge counts
function calculateMetrics() {
    const total = state.notes.length;
    const features = state.notes.filter(n => n.type === 'Feature').length;
    const announcements = state.notes.filter(n => n.type === 'Announcement').length;
    const changes = state.notes.filter(n => n.type === 'Change').length;
    const issues = state.notes.filter(n => n.type === 'Issue').length;
    const deprecations = state.notes.filter(n => n.type === 'Deprecation').length;

    // Update Dashboard numbers
    elements.metricTotal.textContent = total;
    elements.metricFeatures.textContent = features;
    elements.metricChanges.textContent = changes;
    elements.metricIssues.textContent = issues;

    // Update Sidebar Filter Badge counts
    elements.countAll.textContent = total;
    elements.countFeature.textContent = features;
    elements.countAnnouncement.textContent = announcements;
    elements.countChange.textContent = changes;
    elements.countIssue.textContent = issues;
    elements.countDeprecation.textContent = deprecations;
}

// Update Bookmarks filter count badge
function updateBookmarkFilterCount() {
    elements.countBookmarks.textContent = state.bookmarks.size;
}

// Show Alert Banner at top of page
function showBanner(message, type) {
    elements.statusBannerText.textContent = message;
    elements.statusBanner.className = 'status-banner'; // Reset class
    
    if (type === 'success') {
        elements.statusBanner.classList.add('banner-success');
        elements.statusBanner.style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
        elements.statusBanner.style.borderColor = 'var(--color-feature)';
    } else if (type === 'warning') {
        elements.statusBanner.classList.add('banner-warning');
        elements.statusBanner.style.backgroundColor = 'rgba(245, 158, 11, 0.1)';
        elements.statusBanner.style.borderColor = 'var(--color-change)';
    } else if (type === 'error') {
        elements.statusBanner.classList.add('banner-error');
        elements.statusBanner.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
        elements.statusBanner.style.borderColor = 'var(--color-issue)';
    } else {
        elements.statusBanner.classList.add('banner-info');
        elements.statusBanner.style.backgroundColor = 'rgba(99, 102, 241, 0.1)';
        elements.statusBanner.style.borderColor = 'var(--primary-light)';
    }
    
    elements.statusBanner.style.display = 'flex';
    lucide.createIcons();
}

// Filter and Render Feed list
function renderFeed() {
    if (state.loading) return;
    
    // Filter release notes
    const filteredNotes = state.notes.filter(note => {
        // Search filter
        const matchesSearch = !state.searchQuery || 
                              note.type.toLowerCase().includes(state.searchQuery) || 
                              note.content.toLowerCase().includes(state.searchQuery) ||
                              note.date.toLowerCase().includes(state.searchQuery);
                              
        // Category filter
        const matchesCategory = state.activeFilter === 'all' || note.type === state.activeFilter;
        
        // Bookmarked filter
        const matchesBookmark = !state.bookmarkedOnly || state.bookmarks.has(note.id);
        
        return matchesSearch && matchesCategory && matchesBookmark;
    });
    
    // Update feed subtitle with count
    elements.feedSummary.textContent = `Showing ${filteredNotes.length} of ${state.notes.length} updates`;
    
    if (filteredNotes.length === 0) {
        elements.feedList.innerHTML = '';
        elements.emptyState.style.display = 'flex';
        lucide.createIcons();
        return;
    }
    
    elements.emptyState.style.display = 'none';
    
    // Render Card Elements
    elements.feedList.innerHTML = filteredNotes.map((note, index) => {
        const isBookmarked = state.bookmarks.has(note.id);
        const cardClass = `release-card type-${note.type.toLowerCase()}`;
        const badgeClass = `badge badge-${note.type.toLowerCase()}`;
        
        // Let's strip potential parent <h3> inside content if they exist (though app.py splits them, just in case)
        let bodyHtml = note.content;
        
        // Animation delay for cascading visual entrance effect
        const animDelay = `${Math.min(index * 0.05, 0.8)}s`;
        
        return `
            <div class="${cardClass}" style="animation-delay: ${animDelay}">
                <div class="card-marker">
                    <div class="marker-node"></div>
                </div>
                <article class="card-content">
                    <div class="card-header">
                        <div class="header-meta">
                            <span class="${badgeClass}">${note.type}</span>
                            <span class="card-date">
                                <i data-lucide="calendar"></i>
                                ${note.date}
                            </span>
                        </div>
                        <div class="card-actions">
                            <button class="card-action-btn bookmark-btn ${isBookmarked ? 'bookmarked' : ''}" 
                                    data-id="${note.id}" 
                                    title="${isBookmarked ? 'Remove Bookmark' : 'Bookmark Note'}">
                                <i data-lucide="star"></i>
                            </button>
                            <button class="card-action-btn tweet-btn" 
                                    data-id="${note.id}" 
                                    title="Tweet about this update">
                                <i data-lucide="twitter"></i>
                            </button>
                            <a href="${note.link}" target="_blank" class="card-action-btn" title="Open official documentation">
                                <i data-lucide="external-link"></i>
                            </a>
                        </div>
                    </div>
                    <div class="card-body">
                        ${bodyHtml}
                    </div>
                </article>
            </div>
        `;
    }).join('');
    
    // Hydrate Lucide Icons
    lucide.createIcons();
    
    // Bind click handlers to bookmark buttons
    elements.feedList.querySelectorAll('.bookmark-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            toggleBookmark(id, btn);
        });
    });

    // Bind click handlers to tweet buttons
    elements.feedList.querySelectorAll('.tweet-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            tweetUpdate(id);
        });
    });
}

// Toggle bookmark state
function toggleBookmark(id, buttonEl) {
    if (state.bookmarks.has(id)) {
        state.bookmarks.delete(id);
        buttonEl.classList.remove('bookmarked');
        buttonEl.title = 'Bookmark Note';
    } else {
        state.bookmarks.add(id);
        buttonEl.classList.add('bookmarked');
        buttonEl.title = 'Remove Bookmark';
    }
    
    saveBookmarks();
    
    // If we are currently filtering for bookmarks only, we need to re-render to remove unbookmarked items
    if (state.bookmarkedOnly) {
        renderFeed();
    }
}

// Strip HTML tags helper
function stripHtml(html) {
    const tmp = document.createElement("DIV");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
}

// Tweet about a specific release update
function tweetUpdate(id) {
    const note = state.notes.find(n => n.id === id);
    if (!note) return;
    
    const plainText = stripHtml(note.content).trim();
    // Truncate plain text to fit comfortably with hashtags and links (approx 200 chars)
    const maxTextLength = 200;
    let textSnippet = plainText;
    if (plainText.length > maxTextLength) {
        textSnippet = plainText.substring(0, maxTextLength - 3) + '...';
    }
    
    // Format the Tweet
    const tweetText = `BigQuery Release [${note.type}]: "${textSnippet}" #GoogleCloud #BigQuery`;
    const tweetUrl = note.link || 'https://docs.cloud.google.com/bigquery/docs/release-notes';
    
    const twitterShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(tweetUrl)}`;
    
    // Open Twitter web intent in a popup
    window.open(twitterShareUrl, '_blank', 'width=550,height=420,referrerpolicy=no-referrer');
}
