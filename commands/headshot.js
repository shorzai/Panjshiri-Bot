import { runMagicImage } from "../lib/magic-hour.js";

export default async function headshot(sock, from, body, m) {
  const prompt = String(body || "").replace(/^!\S+\s*/, "").trim();

  return runMagicImage(sock, from, m, {
    images: 1,
    imageHelp: "📸 روی عکس چهره Reply کن و بنویس:\n!headshot",
    endpoint: "/v1/ai-headshot-generator",
    successText: "عکس حرفه‌ای Headshot آماده شد!",
    buildBody: (paths) => ({
      name: "RAEES SULTAN Headshot",
      assets: { image_file_path: paths[0] },
      style: {
        prompt: prompt || "Professional studio headshot with soft lighting and a neutral background"
      }
    })
  });
}
