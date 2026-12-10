import axios from "axios";
import { randomUUID } from "crypto";
import { downloadContentFromMessage } from "@whiskeysockets/baileys";

const API = "https://api.magichour.ai";

async function downloadImage(message) {
  const stream = await downloadContentFromMessage(message, "image");
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

async function command(sock, from, body, m, args = []) {
  try {
    const apiKey = process.env.MAGIC_HOUR_API_KEY;

    if (!apiKey) {
      return await sock.sendMessage(from, {
        text: "❌ کلید MAGIC_HOUR_API_KEY در تنظیمات سرور موجود نیست."
      }, { quoted: m });
    }

    const quoted =
      m.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
      m.quoted?.message;

    const directImage = m.message?.imageMessage;
    const quotedImage = quoted?.imageMessage;
    const imageMessage = directImage || quotedImage;

    if (!imageMessage) {
      return await sock.sendMessage(from, {
        text: "🖼️ لطفاً روی یک عکس سیاه‌وسفید ریپلای کن و بنویس:\n!colorize"
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: "🎨 عکس دریافت شد؛ در حال آماده‌سازی برای رنگی‌سازی..."
    }, { quoted: m });

    const buffer = await downloadImage(imageMessage);

    if (!buffer.length) {
      throw new Error("دانلود عکس از واتساپ ناموفق بود.");
    }

    const mime = imageMessage.mimetype || "image/jpeg";
    const extension = {
      "image/jpeg": "jpg",
      "image/jpg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    }[mime] || "jpg";

    // دریافت آدرس آپلود از Magic Hour
    const uploadResponse = await axios.post(
      `${API}/v1/files/upload-urls`,
      {
        items: [{ type: "image", extension }]
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        timeout: 30000
      }
    );

    const uploadItem = uploadResponse.data?.items?.[0];

    if (!uploadItem?.upload_url || !uploadItem?.file_path) {
      throw new Error("آدرس آپلود از Magic Hour دریافت نشد.");
    }

    // آپلود عکس
    await axios.put(uploadItem.upload_url, buffer, {
      headers: {
        "Content-Type": mime
      },
      maxBodyLength: Infinity,
      timeout: 60000
    });

    await sock.sendMessage(from, {
      text: "⏳ عکس آپلود شد؛ هوش مصنوعی در حال رنگی‌سازی است..."
    });

    // ایجاد پروژه رنگی‌سازی
    const createResponse = await axios.post(
      `${API}/v1/photo-colorizer`,
      {
        name: "RAEES SULTAN BOT Photo Colorizer",
        assets: {
          image_file_path: uploadItem.file_path
        }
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

    const projectId = createResponse.data?.id;

    if (!projectId) {
      throw new Error("شناسه پروژه از Magic Hour دریافت نشد.");
    }

    // بررسی نتیجه پروژه
    let project = null;

    for (let i = 0; i < 36; i++) {
      await new Promise(resolve => setTimeout(resolve, 5000));

      const statusResponse = await axios.get(
        `${API}/v1/image-projects/${encodeURIComponent(projectId)}`,
        {
          headers: {
            Authorization: `Bearer ${apiKey}`
          },
          timeout: 30000
        }
      );

      project = statusResponse.data;

      if (project.status === "complete") break;

      if (project.status === "error" || project.status === "canceled") {
        throw new Error(project.error || "پردازش عکس ناموفق شد.");
      }
    }

    if (project?.status !== "complete" || !project.downloads?.[0]?.url) {
      throw new Error("زمان پردازش طولانی شد؛ پروژه هنوز آماده نیست.");
    }

    // دریافت عکس رنگی‌شده
    const result = await axios.get(project.downloads[0].url, {
      responseType: "arraybuffer",
      timeout: 60000,
      maxContentLength: 30 * 1024 * 1024
    });

    await sock.sendMessage(from, {
      image: Buffer.from(result.data),
      caption: "🌈 عکس با موفقیت رنگی شد!\n\n👑 RAEES SULTAN BOT"
    }, { quoted: m });

  } catch (error) {
    console.error("COLORIZE ERROR:", error.response?.data || error.message);

    let message = error.response?.data?.message || error.message;

    if (error.response?.status === 401) {
      message = "کلید API نامعتبر است.";
    } else if (error.response?.status === 402) {
      message = "کردیت Magic Hour کافی نیست.";
    } else if (error.response?.status === 429) {
      message = "درخواست‌ها زیاد است؛ کمی بعد دوباره امتحان کن.";
    }

    await sock.sendMessage(from, {
      text: `❌ رنگی‌سازی عکس ناموفق شد:\n${message}`
    }, { quoted: m });
  }
}

export default command;
