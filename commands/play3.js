import axios from "axios";

const API = "https://pro-apis.zone.id";

async function searchYoutube(query) {
  const response = await axios.get(`${API}/api/search/yts`, {
    params: {
      q: query,
      limit: 10,
      key: "freekey"
    },
    headers: {
      "x-api-key": "freekey",
      Accept: "application/json"
    },
    timeout: 30000
  });

  const root = response.data;

  const results =
    root?.data?.results ||
    root?.results ||
    root?.videos ||
    root?.data?.videos ||
    root?.data?.data?.results ||
    (Array.isArray(root?.data) ? root.data : []);

  if (!root?.success || !results.length) {
    throw new Error(root?.message || "نتیجه‌ای در یوتیوب پیدا نشد.");
  }

  const item = results[0];
  const url =
    item.url ||
    item.videoUrl ||
    item.video_url ||
    item.link ||
    item.video;

  if (!url) throw new Error("لینک ویدیو پیدا نشد.");

  return {
    url,
    title: item.title || "YouTube Video"
  };
}

function cleanName(name) {
  return String(name || "youtube-video")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

async function play3(sock, from, body, m, args = []) {
  try {
    const input = args.length
      ? args.join(" ").trim()
      : String(body || "").replace(/^!\s*play3\s*/i, "").trim();

    if (!input) {
      return await sock.sendMessage(from, {
        text:
          "🎬 نام آهنگ یا لینک یوتیوب را بنویس:\n\n" +
          "!play3 Ahmad Zahir\n\n" +
          "یا لینک مستقیم یوتیوب را بفرست."
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: "🔎 در حال جستجوی یوتیوب و آماده‌سازی ویدیو..."
    }, { quoted: m });

    let video;

    if (/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\//i.test(input)) {
      video = { url: input, title: "YouTube Video" };
    } else {
      video = await searchYoutube(input);
    }

    const response = await axios.get(`${API}/api/download/yt`, {
      params: {
        key: "freekey",
        url: video.url,
        type: "mp4"
      },
      headers: {
        "x-api-key": "freekey",
        Accept: "application/json"
      },
      timeout: 60000
    });

    const result = response.data?.data;

    if (!response.data?.success || !result?.downloadUrl) {
      throw new Error(
        response.data?.message ||
        result?.message ||
        "لینک دانلود ویدیو دریافت نشد."
      );
    }

    const title = result.title || video.title;

    await sock.sendMessage(from, {
      text:
        `🎬 ویدیو پیدا شد!\n` +
        `📌 عنوان: ${title}\n` +
        `🎥 کیفیت: ${result.quality || "نامشخص"}\n` +
        `📦 حجم: ${result.fileSize || "نامشخص"}\n` +
        `⏱️ مدت: ${result.duration || "نامشخص"}\n\n` +
        "⬇️ در حال دریافت و ارسال ویدیو..."
    }, { quoted: m });

    const file = await axios.get(result.downloadUrl, {
      responseType: "arraybuffer",
      timeout: 180000,
      maxContentLength: 64 * 1024 * 1024,
      maxBodyLength: 64 * 1024 * 1024
    });

    const buffer = Buffer.from(file.data);

    if (!buffer.length) {
      throw new Error("فایل ویدیو خالی دریافت شد.");
    }

    await sock.sendMessage(from, {
      video: buffer,
      mimetype: "video/mp4",
      fileName: `${cleanName(title)}.mp4`,
      caption:
        `✅ ویدیو آماده شد!\n\n` +
        `🎬 ${title}\n` +
        `📺 YouTube\n` +
        `👑 RAEES SULTAN BOT`
    }, { quoted: m });

  } catch (error) {
    console.error("PLAY3 ERROR:", error.response?.data || error.message);

    let message =
      error.response?.data?.message ||
      error.message ||
      "خطای ناشناخته";

    if (error.response?.status === 401) {
      message = "کلید API معتبر نیست.";
    } else if (error.response?.status === 429) {
      message = "سهمیه یا تعداد درخواست‌ها تمام شده است.";
    } else if (
      error.response?.status === 413 ||
      error.message?.includes("maxContentLength")
    ) {
      message = "حجم ویدیو بیشتر از حد مجاز ۶۴ مگابایت است.";
    }

    await sock.sendMessage(from, {
      text: `❌ دانلود ویدیو ناموفق شد:\n${message}`
    }, { quoted: m });
  }
}

export default play3;
