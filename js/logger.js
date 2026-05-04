export function logAnalysisResult(url, result, prob, e2eLatency) {
  const probPercent = (prob * 100).toFixed(2);

  console.group("COMPLETED:");
  console.log(`🌐 URL: ${url}`);
  // console.log(`🏗️ Subdomain: ${result.subdomain}`);
  // console.log(`🎯 Domain: ${result.domain}`);
  console.log(`📊 P Score: ${prob} (${probPercent}%)`);

  const layerTable = [
    {
      Layer: "1. Blacklist",
      Status: result.layer === "blacklist" ? "🚩 DETECTED" : "✅ PASSED",
    },
    {
      Layer: "2. Whitelist",
      Status: result.layer === "whitelist" ? "✅ MATCHED" : "✅ PASSED",
    },
    {
      Layer: "3. Machine Learning",
      Status:
        result.layer === "ml"
          ? result.status === "phishing"
            ? "🚩 DETECTED"
            : "✅ SAFE"
          : "⏭️ SKIPPED",
    },
  ];
  console.table(layerTable);

  // Tabel Detail Fitur ML
  if (result.features) {
    console.log("🧪 Detail Ekstraksi Fitur:");
    console.table(result.features);
  }

  console.log(`⏱️ Server Latency: ${result.latency}`);

  if (e2eLatency) {
    console.log(`🚀 Total Latency: ${e2eLatency.toFixed(2)}ms`);
  }
  console.groupEnd();
}
