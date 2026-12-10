const SEARCH_API = "https://pro-apis.zone.id/api/search/yts";
const SEARCH_KEY = "freekey";
const MAX_SIZE = 25 * 1024 * 1024;

async function react(sock, m, emoji) {
  try {
    if (m?.key) {
      await sock.sendMessage(m.key.remoteJid, {
        react: { text: emoji, key: m.key }
      });
    }
  } catch {}
}

function isYoutube(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" &&
      /(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(u.hostname);
  } catch {
    return false;
  }
}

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
    throw new Error(`جست‌وجو ناموفق بود: HTTP ${response.status}`);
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
    throw new Error("ویدیویی پیدا نشد.");
  }

  const item = results[0];
  const videoUrl =
    item.url || item.videoUrl || item.video_url ||
    item.link || item.video;

  if (!videoUrl || !isYoutube(videoUrl)) {
    throw new Error("لینک معتبر یوتیوب پیدا نشد.");
  }

  return {
    url: videoUrl,
    title: item.title || "YouTube Video"
  };
}

async function downloadVideo(videoUrl) {
  const apiKey = process.env.TUNELIO_API_KEY;

  if (!apiKey) {
    throw new Error("کلید TUNELIO_API_KEY در Render ثبت نشده است.");
  }

  const apiUrl = new URL("https://tunelio.dev/create");
  apiUrl.searchParams.set("url", videoUrl);
  apiUrl.searchParams.set("quality", "480p");

  const response = await fetch(apiUrl, {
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
      data.message || data.error || data.status ||
      `خطای سرویس دانلود: HTTP ${response.status}`
    );
  }

  if (data.file_size && data.file_size > MAX_SIZE) {
    throw new Error("حجم ویدیو بیشتر از ۲۵ مگابایت است.");
  }

  const fileUrl = new URL(data.url);

  if (fileUrl.protocol !== "https:" || fileUrl.hostname !== "tunelio.dev") {
    throw new Error("آدرس دانلود برگشتی معتبر نیست.");
  }

  const fileResponse = await fetch(fileUrl, {
    signal: AbortSignal.timeout(180000)
  });

  if (!fileResponse.ok || !fileResponse.body) {
    throw new Error(`دریافت ویدیو ناموفق بود: HTTP ${fileResponse.status}`);
  }

  const contentLength = Number(
    fileResponse.headers.get("content-length") || 0
  );

  if (contentLength > MAX_SIZE) {
    throw new Error("حجم ویدیو بیشتر از ۲۵ مگابایت است.");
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
        throw new Error("حجم ویدیو بیشتر از ۲۵ مگابایت است.");
      }

      chunks.push(Buffer.from(value));
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }

  if (!totalSize) {
    throw new Error("فایل ویدیو خالی دریافت شد.");
  }

  return Buffer.concat(chunks, totalSize);
}

export default async function video(sock, from, body, m, args) {
  const query = Array.isArray(args)
    ? args.join(" ").trim()
    : String(args || "").trim();

  if (!query) {
    return sock.sendMessage(
      from,
      {
        text: "🎬 نام ویدیو یا لینک یوتیوب را بنویس.\nمثال:\n!video Ahmad Zahir\n!video https://youtu.be/VIDEO_ID"
      },
      { quoted: m }
    );
  }

  await react(sock, m, "⏳");

  try {
    let videoInfo;

    if (/^https?:\/\//i.test(query)) {
      if (!isYoutube(query)) {
        throw new Error("فعلاً فقط لینک یوتیوب پشتیبانی می‌شود.");
      }
      videoInfo = { url: query, title: "YouTube Video" };
    } else {
      videoInfo = await searchYoutube(query);
    }

    const buffer = await downloadVideo(videoInfo.url);

    await sock.sendMessage(
      from,
      {
        video: buffer,
        mimetype: "video/mp4",
        fileName: "video.mp4",
        caption: `🎬 ${videoInfo.title}\n\n📥 RAEES SULTAN BOT`
      },
      { quoted: m }
    );

    await react(sock, m, "✅");
  } catch (error) {
    console.error("VIDEO DOWNLOAD ERROR:", error);
    await react(sock, m, "❌");

    await sock.sendMessage(
      from,
      { text: `❌ دانلود ویدیو انجام نشد.\n${error.message}` },
      { quoted: m }
    );
  }
}
