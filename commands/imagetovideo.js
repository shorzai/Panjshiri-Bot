import axios from "axios";
import { randomUUID } from "crypto";
import { downloadContentFromMessage } from "@whiskeysockets/baileys";

const API = "https://api.magichour.ai";

function unwrap(msg) {
  return msg?.ephemeralMessage?.message ||
    msg?.viewOnceMessage?.message ||
    msg?.viewOnceMessageV2?.message ||
    msg;
}

function findImage(m) {
  const msg = unwrap(m?.message || {});
  if (msg?.imageMessage) return msg.imageMessage;

  const context =
    msg?.extendedTextMessage?.contextInfo ||
    msg?.imageMessage?.contextInfo;

  const quoted = unwrap(context?.quotedMessage);
  return quoted?.imageMessage || null;
}

async function uploadImage(image, apiKey) {
  const stream = await downloadContentFromMessage(image, "image");
  const chunks = [];

  for await (const chunk of stream) chunks.push(chunk);

  const buffer = Buffer.concat(chunks);
  if (!buffer.length) throw new Error("دریافت عکس ناموفق بود.");
  if (buffer.length > 20 * 1024 * 1024) {
    throw new Error("حجم عکس بیشتر از ۲۰ مگابایت است.");
  }

  const mime = image.mimetype || "image/jpeg";
  const ext = mime.includes("png") ? "png" :
    mime.includes("webp") ? "webp" :
    mime.includes("heic") ? "heic" : "jpg";

  const response = await axios.post(
    `${API}/v1/files/upload-urls`,
    { items: [{ type: "image", extension: ext }] },
    {
      headers: { Authorization: `Bearer ${apiKey}` },
      timeout: 30000
    }
  );

  const item = response.data?.items?.[0];
  if (!item?.upload_url || !item?.file_path) {
    throw new Error("آدرس آپلود عکس دریافت نشد.");
  }

  await axios.put(item.upload_url, buffer, {
    headers: { "Content-Length": buffer.length },
    timeout: 120000,
    maxBodyLength: Infinity
  });

  return item.file_path;
}

async function imagetovideo(sock, from, body, m, args = []) {
  try {
    const apiKey = process.env.MAGIC_HOUR_API_KEY;
    if (!apiKey) {
      throw new Error("کلید MAGIC_HOUR_API_KEY در سرور تنظیم نشده است.");
    }

    const prompt = args.length
      ? args.join(" ").trim()
      : String(body || "").replace(/^!\s*imagetovideo\s*/i, "").trim();

    if (prompt.length > 3000) {
      throw new Error("توضیح حرکت بیش از حد طولانی است.");
    }

    const image = findImage(m);
    if (!image) {
      return await sock.sendMessage(from, {
        text: "📸 اول عکس را ارسال کن، سپس روی همان عکس Reply کن و بنویس:\n\n!imagetovideo شخص به‌آرامی حرکت کند و دوربین سینمایی زوم کند"
      }, { quoted: m });
    }

    await sock.sendMessage(from, {
      text: "🎬 عکس دریافت شد؛ در حال آماده‌سازی ویدیو...\n⏳ لطفاً منتظر بمان."
    }, { quoted: m });

    const imagePath = await uploadImage(image, apiKey);

    const create = await axios.post(
      `${API}/v1/image-to-video`,
      {
        assets: { image_file_path: imagePath },
        end_seconds: 5,
        audio: false,
        model: "ltx-2.5",
        resolution: "480p",
        name: "RAEES SULTAN BOT Image To Video",
        style: {
          prompt: prompt || "Animate the image naturally with smooth cinematic camera movement. Preserve the original subject and appearance."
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

    const projectId = create.data?.id;
    if (!projectId) {
      throw new Error("شناسه پروژه از Magic Hour دریافت نشد.");
    }

    const credits = create.data?.credits_charged;
    await sock.sendMessage(from, {
      text: `🎥 پروژه ساخته شد و در حال پردازش است.\n💳 کردیت اعلام‌شده: ${credits ?? "در پاسخ API موجود نیست"}\n⏳ لطفاً منتظر تکمیل ویدیو بمان.`
    }, { quoted: m });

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
      throw new Error("پردازش هنوز تکمیل نشده است؛ بعداً وضعیت پروژه را بررسی کن.");
    }

    const result = await axios.get(videoUrl, {
      responseType: "arraybuffer",
      timeout: 120000,
      maxContentLength: 64 * 1024 * 1024
    });

    await sock.sendMessage(from, {
      video: Buffer.from(result.data),
      mimetype: "video/mp4",
      caption:
        "✅ ویدیوی متحرک آماده شد!\n" +
        `💳 کردیت مصرف‌شده: ${project.credits_charged ?? credits ?? "نامشخص"}\n\n` +
        "👑 RAEES SULTAN BOT"
    }, { quoted: m });

  } catch (error) {
    console.error("IMAGETOVIDEO ERROR:", error.response?.data || error.message);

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

export default imagetovideo;
