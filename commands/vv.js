import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, body, m) {
    try {
        await sock.sendMessage(from, { text: "⏳ Processing..." }, { quoted: m });
        console.log("=== VV COMMAND TRIGGERED ===");

        // پیدا کردن کانتکست ریپلای در تمام بخش‌های پیام
        let contextInfo = null;
        if (m && m.message) {
            for (const key of Object.keys(m.message)) {
                if (m.message[key]?.contextInfo) {
                    contextInfo = m.message[key].contextInfo;
                    break;
                }
            }
        }

        if (!contextInfo || !contextInfo.quotedMessage) {
            return sock.sendMessage(from, { text: "❌ لطفاً روی عکس ویو وانس ریپلای (Reply) کنید!" }, { quoted: m });
        }

        const quotedMsg = contextInfo.quotedMessage;
        console.log("Quoted Msg Found:", JSON.stringify(quotedMsg, null, 2));

        let viewOnceContent = quotedMsg.viewOnceMessageV2?.message || 
                              quotedMsg.viewOnceMessage?.message || 
                              quotedMsg.viewOnceMessageV2Extension?.message;

        if (!viewOnceContent) {
            if (quotedMsg.imageMessage || quotedMsg.videoMessage) {
                viewOnceContent = quotedMsg;
            } else {
                return sock.sendMessage(from, { text: "❌ این پیام ویو وانس نیست." }, { quoted: m });
            }
        }

        const type = Object.keys(viewOnceContent)[0];
        if (type !== 'imageMessage' && type !== 'videoMessage') {
            return sock.sendMessage(from, { text: "❌ فقط عکس و ویدیو پشتیبانی می‌شود." }, { quoted: m });
        }

        const mediaMsg = viewOnceContent[type];

        const fakeMsg = {
            key: {
                remoteJid: from,
                fromMe: false,
                id: contextInfo.stanzaId,
                participant: contextInfo.participant || from
            },
            message: viewOnceContent
        };

        console.log("Attempting to download...");
        
        // خاموش کردن لاگ‌های اضافی رمزنگاری
        const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: { level: 'silent' } });
        
        console.log("Download successful! Sending media...");

        await sock.sendMessage(from, {
            [type]: buffer,
            caption: mediaMsg.caption || ''
        }, { quoted: m });

    } catch (e) {
        console.log("VV CRITICAL ERROR:", e);
        await sock.sendMessage(from, { text: `⚠️ Error: ${e.message}` }, { quoted: m });
    }
}
