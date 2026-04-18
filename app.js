const API_KEY = 'd6rqtchr01qrri5569f0d6rqtchr01qrri5569fg';
const BASE_URL = 'https://finnhub.io/api/v1';

// DOM Elements
const searchInput = document.getElementById('searchInput');
const clearBtn = document.getElementById('clearBtn');
const searchWrapper = document.querySelector('.search-input-wrapper');
const searchResultsContainer = document.getElementById('searchResults');
const emptyState = document.getElementById('emptyState');
const activeDashboard = document.getElementById('activeDashboard');

// Dashboard Elements
const stockSymbolEl = document.getElementById('stockSymbol');
const stockNameEl = document.getElementById('stockName');
const currentPriceEl = document.getElementById('currentPrice');
const priceChangeEl = document.getElementById('priceChange');
const priceChangeValEl = document.getElementById('priceChangeVal');
const highPriceEl = document.getElementById('highPrice');
const lowPriceEl = document.getElementById('lowPrice');
const openPriceEl = document.getElementById('openPrice');
const prevCloseEl = document.getElementById('prevClose');

let searchDebounceTimeout;

// Event Listeners
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    
    if (query.length > 0) {
        searchWrapper.classList.add('has-value');
    } else {
        searchWrapper.classList.remove('has-value');
        hideSearchResults();
        return;
    }

    clearTimeout(searchDebounceTimeout);
    searchDebounceTimeout = setTimeout(() => {
        performSearch(query);
    }, 400); // 400ms debounce
});

clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchWrapper.classList.remove('has-value');
    hideSearchResults();
    searchInput.focus();
});

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        hideSearchResults();
    }
});

async function performSearch(query) {
    if (!query) return;
    
    searchWrapper.classList.add('loading');
    
    try {
        const response = await fetch(`${BASE_URL}/search?q=${encodeURIComponent(query)}&token=${API_KEY}`);
        const data = await response.json();
        
        displaySearchResults(data.result || []);
    } catch (error) {
        console.error('Error fetching search results:', error);
        showSearchError();
    } finally {
        searchWrapper.classList.remove('loading');
    }
}

function displaySearchResults(results) {
    searchResultsContainer.innerHTML = '';
    
    // Filter to show primarily US equities, up to 7 items
    const filteredResults = results.filter(r => !r.type || r.type === 'Common Stock' || r.type === 'ADR').slice(0, 7);
    
    if (filteredResults.length === 0) {
        searchResultsContainer.innerHTML = '<div class="no-results">No stocks found</div>';
    } else {
        filteredResults.forEach(result => {
            const item = document.createElement('div');
            item.className = 'result-item';
            item.innerHTML = `
                <span class="result-symbol">${result.symbol}</span>
                <span class="result-description result-name">${result.description}</span>
            `;
            
            item.addEventListener('click', () => {
                selectStock(result.symbol, result.description);
                hideSearchResults();
                searchInput.value = result.symbol;
                searchWrapper.classList.add('has-value');
            });
            
            searchResultsContainer.appendChild(item);
        });
    }
    
    searchResultsContainer.classList.add('active');
}

function hideSearchResults() {
    searchResultsContainer.classList.remove('active');
}

function showSearchError() {
    searchResultsContainer.innerHTML = '<div class="no-results">Error fetching results. Please try again.</div>';
    searchResultsContainer.classList.add('active');
}

async function selectStock(symbol, name) {
    // We could add a global loading state here if we wanted
    try {
        const response = await fetch(`${BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${API_KEY}`);
        const data = await response.json();
        
        // Finnhub returns {c: 0, d: null, dp: null, ...} for invalid symbols
        // and returns {error: "..."} for premium or rate-limited stocks without access
        if (response.ok && data && typeof data.c === 'number' && data.c !== 0) {
            updateDashboard(symbol, name, data);
        } else {
            alert(data.error || `Could not retrieve quote for ${symbol}`);
        }
    } catch (error) {
        console.error('Error fetching quote:', error);
        alert('Failed to fetch stock quote. Please try again later.');
    }
}

function updateDashboard(symbol, name, quoteData) {
    // Data mapping from Finnhub:
    // c: Current price
    // d: Change
    // dp: Percent change
    // h: High price of the day
    // l: Low price of the day
    // o: Open price of the day
    // pc: Previous close price
    
    // Switch Views
    emptyState.classList.add('hidden');
    activeDashboard.classList.remove('hidden');
    
    // Populate Header
    stockSymbolEl.textContent = symbol;
    stockNameEl.textContent = name || '';
    
    // Populate Quotes
    currentPriceEl.textContent = formatCurrency(quoteData.c);
    highPriceEl.textContent = formatCurrency(quoteData.h);
    lowPriceEl.textContent = formatCurrency(quoteData.l);
    openPriceEl.textContent = formatCurrency(quoteData.o);
    prevCloseEl.textContent = formatCurrency(quoteData.pc);
    
    // Handle Price Change logic
    const changeAmount = quoteData.d || 0;
    const changePercent = quoteData.dp || 0;
    
    priceChangeValEl.textContent = `${changeAmount > 0 ? '+' : ''}${formatCurrency(changeAmount)} (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%)`;
    
    // Update colors and icons based on positive/negative
    priceChangeEl.className = 'price-change'; // reset
    if (changeAmount >= 0) {
        priceChangeEl.classList.add('positive');
        priceChangeEl.querySelector('i').className = 'ph-bold ph-arrow-up-right';
    } else {
        priceChangeEl.classList.add('negative');
        priceChangeEl.querySelector('i').className = 'ph-bold ph-arrow-down-right';
    }
}

// Utility formatting
function formatCurrency(value) {
    if (value === undefined || value === null) return '$0.00';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(value);
}
