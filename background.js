// Initialize state
let isActive = false;
let isInitialized = false;

// Load saved state from storage first, then initialize badge
chrome.storage.local.get(["isActive"], (result) => {
  if (result.isActive !== undefined) {
    isActive = result.isActive;
  }
  isInitialized = true;
  updateBadge();
});

function updateBadge() {
  chrome.action.setBadgeBackgroundColor({
    color: isActive ? "#0097ff" : "#777",
  });
  chrome.action.setBadgeText({ text: isActive ? "On" : "Off" });
}

// Handle extension icon click
chrome.action.onClicked.addListener(async () => {
  isActive = !isActive;

  // Save state
  await chrome.storage.local.set({ isActive: isActive });

  // Update badge
  updateBadge();

  // Notify all Instagram tabs about the state change
  const tabs = await chrome.tabs.query({ url: "https://*.instagram.com/*" });
  tabs.forEach((tab) => {
    chrome.tabs
      .sendMessage(tab.id, {
        action: "toggleState",
        isActive: isActive,
      })
      .catch(() => {
        // Ignore errors for tabs where content script isn't loaded yet
      });
  });
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getState") {
    // Wait for initialization if not ready
    if (!isInitialized) {
      chrome.storage.local.get(["isActive"], (result) => {
        if (result.isActive !== undefined) {
          isActive = result.isActive;
        }
        sendResponse({ isActive: isActive });
      });
      return true; // Async response
    } else {
      sendResponse({ isActive: isActive });
      return true;
    }
  }
});

// Listen for browser startup to reinject scripts into existing tabs
chrome.runtime.onStartup.addListener(async () => {
  // Wait a bit for storage to be ready
  await new Promise((resolve) => setTimeout(resolve, 100));

  // Get current state
  const result = await chrome.storage.local.get(["isActive"]);
  if (result.isActive !== undefined) {
    isActive = result.isActive;
  }

  // Notify all Instagram tabs about the current state
  const tabs = await chrome.tabs.query({ url: "https://*.instagram.com/*" });
  tabs.forEach((tab) => {
    chrome.tabs
      .sendMessage(tab.id, {
        action: "toggleState",
        isActive: isActive,
      })
      .catch(() => {
        // Ignore errors for tabs where content script isn't loaded yet
      });
  });
});
