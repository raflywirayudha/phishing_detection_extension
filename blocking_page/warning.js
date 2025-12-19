// Mendapatkan parameter alasan dari URL
const urlParams = new URLSearchParams(window.location.search);
const reason = urlParams.get("reason");
const blockedUrl = urlParams.get("url");

if (reason === "blacklist") {
  document.getElementById("reason").innerText =
    "Penyebab: Situs ini terdaftar dalam database Blacklist Google.";
} else if (reason === "ml") {
  document.getElementById("reason").innerText =
    "Penyebab: Analisis AI mendeteksi pola phishing pada URL ini.";
}

document.getElementById("proceed-link").onclick = () => {
  if (confirm("Apakah Anda yakin? Data Anda bisa dicuri.")) {
    window.location.href = blockedUrl;
  }
};
