export function blockSite(tabId, url, reason, prob) {
  const warningPage = chrome.runtime.getURL(
    `blocking_page/warning.html?reason=${reason}&url=${encodeURIComponent(
      url,
    )}&prob=${prob}`,
  );
  chrome.tabs.update(tabId, { url: warningPage });
}
