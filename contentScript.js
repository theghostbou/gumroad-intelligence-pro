class GumroadScraperEngine {
  constructor() {
    this.products = new Map();
    this.isScraping = false;
    this.scrollInterval = null;
    this.lastProductCount = 0;
    this.noChangeCounter = 0;
    this.maxNoChangeCount = 3;
    this.settings = {};
    this.scrapedCount = 0;
    
    this.setupMessageListener();
    this.injectUIElements();
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'START_SCRAPE':
          this.settings = request.settings || {};
          this.startScraping();
          sendResponse({ status: 'started' });
          break;
        case 'STOP_SCRAPE':
          this.stopScraping();
          sendResponse({ status: 'stopped', products: Array.from(this.products.values()) });
          break;
        case 'GET_DATA':
          sendResponse({ products: Array.from(this.products.values()) });
          break;
      }
      return true;
    });
  }

  injectUIElements() {
    // Remove existing overlay if present
    const existingOverlay = document.getElementById('gumroad-scraper-overlay');
    if (existingOverlay) {
      existingOverlay.remove();
    }

    // Create status overlay
    const overlay = document.createElement('div');
    overlay.id = 'gumroad-scraper-overlay';
    overlay.innerHTML = `
      <div class="scraper-status">
        <div class="status-content">
          <div class="status-header">
            <span class="status-icon">🔍</span>
            <span class="status-title">Gumroad Intelligence Pro</span>
            <button class="close-btn">×</button>
          </div>
          <div class="status-info">
            <span class="product-count">0 products collected</span>
            <div class="progress-bar">
              <div class="progress"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    const style = document.createElement('style');
    style.textContent = `
      #gumroad-scraper-overlay {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        background: white;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.15);
        border: 1px solid #e2e8f0;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        min-width: 280px;
        transform: translateX(0);
        transition: transform 0.3s ease;
      }
      #gumroad-scraper-overlay.hidden {
        transform: translateX(400px);
      }
      .scraper-status {
        padding: 16px;
      }
      .status-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }
      .status-header-left {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .status-icon {
        font-size: 18px;
      }
      .status-title {
        font-weight: 600;
        color: #1e293b;
        font-size: 14px;
      }
      .close-btn {
        background: none;
        border: none;
        font-size: 20px;
        cursor: pointer;
        color: #64748b;
        padding: 0;
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
      }
      .close-btn:hover {
        background: #f1f5f9;
        color: #1e293b;
      }
      .status-info {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .product-count {
        font-size: 12px;
        color: #64748b;
      }
      .progress-bar {
        width: 100%;
        height: 6px;
        background: #f1f5f9;
        border-radius: 3px;
        overflow: hidden;
      }
      .progress {
        height: 100%;
        background: linear-gradient(90deg, #2563eb, #10b981);
        border-radius: 3px;
        transition: width 0.3s ease;
        width: 0%;
      }
      .scraping .progress {
        animation: pulse 2s infinite;
      }
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.7; }
      }
    `;

    document.head.appendChild(style);
    document.body.appendChild(overlay);

    // Close button event
    overlay.querySelector('.close-btn').addEventListener('click', () => {
      overlay.classList.add('hidden');
    });
  }

  updateOverlay() {
    const overlay = document.getElementById('gumroad-scraper-overlay');
    if (!overlay) return;

    const productCount = this.products.size;
    const progress = overlay.querySelector('.progress');
    const countElement = overlay.querySelector('.product-count');
    
    if (progress) {
      const progressPercent = Math.min(100, (productCount / (this.settings.maxProducts || 200)) * 100);
      progress.style.width = `${progressPercent}%`;
    }
    
    if (countElement) {
      countElement.textContent = `${productCount} products collected`;
    }

    if (this.isScraping) {
      overlay.classList.add('scraping');
      overlay.classList.remove('hidden');
    } else {
      overlay.classList.remove('scraping');
    }
  }

  startScraping() {
    if (this.isScraping) return;
    
    this.isScraping = true;
    this.products.clear();
    this.noChangeCounter = 0;
    this.lastProductCount = 0;
    this.scrapedCount = 0;
    
    this.updateOverlay();
    this.sendProgress('Starting smart scraping...');
    
    this.scrollInterval = setInterval(() => {
      this.scrollAndScrape();
    }, this.settings.scrollDelay || 2000);
    
    // Start immediately
    this.scrollAndScrape();
  }

  stopScraping() {
    this.isScraping = false;
    if (this.scrollInterval) {
      clearInterval(this.scrollInterval);
      this.scrollInterval = null;
    }
    
    this.updateOverlay();
    this.sendProgress('Scraping stopped');
  }

  async scrollAndScrape() {
    if (!this.isScraping) return;

    try {
      // Scroll to bottom
      const scrollHeight = document.documentElement.scrollHeight;
      const currentScroll = window.pageYOffset + window.innerHeight;
      
      if (currentScroll < scrollHeight - 100) {
        window.scrollTo(0, scrollHeight);
        await this.wait(1000);
      }

      // Scrape products
      const newProductsCount = this.scrapeProducts();
      this.scrapedCount += newProductsCount;
      
      // Check for completion
      const currentCount = this.products.size;
      if (currentCount === this.lastProductCount) {
        this.noChangeCounter++;
        if (this.noChangeCounter >= this.maxNoChangeCount || currentCount >= (this.settings.maxProducts || 200)) {
          this.sendProgress(`Scraping completed! Found ${currentCount} products`);
          this.stopScraping();
          this.sendComplete();
          return;
        }
      } else {
        this.noChangeCounter = 0;
        this.lastProductCount = currentCount;
      }

      this.updateOverlay();
      this.sendUpdate();

    } catch (error) {
      console.error('Error in scrollAndScrape:', error);
      this.sendProgress('Error during scraping: ' + error.message);
    }
  }

  scrapeProducts() {
    let newProductsCount = 0;
    
    // Main product containers on Gumroad
    const productSelectors = [
      '.discover-feed-item',
      '.product-card',
      'a[href*="/l/"]',
      'a[href*="/p/"]',
      '[data-testid*="product"]',
      'article[class*="product"]'
    ];

    productSelectors.forEach(selector => {
      try {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
          const product = this.extractProductData(element);
          if (product && !this.products.has(product.url)) {
            this.products.set(product.url, product);
            newProductsCount++;
          }
        });
      } catch (error) {
        console.error(`Error with selector ${selector}:`, error);
      }
    });

    return newProductsCount;
  }

  extractProductData(element) {
    try {
      // Get the product container - climb up the DOM to find a reasonable container
      let container = element;
      for (let i = 0; i < 5; i++) {
        if (container.classList && (
          container.classList.contains('discover-feed-item') ||
          container.classList.contains('product-card') ||
          container.querySelector('a[href*="/l/"]') ||
          container.querySelector('a[href*="/p/"]')
        )) {
          break;
        }
        if (container.parentElement) {
          container = container.parentElement;
        } else {
          break;
        }
      }

      // Extract URL - most important
      let url = null;
      const linkElement = container.querySelector('a[href*="/l/"], a[href*="/p/"]') || element;
      if (linkElement && linkElement.href && (linkElement.href.includes('/l/') || linkElement.href.includes('/p/'))) {
        url = new URL(linkElement.href, window.location.origin).toString();
      }

      if (!url) return null;

      // Extract title - look in multiple places
      let title = this.extractTitle(container) || this.extractTitle(element) || 'Unknown Product';
      
      // Extract price with better detection
      const price = this.extractPrice(container) || this.extractPrice(element) || 0;
      
      // Extract author
      const author = this.extractAuthor(container) || this.extractAuthor(element) || 'Unknown Author';
      
      // Extract category from page context or product elements
      const category = this.extractCategory(container) || this.extractCategory(element) || 'General';
      
      // Extract rating information
      const ratingInfo = this.extractRating(container) || this.extractRating(element) || { rating: 0, count: 0 };
      
      // Calculate realistic estimates
      const estimatedSales = Math.max(ratingInfo.count * 10, Math.round(price * 0.1)); // Better estimation
      const estimatedRevenue = estimatedSales * price;

      const product = {
        url,
        title: this.cleanText(title),
        author: this.cleanText(author),
        category: this.cleanText(category),
        price: parseFloat(price),
        rating: parseFloat(ratingInfo.rating),
        ratingCount: parseInt(ratingInfo.count),
        estimatedSales: Math.round(estimatedSales),
        estimatedRevenue: Math.round(estimatedRevenue),
        timestamp: Date.now()
      };

      // Validate product has at least URL and title
      if (product.url && product.title && product.title !== 'Unknown Product') {
        return product;
      }

      return null;

    } catch (error) {
      console.error('Error extracting product data:', error);
      return null;
    }
  }

  extractTitle(container) {
    const titleSelectors = [
      'h3', 'h4',
      '[class*="title"]',
      '[class*="name"]',
      '.product-title',
      '.item-title',
      'a[href*="/l/"]',
      'a[href*="/p/"]'
    ];

    for (const selector of titleSelectors) {
      const element = container.querySelector(selector);
      if (element) {
        const text = element.textContent?.trim();
        if (text && text.length > 3 && text.length < 200) {
          return text;
        }
      }
    }
    
    // Fallback: use link text
    const link = container.querySelector('a[href*="/l/"], a[href*="/p/"]');
    if (link) {
      const text = link.textContent?.trim();
      if (text && text.length > 3) {
        return text;
      }
    }

    return null;
  }

  extractPrice(container) {
    const priceSelectors = [
      '[class*="price"]',
      '[class*="cost"]',
      '.product-price',
      '.price-tag',
      '.amount',
      '[data-price]'
    ];

    for (const selector of priceSelectors) {
      const element = container.querySelector(selector);
      if (element) {
        const text = element.textContent || element.getAttribute('data-price') || '';
        
        // Match various price formats
        const priceMatch = text.match(/(\$\s*)?(\d+[,.]?\d*)/);
        if (priceMatch) {
          const price = parseFloat(priceMatch[2].replace(',', '.'));
          if (!isNaN(price) && price > 0) {
            return price;
          }
        }
        
        // Check for free
        if (text.toLowerCase().includes('free')) {
          return 0;
        }
      }
    }

    // Fallback: look for price patterns in container text
    const containerText = container.textContent || '';
    const priceMatch = containerText.match(/(\$\s*)?(\d+[,.]?\d*)/);
    if (priceMatch) {
      const price = parseFloat(priceMatch[2].replace(',', '.'));
      if (!isNaN(price)) {
        return price;
      }
    }

    return 0; // Default to free if no price found
  }

  extractAuthor(container) {
    const authorSelectors = [
      '[class*="author"]',
      '[class*="seller"]',
      '[class*="creator"]',
      '[class*="by"]',
      '.user-name',
      '.creator-name'
    ];

    for (const selector of authorSelectors) {
      const element = container.querySelector(selector);
      if (element) {
        const text = element.textContent?.trim();
        if (text && !text.match(/\$|\d/)) { // Exclude price-like text
          return text;
        }
      }
    }
    return null;
  }

  extractCategory(container) {
    // Try to find category from page context first
    const breadcrumbs = document.querySelector('[class*="breadcrumb"], [class*="category"]');
    if (breadcrumbs) {
      const text = breadcrumbs.textContent?.trim();
      if (text) return text;
    }

    // Look for tags in the container
    const tagSelectors = [
      '[class*="tag"]',
      '[class*="category"]',
      '.badge',
      '.label'
    ];

    for (const selector of tagSelectors) {
      const elements = container.querySelectorAll(selector);
      for (const element of elements) {
        const text = element.textContent?.trim();
        if (text && text.length > 2 && !text.match(/\$|\d/)) {
          return text;
        }
      }
    }

    return null;
  }

  extractRating(container) {
    const ratingSelectors = [
      '[class*="rating"]',
      '[class*="star"]',
      '[class*="review"]'
    ];

    for (const selector of ratingSelectors) {
      const element = container.querySelector(selector);
      if (element) {
        const text = element.textContent || '';
        
        // Match rating patterns like "4.5", "4/5", "4.5 stars"
        const ratingMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:\/|out of|\s)?\s*\d*/);
        const countMatch = text.match(/(\d+)\s*(?:ratings|reviews|votes)/i);
        
        if (ratingMatch) {
          return {
            rating: parseFloat(ratingMatch[1]),
            count: countMatch ? parseInt(countMatch[1]) : 0
          };
        }
      }
    }

    return { rating: 0, count: 0 };
  }

  cleanText(text) {
    if (!text) return '';
    return text.replace(/\s+/g, ' ').trim();
  }

  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  sendUpdate() {
    chrome.runtime.sendMessage({
      action: 'UPDATE_STATS',
      products: Array.from(this.products.values()),
      productCount: this.products.size,
      totalRevenue: Array.from(this.products.values()).reduce((sum, p) => sum + p.estimatedRevenue, 0)
    }).catch(() => {
      // Popup might be closed
    });
  }

  sendProgress(message) {
    chrome.runtime.sendMessage({
      action: 'SCRAPE_PROGRESS',
      message: message
    }).catch(() => {
      // Popup might be closed
    });
  }

  sendComplete() {
    chrome.runtime.sendMessage({
      action: 'SCRAPE_COMPLETE',
      products: Array.from(this.products.values())
    }).catch(() => {
      // Popup might be closed
    });
  }
}

// Initialize scraper when content script loads
const scraper = new GumroadScraperEngine();