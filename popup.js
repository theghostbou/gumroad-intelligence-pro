class GumroadIntelligencePro {
  constructor() {
    this.products = [];
    this.isScraping = false;
    this.currentTab = 'scraper';
    this.settings = {
      maxProducts: 200,
      scrollDelay: 2000,
      autoExport: false,
      estimateRevenue: true,
      analyzeTrends: true
    };
    
    this.initializeApp();
  }

  initializeApp() {
    this.bindEvents();
    this.loadSettings();
    this.updateUI();
    this.checkCurrentTab();
    
    // Setup message listener
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request);
      return true;
    });
  }

  bindEvents() {
    // Tab navigation
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.switchTab(e.currentTarget.dataset.tab);
      });
    });

    // Control buttons
    document.getElementById('startBtn').addEventListener('click', () => this.startScraping());
    document.getElementById('stopBtn').addEventListener('click', () => this.stopScraping());
    document.getElementById('exportBtn').addEventListener('click', () => this.exportData());
    document.getElementById('clearLogBtn').addEventListener('click', () => this.clearLog());

    // Settings
    document.getElementById('maxProducts').addEventListener('change', (e) => {
      this.updateSetting('maxProducts', parseInt(e.target.value));
    });
    document.getElementById('scrollDelay').addEventListener('change', (e) => {
      this.updateSetting('scrollDelay', parseInt(e.target.value));
    });
    document.getElementById('autoExport').addEventListener('change', (e) => {
      this.updateSetting('autoExport', e.target.checked);
    });
    document.getElementById('estimateRevenue').addEventListener('change', (e) => {
      this.updateSetting('estimateRevenue', e.target.checked);
    });
    document.getElementById('analyzeTrends').addEventListener('change', (e) => {
      this.updateSetting('analyzeTrends', e.target.checked);
    });
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.local.get(['gumroadSettings']);
      if (result.gumroadSettings) {
        this.settings = { ...this.settings, ...result.gumroadSettings };
        this.applySettingsToUI();
      }
    } catch (error) {
      this.log('Error loading settings', 'error');
    }
  }

  applySettingsToUI() {
    document.getElementById('maxProducts').value = this.settings.maxProducts;
    document.getElementById('scrollDelay').value = this.settings.scrollDelay;
    document.getElementById('autoExport').checked = this.settings.autoExport;
    document.getElementById('estimateRevenue').checked = this.settings.estimateRevenue;
    document.getElementById('analyzeTrends').checked = this.settings.analyzeTrends;
  }

  updateSetting(key, value) {
    this.settings[key] = value;
    chrome.storage.local.set({ gumroadSettings: this.settings });
  }

  switchTab(tabName) {
    this.currentTab = tabName;
    
    // Update active tab
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Show corresponding content
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === tabName + 'Tab');
    });

    // Load insights if needed
    if (tabName === 'insights' && this.products.length > 0) {
      this.loadInsights();
    }
  }

  async checkCurrentTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab.url.includes('gumroad.com/discover')) {
        chrome.tabs.sendMessage(tab.id, { action: 'GET_DATA' }, (response) => {
          if (response && response.products) {
            this.products = response.products;
            this.updateStats();
          }
        });
      }
    } catch (error) {
      // Ignore errors
    }
  }

  async startScraping() {
    if (this.isScraping) return;

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('gumroad.com/discover')) {
        this.log('Please navigate to Gumroad Discover page first', 'warning');
        return;
      }

      this.isScraping = true;
      this.updateUI();
      this.log('Starting smart scraping...', 'info');

      chrome.tabs.sendMessage(tab.id, { 
        action: 'START_SCRAPE',
        settings: this.settings
      }, (response) => {
        if (chrome.runtime.lastError) {
          this.log('Error: Please refresh the Gumroad page', 'error');
          this.isScraping = false;
          this.updateUI();
        }
      });

    } catch (error) {
      this.log('Error starting scrape', 'error');
      this.isScraping = false;
      this.updateUI();
    }
  }

  stopScraping() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      chrome.tabs.sendMessage(tab.id, { action: 'STOP_SCRAPE' }, (response) => {
        if (!chrome.runtime.lastError && response) {
          this.isScraping = false;
          this.products = response.products || [];
          this.updateUI();
          this.updateStats();
          this.log(`Scraping stopped. Collected ${this.products.length} products`, 'success');
          
          if (this.settings.autoExport) {
            setTimeout(() => this.exportData(), 500);
          }
        }
      });
    });
  }

  updateUI() {
    const startBtn = document.getElementById('startBtn');
    const stopBtn = document.getElementById('stopBtn');
    
    startBtn.disabled = this.isScraping;
    startBtn.innerHTML = this.isScraping 
      ? '<span class="btn-icon"><div class="loading"></div></span>Scraping...' 
      : '<span class="btn-icon">🚀</span>Start Smart Scraping';
    
    stopBtn.disabled = !this.isScraping && this.products.length === 0;
  }

  updateStats() {
    const productCount = this.products.length;
    const totalRevenue = this.products.reduce((sum, p) => sum + (p.estimatedRevenue || 0), 0);
    const categories = new Set(this.products.map(p => p.category).filter(Boolean));
    
    document.getElementById('productCount').textContent = productCount.toLocaleString();
    document.getElementById('totalRevenue').textContent = this.formatCurrency(totalRevenue);
    document.getElementById('categoryCount').textContent = categories.size;
    document.getElementById('insightProductCount').textContent = `${productCount} products analyzed`;
    
    // Update progress
    const progressPercent = Math.min(100, (productCount / this.settings.maxProducts) * 100);
    document.getElementById('progressFill').style.width = `${progressPercent}%`;
    document.getElementById('progressText').textContent = `${Math.round(progressPercent)}%`;
  }

  log(message, type = 'info') {
    const logContainer = document.getElementById('statusLog');
    const timestamp = new Date().toLocaleTimeString();
    
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${type}`;
    logEntry.innerHTML = `
      <span class="timestamp">[${timestamp}]</span>
      <span class="message">${message}</span>
    `;
    
    logContainer.appendChild(logEntry);
    logContainer.scrollTop = logContainer.scrollHeight;
  }

  clearLog() {
    document.getElementById('statusLog').innerHTML = `
      <div class="log-entry info">
        <span class="timestamp">[${new Date().toLocaleTimeString()}]</span>
        <span class="message">Log cleared</span>
      </div>
    `;
  }

  formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }

  handleMessage(request) {
    switch (request.action) {
      case 'UPDATE_STATS':
        this.products = request.products || this.products;
        this.updateStats();
        break;
        
      case 'SCRAPE_COMPLETE':
        this.isScraping = false;
        this.products = request.products || [];
        this.updateUI();
        this.updateStats();
        this.log(`Scraping completed! Found ${this.products.length} products`, 'success');
        
        if (this.settings.autoExport) {
          setTimeout(() => this.exportData(), 1000);
        }
        break;
        
      case 'SCRAPE_PROGRESS':
        this.log(request.message, 'info');
        break;
    }
  }

  loadInsights() {
    const insightsContent = document.getElementById('insightsContent');
    
    if (this.products.length === 0) {
      insightsContent.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🔍</div>
          <h4>No Data Available</h4>
          <p>Start scraping to generate insights</p>
        </div>
      `;
      return;
    }

    // Simple insights generation
    const categories = {};
    this.products.forEach(product => {
      const category = product.category || 'Uncategorized';
      if (!categories[category]) {
        categories[category] = { products: [], totalRevenue: 0 };
      }
      categories[category].products.push(product);
      categories[category].totalRevenue += product.estimatedRevenue || 0;
    });

    let insightsHTML = '';
    Object.entries(categories)
      .sort(([,a], [,b]) => b.totalRevenue - a.totalRevenue)
      .forEach(([category, data]) => {
        const avgPrice = data.products.reduce((sum, p) => sum + (p.price || 0), 0) / data.products.length;
        insightsHTML += `
          <div class="category-insight">
            <div class="category-header">
              <div class="category-name">${category}</div>
              <div class="category-stats">${this.formatCurrency(data.totalRevenue)}</div>
            </div>
            <div class="insight-details">
              <div class="insight-item">
                <span class="insight-label">Products:</span>
                <span class="insight-value">${data.products.length}</span>
              </div>
              <div class="insight-item">
                <span class="insight-label">Avg Price:</span>
                <span class="insight-value">${this.formatCurrency(avgPrice)}</span>
              </div>
            </div>
          </div>
        `;
      });

    insightsContent.innerHTML = insightsHTML || `
      <div class="empty-state">
        <div class="empty-icon">📊</div>
        <h4>No Insights Found</h4>
        <p>Try scraping more products</p>
      </div>
    `;
  }

  exportData() {
    if (this.products.length === 0) {
      this.log('No data to export', 'warning');
      return;
    }

    try {
      const headers = ['Title', 'Author', 'Category', 'Price', 'Rating', 'Rating Count', 'Estimated Sales', 'Estimated Revenue', 'URL'];
      const csvContent = [
        headers.join(','),
        ...this.products.map(product => [
          `"${(product.title || '').replace(/"/g, '""')}"`,
          `"${(product.author || '').replace(/"/g, '""')}"`,
          `"${(product.category || '').replace(/"/g, '""')}"`,
          product.price || 0,
          product.rating || 0,
          product.ratingCount || 0,
          Math.round(product.estimatedSales || 0),
          Math.round(product.estimatedRevenue || 0),
          `"${product.url}"`
        ].join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `gumroad_data_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      this.log(`Exported ${this.products.length} products to CSV`, 'success');
    } catch (error) {
      this.log('Error exporting data', 'error');
    }
  }
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  new GumroadIntelligencePro();
});