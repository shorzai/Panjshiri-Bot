import { runMagicImage } from "../lib/magic-hour.js";

export default async function mhmeme(sock, from, body, m) {
  const topic = String(body || "").replace(/^!\S+\s*/, "").trim();

  if (!topic) {
    return sock.sendMessage(from, {
      text: "😂 مثال:\n!mhmeme وقتی اینترنت قطع می‌شود"
    }, { quoted: m });
  }

  return runMagicImage(sock, from, m, {
    images: 0,
    endpoint: "/v1/ai-meme-generator",
    successText: "میم ساخته شد!",
    buildBody: () => ({
      name: "RAEES SULTAN Meme",
      style: {
        topic,
        template: "Drake Hotline Bling",
        searchWeb: false
      }
    })
  });
}
