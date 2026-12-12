import axios from "axios";

export default async function mathai(sock, from, body, m, args = []) {
  try {
    const query = args.length
      ? args.join(" ").trim()
      : String(body || "").replace(/^!\s*mathai\s*/i, "").trim();

    if (!query) {
      return sock.sendMessage(from, {
        text: "🧮 لطفاً مسئله ریاضی را بنویس:\n\n!mathai 2x^2 + 5x - 3 = 0"
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: "🧮 در حال حل مسئله ریاضی...\n⏳ لطفاً منتظر بمان."
    }, { quoted: m });

    const response = await axios.get(
      "https://pro-apis.zone.id/api/ai/mathai",
      {
        params: {
          key: "freekey",
          q: query
        },
        headers: {
          "x-api-key": "freekey",
          Accept: "application/json"
        },
        timeout: 90000
      }
    );

    const data = response.data?.data;

    if (!response.data?.success || !data?.response) {
      throw new Error("پاسخ معتبر از سرویس دریافت نشد.");
    }

    await sock.sendMessage(from, {
      text:
        `🧮 AI MATH SOLVER\n\n` +
        `❓ مسئله:\n${query}\n\n` +
        `📚 حل و تشریح:\n\n${data.response}\n\n` +
        `👑 RAEES SULTAN BOT`
    }, { quoted: m });

  } catch (error) {
    console.error("MATHAI ERROR:", error.response?.data || error.message);

    await sock.sendMessage(from, {
      text: `❌ حل مسئله ناموفق شد:\n${error.response?.data?.message || error.message}`
    }, { quoted: m });
  }
}
