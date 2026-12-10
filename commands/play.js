import fs from "fs";
import os from "os";
import path from "path";
import { spawn } from "child_process";
import { promisify } from "util";
import { pipeline } from "stream/promises";
import ffmpegPath from "ffmpeg-static";

const SEARCH_API = "https://pro-apis.zone.id/api/search/yts";
const API_KEY = "freekey";
const MAX_SIZE = 25 * 1024 * 1024;

const run = (command, args, options = {}) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...options,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", d => stdout += d.toString());
    child.stderr.on("data", d => stderr += d.toString());

    child.on("error", reject);
    child.on("close", code => {
      if (code === 0) resolve(stdout.trim());
      else {
        console.error("[YTDLP DIAGNOSTICS]:", stderr.slice(-12000));
        reject(new Error(stderr.slice(-5000) || `Process exited: ${code}`));
      }
    });
  });

async function getYtDlp() {
  const binary = path.join(os.tmpdir(), "raees-yt-dlp-nightly");

  if (fs.existsSync(binary)) return binary;

  const response = await fetch(
    "https://github.com/yt-dlp/yt-dlp-nightly-builds/releases/latest/download/yt-dlp_linux"
  );

  if (!response.ok) {
    throw new Error("دانلود yt-dlp ناموفق بود.");
  }

  await pipeline(response.body, fs.createWriteStream(binary));
  fs.chmodSync(binary, 0o755);

  return binary;
}

async function searchYoutube(query) {
  const url = new URL(SEARCH_API);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "10");
  url.searchParams.set("key", API_KEY);

  const response = await fetch(url.toString(), { headers: { "x-api-key": API_KEY } });
  if (!response.ok) throw new Error(`جست‌وجوی یوتیوب ناموفق بود (HTTP ${response.status})`);

  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("پاسخ جست‌وجوی یوتیوب معتبر نیست."); }
  if (!response.ok) throw new Error(data?.error || `Search HTTP ${response.status}`);
  if (data?.success === false) throw new Error(data?.message || "جست‌وجوی آهنگ ناموفق بود.");

  const results =
    data?.data?.results ||
    data?.videos ||
    data?.data?.data?.results ||
    data?.data?.videos ||
    (Array.isArray(data?.data) ? data.data : null) ||
    [];

  if (!Array.isArray(results) || !results.length) {
    throw new Error("نتیجه‌ای پیدا نشد.");
  }

  const item = results[0];

  const videoUrl =
    item.url ||
    item.videoUrl ||
    item.video_url ||
    item.link ||
    item.video;

  if (!videoUrl) throw new Error("لینک ویدیو پیدا نشد.");

  return {
    url: videoUrl,
    title: item.title || "YouTube Audio"
  };
}

export default async function play(sock, from, body, m, args) {
  let workDir;

  try {
    const query = Array.isArray(args)
      ? args.join(" ").trim()
      : String(args || "").trim();

    if (!query) {
      return await sock.sendMessage(
        from,
        { text: "🎵 نام آهنگ یا خواننده را بنویس.\nمثال: !play Ahmad Zahir" },
        { quoted: m }
      );
    }

    await sock.sendMessage(
      from,
      { text: "🔎 در حال جست‌وجوی آهنگ..." },
      { quoted: m }
    );

    const video = await searchYoutube(query);

    const cookies = process.env.YOUTUBE_COOKIES;

    if (!cookies || !cookies.includes("#")) {
      throw new Error("کوکی YouTube در تنظیمات Render موجود نیست یا قالب آن درست نیست.");
    }

    workDir = fs.mkdtempSync(path.join(os.tmpdir(), "raees-play-"));

    const cookiesFile = path.join(workDir, "cookies.txt");
    fs.writeFileSync(cookiesFile, cookies.trim() + "\n", {
      mode: 0o600
    });

    const outputTemplate = path.join(workDir, "audio.%(ext)s");
    const binary = await getYtDlp();

    await sock.sendMessage(
      from,
      { text: "⬇️ آهنگ پیدا شد؛ در حال دانلود..." },
      { quoted: m }
    );

    const ytVersion = await run(binary, ["--version"], { timeout: 15000 });
    console.log("[PLAY] yt-dlp version:", ytVersion);

    const output = await run(binary, [
      "--no-playlist",
      "--verbose",
    "--sleep-requests", "1",
    "--sleep-interval", "5",
    "--max-sleep-interval", "10",
    "--retry-sleep", "linear=2::2",
    "--retries", "2",
      "--js-runtimes", "node",
      "--remote-components", "ejs:github",
      "--cookies", cookiesFile,
      "--ffmpeg-location", ffmpegPath,
      "-f", "bestaudio/best",
      "-x",
      "--audio-format", "mp3",
      "--audio-quality", "128K",
      "--max-filesize", "25M",
      "-o", outputTemplate,
      "--print", "after_move:filepath",
      video.url
    ], { timeout: 180000 });

    let audioFile = output.split("\n").map(x => x.trim()).filter(Boolean).pop();

    if (!audioFile || !fs.existsSync(audioFile)) {
      const files = fs.readdirSync(workDir)
        .filter(name => name.endsWith(".mp3"));

      if (!files.length) throw new Error("فایل آهنگ ساخته نشد.");

      audioFile = path.join(workDir, files[0]);
    }

    const stat = fs.statSync(audioFile);

    if (stat.size > MAX_SIZE) {
      throw new Error("حجم آهنگ بیشتر از ۲۵ مگابایت است.");
    }

    const audio = fs.readFileSync(audioFile);

    await sock.sendMessage(
      from,
      {
        audio,
        mimetype: "audio/mpeg",
        fileName: `${video.title.replace(/[\\/:*?"<>|]/g, "").slice(0, 80)}.mp3`,
        ptt: false
      },
      { quoted: m }
    );

  } catch (error) {
    console.error("PLAY ERROR:", error.message);

    await sock.sendMessage(
      from,
      {
        text: `❌ دانلود آهنگ انجام نشد.\n\n${error.message.slice(0, 700)}`
      },
      { quoted: m }
    ).catch(() => {});

  } finally {
    if (workDir && fs.existsSync(workDir)) {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }
}
