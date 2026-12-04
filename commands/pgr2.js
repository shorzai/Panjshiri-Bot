import axios from "axios";

export default async function pgr2(sock, from, body, m, args) {
    try {
        const query = args.join(" ").trim();
        
        // 🚨 خواندن کلید از متغیر محیطی رندر
        const API_KEY = process.env.OPENROUTER_API_KEY;

        if (!API_KEY) {
            return await sock.sendMessage(from, { 
                text: "⚠️ Configuration Error: OPENROUTER_API_KEY is missing in Render Environment Variables." 
            }, { quoted: m });
        }

        if (!query) {
            return await sock.sendMessage(from, { 
                text: "🤖 *Panjshiri AI (PGR2)*\n\nUsage:\n!pgr2 [Your Question]\n\nExample:\n!pgr2 Who are you?" 
            }, { quoted: m });
        }

        // 🚨 Auto-Identity Check
        const lowerQuery = query.toLowerCase();
        if (
            lowerQuery.includes("who are you") || 
            lowerQuery.includes("your name") || 
            lowerQuery.includes("who created you") || 
            lowerQuery.includes("who made you") ||
            lowerQuery.includes("تو کی هستی") ||
            lowerQuery.includes("اسمت چیه")
        ) {
            return await sock.sendMessage(from, { 
                text: "🤖 *من پنجشیری AI هستم، توسط شیرزی پنجشیری ساخته شده‌ام.*\n\n(I am Panjshiri AI, created by Shirzai Panjshiri.)" 
            }, { quoted: m });
        }

        await sock.sendMessage(from, { text: "🤖 Panjshiri AI is thinking..." }, { quoted: m });

        // OpenRouter API Call
        const response = await axios.post("https://openrouter.ai/api/v1/chat/completions", {
            model: "openrouter/free", 
            messages: [
                { 
                    role: "system", 
                    content: "You are Panjshiri AI, a helpful assistant created by Shirzai Panjshiri. Answer in the user's language. Keep responses concise and friendly." 
                },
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

        const answer = response.data?.choices?.[0]?.message?.content;

        if (!answer) {
            throw new Error("No response received from AI.");
        }

        await sock.sendMessage(from, { 
            text: `🤖 *Panjshiri AI:*\n\n${answer}` 
        }, { quoted: m });

    } catch (error) {
        console.error("PGR2 ERROR:", error.response?.data || error.message);
        
        let errorMsg = "❌ Error connecting to AI.";
        if (error.response?.status === 401) errorMsg = "❌ Invalid API Key. Check OPENROUTER_API_KEY in Render.";
        else if (error.response?.status === 429) errorMsg = "❌ Rate limit reached. Try again later.";
        else if (error.response?.data?.error?.message) errorMsg = `❌ ${error.response.data.error.message}`;

        await sock.sendMessage(from, { text: errorMsg }, { quoted: m });
    }
}
