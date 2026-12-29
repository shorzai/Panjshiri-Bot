import { getDeepAIImage, runDeepAI } from "../lib/deepai.js";

export default async function aiupscale2(sock, from, body, m) {
  return runDeepAI(sock, from, m, {
    endpoint: "torch-srgan",
    imageRequired: true,
    image: getDeepAIImage(m),
    successText: "کیفیت عکس افزایش یافت!"
  });
}
