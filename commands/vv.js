export default async function vv(sock, from, body, m) {
  const react = async (text) => {
    try {
      await sock.sendMessage(from, {
        react: { text, key: m.key }
      });
    } catch {}
  };

  try {
    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    if (!quoted) {
      return sock.sendMessage(from, {
        text: "📌 روی عکس یا ویدیوی معمولی Reply کن و !vv بفرست."
      });
    }

    const msg = quoted.ephemeralMessage?.message || quoted;
    const image = msg.imageMessage;
    const video = msg.videoMessage;

    if (msg.viewOnceMessage || msg.viewOnceMessageV2 ||
        msg.viewOnceMessageV2Extension) {
      return sock.sendMessage(from, {
        text: "🔒 این رسانه View Once است. برای ذخیره‌سازی، اجازه فرستنده لازم است."
      });
    }

    if (!image && !video) {
      return sock.sendMessage(from, {
        text: "❌ پیام باید عکس یا ویدیو باشد."
      });
    }

    await react("⏳");

    const { downloadContentFromMessage } = await import("@whiskeysockets/baileys");
    const media = image || video;
    const type = image ? "image" : "video";
    const stream = await downloadContentFromMessage(media, type);

    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);

    const buffer = Buffer.concat(chunks);
    if (!buffer.length) throw new Error("رسانه خالی است");

    await sock.sendMessage(from, image
      ? {
          image: buffer,
          caption: image.caption || "📷 تصویر بازیابی‌شده"
        }
      : {
          video: buffer,
          caption: video.caption || "🎬 ویدیوی بازیابی‌شده"
        }
    , { quoted: m });

    await react("✅");

  } catch (e) {
    console.error("VV ERROR:", e);
    await react("❌");
    await sock.sendMessage(from, {
      text: "❌ دریافت رسانه ناموفق شد: " + (e.message || "خطای ناشناخته")
    });
  }
}
