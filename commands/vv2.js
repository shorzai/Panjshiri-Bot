export default async function vv2(sock, from, body, m) {
  try {
    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    if (!quoted) {
      return sock.sendMessage(from, {
        text: "📌 روی عکس یا ویدیوی معمولی Reply کن و !vv2 بفرست."
      });
    }

    const msg = quoted.ephemeralMessage?.message || quoted;

    if (msg.viewOnceMessage || msg.viewOnceMessageV2 ||
        msg.viewOnceMessageV2Extension) {
      return sock.sendMessage(from, {
        text: "🔒 برای ذخیره رسانه View Once باید اجازه فرستنده وجود داشته باشد."
      });
    }

    const media = msg.imageMessage || msg.videoMessage;

    if (!media) {
      return sock.sendMessage(from, {
        text: "❌ عکس یا ویدیو پیدا نشد."
      });
    }

    await sock.sendMessage(from, {
      react: { text: "⏳", key: m.key }
    });

    const { downloadContentFromMessage } = await import("@whiskeysockets/baileys");
    const type = msg.imageMessage ? "image" : "video";
    const stream = await downloadContentFromMessage(media, type);
    const chunks = [];

    for await (const chunk of stream) chunks.push(chunk);

    const buffer = Buffer.concat(chunks);
    if (!buffer.length) throw new Error("رسانه خالی است");

    const payload = type === "image"
      ? { image: buffer, caption: "📷 VV2" }
      : { video: buffer, caption: "🎬 VV2" };

    await sock.sendMessage(from, payload, { quoted: m });
    await sock.sendMessage(from, {
      react: { text: "✅", key: m.key }
    });

  } catch (e) {
    console.error("VV2 ERROR:", e);
    await sock.sendMessage(from, {
      react: { text: "❌", key: m.key }
    });
    await sock.sendMessage(from, {
      text: "❌ خطا در دریافت رسانه: " + (e.message || "نامشخص")
    });
  }
}
