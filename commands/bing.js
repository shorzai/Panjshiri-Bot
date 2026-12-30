const API = "https://api-abztech.apps.mistral.run/search/bingcopilot";

export default async function bing(sock, from, body, m, args = []) {
    const query = (args.length ? args.join(" ") : body.replace(/^!bing\s*/i, "")).trim();

    try {
        await sock.sendMessage(from, {
            react: { text: "🔎", key: m.key }
        });
    } catch {}

    if (!query) {
        return sock.sendMessage(from, {
            text: "🔎 *SULTAN BING SEARCH*\n\nUsage:\n!bing your search query\n\nExample:\n!bing latest technology news"
        }, { quoted: m });
    }

    try {
        const url = new URL(API);
        url.searchParams.set("q", query);

        const response = await fetch(url, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(45000)
        });

        if (!response.ok) throw new Error("API HTTP " + response.status);

        const data = await response.json();
        if (!data || data.status !== true) throw new Error("Invalid API response");

        let output = "🔎 *SULTAN BING SEARCH*\n";
        output += "━━━━━━━━━━━━━━━━━━\n";
        output += "📝 *Query:* " + query + "\n\n";

        if (data.answer) {
            output += "🤖 *AI ANSWER*\n";
            output += (typeof data.answer === "string"
                ? data.answer
                : JSON.stringify(data.answer)) + "\n\n";
        } else {
            output += "🤖 AI synthesis unavailable for this query.\n\n";
        }

        const results = Array.isArray(data.web_results)
            ? data.web_results.slice(0, 7)
            : [];

        output += "🌐 *WEB RESULTS*\n";
        output += "━━━━━━━━━━━━━━━━━━\n";

        if (!results.length) output += "No web results found.\n";

        results.forEach((item, index) => {
            output += "\n" + (index + 1) + ". *" +
                String(item.title || "Untitled").slice(0, 180) + "*\n";

            if (item.snippet) {
                output += "📄 " + String(item.snippet).slice(0, 350) + "\n";
            }

            if (item.link) {
                output += "🔗 " + String(item.link).slice(0, 500) + "\n";
            }
        });

        output += "\n━━━━━━━━━━━━━━━━━━\n";
        output += "👑 *SULTAN SHIRZAI PANJSHIRI*";

        await sock.sendMessage(from, { text: output }, { quoted: m });

    } catch (error) {
        console.log("BING SEARCH ERROR:", error.message);

        await sock.sendMessage(from, {
            text: "❌ Bing Search failed. Please try again later.\n\nError: " +
                String(error.message).slice(0, 180)
        }, { quoted: m });
    }
}
