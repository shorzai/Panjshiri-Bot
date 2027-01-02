import axios from "axios";

const SEARCH_API = "https://pro-apis.zone.id/api/search/yts";
const API_KEY = "freekey";
const DOWNLOAD_API = "https://api-abztech.apps.mistral.run/download/ytdl";

async function video2(sock, from, body, m, args = []) {
  try {
    const input = body.replace(/^!\s*video2(?:\s+|$)/i, "").trim();

    if (!input) {
      return await sock.sendMessage(from, {
        text: "❌ نام ویدیو یا لینک یوتیوب را وارد کن.\n\nمثال:\n!video2 Atif Aslam Tajdar e Haram"
      }, { quoted: m });
    }

    let youtubeUrl = input;
    let title = "YouTube Video";

    const isLink = /^https?:\/\//i.test(input);

    if (!isLink) {
      await sock.sendMessage(from, {
        text: "🔎 در حال جستجوی ویدیو در یوتیوب..."
      }, { quoted: m });

      const search = await axios.get(SEARCH_API, {
        params: {
          q: input,
          limit: 10,
          key: API_KEY
        },
        headers: {
          "x-api-key": API_KEY
        },
        timeout: 60000
      });

      const results =
        search.data?.data?.results ||
        search.data?.results ||
        search.data?.data?.videos ||
        search.data?.videos ||
        [];

      if (!search.data?.success || !results.length) {
        throw new Error("ویدیویی با این نام پیدا نشد.");
      }

      const video = results.find(item => {
        const url = item.url || item.videoUrl ||
          item.video_url || item.link || item.video;

        return typeof url === "string" &&
          /(?:youtube\.com|youtu\.be)/i.test(url);
      });

      if (!video) {
        throw new Error("لینک معتبر ویدیو در نتایج پیدا نشد.");
      }

      youtubeUrl = video.url ||
        video.videoUrl ||
        video.video_url ||
        video.link ||
        video.video;

      title = video.title || video.name || title;

      await sock.sendMessage(from, {
        text: `🎬 ویدیو پیدا شد!\n📌 ${title}\n\n⬇️ در حال آماده‌سازی دانلود...`
      }, { quoted: m });

    } else {
      let parsed;

      try {
        parsed = new URL(input);
      } catch {
        throw new Error("لینک واردشده معتبر نیست.");
      }

      if (!["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtu.be"].includes(parsed.hostname)) {
        throw new Error("فقط لینک یوتیوب قابل قبول است.");
      }

      await sock.sendMessage(from, {
        text: "⬇️ در حال دریافت اطلاعات ویدیو..."
      }, { quoted: m });
    }

    const response = await axios.get(DOWNLOAD_API, {
      params: { url: youtubeUrl },
      timeout: 60000
    });

    const data = response.data;

    if (!data?.status) {
      throw new Error(data?.message || "API نتوانست ویدیو را پیدا کند.");
    }

    const downloadUrl =
      data.downloadUrl ||
      data.url ||
      data.video?.[0]?.url;

    if (!downloadUrl || !/^https:\/\//i.test(downloadUrl)) {
      throw new Error("لینک مستقیم دانلود دریافت نشد.");
    }

    title = data.title || title;

    await sock.sendMessage(from, {
      text: `✅ ویدیو آماده شد!\n\n📌 عنوان: ${title}\n🎞 کیفیت: ${data.quality || "نامشخص"}\n⏱ مدت: ${data.duration || "نامشخص"}\n\n📤 در حال ارسال به واتساپ...`
    }, { quoted: m });

    await sock.sendMessage(from, {
      video: { url: downloadUrl },
      mimetype: "video/mp4",
      fileName: `${title.replace(/[\\/:*?"<>|]/g, "_")}.mp4`,
      caption: `🎬 ${title}\n\n📥 RAEES SULTAN BOT`
    }, { quoted: m });

  } catch (error) {
    console.error("[VIDEO2 ERROR]", error.response?.data || error);

    await sock.sendMessage(from, {
      text: `❌ دانلود ویدیو ناموفق شد:\n${error.response?.data?.message || error.message || "خطای نامشخص"}`
    }, { quoted: m });
  }
}

export default video2;
