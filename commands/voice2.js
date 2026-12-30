import axios from "axios";
import fs from "fs";
import path from "path";
import googleTTS from "google-tts-api";
import { downloadContentFromMessage } from "@whiskeysockets/baileys";

const DATA_DIR = "./data";
const DATA_FILE = path.join(DATA_DIR, "voice2.json");

function loadConfig() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      const data = { bots: {} };
      fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
      return data;
    }
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return { bots: {}, ...data };
  } catch {
    return { bots: {} };
  }
}

function saveConfig(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getBotId(sock) {
  return (sock?.user?.id || "default").split(":")[0];
}

function getAudioMessage(m) {
  let message = m?.message;
  while (message) {
    if (message.audioMessage) return message.audioMessage;

    message =
      message.ephemeralMessage?.message ||
      message.viewOnceMessage?.message ||
      message.viewOnceMessageV2?.message ||
      message.documentWithCaptionMessage?.message;

    if (!message) break;
  }
  return null;
}

export function hasVoice2Audio(m) {
  return Boolean(getAudioMessage(m));
}

function isEnabled(sock, from) {
  const config = loadConfig();
  const bot = config.bots[getBotId(sock)];
  if (!bot) return false;

  return from.endsWith("@g.us")
    ? bot.groups?.[from] === true
    : bot.private === true;
}

async function isAdmin(sock, from, m) {
  try {
    if (!from.endsWith("@g.us")) return true;

    const metadata = await sock.groupMetadata(from);
    const sender = m?.key?.participant || m?.participant || "";
    const normalize = jid => jid?.split(":")[0]?.split("@")[0];

    const participant = metadata.participants?.find(
      p => normalize(p.id) === normalize(sender)
    );

    return participant?.admin === "admin" ||
      participant?.admin === "superadmin";
  } catch {
    return false;
  }
}

async function transcribeAudio(audioMessage) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is missing.");

  const stream = await downloadContentFromMessage(audioMessage, "audio");
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  const audioBuffer = Buffer.concat(chunks);
  if (!audioBuffer.length) throw new Error("Empty audio message.");

  const form = new FormData();
  form.append(
    "file",
    new Blob([audioBuffer], { type: "audio/ogg" }),
    "voice.ogg"
  );
  form.append("model", "openai/whisper-1");

  const response = await axios.post(
    "https://openrouter.ai/api/v1/audio/transcriptions",
    form,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
      timeout: 120000
    }
  );

  return response.data?.text?.trim() || "";
}

async function askAI(query) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is missing.");

  const response = await axios.post(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      model: "openrouter/free",
      messages: [
        {
          role: "system",
          content:
            "You are Panjshiri AI, created by Shirzai Panjshiri. " +
            "You are a natural, friendly voice assistant inside WhatsApp. " +
            "Answer in the user's language, especially Dari/Persian when they use it. " +
            "Be conversational, clear and concise. " +
            "If asked who you are, say you are Panjshiri AI, created by Shirzai Panjshiri."
        },
        { role: "user", content: query }
      ],
      temperature: 0.7,
      max_tokens: 600
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://panjshiri-bot-1.onrender.com",
        "X-Title": "Panjshiri Voice2"
      },
      timeout: 60000
    }
  );

  return response.data?.choices?.[0]?.message?.content?.trim() || "";
}

function getTTSLanguage(text) {
  if (/[\u0600-\u06FF]/.test(text)) return "fa";
  return "en";
}

async function generateVoice(text) {
  const lang = getTTSLanguage(text);
  const words = text.replace(/[*_`#]/g, "").split(/\s+/);
  const chunks = [];
  let current = "";

  for (const word of words) {
    if ((current + " " + word).trim().length > 180) {
      if (current.trim()) chunks.push(current.trim());
      current = word;
    } else {
      current += " " + word;
    }
  }

  if (current.trim()) chunks.push(current.trim());

  const buffers = [];

  for (const chunk of chunks) {
    const base64 = await googleTTS.getAudioBase64(chunk, {
      lang,
      slow: false,
      host: "https://translate.google.com"
    });
    buffers.push(Buffer.from(base64, "base64"));
  }

  return Buffer.concat(buffers);
}

export default async function voice2(sock, from, body, m, args) {
  try {
    const action = args?.[0]?.toLowerCase();

    if (["on", "off", "status"].includes(action) && args.length === 1) {
      if (!(await isAdmin(sock, from, m))) {
        return sock.sendMessage(
          from,
          { text: "❌ فقط ادمین گروه می‌تواند تنظیمات VOICE2 را تغییر دهد." },
          { quoted: m }
        );
      }

      const config = loadConfig();
      const botId = getBotId(sock);

      if (!config.bots[botId]) {
        config.bots[botId] = { private: false, groups: {} };
      }

      const bot = config.bots[botId];
      const group = from.endsWith("@g.us");

      if (action === "status") {
        const enabled = group
          ? bot.groups?.[from] === true
          : bot.private === true;

        return sock.sendMessage(
          from,
          { text: enabled ? "🟢 VOICE2 روشن است." : "🔴 VOICE2 خاموش است." },
          { quoted: m }
        );
      }

      if (group) bot.groups[from] = action === "on";
      else bot.private = action === "on";

      saveConfig(config);

      return sock.sendMessage(
        from,
        {
          text: action === "on"
            ? "🎙️ *VOICE2 فعال شد!*\nاز حالا به پیام‌های متنی و صوتی با صدا پاسخ می‌دهم."
            : "🔴 *VOICE2 خاموش شد.*"
        },
        { quoted: m }
      );
    }

    if (!args?.length) {
      return sock.sendMessage(
        from,
        {
          text:
            "🎙️ *PANJSHIRI VOICE2*\n\n" +
            "!voice2 on — فعال‌سازی\n" +
            "!voice2 off — غیرفعال‌سازی\n" +
            "!voice2 status — وضعیت"
        },
        { quoted: m }
      );
    }
  } catch (error) {
    console.error("VOICE2 COMMAND ERROR:", error);
    return sock.sendMessage(from, { text: "❌ خطا در تنظیمات VOICE2." }, { quoted: m });
  }
}

export async function handleVoice2(sock, from, body, m) {
  if (m?.key?.fromMe || !isEnabled(sock, from)) return false;

  const text = (body || "").trim();
  if (text.startsWith("!") || text.startsWith("/") || text.startsWith(".")) {
    return false;
  }

  const audioMessage = getAudioMessage(m);
  if (!audioMessage && !text) return false;
  if (text.length > 4000) return false;

  try {
    try {
      await sock.sendMessage(from, {
        react: { text: "🎧", key: m.key }
      });
    } catch {}

    let query = text;

    if (audioMessage) {
      query = await transcribeAudio(audioMessage);
    }

    if (!query) {
      await sock.sendMessage(
        from,
        { text: "متأسفم، صدای شما را درست تشخیص ندادم." },
        { quoted: m }
      );
      return true;
    }

    const answer = await askAI(query);
    if (!answer) throw new Error("No AI response.");

    const audioBuffer = await generateVoice(answer);

    await sock.sendMessage(
      from,
      {
        audio: audioBuffer,
        mimetype: "audio/mp4",
        ptt: true
      },
      { quoted: m }
    );

    return true;
  } catch (error) {
    console.error(
      "VOICE2 AUTO ERROR:",
      error.response?.data || error.message
    );

    await sock.sendMessage(
      from,
      { text: "❌ در ساخت پاسخ صوتی مشکلی پیش آمد. لطفاً دوباره تلاش کن." },
      { quoted: m }
    );

    return true;
  }
}
