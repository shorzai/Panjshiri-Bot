import { getDeepAIImage, runDeepAI } from "../lib/deepai.js";

export default async function aicolorize2(sock, from, body, m) {
  return runDeepAI(sock, from, m, {
    endpoint: "colorizer",
    imageRequired: true,
    image: getDeepAIImage(m),
    successText: "عکس سیاه‌وسفید رنگی شد!"
  });
}
