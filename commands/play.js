import ffmpegPath from "ffmpeg-static";
import { spawn } from "node:child_process";
import {
    access,
    chmod,
    mkdtemp,
    readFile,
    readdir,
    rm,
    stat
} from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const API_KEY = "freekey";
const SEARCH_API = "https://pro-apis.zone.id/api/search/yts";

const MAX_SIZE = 25 * 1024 * 1024;
const DOWNLOAD_TIMEOUT = 180000;
const YTDLP_PATH = join(tmpdir(), "raees-sultan-yt-dlp");

async function ensureYtDlp() {
    try {
        const info = await stat(YTDLP_PATH);
        if (info.size > 1000000) return YTDLP_PATH;
    } catch {}

    console.log("PLAY: Downloading yt-dlp binary...");

    const response = await fetch(
        "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux",
        { signal: AbortSignal.timeout(180000) }
    );

    if (!response.ok || !response.body) {
        throw new Error(
            `دریافت دانلودر ناموفق بود: HTTP ${response.status}`
        );
    }

    await pipeline(
        Readable.fromWeb(response.body),
        createWriteStream(YTDLP_PATH)
    );

    await chmod(YTDLP_PATH, 0o755);

    const info = await stat(YTDLP_PATH);

    if (info.size < 1000000) {
        throw new Error("فایل دانلودر معتبر نیست.");
    }

    console.log("PLAY: yt-dlp installed:", info.size);

    return YTDLP_PATH;
}

async function fetchJSON(url, timeout = 60000) {
    const response = await fetch(url, {
        headers: {
            "x-api-key": API_KEY
        },
        signal: AbortSignal.timeout(timeout)
    });

    const text = await response.text();

    let data;

    try {
        data = JSON.parse(text);
    } catch {
        throw new Error("پاسخ API معتبر نیست.");
    }

    if (!response.ok) {
        throw new Error(
            data.error || `API Error: ${response.status}`
        );
    }

    return data;
}

function isYouTubeLink(text) {
    try {
        const url = new URL(text);
        const host = url.hostname.toLowerCase();

        return (
            host === "youtube.com" ||
            host.endsWith(".youtube.com") ||
            host === "youtu.be" ||
            host.endsWith(".youtu.be")
        );
    } catch {
        return false;
    }
}

function getResults(data) {
    const candidates = [
        data?.data?.results,
        data?.data?.videos,
        data?.results,
        data?.videos,
        data?.data
    ];

    return candidates.find(Array.isArray) || [];
}

function getVideoUrl(song) {
    return (
        song?.url ||
        song?.videoUrl ||
        song?.video_url ||
        song?.link ||
        song?.video ||
        ""
    );
}

function runYtDlp(binary, args) {
    return new Promise((resolve, reject) => {
        const child = spawn(binary, args, {
            stdio: ["ignore", "pipe", "pipe"]
        });

        let stdout = "";
        let stderr = "";
        let settled = false;
        let timedOut = false;

        const timer = setTimeout(() => {
            timedOut = true;
            child.kill("SIGKILL");
        }, DOWNLOAD_TIMEOUT);

        function finish(error, result) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);

            if (error) reject(error);
            else resolve(result);
        }

        child.stdout.on("data", chunk => {
            stdout += chunk.toString();
        });

        child.stderr.on("data", chunk => {
            stderr += chunk.toString();

            if (stderr.length > 10000) {
                stderr = stderr.slice(-10000);
            }
        });

        child.on("error", error => {
            finish(error);
        });

        child.on("close", code => {
            if (timedOut) {
                finish(new Error("زمان دانلود تمام شد."));
                return;
            }

            if (code !== 0) {
                console.error("YTDLP STDERR:", stderr);

                finish(
                    new Error(
                        "دانلود از یوتیوب ناموفق بود: " +
                        (stderr.slice(-2500) ||
                            `Exit code ${code}`)
                    )
                );
                return;
            }

            finish(null, { stdout, stderr });
        });
    });
}

