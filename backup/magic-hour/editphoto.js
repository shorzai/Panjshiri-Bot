import { runMagicImage } from "../lib/magic-hour.js";

export default async function editphoto(sock, from, body, m) {
  const prompt = String(body || "").replace(/^!\S+\s*/, "").trim();

  if (!prompt) {
    return sock.sendMessage(from, {
      text: "🖼️ روی عکس Reply کن:\n!editphoto عینک آفتابی اضافه کن"
    }, { quoted: m });
  }

  return runMagicImage(sock, from, m, {
    images: 1,
    imageHelp: "📸 روی عکس Reply کن و دستور و توضیح تغییر را بفرست.",
    endpoint: "/v1/ai-image-editor",
    successText: "ویرایش عکس انجام شد!",
    buildBody: (paths) => ({
      name: "RAEES SULTAN Photo Editor",
      image_count: 1,
      model: "flux-2-klein",
      aspect_ratio: "1:1",
      resolution: "640px",
      style: { prompt },
      assets: { image_file_paths: [paths[0]] }
    })
  });
}
