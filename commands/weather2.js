import axios from "axios";

export default async function weather2(sock, from, body, m, args = []) {
  try {
    const city = args.length
      ? args.join(" ").trim()
      : String(body || "").replace(/^!\s*weather2\s*/i, "").trim();

    if (!city) {
      return await sock.sendMessage(from, {
        text: "🌤️ نام شهر را بنویس:\n\n!weather2 Kabul"
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: `🌍 در حال دریافت وضعیت آب‌وهوا برای ${city}...`
    }, { quoted: m });

    const response = await axios.get(
      "https://pro-apis.zone.id/api/tools/weather",
      {
        params: {
          key: "freekey",
          city
        },
        headers: {
          "x-api-key": "freekey",
          Accept: "application/json"
        },
        timeout: 30000
      }
    );

    const data = response.data?.data;

    if (!response.data?.success || !data) {
      throw new Error("اطلاعات آب‌وهوا دریافت نشد.");
    }

    const forecast = Array.isArray(data.forecast)
      ? data.forecast.map(item =>
          `\n📅 ${item.day}\n` +
          `🌤️ وضعیت: ${item.condition}\n` +
          `🔺 بیشترین: ${item.high}\n` +
          `🔻 کمترین: ${item.low}`
        ).join("\n")
      : "پیش‌بینی موجود نیست.";

    const message =
      `╭━━━〔 🌤️ WEATHER 2 〕━━━╮\n` +
      `┃ 📍 شهر: ${data.city}\n` +
      `┃ 🌎 کشور: ${data.country}\n` +
      `┣━━━━━━━━━━━━━━━━━━\n` +
      `┃ 🌡️ دما: ${data.temperature?.celsius || "نامشخص"}\n` +
      `┃ 🌡️ فارنهایت: ${data.temperature?.fahrenheit || "نامشخص"}\n` +
      `┃ ☁️ وضعیت: ${data.condition || "نامشخص"}\n` +
      `┃ 💧 رطوبت: ${data.humidity || "نامشخص"}\n` +
      `┃ 💨 سرعت باد: ${data.windSpeed || "نامشخص"}\n` +
      `┃ ☀️ شاخص UV: ${data.uvIndex ?? "نامشخص"}\n` +
      `┃ 🌫️ کیفیت هوا: ${data.airQuality || "نامشخص"}\n` +
      `┣━━〔 📅 پیش‌بینی 〕━━\n` +
      forecast + "\n" +
      `╰━━━━━━━━━━━━━━━━━━╯\n\n` +
      `👑 RAEES SULTAN BOT`;

    await sock.sendMessage(from, {
      text: message
    }, { quoted: m });

  } catch (error) {
    console.error("WEATHER2 ERROR:", error.response?.data || error.message);

    await sock.sendMessage(from, {
      text: `❌ دریافت آب‌وهوا ناموفق شد:\n${error.response?.data?.message || error.message}`
    }, { quoted: m });
  }
}