async function downloadMP3(videoUrl, fallbackTitle) {
    if (!ffmpegPath) {
        throw new Error("FFmpeg در سیستم پیدا نشد.");
    }

    const binary = await ensureYtDlp();
    const folder = await mkdtemp(
        join(tmpdir(), "raees-play-")
    );

    try {
        console.log("PLAY: Starting yt-dlp:", videoUrl);

        const outputTemplate = join(
            folder,
            "audio.%(ext)s"
        );

        const args = [
            "--no-playlist",
            "--no-progress",
            "--no-warnings",
            "--socket-timeout", "30",
            "--retries", "3",
            "--fragment-retries", "3",
            "--js-runtimes", "node",
            "--ffmpeg-location", ffmpegPath,
            "-f", "bestaudio/best",
            "-x",
            "--audio-format", "mp3",
            "--audio-quality", "128K",
            "-o", outputTemplate,
            "--print", "%(title)s",
            "--print", "after_move:filepath",
            videoUrl
        ];

        const result = await runYtDlp(binary, args);

        const lines = result.stdout
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean);

        let filePath = lines.length
            ? lines[lines.length - 1]
            : "";

        let title = fallbackTitle || "RAEES SULTAN MUSIC";

        if (lines.length >= 2) {
            title = lines[0] || title;
        }

        try {
            await access(filePath);
        } catch {
            const files = await readdir(folder);
            const audioFile = files.find(
                name => name.toLowerCase().endsWith(".mp3")
            );

            if (!audioFile) {
                throw new Error(
                    "فایل MP3 پس از دانلود پیدا نشد."
                );
            }

            filePath = join(folder, audioFile);
        }

        const fileInfo = await stat(filePath);

        if (!fileInfo.size) {
            throw new Error("فایل MP3 خالی است.");
        }

        if (fileInfo.size > MAX_SIZE) {
            throw new Error(
                "حجم آهنگ بیشتر از ۲۵ مگابایت است."
            );
        }

        const buffer = await readFile(filePath);

        console.log(
            "PLAY: Download complete:",
            title,
            buffer.length
        );

        return { buffer, title };

    } finally {
        await rm(folder, {
            recursive: true,
            force: true
        }).catch(() => {});
    }
}

export default async function play(
    sock,
    from,
    body,
    m,
    args
) {
    try {
        const query = Array.isArray(args)
            ? args.join(" ").trim()
            : "";

        if (!query) {
            return await sock.sendMessage(from, {
                text:
                    "🎵 *RAEES SULTAN MUSIC DOWNLOADER*\n\n" +
                    "روش استفاده:\n\n" +
                    "1️⃣ !play نام آهنگ\n" +
                    "2️⃣ !play نام خواننده\n" +
                    "3️⃣ !play لینک یوتیوب\n\n" +
                    "مثال:\n" +
                    "!play آهنگ ایرانی"
            }, { quoted: m });
        }

        await sock.sendMessage(from, {
            text:
                "🔎 *در حال جست‌وجوی آهنگ...*\n\n" +
                `🎵 عبارت: ${query}`
        }, { quoted: m });

        let videoUrl = query;
        let song = {};

        // جست‌وجوی قبلی بدون تغییر
        if (!isYouTubeLink(query)) {
            const searchURL = new URL(SEARCH_API);

            searchURL.searchParams.set("key", API_KEY);
            searchURL.searchParams.set("q", query);
            searchURL.searchParams.set("limit", "10");

            const searchData = await fetchJSON(
                searchURL.toString()
            );

            if (searchData.success === false) {
                throw new Error(
                    searchData.error ||
                    "جست‌وجوی آهنگ ناموفق بود."
                );
            }

            const results = getResults(searchData);

            if (!results.length) {
                throw new Error(
                    "هیچ آهنگی با این عبارت پیدا نشد."
                );
            }

            song = results.find(item =>
                isYouTubeLink(getVideoUrl(item))
            ) || {};

            videoUrl = getVideoUrl(song);

            if (!videoUrl) {
                throw new Error(
                    "لینک یوتیوب در نتایج پیدا نشد."
                );
            }
        }

        const songTitle =
            song.title ||
            song.name ||
            "آهنگ درخواستی";

        await sock.sendMessage(from, {
            text:
                "⬇️ *آهنگ پیدا شد!*\n\n" +
                `🎵 ${songTitle}\n\n` +
                "🎧 فرمت: MP3\n" +
                "🎚 کیفیت: 128kbps\n\n" +
                "در حال دانلود از یوتیوب، لطفاً منتظر بمانید..."
        }, { quoted: m });

        const result = await downloadMP3(
            videoUrl,
            songTitle
        );

        const safeName = result.title
            .replace(/[\\/:*?"<>|]/g, "")
            .slice(0, 100) || "Music";

        await sock.sendMessage(from, {
            audio: result.buffer,
            mimetype: "audio/mpeg",
            fileName: `${safeName}.mp3`,
            ptt: false
        }, { quoted: m });

        console.log(
            "PLAY SUCCESS:",
            result.title,
            result.buffer.length
        );

    } catch (error) {
        console.error(
            "PLAY ERROR:",
            error?.stack || error
        );

        try {
            await sock.sendMessage(from, {
                text:
                    "❌ *دانلود آهنگ ناموفق بود.*\n\n" +
                    `📌 دلیل: ${error.message}`
            }, { quoted: m });
        } catch (sendError) {
            console.error(
                "PLAY MESSAGE ERROR:",
                sendError?.message
            );
        }
    }
}
