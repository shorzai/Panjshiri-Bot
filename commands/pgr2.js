import axios from "axios";
import fs from "fs";
import path from "path";

const DATA_DIR = "./data";
const DATA_FILE = path.join(DATA_DIR, "pgr2.json");

function loadConfig() {
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        if (!fs.existsSync(DATA_FILE)) {
            const defaultData = { bots: {} };
            fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2));
            return defaultData;
        }
        const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
        return { bots: {}, ...data };
    } catch (error) { return { bots: {} }; }
}

function saveConfig(data) {
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    } catch (error) {}
}

async function isAdmin(sock, from, m) {
    try {
        if (!from.endsWith("@g.us")) return true;
        const metadata = await sock.groupMetadata(from);
        const sender = m?.key?.participant || m?.participant || "";
        const botJid = sock?.user?.id || "";
        const normalize = jid => jid?.split(":")[0]?.split("@")[0];
        const senderNumber = normalize(sender);
        const botNumber = normalize(botJid);
        if (senderNumber && senderNumber === botNumber) return true;
        const participant = metadata.participants?.find(p => normalize(p.id) === senderNumber);
        return participant?.admin === "admin" || participant?.admin === "superadmin";
    } catch (error) { return false; }
}

function getMessageText(m) {
    return (m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.message?.imageMessage?.caption || m?.message?.videoMessage?.caption || "").trim();
}

async function askAI(query) {
    const API_KEY = process.env.OPENROUTER_API_KEY;
    if (!API_KEY) throw new Error("OPENROUTER_API_KEY is missing.");

    const response = await axios.post("https://openrouter.ai/api/v1/chat/completions", {
        model: "openrouter/free",
        messages: [
            { role: "system", content: "You are Panjshiri AI, created by Shirzai Panjshiri. Answer in the user's language. Be concise and friendly." },
            { role: "user", content: query }
        ],
        temperature: 0.7,
        max_tokens: 1000
    }, {
        headers: {
            "Authorization": `Bearer ${API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://panjshiri-bot-1.onrender.com",
            "X-Title": "Panjshiri Bot"
        },
        timeout: 60000
    });

    return response.data?.choices?.[0]?.message?.content || null;
}

function isIdentityQuestion(text) {
    const lower = text.toLowerCase();
    return (
        lower.includes("who are you") ||
        lower.includes("your name") ||
        lower.includes("who created you") ||
        lower.includes("who made you") ||
        lower.includes("تو کی هستی") ||
        lower.includes("کی هستی") ||
        lower.includes("اسمت چیه")
    );
}

const IDENTITY_REPLY = "🤖 *من پنجشیری AI هستم، توسط شیرزی پنجشیری ساخته شده‌ام.*\n\n(I am Panjshiri AI, created by Shirzai Panjshiri.)";

export default async function pgr2(sock, from, body, m, args) {
    try {
        const action = args?.[0]?.toLowerCase();

        // ========== ON / OFF / STATUS ==========
        if (["on", "off", "status"].includes(action) && args.length === 1) {
            const admin = await isAdmin(sock, from, m);
            if (!admin) return await sock.sendMessage(from, { text: "❌ Only admins can change PGR2 settings." });

            const botId = sock.user.id.split(":")[0];
            const config = loadConfig();
            if (!config.bots[botId]) config.bots[botId] = { private: false, groups: {} };

            if (action === "status") {
                const enabled = from.endsWith("@g.us")
                    ? config.bots[botId].groups?.[from] === true
                    : config.bots[botId].private === true;
                return await sock.sendMessage(from, { text: enabled ? "🟢 PGR2 auto-responder is ON." : "🔴 PGR2 auto-responder is OFF." });
            }

            if (action === "on") {
                if (from.endsWith("@g.us")) config.bots[botId].groups[from] = true;
                else config.bots[botId].private = true;
                saveConfig(config);
                return await sock.sendMessage(from, { text: "🟢 *PGR2 auto-responder is now ON.*\n\nIt will reply to all normal messages." });
            }

            if (action === "off") {
                if (from.endsWith("@g.us")) config.bots[botId].groups[from] = false;
                else config.bots[botId].private = false;
                saveConfig(config);
                return await sock.sendMessage(from, { text: "🔴 *PGR2 auto-responder is now OFF.*" });
            }
        }

        // ========== DIRECT QUESTION ==========
        const query = args.join(" ").trim();
        if (!query) {
            return await sock.sendMessage(from, {
                text: "🤖 *Panjshiri AI (PGR2)*\n\n" +
                      "📌 *Direct question:*\n!pgr2 [your question]\n\n" +
                      "⚙️ *Auto-responder:*\n!pgr2 on\n!pgr2 off\n!pgr2 status"
            }, { quoted: m });
        }

        if (isIdentityQuestion(query)) {
            return await sock.sendMessage(from, { text: IDENTITY_REPLY }, { quoted: m });
        }

        await sock.sendMessage(from, { text: "🤖 Panjshiri AI is thinking..." }, { quoted: m });

        const answer = await askAI(query);
        if (!answer) throw new Error("No response from AI.");

        return await sock.sendMessage(from, { text: `🤖 *Panjshiri AI:*\n\n${answer}` }, { quoted: m });

    } catch (error) {
        console.error("PGR2 ERROR:", error.response?.data || error.message);
        let msg = "❌ Error connecting to AI.";
        if (error.response?.status === 401) msg = "❌ Invalid API Key.";
        else if (error.response?.status === 429) msg = "❌ Rate limit reached.";
        else if (error.response?.data?.error?.message) msg = `❌ ${error.response.data.error.message}`;
        await sock.sendMessage(from, { text: msg }, { quoted: m });
    }
}

// ========== AUTO RESPONDER ==========
function isPgr2Enabled(sock, from) {
    const botId = sock.user.id.split(":")[0];
    const config = loadConfig();
    const botConfig = config.bots[botId];
    if (!botConfig) return false;
    if (from.endsWith("@g.us")) return botConfig.groups?.[from] === true;
    return botConfig.private === true;
}

export async function handlePgr2(sock, from, body, m) {
    try {
        if (!isPgr2Enabled(sock, from)) return;
        if (m?.key?.fromMe) return;

        const text = getMessageText(m);
        if (!text || text.startsWith("!") || text.startsWith("/") || text.startsWith(".") || text.length > 4000) return;

        if (isIdentityQuestion(text)) {
            return await sock.sendMessage(from, { text: IDENTITY_REPLY });
        }

        const answer = await askAI(text);
        if (!answer) return;

        return await sock.sendMessage(from, { text: `🤖 *Panjshiri AI:*\n\n${answer}` });
    } catch (error) {
        console.error("PGR2 AUTO ERROR:", error.response?.data || error.message);
    }
}
