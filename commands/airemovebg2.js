import { getDeepAIImage, runDeepAI } from "../lib/deepai.js";

export default async function airemovebg2(sock, from, body, m) {
  return runDeepAI(sock, from, m, {
    endpoint: "background-remover",
    imageRequired: true,
    image: getDeepAIImage(m),
    successText: "پس‌زمینه عکس حذف شد!"
  });
}
