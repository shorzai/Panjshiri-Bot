import { runMagicImage } from "../lib/magic-hour.js";

export default async function clothes(sock, from, body, m) {
  return runMagicImage(sock, from, m, {
    images: 2,
    imageHelp: "👕 دو عکس لازم است:\n۱. عکس شخص را Reply کن.\n۲. عکس لباس را با کپشن !clothes بفرست.",
    endpoint: "/v1/ai-clothes-changer",
    successText: "تغییر لباس انجام شد!",
    buildBody: (paths) => ({
      name: "RAEES SULTAN Clothes Changer",
      assets: {
        person_file_path: paths[0],
        garment_file_path: paths[1],
        garment_type: "entire_outfit"
      }
    })
  });
}
