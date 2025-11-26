// Background service worker for Gumroad Intelligence Pro
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
      // Extension first installed
      console.log('Gumroad Intelligence Pro installed');
      
      // Set default settings
      chrome.storage.local.set({
        gumroadSettings: {
          maxProducts: 200,
          scrollDelay: 2000,
          autoExport: false,
          estimateRevenue: true,
          analyzeTrends: true,
          firstRun: true
        }
      });
    } else if (details.reason === 'update') {
      // Extension updated
      console.log('Gumroad Intelligence Pro updated to version', chrome.runtime.getManifest().version);
    }
  });
  
  // Handle extension icon click
  chrome.action.onClicked.addListener((tab) => {
    // This ensures the popup opens when clicking the icon
    chrome.action.openPopup();
  });