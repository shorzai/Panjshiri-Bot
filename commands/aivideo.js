const API_URL = "https://api.rewind.ai/v1/video/generate/";
const MODEL = "wan22-ti2v-5b";

export default async function aivideo(sock, from, body, m, args = []) {
  const react = async (emoji) => {
    try {
      await sock.sendMessage(from, {
        react: { text: emoji, key: m.key }
      });
    } catch {}
  };

  try {
    const prompt = args.join(" ").trim();

    if (!prompt) {
      return sock.sendMessage(from, {
        text:
          "🎬 برای ساخت ویدیو، دستور را همراه توضیح بنویس:\n\n" +
          "!aivideo یک موتر اسپرت در جاده‌های کوهستانی افغانستان"
      });
    }

    if (prompt.length > 1500) {
      throw new Error("توضیحات ویدیو نباید بیشتر از ۱۵۰۰ حرف باشد.");
    }

    const apiKey = process.env.REWIND_API_KEY;

    if (!apiKey) {
      throw new Error("کلید REWIND_API_KEY در Render تنظیم نشده است.");
    }

    await react("⏳");

    await sock.sendMessage(from, {
      text:
        "🎬 درخواست ساخت ویدیو ارسال شد.\n" +
        "🤖 مدل: Wan 2.2 TI2V 5B\n" +
        "⏳ لطفاً منتظر بمان..."
    }, { quoted: m });

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        prompt
      }),
      signal: AbortSignal.timeout(600000)
    });

    if (!response.ok) {
      let message = `API Error ${response.status}`;

      try {
        const error = await response.json();
        message =
          error.error?.message ||
          error.error ||
          error.message ||
          message;
      } catch {}

      throw new Error(message);
    }

    const contentType = response.headers.get("content-type") || "";
    let video;

    if (contentType.startsWith("video/")) {
      video = Buffer.from(await response.arrayBuffer());
    } else {
      const data = await response.json();

      const findUrl = (obj) => {
        if (!obj || typeof obj !== "object") return null;

        for (const key of [
          "video_url", "videoUrl", "url",
          "output_url", "output"
        ]) {
          const value = obj[key];

          if (typeof value === "string" &&
              /^https?:\/\//i.test(value)) {
            return value;
          }

          if (Array.isArray(value)) {
            const found = value.find(
              item => typeof item === "string" &&
              /^https?:\/\//i.test(item)
            );
            if (found) return found;
          }
        }

        for (const value of Object.values(obj)) {
          if (value && typeof value === "object") {
            const found = findUrl(value);
            if (found) return found;
          }
        }

        return null;
      };

      const videoUrl = findUrl(data);

      if (!videoUrl) {
        throw new Error(
          "پاسخ API لینک ویدیو نداشت: " +
          JSON.stringify(data).slice(0, 700)
        );
      }

      const videoResponse = await fetch(videoUrl, {
        signal: AbortSignal.timeout(180000)
      });

      if (!videoResponse.ok) {
        throw new Error("دریافت فایل ویدیو ناموفق شد.");
      }

      video = Buffer.from(await videoResponse.arrayBuffer());
    }

    if (!video?.length) {
      throw new Error("فایل ویدیو خالی است.");
    }

    if (video.length > 64 * 1024 * 1024) {
      throw new Error("حجم ویدیو بیشتر از 64MB است.");
    }

    await sock.sendMessage(from, {
      video,
      mimetype: "video/mp4",
      caption: "🎬 ویدیوی هوش مصنوعی آماده شد!\n✨ RAEES SULTAN BOT"
    }, { quoted: m });

    await react("✅");

  } catch (error) {
    console.error("AIVIDEO ERROR:", error);
    await react("❌");

    await sock.sendMessage(from, {
      text: `❌ ساخت ویدیو ناموفق شد:\n${error.message || "خطای ناشناخته"}`
    });
  }
}
