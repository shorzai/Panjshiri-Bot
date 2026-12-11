export default async function vv(sock, from, m) {
    try {
        const quotedInfo = m.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = quotedInfo?.quotedMessage;

        if (!quotedMsg) {
            return sock.sendMessage(from, {
                text: "Reply to a View Once message."
            });
        }

        const viewOnceContent = 
            quotedMsg.viewOnceMessageV2?.message || 
            quotedMsg.viewOnceMessage?.message || 
            quotedMsg.viewOnceMessageV2Extension?.message;

        if (!viewOnceContent) {
            return sock.sendMessage(from, {
                text: "The replied message is not a View Once."
            });
        }

        const type = Object.keys(viewOnceContent)[0];
        const mediaMessage = viewOnceContent[type];

        if (type === 'imageMessage' || type === 'videoMessage') {
            await sock.sendMessage(from, {
                [type]: mediaMessage, 
                caption: mediaMessage.caption || '' 
            }, { quoted: m }); 
        } else {
            await sock.sendMessage(from, { [type]: mediaMessage }, { quoted: m });
        }

    } catch (e) {
        console.log(e);
        await sock.sendMessage(from, { text: "Error converting message." });
    }
}