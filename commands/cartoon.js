const API_URL = "https://api.rewind.ai/v1/images/edits";

export default async function cartoon(sock, from, body, m) {
  const react = async (emoji) => {
    try {
      await sock.sendMessage(from, {
        react: { text: emoji, key: m.key }
      });
    } catch {}
  };

  try {
    const current = m.message || {};
    const quoted =
      current.extendedTextMessage?.contextInfo?.quotedMessage ||
      current.imageMessage?.contextInfo?.quotedMessage;

    const unwrap = (msg) =>
      msg?.ephemeralMessage?.message || msg;

    const source = unwrap(quoted || current);

    if (
      source.viewOnceMessage ||
      source.viewOnceMessageV2 ||
      source.viewOnceMessageV2Extension
    ) {
      throw new Error("عکس View Once قابل پردازش نیست.");
    }

    const media = source.imageMessage;

    if (!media) {
      return sock.sendMessage(from, {
        text: "🎨 روی یک عکس Reply کن و دستور !cartoon را بفرست."
      });
    }

    const apiKey = process.env.REWIND_API_KEY;
    if (!apiKey) {
      throw new Error("کلید REWIND_API_KEY در Render تنظیم نشده است.");
    }

    await react("⏳");

    const { downloadContentFromMessage } =
      await import("@whiskeysockets/baileys");

    const stream = await downloadContentFromMessage(media, "image");
    const chunks = [];

    for await (const chunk of stream) chunks.push(chunk);

    const buffer = Buffer.concat(chunks);

    if (!buffer.length) throw new Error("عکس دریافت نشد.");
    if (buffer.length > 20 * 1024 * 1024) {
      throw new Error("حجم عکس بیشتر از 20MB است.");
    }

    const mime = media.mimetype || "image/jpeg";
    const ext = mime.includes("png") ? "png" :
                mime.includes("webp") ? "webp" : "jpg";

    const form = new FormData();
    form.append(
      "file",
      new Blob([buffer], { type: mime }),
      `photo.${ext}`
    );
    form.append(
      "prompt",
      "Transform this exact photo into a beautiful high-quality cartoon illustration. Preserve the person's identity, facial features, pose, clothing and background. Use clean outlines, expressive details and vibrant colors."
    );
    form.append("model", "black-forest-labs/flux.2-klein-4b");
    form.append("size", "1024x1024");

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`
      },
      body: form,
      signal: AbortSignal.timeout(180000)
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
    let result;

    if (contentType.includes("application/json")) {
      const data = await response.json();
      const item = data.data?.[0] || data;

      if (item.b64_json) {
        result = Buffer.from(item.b64_json, "base64");
      } else if (item.url || item.image_url) {
        const imageResponse = await fetch(item.url || item.image_url, {
          signal: AbortSignal.timeout(120000)
        });
        if (!imageResponse.ok) {
          throw new Error("دریافت عکس خروجی ناموفق شد.");
        }
        result = Buffer.from(await imageResponse.arrayBuffer());
      } else {
        throw new Error("پاسخ API تصویر قابل شناسایی نیست.");
      }
    } else {
      result = Buffer.from(await response.arrayBuffer());
    }

    if (!result.length) throw new Error("عکس خروجی خالی است.");

    await sock.sendMessage(from, {
      image: result,
      mimetype: "image/png",
      caption: "🎨 عکس تو به کارتون تبدیل شد!\n✨ RAEES SULTAN BOT"
    }, { quoted: m });

    await react("✅");

  } catch (error) {
    console.error("CARTOON ERROR:", error);
    await react("❌");
    await sock.sendMessage(from, {
      text: `❌ تبدیل عکس ناموفق شد:\n${error.message || "خطای ناشناخته"}`
    });
  }
}
