import { runMagicImage } from "../lib/magic-hour.js";

export default async function gif(sock, from, body, m) {
  const prompt = String(body || "").replace(/^!\S+\s*/, "").trim();

  if (!prompt) {
    return sock.sendMessage(from, {
      text: "🎞️ مثال:\n!gif یک گربه بامزه که می‌رقصد"
    }, { quoted: m });
  }

  return runMagicImage(sock, from, m, {
    images: 0,
    endpoint: "/v1/ai-gif-generator",
    outputType: "gif",
    successText: "GIF آماده شد!",
    buildBody: () => ({
      name: "RAEES SULTAN GIF",
      style: { prompt },
      output_format: "gif"
    })
  });
}
