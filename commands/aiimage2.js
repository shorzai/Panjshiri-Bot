import { runDeepAI } from "../lib/deepai.js";

export default async function aiimage2(sock, from, body, m) {
  const prompt = String(body || "").replace(/^!\S+\s*/, "").trim();

  if (!prompt) {
    return sock.sendMessage(from, {
      text: "🎨 مثال:\n!aiimage2 یک شیر در میان کوه‌های افغانستان، تصویر سینمایی"
    }, { quoted: m });
  }

  return runDeepAI(sock, from, m, {
    endpoint: "text2img",
    prompt,
    successText: "تصویر جدید با DeepAI ساخته شد!"
  });
}
