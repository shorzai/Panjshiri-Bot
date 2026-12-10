import { runMagicImage } from "../lib/magic-hour.js";

export default async function aiimage(sock, from, body, m) {
  const prompt = String(body || "").replace(/^!\S+\s*/, "").trim();

  if (!prompt) {
    return sock.sendMessage(from, {
      text: "🎨 مثال:\n!aiimage یک منظره زیبا از افغانستان، کیفیت سینمایی"
    }, { quoted: m });
  }

  return runMagicImage(sock, from, m, {
    images: 0,
    endpoint: "/v1/ai-image-generator",
    successText: "تصویر هوش مصنوعی ساخته شد!",
    buildBody: () => ({
      name: "RAEES SULTAN AI Image",
      image_count: 1,
      model: "z-image-turbo",
      aspect_ratio: "1:1",
      resolution: "640px",
      style: {
        prompt,
        tool: "general"
      }
    })
  });
}
