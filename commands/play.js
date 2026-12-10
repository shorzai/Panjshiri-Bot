const SEARCH_API = "https://pro-apis.zone.id/api/search/yts";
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
    throw new Error(`جست‌وجوی آهنگ ناموفق بود: HTTP ${response.status}`);
  }

  const data = await response.json();

  if (data?.success === false) {
    throw new Error(data.message || "جست‌وجوی آهنگ ناموفق بود.");
  }

  const results =
    data?.data?.results ||
    data?.videos ||
    data?.data?.data?.results ||
    data?.data?.videos ||
    (Array.isArray(data?.data) ? data.data : []);

  if (!Array.isArray(results) || !results.length) {
    throw new Error("نتیجه‌ای پیدا نشد.");
  }

  const item = results[0];

  const videoUrl =
    item.url ||
    item.videoUrl ||
    item.video_url ||
    item.link ||
    item.video;

  if (!videoUrl) throw new Error("لینک ویدیو پیدا نشد.");

  return {
    url: videoUrl,
    title: item.title || "YouTube Audio"
  };
}

async function downloadWithTunelio(videoUrl) {
  const apiKey = process.env.TUNELIO_API_KEY;

  if (!apiKey) {
    throw new Error("TUNELIO_API_KEY در تنظیمات Render ثبت نشده است.");
  }

  const apiUrl = new URL("https://tunelio.dev/create");
  apiUrl.searchParams.set("url", videoUrl);
  apiUrl.searchParams.set("quality", "mp3");

  const response = await fetch(apiUrl, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(120000)
  });

  const raw = await response.text();

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(`پاسخ سرویس دانلود معتبر نیست: HTTP ${response.status}`);
  }

  if (!response.ok || !data.url || (data.status && data.status !== "ok")) {
    throw new Error(
      data.message ||
      data.error ||
      data.status ||
      `خطای سرویس دانلود: HTTP ${response.status}`
    );
  }

  if (data.file_size && data.file_size > MAX_SIZE) {
    throw new Error("حجم آهنگ بیشتر از ۲۵ مگابایت است.");
  }

  const fileUrl = new URL(data.url);

  if (
    fileUrl.protocol !== "https:" ||
    fileUrl.hostname !== "tunelio.dev"
  ) {
    throw new Error("آدرس دانلود برگشتی معتبر نیست.");
  }

  const fileResponse = await fetch(fileUrl, {
    signal: AbortSignal.timeout(180000)
  });

  if (!fileResponse.ok || !fileResponse.body) {
    throw new Error(`دریافت فایل آهنگ ناموفق بود: HTTP ${fileResponse.status}`);
  }

  const contentLength = Number(fileResponse.headers.get("content-length") || 0);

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
    throw new Error("فایل آهنگ خالی دریافت شد.");
  }

  return {
    audio: Buffer.concat(chunks, totalSize),
    filename: data.filename || "audio.mp3"
  };
}

export default async function play(sock, from, body, m, args) {
  try {
    const query = Array.isArray(args)
      ? args.join(" ").trim()
      : String(args || "").trim();

    if (!query) {
      return await sock.sendMessage(
        from,
        { text: "🎵 نام آهنگ یا خواننده را بنویس.\nمثال: !play Ahmad Zahir" },
        { quoted: m }
      );
    }

    await sock.sendMessage(
      from,
      { text: "🔎 در حال جست‌وجوی آهنگ..." },
      { quoted: m }
    );

    const video = await searchYoutube(query);

    await sock.sendMessage(
      from,
      { text: "⬇️ آهنگ پیدا شد؛ در حال دانلود با سرویس جدید..." },
      { quoted: m }
    );

    const result = await downloadWithTunelio(video.url);

    const safeTitle = video.title
      .replace(/[\\/:*?"<>|]/g, "")
      .slice(0, 80) || "audio";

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

    console.log("[PLAY] Tunelio download successful:", safeTitle);

  } catch (error) {
    console.error("[PLAY ERROR]:", error);

    await sock.sendMessage(
      from,
      {
        text: `❌ دانلود آهنگ انجام نشد.\n\n${String(error.message || error).slice(-1500)}`
      },
      { quoted: m }
    ).catch(() => {});
  }
}
