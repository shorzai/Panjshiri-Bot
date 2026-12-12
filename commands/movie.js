import axios from "axios";

const API = "https://pro-apis.zone.id";

export default async function movie(sock, from, body, m, args = []) {
  try {
    const query = args.length
      ? args.join(" ").trim()
      : String(body || "").replace(/^!\s*movie\s*/i, "").trim();

    if (!query) {
      return sock.sendMessage(from, {
        text: "🎬 نام فیلم را بنویس:\n\n!movie Pathaan"
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: "🔎 در حال جستجوی فیلم..."
    }, { quoted: m });

    const response = await axios.get(`${API}/api/download/movie`, {
      params: {
        key: "freekey",
        q: query,
        index: 1
      },
      headers: {
        "x-api-key": "freekey",
        Accept: "application/json"
      },
      timeout: 60000
    });

    const data = response.data?.data;

    if (!response.data?.success || !data) {
      throw new Error(response.data?.message || "فیلم پیدا نشد.");
    }

    const message =
      `🎬 نتیجه جستجوی فیلم\n\n` +
      `📌 عنوان: ${data.title || "نامشخص"}\n` +
      `📦 حجم: ${data.size || "نامشخص"}\n` +
      `🎞️ نام فایل: ${data.fileName || "نامشخص"}\n` +
      `🔢 شماره نتیجه: ${data.index || 1}\n\n` +
      `🔗 لینک ارائه‌شده توسط API:\n${data.downloadUrl || "موجود نیست"}\n\n` +
      `👑 RAEES SULTAN BOT`;

    if (data.imageUrl) {
      await sock.sendMessage(from, {
        image: { url: data.imageUrl },
        caption: message
      }, { quoted: m });
    } else {
      await sock.sendMessage(from, {
        text: message
      }, { quoted: m });
    }

  } catch (error) {
    console.error("MOVIE ERROR:", error.response?.data || error.message);

    await sock.sendMessage(from, {
      text: `❌ جستجوی فیلم ناموفق شد:\n${error.response?.data?.message || error.message}`
    }, { quoted: m });
  }
}
