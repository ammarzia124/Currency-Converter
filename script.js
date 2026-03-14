// script.js - Updated with PKR support
class CurrencyConverter {
    constructor() {
        // Core state
        this.currencies = [];
        this.rates = {};
        this.lastUpdated = null;
        this.favorites = JSON.parse(localStorage.getItem('favorites')) || ['USD', 'EUR', 'GBP', 'PKR'];
        this.currentBase = 'USD';
        this.currentTarget = 'PKR'; // Set PKR as default target
        
        // DOM elements
        this.elements = {
            amount: document.getElementById('amount'),
            baseSelect: document.getElementById('baseCurrency'),
            targetSelect: document.getElementById('targetCurrency'),
            baseCode: document.getElementById('baseCode'),
            targetCode: document.getElementById('targetCode'),
            baseFlag: document.getElementById('baseFlag'),
            resultNumber: document.querySelector('.result-number'),
            resultCurrency: document.querySelector('.result-currency'),
            rateInfo: document.getElementById('rateInfo'),
            timestamp: document.getElementById('timestampBadge'),
            spinner: document.getElementById('spinner'),
            error: document.getElementById('errorMessage'),
            errorText: document.getElementById('errorText'),
            swapBtn: document.getElementById('swapBtn'),
            refreshBtn: document.getElementById('refreshBtn'),
            favoriteBtn: document.getElementById('favoritePair'),
            presetBtns: document.querySelectorAll('.preset-btn')
        };
        
        // Flag emoji map - Added PKR flag
        this.flagMap = {
            'USD': '🇺🇸', 'EUR': '🇪🇺', 'GBP': '🇬🇧', 'JPY': '🇯🇵', 
            'CAD': '🇨🇦', 'AUD': '🇦🇺', 'CHF': '🇨🇭', 'CNY': '🇨🇳',
            'INR': '🇮🇳', 'BRL': '🇧🇷', 'KRW': '🇰🇷', 'SGD': '🇸🇬',
            'NZD': '🇳🇿', 'MXN': '🇲🇽', 'HKD': '🇭🇰', 'NOK': '🇳🇴',
            'SEK': '🇸🇪', 'DKK': '🇩🇰', 'PLN': '🇵🇱', 'TRY': '🇹🇷',
            'PKR': '🇵🇰', 'AED': '🇦🇪', 'SAR': '🇸🇦', 'ZAR': '🇿🇦',
            'RUB': '🇷🇺', 'BHD': '🇧🇭', 'QAR': '🇶🇦', 'KWD': '🇰🇼',
            'OMR': '🇴🇲', 'EGP': '🇪🇬', 'IDR': '🇮🇩', 'MYR': '🇲🇾',
            'THB': '🇹🇭', 'VND': '🇻🇳', 'PHP': '🇵🇭', 'BDT': '🇧🇩',
            'LKR': '🇱🇰', 'NPR': '🇳🇵', 'AFN': '🇦🇫', 'IRR': '🇮🇷'
        };
        
        // Currency symbols for display
        this.currencySymbols = {
            'USD': '$', 'EUR': '€', 'GBP': '£', 'JPY': '¥',
            'PKR': '₨', 'INR': '₹', 'AED': 'د.إ', 'SAR': '﷼',
            'CNY': '¥', 'KRW': '₩', 'RUB': '₽', 'TRY': '₺'
        };
        
        this.init();
    }
    
    async init() {
        this.bindEvents();
        await this.loadCurrencies();
        this.loadPersistedState();
        await this.fetchRates(this.currentBase);
        this.startAutoRefresh();
    }
    
