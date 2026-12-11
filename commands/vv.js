export default async function vv(sock, from, m) {
    try {
        const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        if (!quotedMsg) return sock.sendMessage(from, { text: "Please reply to a View Once message." });

        let type = Object.keys(quotedMsg)[0];
        let mediaMsg = quotedMsg[type];

        if (type === 'viewOnceMessageV2' || type === 'viewOnceMessage' || type === 'viewOnceMessageV2Extension') {
            const inner = mediaMsg.message;
            if (!inner) return sock.sendMessage(from, { text: "Media is missing or already viewed." });
            type = Object.keys(inner)[0];
            mediaMsg = inner[type];
        }

        if (type === 'imageMessage' || type === 'videoMessage') {
            const cleanMedia = { ...mediaMsg };
            delete cleanMedia.viewOnce;

            await sock.relayMessage(from, {
                [type]: cleanMedia
            }, {});
        } else {
            await sock.sendMessage(from, { text: "The quoted message is not an image or video." });
        }
    } catch (e) {
        console.log(e);
        await sock.sendMessage(from, { text: "An error occurred while saving the media." });
    }
}