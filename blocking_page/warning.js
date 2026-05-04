const urlParams = new URLSearchParams(window.location.search);
const reason = urlParams.get("reason");
const blockedUrl = urlParams.get("url");

document.getElementById("blocked-url").textContent =
  blockedUrl || "URL tidak tersedia";

const reasonMap = {
  blacklist: "Situs ini terdaftar dalam database phishing internasional",
  whitelist: "Situs ini tidak ada dalam daftar situs terpercaya",
  ml: "Sistem AI mendeteksi pola mencurigakan pada URL ini",
};

document.getElementById("reason-text").textContent =
  reasonMap[reason] || "Terdeteksi sebagai situs berbahaya";

function goBack() {
  if (window.history.length > 1) {
    window.history.back();
  } else {
    // Jika tidak ada riwayat (buka di tab baru), arahkan ke halaman kosong aman
    window.location.href = "about:blank";
  }
}

// Pastikan tombol kembali berfungsi
const backBtn = document.getElementById("back-btn");
if (backBtn) backBtn.onclick = goBack;

document.getElementById("proceed-btn").onclick = function () {
  if (
    confirm(
      "Peringatan!\n\nMelanjutkan dapat membahayakan data Anda. Apakah Anda yakin?",
    )
  ) {
    // Kirim pesan ke background
    chrome.runtime.sendMessage({ action: "allowOnce" }, (response) => {
      if (response && response.success) {
        // Redirect ke URL asli di tab yang sama
        window.location.href = blockedUrl;
      }
    });
  }
};
