import ytdl from "@distube/ytdl-core";
import fs from "fs";

export default async function ytdlCmd(sock, from, body, m, args) {
    try {
        const url = args[0];
        const format = args[1]?.toLowerCase() || "mp3";

        if (!url || (!url.includes("youtube.com") && !url.includes("youtu.be"))) {
            return await sock.sendMessage(from, { 
                text: "🎵 *YouTube Downloader*\n\nUsage:\n!ytdl [URL] [mp3/mp4]\n\nExample:\n!ytdl https://youtu.be/ALZHF5UqnU4 mp3" 
            }, { quoted: m });
        }

        await sock.sendMessage(from, { text: `⏳ Downloading as ${format.toUpperCase()}...` }, { quoted: m });

        const info = await ytdl.getInfo(url);
        const title = info.videoDetails.title.replace(/[\\/:*?"<>|]/g, "").substring(0, 50);
        const tempFile = `./temp_${Date.now()}.${format}`;

        const audioStream = ytdl(url, {
            filter: format === "mp3" ? "audioonly" : "audioandvideo",
            quality: "highestaudio"
        });

        const writeStream = fs.createWriteStream(tempFile);
        audioStream.pipe(writeStream);

        await new Promise((resolve, reject) => {
            writeStream.on("finish", resolve);
            writeStream.on("error", reject);
        });

        const buffer = fs.readFileSync(tempFile);
        fs.unlinkSync(tempFile);

        if (format === "mp3") {
            await sock.sendMessage(from, { audio: buffer, mimetype: "audio/mpeg", fileName: `${title}.mp3`, ptt: false }, { quoted: m });
        } else {
            await sock.sendMessage(from, { video: buffer, mimetype: "video/mp4", fileName: `${title}.mp4`, caption: `✅ ${title}` }, { quoted: m });
        }

    } catch (error) {
        console.error("YTDL ERROR:", error.message);
        await sock.sendMessage(from, { text: `❌ Download failed: ${error.message}` }, { quoted: m });
    }
}
