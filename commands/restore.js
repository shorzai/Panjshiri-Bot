const API_URL = "https://imageupscaler.tools/api/v1/upscale"
const MAX_SIZE = 50 * 1024 * 1024

export default async function restore(sock, from, body, m, args = []) {
  const react = async (emoji) => {
    try {
      await sock.sendMessage(from, {
        react: { text: emoji, key: m.key }
      })
    } catch {}
  }

  try {
    const current = m.message || {}
    const quoted =
      current.extendedTextMessage?.contextInfo?.quotedMessage ||
      current.imageMessage?.contextInfo?.quotedMessage

    const unwrap = (msg) =>
      msg?.ephemeralMessage?.message || msg

    const source = unwrap(quoted || current)

    if (
      source.viewOnceMessage ||
      source.viewOnceMessageV2 ||
      source.viewOnceMessageV2Extension
    ) {
      throw new Error("عکس View Once قابل پردازش نیست.")
    }

    const media = source.imageMessage

    if (!media) {
      return sock.sendMessage(from, {
        text: "🖼️ روی عکس قدیمی یا تار Reply کن و !restore بفرست."
      })
    }

    const apiKey = process.env.IMAGE_UPSCALER_API_KEY

    if (!apiKey) {
      throw new Error("کلید IMAGE_UPSCALER_API_KEY در Render تنظیم نشده است.")
    }

    await react("⏳")

    const { downloadContentFromMessage } =
      await import("@whiskeysockets/baileys")

    const stream = await downloadContentFromMessage(media, "image")
    const chunks = []

    for await (const chunk of stream) chunks.push(chunk)

    const buffer = Buffer.concat(chunks)

    if (!buffer.length) throw new Error("عکس دریافت نشد.")
    if (buffer.length > MAX_SIZE) {
      throw new Error("حجم عکس بیشتر از 50MB است.")
    }

    const mime = media.mimetype || "image/jpeg"

    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
      throw new Error("فقط عکس JPG، PNG و WebP پشتیبانی می‌شود.")
    }

    const ext = mime === "image/png" ? "png" :
                mime === "image/webp" ? "webp" : "jpg"

    const form = new FormData()

    form.append(
      "image",
      new Blob([buffer], { type: mime }),
      `photo.${ext}`
    )
    form.append("factor", "2")
    form.append("model", "quality")

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`
      },
      body: form,
      signal: AbortSignal.timeout(180000)
    })

    if (!response.ok) {
      let message = `API Error ${response.status}`

      try {
        const error = await response.json()
        message = error.error || error.message || message
      } catch {}

      throw new Error(message)
    }

    const result = Buffer.from(await response.arrayBuffer())

    if (!result.length) {
      throw new Error("عکس خروجی خالی است.")
    }

    const remaining = response.headers.get("x-upscale-remaining")

    await sock.sendMessage(from, {
      image: result,
      mimetype: "image/png",
      caption:
        "✨ عکس با موفقیت بهبود یافت!\n" +
        "📐 بزرگ‌نمایی: 2x\n" +
        "🤖 مدل: Quality\n" +
        (remaining !== null
          ? `🎁 سهمیه باقی‌مانده: ${remaining}`
          : "")
    }, { quoted: m })

    await react("✅")

  } catch (error) {
    console.error("RESTORE ERROR:", error)
    await react("❌")

    await sock.sendMessage(from, {
      text: `❌ ترمیم عکس ناموفق شد:\n${error.message || "خطای ناشناخته"}`
    })
  }
}
