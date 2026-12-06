import ytdl from "@distube/ytdl-core";

export const config = {
    api: {
        responseLimit: false,
        bodyParser: false,
    },
};

export default async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET");

    const { url } = req.query;

    if (!url || !ytdl.validateURL(url)) {
        return res.status(400).json({
            success: false,
            error: "Invalid YouTube URL. Example: /api/ytdl?url=https://youtu.be/VIDEO_ID"
        });
    }

    try {
        const info = await ytdl.getInfo(url);
        const title = info.videoDetails.title.replace(/[\\/:*?"<>|]/g, "").substring(0, 50);

        res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(title)}.mp3"`);
        res.setHeader("Content-Type", "audio/mpeg");

        // Stream directly from YouTube to the user
        ytdl(url, {
            filter: "audioonly",
            quality: "highestaudio",
            highWaterMark: 1 << 25
        }).pipe(res);

    } catch (error) {
        console.error("YTDL API ERROR:", error.message);
        res.status(500).json({
            success: false,
            error: "Download failed. YouTube might be blocking this server."
        });
    }
}
