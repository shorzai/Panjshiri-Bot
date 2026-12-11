import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, m) {
    try {
        const quotedInfo = m.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = quotedInfo?.quotedMessage;

        if (!quotedMsg) {
            return sock.sendMessage(from, { text: "❌ Please reply to a View Once message." }, { quoted: m });
        }

        let mediaMsg = quotedMsg.viewOnceMessageV2?.message || quotedMsg.viewOnceMessage?.message || quotedMsg.viewOnceMessageV2Extension?.message;

        if (!mediaMsg) {
            if (quotedMsg.imageMessage || quotedMsg.videoMessage) {
                mediaMsg = quotedMsg;
            } else {
                return sock.sendMessage(from, { text: "❌ The quoted message is not a View Once." }, { quoted: m });
            }
        }

        const type = Object.keys(mediaMsg)[0];
        if (type !== 'imageMessage' && type !== 'videoMessage') {
            return sock.sendMessage(from, { text: "❌ Only images and videos are supported." }, { quoted: m });
        }

        const fakeMsg = {
            key: {
                remoteJid: from,
                fromMe: false,
                id: quotedInfo.stanzaId,
                participant: quotedInfo.participant || from
            },
            message: mediaMsg
        };

        const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: console });

        await sock.sendMessage(from, {
            [type]: buffer,
            caption: mediaMsg[type]?.caption || ''
        }, { quoted: m });

    } catch (e) {
        console.log(e);
        let errorMsg = e.message;
        if (errorMsg.includes('empty media key')) {
            errorMsg = "Media key is empty. Did you open the image before using the command?";
        }
        await sock.sendMessage(from, { text: `⚠️ Error: ${errorMsg}` }, { quoted: m });
    }
}
