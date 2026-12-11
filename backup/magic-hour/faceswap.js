import { runMagicImage } from "../lib/magic-hour.js";

export default async function faceswap(sock, from, body, m) {
  return runMagicImage(sock, from, m, {
    images: 2,
    imageHelp: "📸 دو عکس لازم است:\n۱. روی عکس چهره موردنظر Reply کن.\n۲. عکس مقصد را با کپشن !faceswap بفرست.\n⚠️ فقط با اجازه صاحب عکس استفاده کن.",
    endpoint: "/v1/face-swap-photo",
    successText: "Face Swap انجام شد!",
    buildBody: (paths) => ({
      name: "RAEES SULTAN Face Swap",
      assets: {
        face_swap_mode: "all-faces",
        source_file_path: paths[0],
        target_file_path: paths[1]
      }
    })
  });
}
