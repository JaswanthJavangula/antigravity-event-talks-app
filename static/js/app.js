document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let allReleases = [];
    let activeCategory = 'all';
    let searchQuery = '';

    // DOM Elements
    const releaseGrid = document.getElementById('release-grid');
    const emptyState = document.getElementById('empty-state');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    const filterPills = document.getElementById('filter-pills');
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const cacheIndicator = document.getElementById('cache-indicator');
    const cacheStatusText = document.getElementById('cache-status-text');
    const resultsCount = document.getElementById('results-count');
    const lastUpdatedText = document.getElementById('last-updated-text');
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const themeToggleIcon = document.getElementById('theme-toggle-icon');
    const exportCsvBtn = document.getElementById('export-csv-btn');
    
    // Modal Elements
    const shareModal = document.getElementById('share-modal');
    const closeModalBtn = document.getElementById('close-modal');
    const cancelShareBtn = document.getElementById('cancel-share-btn');
    const tweetConfirmBtn = document.getElementById('tweet-confirm-btn');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const modalCategoryBadge = document.getElementById('modal-category-badge');
    const modalDate = document.getElementById('modal-date');
    const modalContentPreview = document.getElementById('modal-content-preview');
    const currentCharCount = document.getElementById('current-char-count');
    const charLimitWarning = document.getElementById('char-limit-warning');
    const charCountDisplay = document.querySelector('.char-count');

    // ==========================================================================
    // API Fetch & Refresh Operations
    // ==========================================================================
    
    // Fetch release notes from the server
    async function fetchReleases(forceRefresh = false) {
        setLoadingState(true);
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        
        try {
            const response = await fetch(url);
            const data = await response.json();
            
            if (data.status === 'success') {
                allReleases = data.releases || [];
                
                // Update Metadata Headers
                updateMetadata(data.cached, data.last_fetched);
                
                // Render Page Components
                renderCategoryFilters();
                filterAndRenderGrid();
                
                if (forceRefresh) {
                    showToast('Latest release notes fetched successfully!', 'success');
                }
            } else {
                throw new Error(data.message || 'Unknown error occurred');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showToast(`Error: ${error.message || 'Failed to connect to backend.'}`, 'error');
            
            // If we have cached releases in memory or grid, keep displaying them
            if (allReleases.length === 0) {
                renderEmptyState();
            }
        } finally {
            setLoadingState(false);
        }
    }

    // Toggle Loading visual indicators
    function setLoadingState(isLoading) {
        if (isLoading) {
            // Spin refresh button
            refreshIcon.classList.add('spin');
            refreshBtn.disabled = true;
            
            // Show Skeleton Loaders in grid
            releaseGrid.innerHTML = `
                <div class="skeleton-card card-glass">
                    <div class="skeleton-header">
                        <div class="skeleton-pill"></div>
                        <div class="skeleton-date"></div>
                    </div>
                    <div class="skeleton-line full"></div>
                    <div class="skeleton-line two-thirds"></div>
                    <div class="skeleton-line half"></div>
                    <div class="skeleton-footer"></div>
                </div>
                <div class="skeleton-card card-glass">
                    <div class="skeleton-header">
                        <div class="skeleton-pill"></div>
                        <div class="skeleton-date"></div>
                    </div>
                    <div class="skeleton-line full"></div>
                    <div class="skeleton-line two-thirds"></div>
                    <div class="skeleton-footer"></div>
                </div>
                <div class="skeleton-card card-glass">
                    <div class="skeleton-header">
                        <div class="skeleton-pill"></div>
                        <div class="skeleton-date"></div>
                    </div>
                    <div class="skeleton-line full"></div>
                    <div class="skeleton-line two-thirds"></div>
                    <div class="skeleton-line half"></div>
                    <div class="skeleton-footer"></div>
                </div>
            `;
            emptyState.classList.add('hidden');
            
            // Pulse cache indicator
            cacheIndicator.classList.add('loading');
            cacheStatusText.textContent = 'Updating...';
        } else {
            refreshIcon.classList.remove('spin');
            refreshBtn.disabled = false;
            cacheIndicator.classList.remove('loading');
        }
    }

    // Update metadata headers (caching state, dates)
    function updateMetadata(isCached, lastFetchedTime) {
        // Cache Indicator badge
        if (isCached) {
            cacheStatusText.textContent = 'Cached';
            cacheIndicator.title = 'Serving cached data (max 10m age). Click Refresh to fetch live.';
            cacheIndicator.style.opacity = '0.85';
        } else {
            cacheStatusText.textContent = 'Synced';
            cacheIndicator.title = 'Live feed retrieved directly from Google Cloud.';
            cacheIndicator.style.opacity = '1';
        }

        // Parse date for visual footer
        try {
            const dateObj = new Date(lastFetchedTime);
            const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            const formattedDate = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
            lastUpdatedText.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> Feed checked: ${formattedDate} at ${formattedTime}`;
        } catch (e) {
            lastUpdatedText.textContent = `Last Checked: ${lastFetchedTime}`;
        }
    }

    // ==========================================================================
    // Filter Elements Parsing & Grid Rendering
    // ==========================================================================
    
    // Render Category Pills with counts dynamically
    function renderCategoryFilters() {
        // Calculate counts
        const counts = { all: allReleases.length };
        
        allReleases.forEach(item => {
            const cat = item.category.toLowerCase();
            counts[cat] = (counts[cat] || 0) + 1;
        });

        // Categories mapping for display names
        const categoryMap = {
            'feature': 'Features',
            'announcement': 'Announcements',
            'deprecation': 'Deprecations',
            'changed': 'Changed',
            'fixed': 'Fixed',
            'issue': 'Issues',
            'general': 'General'
        };

        // Clear existing filter pills EXCEPT the 'All' pill
        const allPill = filterPills.querySelector('[data-category="all"]');
        document.getElementById('count-all').textContent = counts.all;
        
        // Remove other pills
        const pills = Array.from(filterPills.querySelectorAll('.pill'));
        pills.forEach(p => {
            if (p.getAttribute('data-category') !== 'all') {
                p.remove();
            }
        });

        // Add dynamically calculated categories alphabetically
        Object.keys(counts).forEach(cat => {
            if (cat === 'all') return;
            
            const pillBtn = document.createElement('button');
            pillBtn.className = `pill ${activeCategory === cat ? 'active' : ''}`;
            pillBtn.setAttribute('data-category', cat);
            
            const displayName = categoryMap[cat] || (cat.charAt(0).toUpperCase() + cat.slice(1));
            
            pillBtn.innerHTML = `
                <span>${displayName}</span>
                <span class="count-badge">${counts[cat]}</span>
            `;
            
            // Add click listener
            pillBtn.addEventListener('click', () => {
                document.querySelectorAll('#filter-pills .pill').forEach(btn => btn.classList.remove('active'));
                pillBtn.classList.add('active');
                activeCategory = cat;
                filterAndRenderGrid();
            });
            
            filterPills.appendChild(pillBtn);
        });

        // Set listener for all-pill
        allPill.onclick = () => {
            document.querySelectorAll('#filter-pills .pill').forEach(btn => btn.classList.remove('active'));
            allPill.classList.add('active');
            activeCategory = 'all';
            filterAndRenderGrid();
        };
    }

    // Filter releases based on search query and active category pill, and render to grid
    function filterAndRenderGrid() {
        const filtered = allReleases.filter(item => {
            // Category check
            const matchesCategory = activeCategory === 'all' || item.category.toLowerCase() === activeCategory;
            
            // Search query check (search in category, date, plain_text)
            const query = searchQuery.toLowerCase();
            const matchesSearch = !query || 
                item.category.toLowerCase().includes(query) ||
                item.date.toLowerCase().includes(query) ||
                item.plain_text.toLowerCase().includes(query);
                
            return matchesCategory && matchesSearch;
        });

        // Update count text
        resultsCount.textContent = `Showing ${filtered.length} of ${allReleases.length} release note${allReleases.length === 1 ? '' : 's'}`;

        if (filtered.length === 0) {
            renderEmptyState();
        } else {
            renderGrid(filtered);
        }
    }

    // Render list of cards to DOM
    function renderGrid(releasesList) {
        emptyState.classList.add('hidden');
        releaseGrid.innerHTML = '';
        
        releasesList.forEach(item => {
            const card = document.createElement('article');
            card.className = `release-card card-glass border-${item.category.toLowerCase()}`;
            card.id = `card-${item.id}`;
            
            card.innerHTML = `
                <div class="card-header">
                    <span class="category-tag tag-${item.category.toLowerCase()}">${item.category}</span>
                    <span class="date-text">
                        <i class="fa-regular fa-calendar-check"></i> ${item.date}
                    </span>
                </div>
                <div class="card-content">
                    ${item.html}
                </div>
                <div class="card-footer">
                    <div class="card-actions-left">
                        <button class="tweet-btn" data-id="${item.id}" aria-label="Share update on X/Twitter">
                            <i class="fa-brands fa-x-twitter"></i> Tweet
                        </button>
                        <button class="copy-btn" data-id="${item.id}" aria-label="Copy update text to clipboard">
                            <i class="fa-regular fa-copy"></i> Copy
                        </button>
                    </div>
                    <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="card-link" title="Open Google documentation">
                        <span>Read docs</span>
                        <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </div>
            `;
            
            // Attach event listener to Tweet button
            const tweetBtn = card.querySelector('.tweet-btn');
            tweetBtn.addEventListener('click', () => {
                openShareModal(item);
            });

            // Attach event listener to Copy button
            const copyBtn = card.querySelector('.copy-btn');
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(item.plain_text).then(() => {
                    // Visual button feedback
                    copyBtn.innerHTML = `<i class="fa-solid fa-check"></i> Copied!`;
                    showToast('Copied update to clipboard!', 'success');
                    
                    setTimeout(() => {
                        copyBtn.innerHTML = `<i class="fa-regular fa-copy"></i> Copy`;
                    }, 2000);
                }).catch(err => {
                    console.error('Failed to copy: ', err);
                    showToast('Failed to copy to clipboard', 'error');
                });
            });
            
            releaseGrid.appendChild(card);
        });
    }

    // Render empty search/filter result state
    function renderEmptyState() {
        releaseGrid.innerHTML = '';
        emptyState.classList.remove('hidden');
    }

    // ==========================================================================
    // Search Box Keystroke Listeners
    // ==========================================================================
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim();
        
        // Show/hide clear button
        if (searchQuery.length > 0) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        
        filterAndRenderGrid();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        filterAndRenderGrid();
    });

    // Refresh button event listener
    refreshBtn.addEventListener('click', () => {
        fetchReleases(true);
    });

    // ==========================================================================
    // Twitter / X Sharing Modal Management
    // ==========================================================================
    
    function openShareModal(releaseItem) {
        // Set content and metadata
        modalCategoryBadge.className = `badge tag-${releaseItem.category.toLowerCase()}`;
        modalCategoryBadge.textContent = releaseItem.category;
        modalDate.textContent = releaseItem.date;
        modalContentPreview.innerHTML = releaseItem.html;
        
        // Load pre-generated tweet text
        tweetTextarea.value = releaseItem.tweet_text;
        
        // Trigger counter verification
        updateTextareaCount();
        
        // Show HTML5 Dialog
        shareModal.showModal();
        
        // Adjust focus to textarea
        setTimeout(() => {
            tweetTextarea.focus();
            tweetTextarea.setSelectionRange(0, 0); // Put cursor at start
        }, 50);
    }

    function closeShareModal() {
        shareModal.close();
    }

    // Character counter validation on textarea input
    function updateTextareaCount() {
        const charCount = tweetTextarea.value.length;
        currentCharCount.textContent = charCount;
        
        // X/Twitter standard character limit is 280 characters.
        if (charCount > 280) {
            charCountDisplay.classList.add('over-limit');
            charLimitWarning.classList.remove('hidden');
        } else {
            charCountDisplay.classList.remove('over-limit');
            charLimitWarning.classList.add('hidden');
        }
    }

    tweetTextarea.addEventListener('input', updateTextareaCount);
    
    closeModalBtn.addEventListener('click', closeShareModal);
    cancelShareBtn.addEventListener('click', closeShareModal);
    
    // Web Intent share implementation
    tweetConfirmBtn.addEventListener('click', () => {
        const textToTweet = tweetTextarea.value.trim();
        if (!textToTweet) {
            showToast('Cannot post an empty tweet!', 'error');
            return;
        }
        
        // Construct Twitter Web Intent URL
        const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(textToTweet)}`;
        
        // Open share tab
        window.open(tweetUrl, '_blank', 'noopener,noreferrer');
        
        // Close modal
        closeShareModal();
        showToast('Redirected to X / Twitter to publish post!', 'info');
    });

    // Close modal if user clicks outside of modal dialog content area
    shareModal.addEventListener('click', (e) => {
        const dialogDimensions = shareModal.getBoundingClientRect();
        if (
            e.clientX < dialogDimensions.left ||
            e.clientX > dialogDimensions.right ||
            e.clientY < dialogDimensions.top ||
            e.clientY > dialogDimensions.bottom
        ) {
            closeShareModal();
        }
    });

    // ==========================================================================
    // Toast Messages Implementation
    // ==========================================================================
    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconClass = 'fa-circle-info';
        if (type === 'success') iconClass = 'fa-circle-check';
        if (type === 'error') iconClass = 'fa-triangle-exclamation';
        
        toast.innerHTML = `
            <i class="fa-solid ${iconClass}"></i>
            <span>${message}</span>
        `;
        
        container.appendChild(toast);
        
        // Automatically start fade out transition
        setTimeout(() => {
            toast.classList.add('toast-out');
            toast.addEventListener('animationend', () => {
                toast.remove();
            });
        }, 4000);
    }

    // ==========================================================================
    // Theme Toggle Implementation
    // ==========================================================================
    function initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'dark';
        if (savedTheme === 'light') {
            document.body.classList.add('light-theme');
            themeToggleIcon.className = 'fa-regular fa-sun';
        } else {
            document.body.classList.remove('light-theme');
            themeToggleIcon.className = 'fa-regular fa-moon';
        }
    }

    themeToggleBtn.addEventListener('click', () => {
        const isLightTheme = document.body.classList.toggle('light-theme');
        if (isLightTheme) {
            themeToggleIcon.className = 'fa-regular fa-sun';
            localStorage.setItem('theme', 'light');
            showToast('Switched to Light mode', 'info');
        } else {
            themeToggleIcon.className = 'fa-regular fa-moon';
            localStorage.setItem('theme', 'dark');
            showToast('Switched to Dark mode', 'info');
        }
    });

    // ==========================================================================
    // Export to CSV Implementation
    // ==========================================================================
    function exportToCSV() {
        const releasesToExport = allReleases.filter(item => {
            const matchesCategory = activeCategory === 'all' || item.category.toLowerCase() === activeCategory;
            const query = searchQuery.toLowerCase();
            const matchesSearch = !query || 
                item.category.toLowerCase().includes(query) ||
                item.date.toLowerCase().includes(query) ||
                item.plain_text.toLowerCase().includes(query);
            return matchesCategory && matchesSearch;
        });

        if (releasesToExport.length === 0) {
            showToast('No release notes to export!', 'error');
            return;
        }

        const headers = ['ID', 'Date', 'ISO Date', 'Category', 'Update Link', 'Text Content'];
        
        const escapeCSVValue = (val) => {
            if (val === null || val === undefined) return '';
            let formatted = String(val);
            formatted = formatted.replace(/"/g, '""');
            if (formatted.includes(',') || formatted.includes('"') || formatted.includes('\n') || formatted.includes('\r')) {
                return `"${formatted}"`;
            }
            return formatted;
        };

        const csvRows = [];
        csvRows.push(headers.join(','));

        releasesToExport.forEach(item => {
            const row = [
                item.id,
                item.date,
                item.iso_date,
                item.category,
                item.link,
                item.plain_text
            ];
            csvRows.push(row.map(escapeCSVValue).join(','));
        });

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.setAttribute('href', url);
        const categorySuffix = activeCategory !== 'all' ? `_${activeCategory}` : '';
        const searchSuffix = searchQuery ? '_search' : '';
        const dateStr = new Date().toISOString().slice(0,10);
        link.setAttribute('download', `bigquery_releases_${dateStr}${categorySuffix}${searchSuffix}.csv`);
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast(`Exported ${releasesToExport.length} updates to CSV!`, 'success');
    }

    exportCsvBtn.addEventListener('click', exportToCSV);

    // ==========================================================================
    // Page Initialisation
    // ==========================================================================
    initTheme();
    // Fetch initial list of releases
    fetchReleases();
});
