# Gumroad Intelligence Pro

A professional market research extension for Chrome that enables users to analyze Gumroad product trends, estimate revenue, and discover profitable niches.

## Features

- **Smart Product Scraping**: Automatically scrolls through Gumroad Discover and collects product data
- **Revenue Estimation**: Calculates estimated sales and revenue for products
- **Market Analysis**: Provides insights into categories and pricing trends
- **AI-Powered Insights**: Generates market intelligence based on collected data
- **Export Functionality**: Exports scraped data to CSV format
- **Real-time Dashboard**: Shows progress and statistics during scraping

## Installation

1. Clone this repository
2. Open Chrome and navigate to `chrome://extensions`
3. Enable "Developer mode"
4. Click "Load unpacked" and select this directory

## How to Use

1. Navigate to https://gumroad.com/discover in your browser
2. Click the Gumroad Intelligence Pro extension icon
3. Configure scraping settings as needed
4. Click "Start Smart Scraping" to begin collecting data
5. View collected data in real-time in the extension popup
6. Use "Export CSV" to download your collected data

## Technologies Used

- JavaScript (ES6+)
- Chrome Extension APIs
- HTML5
- CSS3
- Machine Learning algorithms for trend analysis

## Architecture

The extension consists of several key components:

- `manifest.json`: Extension configuration and permissions
- `background.js`: Manages extension lifecycle events
- `contentScript.js`: Scrapes product data from Gumroad pages
- `popup.html`: Extension UI interface
- `popup.js`: Handles UI logic and user interactions
- `ml_engine.js`: Market analysis and insight generation
- `styles.css`: Styling for the extension popup

## Permissions

- `activeTab`: Access current tab to inject content script
- `scripting`: Execute scripts in the current tab
- `storage`: Store user preferences and settings
- `https://gumroad.com/*`: Required to access Gumroad data

## Contributing

Feel free to submit pull requests or open issues for bugs and feature requests.

## License

This project is licensed under the MIT License.