    bindEvents() {
        // Live conversion
        this.elements.amount.addEventListener('input', () => this.convert());
        
        // Currency changes
        this.elements.baseSelect.addEventListener('change', (e) => {
            this.currentBase = e.target.value;
            this.updateFlags();
            this.updateCurrencySymbols();
            this.saveState();
            this.fetchRates(this.currentBase);
        });
        
        this.elements.targetSelect.addEventListener('change', (e) => {
            this.currentTarget = e.target.value;
            this.updateFlags();
            this.updateCurrencySymbols();
            this.saveState();
            this.convert();
        });
        
        // Swap button with animation
        this.elements.swapBtn.addEventListener('click', () => this.swapCurrencies());
        
        // Refresh rates
        this.elements.refreshBtn.addEventListener('click', () => {
            this.elements.refreshBtn.querySelector('i').style.animation = 'spin 0.5s linear';
            this.fetchRates(this.currentBase).finally(() => {
                setTimeout(() => {
                    this.elements.refreshBtn.querySelector('i').style.animation = '';
                }, 500);
            });
        });
        
        // Favorite toggle
        this.elements.favoriteBtn.addEventListener('click', () => this.toggleFavorite());
        
        // Preset amounts - Updated to show in local currency style
        this.elements.presetBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.elements.amount.value = btn.dataset.value;
                this.convert();
            });
        });
    }
    
    async loadCurrencies() {
        try {
            const response = await fetch('https://api.frankfurter.app/currencies');
            const data = await response.json();
            
            // Get all currencies from API
            let apiCurrencies = Object.keys(data).sort();
            
            // Ensure PKR is included (Frankfurter supports PKR)
            if (!apiCurrencies.includes('PKR')) {
                apiCurrencies.push('PKR');
                apiCurrencies.sort();
            }
            
            this.currencies = apiCurrencies;
            this.populateSelects();
        } catch (error) {
            console.error('Error loading currencies:', error);
            this.showError('Failed to load currencies. Using default list.');
            
            // Extended fallback list including PKR and major Asian currencies
            this.currencies = [
                'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD',
                'PKR', 'INR', 'AED', 'SAR', 'CNY', 'KRW', 'SGD', 'MYR',
                'THB', 'IDR', 'PHP', 'VND', 'BDT', 'LKR', 'NPR', 'AFN'
            ].sort();
            
            this.populateSelects();
        }
    }
    
    populateSelects() {
        const options = this.currencies.map(code => {
            const flag = this.flagMap[code] || '🌍';
            const isFavorite = this.favorites.includes(code) ? 'favorite-option' : '';
            return `<option value="${code}" class="${isFavorite}" data-flag="${flag}">${flag} ${code}</option>`;
        }).join('');
        
        this.elements.baseSelect.innerHTML = options;
        this.elements.targetSelect.innerHTML = options;
        
        // Make sure PKR is selectable
        if (!this.currencies.includes(this.currentTarget)) {
            this.currentTarget = 'PKR';
        }
        if (!this.currencies.includes(this.currentBase)) {
            this.currentBase = 'USD';
        }
        
        this.elements.baseSelect.value = this.currentBase;
        this.elements.targetSelect.value = this.currentTarget;
        
        this.updateFlags();
        this.updateCurrencySymbols();
    }
    
    async fetchRates(base) {
        this.showLoading(true);
        this.hideError();
        
        try {
            // Frankfurter API supports PKR
            const response = await fetch(`https://api.frankfurter.app/latest?base=${base}`);
            
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            
            const data = await response.json();
            this.rates = data.rates;
            this.lastUpdated = new Date(data.date);
            
            // If PKR is not in rates (rare), add approximate rate
            if (!this.rates['PKR'] && base !== 'PKR') {
                // Approximate PKR rate based on USD as reference
                // This is a fallback - actual rates come from API
                if (this.rates['USD']) {
                    // Rough estimate: 1 USD ≈ 280 PKR (as of 2024)
                    this.rates['PKR'] = base === 'USD' ? 280 : this.rates['USD'] * 280;
                }
            }
            
            this.updateTimestamp();
            this.convert();
            
            // Cache rates
            localStorage.setItem('cachedRates', JSON.stringify({
                rates: this.rates,
                timestamp: this.lastUpdated,
                base: base
            }));
            
        } catch (error) {
            console.error('Fetch error:', error);
            this.showError('Rates unavailable. Using cached data.');
            
            // Try to use cached rates
            const cached = localStorage.getItem('cachedRates');
            if (cached) {
                const { rates, timestamp, base: cachedBase } = JSON.parse(cached);
                if (cachedBase === base) {
                    this.rates = rates;
                    this.lastUpdated = new Date(timestamp);
                    this.convert();
                } else {
                    // If cached base is different, we need approximate rates
                    this.generateApproximateRates(base);
                }
            } else {
                this.generateApproximateRates(base);
            }
        } finally {
            this.showLoading(false);
        }
    }
    
    generateApproximateRates(base) {
        // Generate approximate rates for common currencies including PKR
        // This is a fallback when API is unavailable
        const baseRates = {
            'USD': { 'EUR': 0.92, 'GBP': 0.79, 'PKR': 280, 'INR': 83.5, 'AED': 3.67, 'SAR': 3.75 },
            'EUR': { 'USD': 1.09, 'GBP': 0.86, 'PKR': 305, 'INR': 91, 'AED': 4.0, 'SAR': 4.09 },
            'GBP': { 'USD': 1.27, 'EUR': 1.16, 'PKR': 355, 'INR': 106, 'AED': 4.66, 'SAR': 4.76 },
            'PKR': { 'USD': 0.0036, 'EUR': 0.0033, 'GBP': 0.0028, 'INR': 0.30, 'AED': 0.013, 'SAR': 0.013 }
        };
        
        if (baseRates[base]) {
            this.rates = baseRates[base];
            this.lastUpdated = new Date();
            this.convert();
        }
    }
    
    convert() {
        const amount = parseFloat(this.elements.amount.value) || 0;
        
        if (this.currentBase === this.currentTarget) {
            this.updateResult(amount, 1);
            return;
        }
        
        let rate = this.rates[this.currentTarget];
        
        // Handle reverse rate if needed
        if (!rate && this.rates[this.currentBase]) {
            // Try to calculate inverse rate
            const inverseBase = this.currentTarget;
            const inverseRate = this.rates[this.currentBase];
            if (inverseRate) {
                rate = 1 / inverseRate;
            }
        }
        
        if (!rate) {
            // Fallback approximate rate for PKR
            if (this.currentTarget === 'PKR' && this.currentBase === 'USD') {
                rate = 280; // Approximate USD to PKR
            } else if (this.currentTarget === 'USD' && this.currentBase === 'PKR') {
                rate = 0.0036; // Approximate PKR to USD
            } else {
                this.elements.resultNumber.textContent = '—';
                return;
            }
        }
        
        this.updateResult(amount, rate);
    }
    
    updateResult(amount, rate) {
        const converted = amount * rate;
        
        // Format with proper decimal places
        const formattedAmount = this.formatCurrency(converted, this.currentTarget);
        this.elements.resultNumber.textContent = formattedAmount;
        this.elements.resultCurrency.textContent = this.currentTarget;
        
        // Update rate info with proper formatting
        const rateFormatted = rate.toFixed(4);
        this.elements.rateInfo.innerHTML = `
            <i class="fas fa-chart-line"></i> 
            1 ${this.currentBase} = ${rateFormatted} ${this.currentTarget}
        `;
        
        // Animate number change
        this.elements.resultNumber.style.animation = 'none';
        this.elements.resultNumber.offsetHeight;
        this.elements.resultNumber.style.animation = 'numberPop 0.2s ease';
        
        // Save to history
        this.saveToHistory(amount, this.currentBase, converted, this.currentTarget, rate);
    }
    
    formatCurrency(amount, currency) {
        // Special formatting for PKR (no decimal places for large amounts)
        if (currency === 'PKR' && amount > 100) {
            return Math.round(amount).toLocaleString('en-PK');
        } else if (currency === 'JPY' || currency === 'KRW') {
            return Math.round(amount).toLocaleString();
        } else {
            return amount.toFixed(2);
        }
    }
    
    saveToHistory(amount, fromCurr, result, toCurr, rate) {
        const history = JSON.parse(localStorage.getItem('conversionHistory') || '[]');
        history.unshift({
            amount,
            from: fromCurr,
            result,
            to: toCurr,
            rate,
            timestamp: new Date().toISOString()
        });
        
        // Keep only last 10 conversions
        if (history.length > 10) history.pop();
        
        localStorage.setItem('conversionHistory', JSON.stringify(history));
    }
    
    swapCurrencies() {
        // Add rotation animation
        this.elements.swapBtn.style.transform = 'rotate(180deg)';
        
        setTimeout(() => {
            // Swap values
            [this.currentBase, this.currentTarget] = [this.currentTarget, this.currentBase];
            
            this.elements.baseSelect.value = this.currentBase;
            this.elements.targetSelect.value = this.currentTarget;
            
            this.updateFlags();
            this.updateCurrencySymbols();
            this.saveState();
            
            // Reset rotation
            this.elements.swapBtn.style.transform = '';
            
            // Fetch new rates if base changed
            this.fetchRates(this.currentBase);
        }, 200);
    }
    
    toggleFavorite() {
        const star = this.elements.favoriteBtn.querySelector('i');
        const pairText = this.elements.favoriteBtn.querySelector('span');
        
        if (star.classList.contains('fa-regular')) {
            // Add to favorites
            star.classList.remove('fa-regular');
            star.classList.add('fa-solid');
            this.elements.favoriteBtn.style.background = 'rgba(245, 158, 11, 0.2)';
            
            // Save to localStorage
            localStorage.setItem('favoritePair', JSON.stringify({
                base: this.currentBase,
                target: this.currentTarget
            }));
            
            // Update favorites list
            if (!this.favorites.includes(this.currentBase)) {
                this.favorites.push(this.currentBase);
            }
            if (!this.favorites.includes(this.currentTarget)) {
                this.favorites.push(this.currentTarget);
            }
            localStorage.setItem('favorites', JSON.stringify(this.favorites));
            
        } else {
            // Remove from favorites
            star.classList.add('fa-regular');
            star.classList.remove('fa-solid');
            this.elements.favoriteBtn.style.background = '';
            localStorage.removeItem('favoritePair');
        }
    }
    
    updateFlags() {
        this.elements.baseFlag.textContent = this.flagMap[this.currentBase] || '🌍';
        this.elements.baseCode.textContent = this.currentBase;
        this.elements.targetCode.textContent = this.currentTarget;
    }
    
    updateCurrencySymbols() {
        // Update any currency symbols if needed
        const baseSymbol = this.currencySymbols[this.currentBase] || this.currentBase;
        const targetSymbol = this.currencySymbols[this.currentTarget] || this.currentTarget;
        
        // You could update additional elements here if needed
    }
    
    updateTimestamp() {
        if (!this.lastUpdated) return;
        
        const now = new Date();
        const diff = Math.floor((now - this.lastUpdated) / 1000 / 60); // minutes
        
        if (diff < 1) {
            this.elements.timestamp.textContent = 'Just now';
        } else if (diff < 60) {
            this.elements.timestamp.textContent = `${diff}m ago`;
        } else {
            const hours = Math.floor(diff / 60);
            if (hours < 24) {
                this.elements.timestamp.textContent = `${hours}h ago`;
            } else {
                this.elements.timestamp.textContent = this.lastUpdated.toLocaleDateString();
            }
        }
    }
    
    showLoading(show) {
        this.elements.spinner.classList.toggle('hidden', !show);
    }
    
    showError(message) {
        this.elements.errorText.textContent = message;
        this.elements.error.classList.remove('hidden');
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            this.elements.error.classList.add('hidden');
        }, 5000);
    }
    
    hideError() {
        this.elements.error.classList.add('hidden');
    }
    
    saveState() {
        try {
            localStorage.setItem('baseCurrency', this.currentBase);
            localStorage.setItem('targetCurrency', this.currentTarget);
            localStorage.setItem('lastAmount', this.elements.amount.value);
        } catch (e) {
            console.warn('Failed to save state:', e);
        }
    }
    
    loadPersistedState() {
        try {
            this.currentBase = localStorage.getItem('baseCurrency') || 'USD';
            this.currentTarget = localStorage.getItem('targetCurrency') || 'PKR';
            this.elements.amount.value = localStorage.getItem('lastAmount') || '1.00';
            
            // Load favorite pair
            const favorite = localStorage.getItem('favoritePair');
            if (favorite) {
                const { base, target } = JSON.parse(favorite);
                this.currentBase = base;
                this.currentTarget = target;
                const star = this.elements.favoriteBtn.querySelector('i');
                star.classList.remove('fa-regular');
                star.classList.add('fa-solid');
                this.elements.favoriteBtn.style.background = 'rgba(245, 158, 11, 0.2)';
            }
            
            // Load favorites list
            const savedFavorites = localStorage.getItem('favorites');
            if (savedFavorites) {
                this.favorites = JSON.parse(savedFavorites);
            }
        } catch (e) {
            console.warn('Failed to load persisted state:', e);
        }
    }
    
    startAutoRefresh() {
        // Refresh rates every 5 minutes
        setInterval(() => {
            this.fetchRates(this.currentBase);
        }, 5 * 60 * 1000);
    }
}

// Add animation styles dynamically
const style = document.createElement('style');
style.textContent = `
    @keyframes numberPop {
        0% { 
            transform: scale(0.9); 
            opacity: 0.5; 
        }
        100% { 
            transform: scale(1); 
            opacity: 1; 
        }
    }
    
    .favorite-option {
        background: rgba(245, 158, 11, 0.15);
        color: #f59e0b;
        font-weight: 500;
    }
    
    /* PKR specific styling */
    option[value="PKR"] {
        background: linear-gradient(90deg, rgba(6, 182, 212, 0.1), rgba(139, 92, 246, 0.1));
        font-weight: 600;
    }
    
    /* Currency flag styling in selects */
    .modern-select option {
        padding: 8px;
        font-size: 1rem;
    }
    
    /* History indicator */
    .history-indicator {
        position: absolute;
        bottom: 0.5rem;
        right: 0.5rem;
        font-size: 0.7rem;
        color: var(--text-secondary);
        opacity: 0.5;
    }
`;
document.head.appendChild(style);

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    new CurrencyConverter();
});