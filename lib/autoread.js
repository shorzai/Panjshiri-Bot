export default function autoread(sock) {
    if (!sock?.ev) return;

    sock.ev.on("messages.upsert", async (chatUpdate) => {
        const messages = chatUpdate?.messages || [];

        for (const m of messages) {
            try {
                if (!m?.key || !m?.message) continue;
                if (m.key.fromMe) continue;
                if (m.key.remoteJid === "status@broadcast") continue;

                await sock.readMessages([m.key]);
            } catch (e) {
                console.error("AUTOREAD ERROR:", e);
            }
        }
    });
}
