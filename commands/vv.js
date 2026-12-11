export default async function vv(sock, from, body, m) {
    try {
        function getContext(msg) {
            if (!msg) return null;
            if (msg.contextInfo && msg.contextInfo.quotedMessage) return msg.contextInfo;
            for (const key in msg) {
                if (typeof msg[key] === 'object' && msg[key] !== null) {
                    const found = getContext(msg[key]);
                    if (found) return found;
                }
            }
            return null;
        }
        const contextInfo = getContext(m.message);
        if (!contextInfo || !contextInfo.quotedMessage) {
            return sock.sendMessage(from, { text: "\n❌ Please reply to a View Once message." }, { quoted: m });
        }
        const quotedMsg = contextInfo.quotedMessage;
        function extractMedia(msg) {
            if (!msg) return null;
            if (msg.ephemeralMessage) return extractMedia(msg.ephemeralMessage.message);
            if (msg.viewOnceMessageV2) return extractMedia(msg.viewOnceMessageV2.message);
            if (msg.viewOnceMessage) return extractMedia(msg.viewOnceMessage.message);
            if (msg.viewOnceMessageV2Extension) return extractMedia(msg.viewOnceMessageV2Extension.message);
            if (msg.imageMessage) return { type: 'imageMessage', data: msg.imageMessage };
            if (msg.videoMessage) return { type: 'videoMessage', data: msg.videoMessage };
            return null;
        }
        const media = extractMedia(quotedMsg);
        if (!media) {
            return sock.sendMessage(from, { text: "\n❌ The quoted message is not a media (image/video)." }, { quoted: m });
        }
        delete media.data.viewOnce;
        const relayMessage = {
            [media.type]: media.data
        };
        await sock.relayMessage(from, relayMessage, {});
    } catch (e) {
        console.log("VV ERROR:", e);
        let errMsg = e.message;
        if (errMsg.includes('empty media key')) {
            errMsg = "\nMedia key is empty. The image might have been opened already, or WhatsApp is blocking it.";
        }
        await sock.sendMessage(from, { text: `\l⚠️ Error: ${errMsg}` }, { quoted: m });
    }
}