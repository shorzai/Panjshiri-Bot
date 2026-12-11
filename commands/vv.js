import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, body, m) {
    try {
        let contextInfo = null;
        const msgKeys = Object.keys(m.message || {});
        for (const key of msgKeys) {
            if (m.message[key]?.contextInfo) {
                contextInfo = m.message[key].contextInfo;
                break;
            }
        }

        const quotedMsg = contextInfo?.quotedMessage;

        if (!quotedMsg) {
            return sock.sendMessage(from, { text: "Please reply to a View Once message." });
        }

        let type = Object.keys(quotedMsg)[0];
        let mediaMsg = quotedMsg[type];

        if (type === 'viewOnceMessageV2' || type === 'viewOnceMessage' || type === 'viewOnceMessageV2Extension') {
            const innerMsg = quotedMsg[type].message;
            if (!innerMsg) {
                 return sock.sendMessage(from, { text: "Media is missing. Maybe it was already viewed." });
            }
            type = Object.keys(innerMsg)[0];
            mediaMsg = innerMsg[type];
        }

        if (type !== 'imageMessage' && type !== 'videoMessage') {
            return sock.sendMessage(from, { text: "The quoted message is not an image or video." });
        }

        const fakeMsg = {
            key: {
                remoteJid: from,
                id: contextInfo.stanzaId,
                participant: contextInfo.participant || from
            },
            message: { [type]: mediaMsg }
        };

        const buffer = await downloadMediaMessage(
            fakeMsg,
            'buffer',
            {},
            {
                logger: console,
                reuploadRequest: sock.updateMediaMessage
            }
        );

        await sock.sendMessage(from, {
            [type]: buffer,
            caption: mediaMsg.caption || ''
        }, { quoted: m });

    } catch (e) {
        console.log("ViewOnce Error:", e);
        await sock.sendMessage(from, { text: "Failed to save View Once media. It might be expired." });
    }
}