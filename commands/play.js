const SEARCH_API = "https://pro-apis.zone.id/api/search/yts";
const DOWNLOAD_API = "https://api-abztech.apps.mistral.run/download/ytmp3";
const SEARCH_KEY = "freekey";
const MAX_SIZE = 25 * 1024 * 1024;

async function searchYoutube(query) {
  const url = new URL(SEARCH_API);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "10");
  url.searchParams.set("key", SEARCH_KEY);

  const response = await fetch(url, {
    headers: { "x-api-key": SEARCH_KEY },
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) {
    throw new Error(`جست‌وجوی یوتیوب ناموفق بود: HTTP ${response.status}`);
  }

  const data = await response.json();

  if (data?.success === false) {
    throw new Error(data.message || "جست‌وجو ناموفق بود.");
  }

  const results =
    data?.data?.results ||
    data?.videos ||
    data?.data?.data?.results ||
    data?.data?.videos ||
    (Array.isArray(data?.data) ? data.data : []);

  if (!Array.isArray(results) || !results.length) {
    throw new Error("هیچ آهنگی پیدا نشد.");
  }

  const item = results[0];

  const videoUrl =
    item.url ||
    item.videoUrl ||
    item.video_url ||
    item.link ||
    item.video;

  if (!videoUrl) {
    throw new Error("لینک ویدیوی یوتیوب پیدا نشد.");
  }

  return {
    url: videoUrl,
    title: item.title || "YouTube Audio"
  };
}

async function downloadWithABZTECH(videoUrl) {
  const apiUrl = new URL(DOWNLOAD_API);
  apiUrl.searchParams.set("url", videoUrl);

  const response = await fetch(apiUrl, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(120000)
  });

  const raw = await response.text();

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(`پاسخ API معتبر نیست: HTTP ${response.status}`);
  }

  if (!response.ok || data.status !== true) {
    throw new Error(
      data.message || data.error || `خطای ABZTECH: HTTP ${response.status}`
    );
  }

  const downloadUrl =
    data.downloadUrl ||
    data.download?.downloadUrl ||
    data.url;

  if (!downloadUrl) {
    throw new Error("لینک دانلود MP3 در پاسخ API وجود ندارد.");
  }

  const fileUrl = new URL(downloadUrl);

  if (fileUrl.protocol !== "https:") {
    throw new Error("لینک دانلود معتبر نیست.");
  }

  const fileResponse = await fetch(fileUrl, {
    signal: AbortSignal.timeout(180000)
  });

  if (!fileResponse.ok || !fileResponse.body) {
    throw new Error(`دانلود فایل ناموفق بود: HTTP ${fileResponse.status}`);
  }

  const contentLength = Number(
    fileResponse.headers.get("content-length") || 0
  );

  if (contentLength > MAX_SIZE) {
    throw new Error("حجم آهنگ بیشتر از ۲۵ مگابایت است.");
  }

  const reader = fileResponse.body.getReader();
  const chunks = [];
  let totalSize = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalSize += value.length;

      if (totalSize > MAX_SIZE) {
        await reader.cancel();
        throw new Error("حجم آهنگ بیشتر از ۲۵ مگابایت است.");
      }

      chunks.push(Buffer.from(value));
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }

  if (!totalSize) {
    throw new Error("فایل MP3 خالی دریافت شد.");
  }

  return {
    audio: Buffer.concat(chunks, totalSize),
    title: data.title || data.download?.title || "YouTube Audio",
    thumbnail: data.thumbnail || data.download?.thumbnail,
    duration: data.duration || data.download?.duration || "نامشخص"
  };
}

export default async function play(sock, from, body, m, args = []) {
  try {
    const query = Array.isArray(args)
      ? args.join(" ").trim()
      : String(args || "").trim();

    if (!query) {
      return await sock.sendMessage(
        from,
        {
          text: "🎵 نام آهنگ یا خواننده را بنویس.\nمثال: !play Ahmad Zahir"
        },
        { quoted: m }
      );
    }

    await sock.sendMessage(
      from,
      { text: "🔎 در حال جست‌وجوی آهنگ در یوتیوب..." },
      { quoted: m }
    );

    const video = await searchYoutube(query);

    await sock.sendMessage(
      from,
      {
        text:
          `🎶 آهنگ پیدا شد!\n\n` +
          `📌 ${video.title}\n\n` +
          `⚡ در حال دریافت MP3 با ABZTECH...`
      },
      { quoted: m }
    );

    const result = await downloadWithABZTECH(video.url);

    const safeTitle = result.title
      .replace(/[\\/:*?"<>|]/g, "")
      .slice(0, 90) || "audio";

    if (result.thumbnail) {
      await sock.sendMessage(
        from,
        {
          image: { url: result.thumbnail },
          caption:
            `🎵 *${result.title}*\n` +
            `⏱️ مدت: ${result.duration}\n` +
            `📥 کیفیت: MP3`
        },
        { quoted: m }
      ).catch(error => {
        console.log("[PLAY] Thumbnail skipped:", error.message);
      });
    }

    await sock.sendMessage(
      from,
      {
        audio: result.audio,
        mimetype: "audio/mpeg",
        fileName: `${safeTitle}.mp3`,
        ptt: false
      },
      { quoted: m }
    );

    console.log("[PLAY] ABZTECH download successful:", safeTitle);

  } catch (error) {
    console.error("[PLAY ERROR]:", error);

    await sock.sendMessage(
      from,
      {
        text:
          `❌ دانلود آهنگ ناموفق شد:\n\n` +
          `${String(error.message || error).slice(0, 1200)}`
      },
      { quoted: m }
    ).catch(() => {});
  }
}
