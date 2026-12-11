import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, m) {
    try {
        const quotedInfo = m.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = quotedInfo?.quotedMessage;

        if (!quotedMsg) {
            return sock.sendMessage(from, { text: "❌ زمینیا روی یک پیامن را ریپلاٌ کنید! (PLEASE REPLIY)" }, { quoted: m });
        }

        let type = Object.keys(quotedMsg)[0];
        let mediaMsg = quotedMsg[type];

        if (type === 'viewOnceMessageV2' || type === 'viewOnceMessage' || type === 'viewOnceMessageV2Extension') {
            const innerMsg = mediaMsg.message;
            if (!innerMsg) {
                return sock.sendMessage(from, { text: "\n❌ این پیامن از قبل بازدیشد شده است." }, { quoted: m });
            }
            type = Object.keys(innerMsg)[0];
            mediaMsg = innerMsg[type];
        }

        if (type !== 'imageMessage' && type !== 'videoMessage') {
            return sock.sendMessage(from, { text: "\n❌ این پیامن عەس یا ویدیو نیست." }, { quoted: m });
        }

        const fakeMsg = {
            key: {
                remoteJid: from,
                id: quotedInfo.stanzaId,
                participant: quotedInfo.participant || from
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
        }, { quoted: m });

    } catch (e) {
        console.log(e);
        await sock.sendMessage(from, { text: "⚠️ خطا در دانلود پوشه رابط ربات واقعتی در نخسته است." }, { quoted: m });
    }
}