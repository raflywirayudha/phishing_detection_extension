document.addEventListener("DOMContentLoaded", async () => {
  const urlDisplay = document.getElementById("current-url");
  const statusText = document.getElementById("site-status-text");
  const statusDot = document.getElementById("status-dot");
  const badge = document.getElementById("protection-badge");
  const toggle = document.getElementById("protection-toggle");

  // 1. Inisialisasi UI Toggle
  chrome.storage.local.get(["protectionActive"], (res) => {
    const isActive = res.protectionActive !== false;
    toggle.checked = isActive;
    updateProtectionUI(isActive);
  });

  // 2. Fungsi untuk memperbarui status situs
  async function updateTabInfo() {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab || !tab.url) return;

    try {
      let currentUrl = tab.url;
      const urlObj = new URL(currentUrl);

      // LOGIKA BARU: Jika sedang di halaman warning.html, ambil URL asli dari parameter 'url'
      if (currentUrl.includes("blocking_page/warning.html")) {
        const urlParams = new URLSearchParams(urlObj.search);
        const originalUrl = urlParams.get("url");
        if (originalUrl) {
          currentUrl = originalUrl;
          const originalUrlObj = new URL(originalUrl);
          urlDisplay.textContent = originalUrlObj.hostname;

          // Karena sudah pasti di halaman blokir, status langsung diatur Phishing
          statusText.textContent = "Bahaya (Phishing)";
          statusText.style.color = "#e53e3e";
          statusDot.className = "dot dot-danger";
          return; // Selesai, tidak perlu tanya background.js
        }
      }

      // Filter halaman internal browser biasa
      if (urlObj.protocol === "chrome:" || urlObj.protocol === "about:") {
        urlDisplay.textContent = "Sistem Browser";
        statusText.textContent = "Internal";
        statusDot.className = "dot dot-idle";
        return;
      }

      urlDisplay.textContent = urlObj.hostname;

      // Cek apakah proteksi mati
      const settings = await chrome.storage.local.get("protectionActive");
      if (settings.protectionActive === false) {
        statusText.textContent = "Proteksi Mati";
        statusDot.className = "dot dot-idle";
        return;
      }

      // Minta status ke background.js menggunakan URL yang sudah dibersihkan
      chrome.runtime.sendMessage(
        { action: "checkStatus", url: currentUrl },
        (response) => {
          if (chrome.runtime.lastError) return;

          if (response && response.found) {
            if (response.status === "phishing") {
              statusText.textContent = "Bahaya (Phishing)";
              statusText.style.color = "#e53e3e";
              statusDot.className = "dot dot-danger";
            } else if (response.status === "error") {
              statusText.textContent = "Gagal Memeriksa (Error)";
              statusText.style.color = "#d69e2e";
              statusDot.className = "dot dot-idle";
            } else {
              statusText.textContent = "Situs Aman";
              statusText.style.color = "#38a169";
              statusDot.className = "dot dot-safe";
            }
          } else if (response && response.status === "checking") {
            statusText.textContent = "Memeriksa...";
            statusText.style.color = "#3182ce";
            statusDot.className = "dot dot-process";
          } else {
            statusText.textContent = "Belum dianalisis";
            statusDot.className = "dot dot-idle";
          }
        },
      );
    } catch (e) {
      urlDisplay.textContent = "URL Tidak Valid";
    }
  }

  // 3. Event Listener untuk Toggle
  toggle.addEventListener("change", () => {
    const isActive = toggle.checked;
    chrome.storage.local.set({ protectionActive: isActive }, () => {
      updateProtectionUI(isActive);
      updateTabInfo();
    });
  });

  function updateProtectionUI(isActive) {
    badge.textContent = isActive ? "Aktif" : "Nonaktif";
    badge.className = `status-pill ${isActive ? "pill-active" : "pill-inactive"}`;
  }

  updateTabInfo();
});
