import axios from "axios";

export default async function weather(sock, from, body, m, args) {
    try {
        const city = args?.join(" ").trim();
        if (!city) {
            return await sock.sendMessage(from, { text: "🌤️ *Weather*\n\nExample:\n!weather Kabul" }, { quoted: m });
        }

        await sock.sendMessage(from, { text: `🌤️ Fetching weather for ${city}...` }, { quoted: m });

        const res = await axios.get(`https://wttr.in/${encodeURIComponent(city)}?format=j1`, { timeout: 15000 });
        const data = res.data;

        if (!data || !data.current_condition) {
            throw new Error("City not found.");
        }

        const current = data.current_condition[0];
        const temp = current.temp_C;
        const feels = current.FeelsLikeC;
        const desc = current.weatherDesc[0].value;
        const humidity = current.humidity;
        const wind = current.windspeedKmph;

        const text = `🌍 *Weather for ${city}*\n\n` +
                     `🌡️ Temperature: ${temp}°C (Feels like ${feels}°C)\n` +
                     `☁️ Condition: ${desc}\n` +
                     `💧 Humidity: ${humidity}%\n` +
                     `💨 Wind: ${wind} km/h\n\n` +
                     `👑 RAEES SULTAN BOT`;

        await sock.sendMessage(from, { text }, { quoted: m });

    } catch (error) {
        await sock.sendMessage(from, { text: "❌ City not found or weather service is down." }, { quoted: m });
    }
}
