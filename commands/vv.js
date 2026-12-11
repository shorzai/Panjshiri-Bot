import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, body, m) {
    try {
        const safeQuoted = (m && m.key) ? { quoted: m } : {};
        
        let contextInfo = null;
        if (m && m.message) {
            for (const key of Object.keys(m.message)) {
                if (m.message[key]?.contextInfo) {
                    contextInfo = m.message[key].contextInfo;
                    break;
                }
            }
        }

        const quotedMsg = contextInfo?.quotedMessage;

        if (!quotedMsg) {
            return sock.sendMessage(from, { text: "Please reply to a View Once message." }, safeQuoted);
        }

        let type = Object.keys(quotedMsg)[0];
        let mediaMsg = quotedMsg[type];

        if (type === 'viewOnceMessageV2' || type === 'viewOnceMessage' || type === 'viewOnceMessageV2Extension') {
            const innerMsg = mediaMsg.message;
            if (!innerMsg) {
                return sock.sendMessage(from, { text: "Media already opened." }, safeQuoted);
            }
            type = Object.keys(innerMsg)[0];
            mediaMsg = innerMsg[type];
        }

        if (type !== 'imageMessage' && type !== 'videoMessage') {
            return sock.sendMessage(from, { text: "Not an image or video." }, safeQuoted);
        }

        const fakeMsg = {
            key: {
                remoteJid: from,
                fromMe: false,
                id: contextInfo.stanzaId,
                participant: contextInfo.participant || from
            },
            message: { [type]: mediaMsg }
        };

        const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, {
            logger: console,
            reuploadRequest: sock.updateMediaMessage
        });

        await sock.sendMessage(from, {
            [type]: buffer,
            caption: mediaMsg.caption || ''
        }, safeQuoted);

    } catch (e) {
        console.log(e);
        const safeQuoted = (m && m.key) ? { quoted: m } : {};
        await sock.sendMessage(from, { text: "Error: " + e.message }, safeQuoted);
    }
}