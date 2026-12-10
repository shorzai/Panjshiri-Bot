import axios from "axios";
import { randomUUID } from "crypto";

const API = "https://api.magichour.ai";

async function command(sock, from, body, m, args = []) {
  try {
    const apiKey = process.env.MAGIC_HOUR_API_KEY;

    if (!apiKey) {
      throw new Error("کلید MAGIC_HOUR_API_KEY در سرور تنظیم نشده است.");
    }

    const prompt = args.length
      ? args.join(" ").trim()
      : String(body || "").replace(/^!\s*aivideo2\s*/i, "").trim();

    if (!prompt) {
      return await sock.sendMessage(from, {
        text: "🎬 لطفاً توضیح ویدیوی مورد نظر را بنویس:\n\n!aivideo2 یک موتر اسپرت در جاده‌های کابل"
      }, { quoted: m });
    }

    if (prompt.length > 9000) {
      throw new Error("متن درخواست بیش از حد طولانی است.");
    }

    await sock.sendMessage(from, {
      text: "🎬 درخواست ساخت ویدیو ارسال شد...\n⏳ لطفاً منتظر بمان."
    }, { quoted: m });

    const create = await axios.post(
      `${API}/v1/text-to-video`,
      {
        end_seconds: 5,
        aspect_ratio: "9:16",
        model: "ltx-2.5",
        resolution: "480p",
        audio: true,
        name: "RAEES SULTAN BOT AI Video",
        style: { prompt }
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID()
        },
        timeout: 60000
      }
    );

    const projectId = create.data?.id;

    if (!projectId) {
      throw new Error("شناسه پروژه از Magic Hour دریافت نشد.");
    }

    let project = null;

    for (let i = 0; i < 90; i++) {
      await new Promise(resolve => setTimeout(resolve, 5000));

      const status = await axios.get(
        `${API}/v1/video-projects/${encodeURIComponent(projectId)}`,
        {
          headers: { Authorization: `Bearer ${apiKey}` },
          timeout: 30000
        }
      );

      project = status.data;

      if (project.status === "complete") break;

      if (project.status === "error" || project.status === "canceled") {
        throw new Error(
          project.error?.message ||
          project.error ||
          "ساخت ویدیو ناموفق شد."
        );
      }
    }

    const videoUrl = project?.downloads?.[0]?.url;

    if (project?.status !== "complete" || !videoUrl) {
      throw new Error("ساخت ویدیو هنوز تکمیل نشده است؛ بعداً دوباره بررسی کن.");
    }

    const result = await axios.get(videoUrl, {
      responseType: "arraybuffer",
      timeout: 120000,
      maxContentLength: 64 * 1024 * 1024
    });

    await sock.sendMessage(from, {
      video: Buffer.from(result.data),
      mimetype: "video/mp4",
      caption: "🎬 ویدیوی هوش مصنوعی آماده شد!\n\n👑 RAEES SULTAN BOT"
    }, { quoted: m });

  } catch (error) {
    console.error("AIVIDEO2 ERROR:", error.response?.data || error.message);

    let message =
      error.response?.data?.message ||
      error.message ||
      "خطای ناشناخته";

    if (error.response?.status === 401) {
      message = "کلید Magic Hour نامعتبر است.";
    } else if (error.response?.status === 402) {
      message = "کردیت Magic Hour کافی نیست.";
    } else if (error.response?.status === 429) {
      message = "تعداد درخواست‌ها زیاد است؛ بعداً تلاش کن.";
    }

    await sock.sendMessage(from, {
      text: `❌ ساخت ویدیو ناموفق شد:\n${message}`
    }, { quoted: m });
  }
}

export default command;
