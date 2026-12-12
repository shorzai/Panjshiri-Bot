import axios from "axios";

export default async function punch(sock, from, body, m, args = []) {
  try {
    const name = args.join(" ").trim() ||
      m?.pushName ||
      "Friend";

    const response = await axios.get(
      "https://pro-apis.zone.id/api/reactions/punch",
      {
        params: {
          key: "freekey",
          name
        },
        headers: {
          "x-api-key": "freekey",
          Accept: "application/json"
        },
        timeout: 30000
      }
    );

    const result = response.data;

    if (!result?.success || !result?.data) {
      throw new Error("API پاسخ معتبر نداد.");
    }

    const message = result.data.message || `🥊 POW! ${name}`;
    const gifUrl = result.data.gifUrl;

    if (gifUrl) {
      await sock.sendMessage(from, {
        video: { url: gifUrl },
        gifPlayback: true,
        caption: message
      }, { quoted: m });
    } else {
      await sock.sendMessage(from, {
        text: message
      }, { quoted: m });
    }

  } catch (error) {
    console.error("PUNCH ERROR:", error.response?.data || error.message);

    await sock.sendMessage(from, {
      text: `❌ اجرای دستور پانچ ناموفق شد:\n${error.message}`
    }, { quoted: m });
  }
}
