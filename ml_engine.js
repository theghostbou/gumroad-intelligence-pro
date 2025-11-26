// Enhanced ML Engine for Gumroad Intelligence Pro
class GumroadMLEngine {
  constructor() {
    this.stopwords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 
      'with', 'by', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 
      'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 
      'can', 'could', 'may', 'might', 'must', 'this', 'that', 'these', 'those',
      'bundle', 'pack', 'free', 'download', 'gumroad', 'pro', 'premium', 'ultimate',
      'complete', 'best', 'top', 'amazing', 'awesome', 'incredible', 'guide',
      'course', 'ebook', 'pdf', 'digital', 'instant', 'limited', 'special',
      'offer', 'deal', 'sale', 'buy', 'get', 'now', 'today', 'learn', 'how'
    ]);
  }

  tokenize(text) {
    if (!text) return [];
    
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(token => 
        token.length > 2 && 
        !this.stopwords.has(token) &&
        !token.match(/^\d+$/)
      );
  }

  calculateTF(products) {
    const tf = new Map();
    const totalTokens = new Map();

    products.forEach(product => {
      const weight = Math.log((product.ratingCount || 0) + 1) + 1;
      const text = `${product.title} ${product.category} ${product.author}`;
      const tokens = this.tokenize(text);

      tokens.forEach(token => {
        if (!tf.has(token)) {
          tf.set(token, 0);
          totalTokens.set(token, 0);
        }
        tf.set(token, tf.get(token) + weight);
        totalTokens.set(token, totalTokens.get(token) + 1);
      });
    });

    // Normalize TF
    const normalizedTF = new Map();
    const maxTF = Math.max(...tf.values());

    tf.forEach((value, token) => {
      normalizedTF.set(token, 0.5 + 0.5 * (value / maxTF));
    });

    return normalizedTF;
  }

  calculateIDF(allProducts) {
    const idf = new Map();
    const totalCategories = new Set(allProducts.map(p => p.category)).size;

    // Get all unique tokens
    const allTokens = new Set();
    allProducts.forEach(product => {
      const text = `${product.title} ${product.category}`;
      this.tokenize(text).forEach(token => allTokens.add(token));
    });

    // Calculate IDF for each token
    allTokens.forEach(token => {
      let docsWithToken = 0;
      
      allProducts.forEach(product => {
        const text = `${product.title} ${product.category}`;
        if (this.tokenize(text).includes(token)) {
          docsWithToken++;
        }
      });

      const idfValue = Math.log(totalCategories / (docsWithToken || 1));
      idf.set(token, idfValue);
    });

    return idf;
  }

  analyzeTrends(products) {
    if (!products || products.length < 5) {
      return {};
    }

    // Group by category
    const categories = {};
    products.forEach(product => {
      const category = product.category || 'Uncategorized';
      if (!categories[category]) {
        categories[category] = [];
      }
      categories[category].push(product);
    });

    const results = {};
    const allProducts = products;

    Object.entries(categories).forEach(([category, categoryProducts]) => {
      if (categoryProducts.length < 3) return;

      const tf = this.calculateTF(categoryProducts);
      const idf = this.calculateIDF(allProducts);

      // Calculate TF-IDF scores
      const tfidfScores = new Map();
      tf.forEach((tfScore, token) => {
        const idfScore = idf.get(token) || 0;
        tfidfScores.set(token, tfScore * idfScore);
      });

      // Get top keywords
      const topKeywords = Array.from(tfidfScores.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([term, score]) => ({ term, score: parseFloat(score.toFixed(3)) }));

      // Calculate category metrics
      const totalRevenue = categoryProducts.reduce((sum, p) => sum + (p.estimatedRevenue || 0), 0);
      const avgPrice = categoryProducts.reduce((sum, p) => sum + (p.price || 0), 0) / categoryProducts.length;
      const avgRating = categoryProducts.reduce((sum, p) => sum + (p.rating || 0), 0) / categoryProducts.length;

      results[category] = {
        totalRevenue,
        avgPrice: parseFloat(avgPrice.toFixed(2)),
        avgRating: parseFloat(avgRating.toFixed(2)),
        productCount: categoryProducts.length,
        topKeywords,
        popularity: categoryProducts.reduce((sum, p) => sum + (p.ratingCount || 0), 0)
      };
    });

    return results;
  }

  generateMarketInsights(trends) {
    const insights = {
      highValueCategories: [],
      emergingTrends: [],
      pricingInsights: [],
      recommendations: []
    };

    const categories = Object.entries(trends)
      .sort(([, a], [, b]) => b.totalRevenue - a.totalRevenue);

    // High value categories
    insights.highValueCategories = categories
      .slice(0, 3)
      .map(([category, data]) => ({
        category,
        revenue: data.totalRevenue,
        avgPrice: data.avgPrice
      }));

    // Emerging trends (categories with good ratings but lower competition)
    insights.emergingTrends = categories
      .filter(([, data]) => data.avgRating > 4.0 && data.productCount < 10)
      .slice(0, 3)
      .map(([category, data]) => ({
        category,
        rating: data.avgRating,
        competition: data.productCount
      }));

    // Pricing insights
    const allPrices = categories.map(([, data]) => data.avgPrice).filter(p => p > 0);
    if (allPrices.length > 0) {
      const avgPrice = allPrices.reduce((a, b) => a + b) / allPrices.length;
      insights.pricingInsights = {
        averagePrice: parseFloat(avgPrice.toFixed(2)),
        priceRange: {
          min: parseFloat(Math.min(...allPrices).toFixed(2)),
          max: parseFloat(Math.max(...allPrices).toFixed(2))
        }
      };
    }

    // Recommendations
    if (categories.length > 0) {
      const topCategory = categories[0][1];
      insights.recommendations.push(
        `Consider creating in "${categories[0][0]}" - high revenue potential`,
        `Target price range: $${insights.pricingInsights?.priceRange?.min || 0}-$${insights.pricingInsights?.priceRange?.max || 0}`,
        `Focus on quality - top categories have average rating of ${topCategory.avgRating.toFixed(1)}/5`
      );
    }

    return insights;
  }

  formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = GumroadMLEngine;
}