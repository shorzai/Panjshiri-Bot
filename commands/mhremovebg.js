import { runMagicImage } from "../lib/magic-hour.js";

export default async function mhremovebg(sock, from, body, m) {
  return runMagicImage(sock, from, m, {
    images: 1,
    imageHelp: "📸 روی عکس Reply کن و بنویس:\n!mhremovebg",
    endpoint: "/v1/image-background-remover",
    successText: "پس‌زمینه عکس حذف شد!",
    buildBody: (paths) => ({
      name: "RAEES SULTAN Background Remover",
      assets: { image_file_path: paths[0] }
    })
  });
}
