const API_URL = "https://api.rewind.ai/v1/videos/generate-async"
const JOB_URL = "https://api.rewind.ai/v1/jobs/"
const MODEL = "wan22-ti2v-5b"

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))

function findValue(obj, keys) {
  if (!obj || typeof obj !== "object") return null

  for (const key of keys) {
    const value = obj[key]
    if (typeof value === "string" && value.length) return value
  }

  for (const value of Object.values(obj)) {
    if (value && typeof value === "object") {
      const found = findValue(value, keys)
      if (found) return found
    }
  }

  return null
}

export default async function aivideo(sock, from, body, m, args = []) {
  const react = async (emoji) => {
    try {
      await sock.sendMessage(from, {
        react: { text: emoji, key: m.key }
      })
    } catch {}
  }

  try {
    const prompt = args.join(" ").trim()

    if (!prompt) {
      return sock.sendMessage(from, {
        text: "🎬 توضیح ویدیو را بنویس:\n\n!aivideo یک موتر اسپرت در کوهستان‌های افغانستان"
      })
    }

    if (prompt.length > 1500) {
      throw new Error("توضیحات ویدیو بیشتر از ۱۵۰۰ حرف است.")
    }

    const apiKey = process.env.REWIND_API_KEY

    if (!apiKey) {
      throw new Error("کلید REWIND_API_KEY در Render تنظیم نشده است.")
    }

    await react("⏳")

    await sock.sendMessage(from, {
      text: "🎬 درخواست ساخت ویدیو ارسال شد.\n🤖 مدل: Wan 2.2 TI2V 5B\n⏳ لطفاً منتظر بمان..."
    }, { quoted: m })

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    }

    const response = await fetch(API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: MODEL,
        prompt,
        duration: "2s",
        aspectRatio: "9:16"
      }),
      signal: AbortSignal.timeout(120000)
    })

    const initialText = await response.text()
    let data

    try {
      data = JSON.parse(initialText)
    } catch {
      throw new Error(`پاسخ نامعتبر API: ${initialText.slice(0, 500)}`)
    }

    if (!response.ok) {
      throw new Error(
        data.error?.message ||
        data.error ||
        data.message ||
        `API Error ${response.status}`
      )
    }

    let videoUrl = findValue(data, [
      "video_url",
      "videoUrl",
      "output_url",
      "download_url"
    ])

    let jobId = findValue(data, [
      "job_id",
      "jobId",
      "task_id",
      "taskId",
      "id"
    ])

    if (!videoUrl && !jobId) {
      throw new Error(
        "شناسه ساخت ویدیو در پاسخ API پیدا نشد: " +
        JSON.stringify(data).slice(0, 600)
      )
    }

    if (!videoUrl) {
      let completed = false

      for (let i = 0; i < 90; i++) {
        await wait(5000)

        const statusResponse = await fetch(
          JOB_URL + encodeURIComponent(jobId),
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${apiKey}`
            },
            signal: AbortSignal.timeout(30000)
          }
        )

        const statusText = await statusResponse.text()
        let statusData

        try {
          statusData = JSON.parse(statusText)
        } catch {
          throw new Error("پاسخ وضعیت کار نامعتبر است.")
        }

        if (!statusResponse.ok) {
          throw new Error(
            statusData.error?.message ||
            statusData.error ||
            statusData.message ||
            `خطای بررسی وضعیت: ${statusResponse.status}`
          )
        }

        videoUrl = findValue(statusData, [
          "video_url",
          "videoUrl",
          "output_url",
          "download_url"
        ])

        const status = (
          findValue(statusData, ["status", "state"]) || ""
        ).toLowerCase()

        if (videoUrl) {
          completed = true
          break
        }

        if (["failed", "error", "cancelled", "canceled"].includes(status)) {
          throw new Error(
            findValue(statusData, ["error", "message"]) ||
            "ساخت ویدیو توسط سرور ناموفق شد."
          )
        }

        if (["completed", "succeeded", "success", "done"].includes(status)) {
          completed = true
          break
        }
      }

      if (!completed && !videoUrl) {
        throw new Error("ساخت ویدیو بیشتر از ۷ دقیقه طول کشید. بعداً وضعیت را بررسی کن.")
      }

      if (!videoUrl) {
        throw new Error("کار تکمیل شد اما لینک ویدیو در پاسخ API پیدا نشد.")
      }
    }

    const videoResponse = await fetch(videoUrl, {
      signal: AbortSignal.timeout(180000)
    })

    if (!videoResponse.ok) {
      throw new Error("دانلود ویدیوی آماده‌شده ناموفق بود.")
    }

    const video = Buffer.from(await videoResponse.arrayBuffer())

    if (!video.length) {
      throw new Error("فایل ویدیو خالی است.")
    }

    if (video.length > 64 * 1024 * 1024) {
      throw new Error("حجم ویدیو بیشتر از 64MB است.")
    }

    await sock.sendMessage(from, {
      video,
      mimetype: "video/mp4",
      caption: "🎬 ویدیوی هوش مصنوعی آماده شد!\n✨ RAEES SULTAN BOT"
    }, { quoted: m })

    await react("✅")

  } catch (error) {
    console.error("AIVIDEO ERROR:", error)
    await react("❌")

    await sock.sendMessage(from, {
      text: `❌ ساخت ویدیو ناموفق شد:\n${error.message || "خطای ناشناخته"}`
    })
  }
}
