import { checkPhishing } from "./js/api.js";
import { blockSite } from "./js/ui.js";
import { logAnalysisResult } from "./js/logger.js";

const localCache = new Map();
const processingUrls = new Set();
const allowedTabs = new Set();
let isProtectionActive = true;

chrome.storage.local.get("protectionActive", (res) => {
  isProtectionActive = res.protectionActive !== false;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.protectionActive) {
    isProtectionActive = changes.protectionActive.newValue;
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  allowedTabs.delete(tabId);
});

chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0 || !isProtectionActive) return;

  const url = details.url;
  if (
    url.startsWith("chrome://") ||
    url.startsWith("about:") ||
    url.startsWith("chrome-extension://")
  )
    return;

  if (allowedTabs.has(details.tabId)) return;

  if (localCache.has(url)) {
    const cached = localCache.get(url);
    if (cached.status === "phishing") {
      return blockSite(details.tabId, url, cached.layer, cached.probability);
    }
    return;
  }

  try {
    // 1. Catat waktu mulai sebelum memanggil API
    const startTime = performance.now();

    processingUrls.add(url);
    const result = await checkPhishing(url);

    // 2. Catat waktu selesai dan hitung selisihnya
    const endTime = performance.now();
    const e2eLatency = endTime - startTime;

    localCache.set(url, result);

    // 3. Kirim e2eLatency sebagai argumen ke-4
    logAnalysisResult(url, result, result.probability || 0, e2eLatency);

    if (result.status === "phishing") {
      blockSite(details.tabId, url, result.layer, result.probability);
    }
  } catch (error) {
    console.error("Analisis gagal:", error);
  } finally {
    processingUrls.delete(url);
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "checkStatus") {
    if (!isProtectionActive) {
      sendResponse({ found: false, status: "off" });
      return true;
    }
    if (sender.tab && allowedTabs.has(sender.tab.id)) {
      sendResponse({ found: true, status: "safe" });
      return true;
    }
    const cached = localCache.get(request.url);
    if (cached) {
      sendResponse({ found: true, status: cached.status });
    } else if (processingUrls.has(request.url)) {
      sendResponse({ found: false, status: "checking" });
    } else {
      sendResponse({ found: false, status: "none" });
    }
  } else if (request.action === "allowOnce") {
    if (sender.tab && sender.tab.id) {
      allowedTabs.add(sender.tab.id);
      sendResponse({ success: true });
    }
  }
  return true;
});

// chrome.alarms.create("keepAlive", { periodInMinutes: 0.5 });

// chrome.alarms.onAlarm.addListener((alarm) => {
//   if (alarm.name === "keepAlive") {
//     console.log("Detak jantung ekstensi: Service Worker masih aktif.");
//   }
// });
