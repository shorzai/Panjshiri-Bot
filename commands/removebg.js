const API_URL = "https://api.cutoutlabs.com/v1.0/removebg";

export default async function removebg(sock, from, body, m) {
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
        text: "📸 روی یک عکس Reply کن و !removebg بفرست."
      });
    }

    const apiKey = process.env.CUTOUTLABS_API_KEY;
    if (!apiKey) {
      throw new Error("کلید CUTOUTLABS_API_KEY در Render تنظیم نشده است.");
    }

    await react("⏳");

    const { downloadContentFromMessage } =
      await import("@whiskeysockets/baileys");

    const stream = await downloadContentFromMessage(media, "image");
    const chunks = [];

    for await (const chunk of stream) chunks.push(chunk);

    const buffer = Buffer.concat(chunks);
    if (!buffer.length) throw new Error("عکس دریافت نشد.");
    if (buffer.length > 50 * 1024 * 1024) {
      throw new Error("حجم عکس بیشتر از 50MB است.");
    }

    const mime = media.mimetype || "image/jpeg";
    const ext = mime.includes("png") ? "png" :
                mime.includes("webp") ? "webp" : "jpg";

    const form = new FormData();
    form.append(
      "image_file",
      new Blob([buffer], { type: mime }),
      `photo.${ext}`
    );
    form.append("size", "auto");
    form.append("format", "png");

    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "X-Api-Key": apiKey },
      body: form,
      signal: AbortSignal.timeout(180000)
    });

    if (!response.ok) {
      let message = `API Error ${response.status}`;
      try {
        const data = await response.json();
        message = data.errors?.[0]?.title ||
                  data.error || data.message || message;
      } catch {}
      throw new Error(message);
    }

    const result = Buffer.from(await response.arrayBuffer());
    if (!result.length) throw new Error("فایل خروجی خالی است.");

    const remaining =
      response.headers.get("x-quota-remaining") ||
      response.headers.get("ratelimit-remaining");

    await sock.sendMessage(from, {
      image: result,
      mimetype: "image/png",
      caption:
        "✅ پس‌زمینه عکس حذف شد!\n" +
        "🖼️ فرمت: PNG شفاف\n" +
        (remaining !== null ? `🎁 سهمیه باقی‌مانده: ${remaining}` : "")
    }, { quoted: m });

    await react("✅");

  } catch (error) {
    console.error("REMOVEBG ERROR:", error);
    await react("❌");
    await sock.sendMessage(from, {
      text: `❌ حذف پس‌زمینه ناموفق شد:\n${error.message}`
    });
  }
}
