const SEARCH_API = "https://api-abztech.apps.mistral.run/search/tiktok";
const DOWNLOAD_API = "https://api-abztech.apps.mistral.run/download/ttdnl";

export default async function tik(sock, from, body, m, args = []) {
    const input = (
        args.length
            ? args.join(" ")
            : body.replace(/^!tik\s*/i, "")
    ).trim();

    try {
        await sock.sendMessage(from, {
            react: { text: "⬇️", key: m.key }
        });
    } catch {}

    if (!input) {
        return sock.sendMessage(from, {
            text: "🎵 *TIKTOK DOWNLOADER*\n\nاستفاده:\n!tik نام ویدیو\nیا\n!tik لینک تیک‌تاک"
        }, { quoted: m });
    }

    try {
        let videoUrl = input;
        let searchTitle = "";

        const isLink = /^https?:\/\/(www\.|m\.)?(vm\.|vt\.)?tiktok\.com\//i.test(input);

        if (!isLink) {
            const searchUrl = new URL(SEARCH_API);
            searchUrl.searchParams.set("q", input);

            const searchResponse = await fetch(searchUrl, {
                headers: { Accept: "application/json" },
                signal: AbortSignal.timeout(45000)
            });

            if (!searchResponse.ok) {
                throw new Error("Search API HTTP " + searchResponse.status);
            }

            const searchData = await searchResponse.json();

            if (searchData.status !== true ||
                !Array.isArray(searchData.results) ||
                !searchData.results.length) {
                throw new Error("هیچ ویدیویی پیدا نشد.");
            }

            const result = searchData.results[0];
            videoUrl = result.url || result.video;
            searchTitle = result.title || "";

            if (!videoUrl) {
                throw new Error("لینک ویدیوی نتیجه جست‌وجو موجود نیست.");
            }
        }

        const downloadUrl = new URL(DOWNLOAD_API);
        downloadUrl.searchParams.set("url", videoUrl);

        const downloadResponse = await fetch(downloadUrl, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(60000)
        });

        if (!downloadResponse.ok) {
            throw new Error("Download API HTTP " + downloadResponse.status);
        }

        const data = await downloadResponse.json();

        if (data.success !== true || !data.video) {
            throw new Error("دانلود ویدیو ناموفق بود.");
        }

        const title = String(data.title || searchTitle || "TikTok Video").slice(0, 400);
        const author = data.author?.nickname ||
                       data.author?.username ||
                       "TikTok";

        await sock.sendMessage(from, {
            video: { url: data.video },
            mimetype: "video/mp4",
            caption: `🎵 *SULTAN TIKTOK*\n\n👤 ${author}\n📝 ${title}\n\n👑 SULTAN SHIRZAI PANJSHIRI`
        }, { quoted: m });

    } catch (error) {
        console.log("TIK ERROR:", error.message);

        await sock.sendMessage(from, {
            text: "❌ *TikTok Error*\n" +
                String(error.message).slice(0, 200)
        }, { quoted: m });
    }
}
