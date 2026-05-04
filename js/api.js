import { API_BASE_URL } from "./config.js";

export async function checkPhishing(url) {
  try {
    const response = await fetch(`${API_BASE_URL}/scan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: url }),
    });

    if (!response.ok) throw new Error("Server response not ok");
    return await response.json();
  } catch (error) {
    console.error("❌ Koneksi Server Gagal:", error);
    throw error;
  }
}
