import axios from "axios";
import { downloadContentFromMessage } from "@whiskeysockets/baileys";

const API = "https://api.magichour.ai";

function unwrap(msg) {
  return msg?.ephemeralMessage?.message ||
         msg?.viewOnceMessage?.message ||
         msg?.viewOnceMessageV2?.message ||
         msg;
}

function getImageMessages(m) {
  const msg = unwrap(m?.message || {});
  const context =
    msg?.extendedTextMessage?.contextInfo ||
    msg?.imageMessage?.contextInfo ||
    msg?.videoMessage?.contextInfo;

  const quoted = unwrap(context?.quotedMessage);
  const currentImage = msg?.imageMessage;
  const quotedImage = quoted?.imageMessage;

  const images = [];
  if (quotedImage) images.push(quotedImage);
  if (currentImage) images.push(currentImage);

  return images;
}

async function uploadImage(image, apiKey) {
  const stream = await downloadContentFromMessage(image, "image");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);

  const buffer = Buffer.concat(chunks);
  if (!buffer.length) throw new Error("دریافت عکس ناموفق بود.");
  if (buffer.length > 20 * 1024 * 1024) {
    throw new Error("حجم عکس نباید بیشتر از ۲۰ مگابایت باشد.");
  }

  const mime = image.mimetype || "image/jpeg";
  const ext = mime.includes("png") ? "png" :
              mime.includes("webp") ? "webp" :
              mime.includes("heic") ? "heic" : "jpg";

  const response = await axios.post(
    `${API}/v1/files/upload-urls`,
    { items: [{ type: "image", extension: ext }] },
    { headers: { Authorization: `Bearer ${apiKey}` }, timeout: 30000 }
  );

  const item = response.data?.items?.[0];
  if (!item?.upload_url || !item?.file_path) {
    throw new Error("Magic Hour آدرس آپلود معتبر برنگرداند.");
  }

  await axios.put(item.upload_url, buffer, {
    headers: { "Content-Length": buffer.length },
    timeout: 120000,
    maxBodyLength: Infinity
  });

  return item.file_path;
}

export async function runMagicImage(sock, from, m, options) {
  const apiKey = process.env.MAGIC_HOUR_API_KEY;

  const react = async (emoji) => {
    try {
      await sock.sendMessage(from, {
        react: { text: emoji, key: m.key }
      });
    } catch {}
  };

  try {
    if (!apiKey) {
      throw new Error("کلید MAGIC_HOUR_API_KEY در Render تنظیم نشده است.");
    }

    const images = getImageMessages(m);
    const needed = options.images || 0;

    if (images.length < needed) {
      throw new Error(options.imageHelp ||
        "لطفاً عکس مورد نیاز را ارسال یا روی آن Reply کن.");
    }

    await react("⏳");
    await sock.sendMessage(from, {
      text: "⏳ درخواست به Magic Hour فرستاده شد؛ لطفاً منتظر بمان..."
    }, { quoted: m });

    const paths = [];
    for (let i = 0; i < needed; i++) {
      paths.push(await uploadImage(images[i], apiKey));
    }

    const body = options.buildBody(paths);

    const estimateParams = {
      tool: options.endpoint.replace('/v1/', '')
    };

    for (const key of ['model', 'resolution', 'image_count']) {
      if (body[key] !== undefined) estimateParams[key] = body[key];
    }

    const estimate = await axios.get(API + '/v1/estimate/image', {
      params: estimateParams,
      headers: { Authorization: 'Bearer ' + apiKey },
      timeout: 30000
    });

    const estimatedCredits = estimate.data?.estimated_credits;
    if (!Number.isFinite(estimatedCredits)) {
      throw new Error('هزینه کردیت از Magic Hour دریافت نشد؛ عملیات متوقف شد.');
    }

    await sock.sendMessage(from, {
      text: '💳 هزینه تخمینی: ' + estimatedCredits + ' کردیت\n⏳ در حال ساخت...'
    }, { quoted: m });

    const created = await axios.post(
      `${API}${options.endpoint}`,
      body,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        timeout: 60000
      }
    );

    const id = created.data?.id;
    if (!id) throw new Error("شناسه پروژه از API دریافت نشد.");

    let project;
    for (let i = 0; i < 60; i++) {
      await new Promise(resolve => setTimeout(resolve, 3000));

      const result = await axios.get(
        `${API}/v1/image-projects/${encodeURIComponent(id)}`,
        {
          headers: { Authorization: `Bearer ${apiKey}` },
          timeout: 30000
        }
      );

      project = result.data;

      if (project.status === "complete") break;
      if (project.status === "error" || project.status === "canceled") {
        throw new Error(project.error?.message || "ساخت تصویر ناموفق شد.");
      }
    }

    if (project?.status !== "complete") {
      throw new Error("زمان پردازش طولانی شد؛ بعداً وضعیت پروژه را بررسی کن.");
    }

    const url = project.downloads?.[0]?.url;
    if (!url) throw new Error("لینک تصویر خروجی پیدا نشد.");

    const output = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 60000
    });

    const caption =
      `✅ ${options.successText || "تصویر آماده شد!"}\n` +
      `💳 کردیت مصرف‌شده: ${project.credits_charged ?? created.data.credits_charged ?? "نامشخص"}`;

    if (options.outputType === "gif") {
      await sock.sendMessage(from, {
        document: Buffer.from(output.data),
        mimetype: "image/gif",
        fileName: "raees-sultan.gif",
        caption
      }, { quoted: m });
    } else {
      await sock.sendMessage(from, {
        image: Buffer.from(output.data),
        mimetype: "image/png",
        caption
      }, { quoted: m });
    }

    await react("✅");
  } catch (error) {
    console.error("MAGIC HOUR IMAGE ERROR:", error.response?.data || error);
    await react("❌");
    await sock.sendMessage(from, {
      text: `❌ عملیات انجام نشد:\n${error.response?.data?.message || error.message || "خطای نامشخص"}`
    }, { quoted: m });
  }
}
