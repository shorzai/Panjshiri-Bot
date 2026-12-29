import axios from "axios";
import FormData from "form-data";
import { downloadContentFromMessage } from "@whiskeysockets/baileys";

const API = "https://api.deepai.org/api/";

function unwrap(msg) {
  return msg?.ephemeralMessage?.message ||
    msg?.viewOnceMessage?.message ||
    msg?.viewOnceMessageV2?.message ||
    msg?.viewOnceMessageV2Extension?.message ||
    msg;
}

export function getDeepAIImage(m) {
  const msg = unwrap(m?.message || {});
  if (msg?.imageMessage) return msg.imageMessage;

  const context =
    msg?.extendedTextMessage?.contextInfo ||
    msg?.imageMessage?.contextInfo;

  const quoted = unwrap(context?.quotedMessage);
  return quoted?.imageMessage || null;
}

async function downloadImage(media) {
  const stream = await downloadContentFromMessage(media, "image");
  const chunks = [];

  for await (const chunk of stream) chunks.push(chunk);

  const buffer = Buffer.concat(chunks);

  if (!buffer.length) throw new Error("دریافت عکس ناموفق بود.");
  if (buffer.length > 20 * 1024 * 1024) {
    throw new Error("حجم عکس بیشتر از ۲۰ مگابایت است.");
  }

  const mime = media.mimetype || "image/jpeg";
  const ext = mime.includes("png") ? "png" :
    mime.includes("webp") ? "webp" : "jpg";

  return { buffer, mime, ext };
}

export async function runDeepAI(sock, from, m, {
  endpoint,
  imageRequired = false,
  prompt = "",
  image = null,
  successText
}) {
  const react = async (emoji) => {
    try {
      await sock.sendMessage(from, {
        react: { text: emoji, key: m.key }
      });
    } catch {}
  };

  try {
    const key = process.env.DEEPAI_API_KEY;
    if (!key) {
      throw new Error("کلید DEEPAI_API_KEY در Environment Variables رندر تنظیم نشده است.");
    }

    if (imageRequired && !image) {
      return await sock.sendMessage(from, {
        text: "📸 لطفاً روی عکس Reply کن و دستور را دوباره بفرست."
      }, { quoted: m });
    }

    if (imageRequired && !prompt && endpoint === "image-editor") {
      return await sock.sendMessage(from, {
        text: "🖼️ روی عکس Reply کن و توضیح تغییر را بنویس."
      }, { quoted: m });
    }

    await react("⏳");

    const form = new FormData();

    if (imageRequired) {
      const file = await downloadImage(image);
      form.append("image", file.buffer, {
        filename: `raees-photo.${file.ext}`,
        contentType: file.mime
      });
    }

    if (prompt) form.append("text", prompt);

    const response = await axios.post(
      `${API}${endpoint}`,
      form,
      {
        headers: {
          ...form.getHeaders(),
          "api-key": key
        },
        timeout: 240000,
        maxBodyLength: 25 * 1024 * 1024,
        maxContentLength: 25 * 1024 * 1024
      }
    );

    const outputUrl = response.data?.output_url;
    if (!outputUrl) {
      throw new Error(
        response.data?.err ||
        response.data?.status ||
        "آدرس عکس خروجی از DeepAI دریافت نشد."
      );
    }

    const result = await axios.get(outputUrl, {
      responseType: "arraybuffer",
      timeout: 120000,
      maxContentLength: 25 * 1024 * 1024
    });

    const buffer = Buffer.from(result.data);
    if (!buffer.length) throw new Error("عکس خروجی خالی است.");

    await sock.sendMessage(from, {
      image: buffer,
      mimetype: "image/jpeg",
      caption: `✨ ${successText}\n\nRAEES SULTAN BOT`
    }, { quoted: m });

    await react("✅");

  } catch (error) {
    console.error("DEEPAI ERROR:", error.response?.data || error.message);
    await react("❌");

    let message = error.response?.data?.err ||
      error.response?.data?.status ||
      error.message;

    if (error.response?.status === 401) {
      message = "کلید API نامعتبر است یا سهمیه استفاده تمام شده است.";
    } else if (error.response?.status === 403) {
      message = "اکانت DeepAI دسترسی API ندارد؛ اشتراک Pro را بررسی کن.";
    } else if (error.response?.status === 402) {
      message = "اعتبار حساب DeepAI کافی نیست.";
    }

    await sock.sendMessage(from, {
      text: `❌ عملیات DeepAI ناموفق شد:\n${String(message).slice(0, 700)}`
    }, { quoted: m });
  }
}
