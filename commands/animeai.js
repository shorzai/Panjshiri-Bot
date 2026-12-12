import axios from "axios";

export default async function animeai(sock, from, body, m, args = []) {
  try {
    const prompt = args.join(" ").trim();

    if (!prompt) {
      return await sock.sendMessage(from, {
        text: "🎨 لطفاً توضیحات تصویر انیمه را بنویسید.\n\nمثال:\n!animeai Anime girl warrior with silver hair"
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: "⏳ در حال ساخت تصویر انیمه... لطفاً منتظر بمانید."
    }, { quoted: m });

    const response = await axios.get(
      "https://pro-apis.zone.id/api/ai/animeai",
      {
        params: {
          key: "freekey",
          q: prompt,
          format: "image"
        },
        headers: {
          "x-api-key": "freekey",
          Accept: "application/json"
        },
        responseType: "arraybuffer",
        timeout: 120000,
        maxContentLength: 15 * 1024 * 1024
      }
    );

    const image = Buffer.from(response.data);

    if (!image.length) {
      throw new Error("تصویر خالی دریافت شد.");
    }

    await sock.sendMessage(from, {
      image,
      mimetype: "image/jpeg",
      caption: `🎨 تصویر انیمه ساخته شد!\n\n📝 توضیحات: ${prompt}`
    }, { quoted: m });

  } catch (error) {
    console.error("ANIMEAI ERROR:", error.response?.data || error.message);

    await sock.sendMessage(from, {
      text: `❌ ساخت تصویر انیمه ناموفق شد:\n${error.message}`
    }, { quoted: m });
  }
}
