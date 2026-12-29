import { getDeepAIImage, runDeepAI } from "../lib/deepai.js";

export default async function aiedit2(sock, from, body, m) {
  const prompt = String(body || "").replace(/^!\S+\s*/, "").trim();

  if (!prompt) {
    return sock.sendMessage(from, {
      text: "🖼️ روی عکس Reply کن:\n!aiedit2 پس‌زمینه را به یک باغ زیبا تبدیل کن"
    }, { quoted: m });
  }

  return runDeepAI(sock, from, m, {
    endpoint: "image-editor",
    imageRequired: true,
    image: getDeepAIImage(m),
    prompt,
    successText: "ویرایش عکس با DeepAI انجام شد!"
  });
}
