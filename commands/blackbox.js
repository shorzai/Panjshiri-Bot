import axios from "axios";

export default async function blackbox(sock, from, body, m, args = []) {
  try {
    const query = args.join(" ").trim();

    if (!query) {
      return await sock.sendMessage(from, {
        text: "🤖 BLACKBOX AI\n\nلطفاً سؤال خود را بنویسید.\n\nمثال:\n!blackbox Write a Node.js WhatsApp bot"
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: "🤖 Blackbox AI در حال فکر کردن است..."
    }, { quoted: m });

    const response = await axios.get(
      "https://pro-apis.zone.id/api/ai/blackbox",
      {
        params: {
          key: "freekey",
          q: query
        },
        headers: {
          "x-api-key": "freekey",
          Accept: "application/json"
        },
        timeout: 120000
      }
    );

    const result = response.data;

    if (!result?.success || !result?.data?.response) {
      throw new Error("پاسخ معتبر از API دریافت نشد.");
    }

    const answer = String(result.data.response);

    const maxLength = 60000;

    for (let i = 0; i < answer.length; i += maxLength) {
      await sock.sendMessage(from, {
        text: i === 0
          ? `🤖 BLACKBOX AI\n\n${answer.slice(i, i + maxLength)}`
          : answer.slice(i, i + maxLength)
      }, { quoted: m });
    }

  } catch (error) {
    console.error("BLACKBOX ERROR:", error.response?.data || error.message);

    await sock.sendMessage(from, {
      text: `❌ خطا در اجرای Blackbox AI:\n${error.message}`
    }, { quoted: m });
  }
}
