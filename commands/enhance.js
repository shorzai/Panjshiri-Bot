const API_URL = "https://imageupscaler.tools/api/v1/upscale";
const MAX_SIZE = 50 * 1024 * 1024;

export default async function enhance(sock, from, body, m, args = []) {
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
    const media = source?.imageMessage;

    if (!media) {
      return sock.sendMessage(from, {
        text: "📸 روی یک عکس Reply کن و !enhance بفرست؛ یا دستور را همراه عکس ارسال کن."
      });
    }

    if (source.viewOnceMessage ||
        source.viewOnceMessageV2 ||
        source.viewOnceMessageV2Extension) {
      return sock.sendMessage(from, {
        text: "🔒 این رسانه View Once است."
      });
    }

    const apiKey = process.env.IMAGE_UPSCALER_API_KEY;

    if (!apiKey) {
      throw new Error("کلید IMAGE_UPSCALER_API_KEY در Render تنظیم نشده است.");
    }

    await react("⏳");

    const { downloadContentFromMessage } =
      await import("@whiskeysockets/baileys");

    const stream = await downloadContentFromMessage(media, "image");
    const chunks = [];

    for await (const chunk of stream) {
      chunks.push(chunk);
    }

    const buffer = Buffer.concat(chunks);

    if (!buffer.length) throw new Error("عکس دریافت نشد.");
    if (buffer.length > MAX_SIZE) throw new Error("حجم عکس بیشتر از 50MB است.");

    const mime = media.mimetype || "image/jpeg";

    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
      throw new Error("فقط JPG، PNG و WebP پشتیبانی می‌شوند.");
    }

    const form = new FormData();
    form.append("image", new Blob([buffer], { type: mime }), "photo.jpg");
    form.append("factor", args[0] === "4" ? "4" : "2");
    form.append("model", "quality");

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
        message = error.error || error.message || message;
      } catch {}

      throw new Error(message);
    }

    const result = Buffer.from(await response.arrayBuffer());

    if (!result.length || result.length > MAX_SIZE) {
      throw new Error("فایل خروجی معتبر نیست یا بیش از حد بزرگ است.");
    }

    const remaining = response.headers.get("x-upscale-remaining");

    await sock.sendMessage(from, {
      image: result,
      mimetype: "image/png",
      caption:
        `✨ کیفیت عکس ارتقا یافت!\n` +
        `📐 بزرگ‌نمایی: ${args[0] === "4" ? "4x" : "2x"}\n` +
        `🤖 مدل: Quality\n` +
        (remaining !== null ? `🎁 سهمیه باقی‌مانده امروز: ${remaining}` : "")
    }, { quoted: m });

    await react("✅");

  } catch (error) {
    console.error("ENHANCE ERROR:", error);

    await react("❌");

    await sock.sendMessage(from, {
      text: `❌ ارتقای عکس ناموفق شد:\n${error.message || "خطای ناشناخته"}`
    });
  }
}
