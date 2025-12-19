importScripts("config.js");
importScripts("lib/ort.min.js");

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = chrome.runtime.getURL("lib/");

const ML_THRESHOLD = 0.8;

let mlSession = null;
let whitelist = {};

async function init() {
  try {
    mlSession = await ort.InferenceSession.create(
      chrome.runtime.getURL("model/phishing_model.onnx"),
      { executionProviders: ["wasm"] }
    );
    const response = await fetch(chrome.runtime.getURL("data/whitelist.json"));
    whitelist = await response.json();
    console.log("✅ Sistem Siap: Model & Whitelist dimuat.");
  } catch (e) {
    console.error("❌ Gagal Inisialisasi:", e);
  }
}
init();

// 3. FUNGSI EKSTRAKSI FITUR
function extractFeatures(urlString) {
  try {
    const normalizedUrl = urlString.endsWith("/")
      ? urlString.slice(0, -1)
      : urlString;
    const url = new URL(normalizedUrl);
    const host = url.hostname;
    const len = normalizedUrl.length;

    const isIP = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) ? 1 : 0;

    // Dataset PhiUSIIL mengabaikan 'https' dalam perhitungan Letters
    const letters = (
      normalizedUrl.replace(/^https?:\/\//, "").match(/[a-zA-Z]/g) || []
    ).length;
    const digits = (normalizedUrl.match(/[0-9]/g) || []).length;

    const nEquals = (normalizedUrl.match(/=/g) || []).length;
    const nQMark = (normalizedUrl.match(/\?/g) || []).length;
    const nAmpersand = (normalizedUrl.match(/&/g) || []).length;

    const totalSpecial = (normalizedUrl.match(/[^a-zA-Z0-9]/g) || []).length;

    // Jika Domain (IsIP=0): Abaikan Protokol (3) + Titik Host (dotsInHost).
    // Jika IP (IsIP=1): CUKUP Abaikan Protokol (3) saja.
    const dotsInHost = (host.match(/\./g) || []).length;
    const ignoredSpecial = 3 + (isIP ? 0 : dotsInHost);

    const countedSpecial = totalSpecial - ignoredSpecial;
    const otherSpecial = countedSpecial - (nEquals + nQMark + nAmpersand);

    const parts = host.split(".");

    const featureObj = {
      URLLength: len,
      DomainLength: host.length,
      IsDomainIP: isIP,
      TLDLength: parts[parts.length - 1].length,
      // NoOfSubDomain untuk IP biasanya bernilai 0
      NoOfSubDomain: isIP ? 0 : parts.length > 2 ? parts.length - 2 : 0,
      HasObfuscation: normalizedUrl.includes("%") ? 1 : 0,
      NoOfLettersInURL: letters,
      LetterRatioInURL: letters / (len || 1),
      NoOfDegitsInURL: digits,
      DegitRatioInURL: digits / (len || 1),
      NoOfEqualsInURL: nEquals,
      NoOfQMarkInURL: nQMark,
      NoOfAmpersandInURL: nAmpersand,
      NoOfOtherSpecialCharsInURL: Math.max(0, otherSpecial),
      SpacialCharRatioInURL: countedSpecial / (len || 1),
      IsHTTPS: normalizedUrl.startsWith("https") ? 1 : 0,
    };

    console.table(featureObj);
    return new Float32Array(Object.values(featureObj));
  } catch (error) {
    return new Float32Array(16).fill(0);
  }
}

// 4. LOGIKA UTAMA
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;
  const url = details.url;

  // ABAIKAN URL internal browser
  if (url.startsWith("chrome://") || url.startsWith("chrome-extension://"))
    return;

  // LOG 1: Menampilkan URL yang sedang dikunjungi pengguna
  console.log(`🔍 Mengunjungi: ${url}`);

  const domain = new URL(url).hostname.replace("www.", "");

  // LOG 2: Menampilkan jika URL ada di Whitelist
  if (whitelist[domain]) {
    console.log(`🟢 Whitelisted: ${domain} (Aman)`);
    return;
  }

  if (mlSession) {
    const features = extractFeatures(url);
    const tensorInput = new ort.Tensor("float32", features, [1, 16]);

    try {
      const results = await mlSession.run({ float_input: tensorInput });
      let probability = results.probabilities
        ? results.probabilities.data[1]
        : results[Object.keys(results)[0]].data[0];

      // LOG 3: Menampilkan skor deteksi untuk URL tersebut
      console.log(`🤖 Skor Legitimate untuk ${url}: ${probability.toFixed(4)}`);

      // Label 0 = Phishing (Skor Rendah)
      if (probability < 1 - ML_THRESHOLD) {
        // LOG 4: Menampilkan URL yang terdeteksi phishing dan akan diblokir
        console.warn(`🚫 TERDETEKSI PHISHING: ${url}`);
        return blockSite(details.tabId, url, "ml");
      }
    } catch (e) {
      console.error("Inferensi Gagal:", e);
    }
  }
});
function blockSite(tabId, url, reason) {
  const warningPage = chrome.runtime.getURL(
    `blocking_page/warning.html?reason=${reason}&url=${encodeURIComponent(url)}`
  );
  chrome.tabs.update(tabId, { url: warningPage });
}
