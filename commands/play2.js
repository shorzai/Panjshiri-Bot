import axios from "axios";

const API = "https://raees-downloader.onrender.com";
const MAX_SIZE = 64 * 1024 * 1024;

function cleanName(name) {
  return String(name || "youtube-audio")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

async function play2(sock, from, body, m, args = []) {
  try {
    const API_KEY = process.env.DOWNLOADER_API_KEY;

    if (!API_KEY) {
      throw new Error("کلید DOWNLOADER_API_KEY در تنظیمات Render ربات ثبت نشده است.");
    }

    const input = args.length
      ? args.join(" ").trim()
      : String(body || "").replace(/^!\s*play2\s*/i, "").trim();

    if (!input) {
      return await sock.sendMessage(from, {
        text: "🎵 نام آهنگ یا لینک یوتیوب را بنویس:\n\n!play2 Ahmad Zahir"
      }, { quoted: m });
    }

    const headers = {
      "x-api-key": API_KEY,
      Accept: "application/json"
    };

    await sock.sendMessage(from, {
      text: "🔎 در حال جستجوی آهنگ در یوتیوب..."
    }, { quoted: m });

    let video;

    if (/^(https?:\/\/)?(www\.)?(m\.)?(music\.)?(youtube\.com|youtu\.be)\//i.test(input)) {
      video = {
        url: input.startsWith("http") ? input : "https://" + input,
        title: "YouTube Audio"
      };
    } else {
      const search = await axios.get(`${API}/api/search`, {
        params: { q: input },
        headers,
        timeout: 150000
      });

      if (!search.data?.success || !search.data?.data?.url) {
        throw new Error(search.data?.error || "آهنگی پیدا نشد.");
      }

      video = search.data.data;
    }

    await sock.sendMessage(from, {
      text: `🎶 آهنگ پیدا شد!\n📌 ${video.title || "YouTube Audio"}\n\n⬇️ در حال دانلود MP3...`
    }, { quoted: m });

    const response = await axios.get(`${API}/api/download`, {
      params: {
        url: video.url,
        format: "mp3"
      },
      headers,
      responseType: "arraybuffer",
      timeout: 8 * 60 * 1000,
      maxContentLength: MAX_SIZE,
      maxBodyLength: MAX_SIZE
    });

    const audio = Buffer.from(response.data);

    if (!audio.length) {
      throw new Error("فایل صوتی خالی دریافت شد.");
    }

    if (audio.length > MAX_SIZE) {
      throw new Error("حجم آهنگ بیشتر از ۶۴ مگابایت است.");
    }

    const title = cleanName(video.title);

    await sock.sendMessage(from, {
      audio,
      mimetype: "audio/mpeg",
      fileName: `${title}.mp3`,
      ptt: false
    }, { quoted: m });

    await sock.sendMessage(from, {
      text: `✅ آهنگ با موفقیت دانلود شد!\n🎵 ${video.title || title}\n👑 RAEES SULTAN BOT`
    }, { quoted: m });

  } catch (error) {
    let responseData = error.response?.data;

    if (Buffer.isBuffer(responseData)) {
      try {
        responseData = JSON.parse(responseData.toString("utf8"));
      } catch {
        responseData = responseData.toString("utf8");
      }
    }

    console.error("PLAY2 ERROR:", responseData || error.message);

    let message = responseData?.error || error.message;

    if (error.response?.status === 401) {
      message = "کلید اتصال دانلودر معتبر نیست.";
    } else if (error.response?.status === 429) {
      message = "سرور دانلودر مشغول است؛ بعداً دوباره امتحان کن.";
    } else if (
      error.response?.status === 413 ||
      error.message?.includes("maxContentLength") ||
      error.message?.includes("maxBodyLength")
    ) {
      message = "حجم آهنگ بیشتر از حد مجاز ۶۴ مگابایت است.";
    } else if (error.code === "ECONNABORTED") {
      message = "زمان دانلود تمام شد؛ دوباره تلاش کن.";
    }

    await sock.sendMessage(from, {
      text: `❌ دانلود آهنگ ناموفق شد:\n${message}`
    }, { quoted: m });
  }
}

export default play2;
