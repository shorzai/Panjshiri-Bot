import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, body, m) {
    try {
        // ارسال پیام تست برای اینکه ببینیم دستور اصلا اجرا می‌شود یا نه
        await sock.sendMessage(from, { text: "⏳ Processing..." }, { quoted: m });
        console.log("=== VV COMMAND TRIGGERED ===");

        // پیدا کردن کانتکست ریپلای
        const quotedInfo = m.message?.extendedTextMessage?.contextInfo || 
                           m.message?.imageMessage?.contextInfo || 
                           m.message?.videoMessage?.contextInfo;

        if (!quotedInfo || !quotedInfo.quotedMessage) {
            return sock.sendMessage(from, { text: "❌ لطفاً روی عکس ویو وانس ریپلای (Reply) کنید!" }, { quoted: m });
        }

        const quotedMsg = quotedInfo.quotedMessage;
        console.log("Quoted Msg Structure:", JSON.stringify(quotedMsg, null, 2));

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
        console.log("Media Type Found:", type);

        // آماده‌سازی برای دانلود
        const fakeMsg = {
            key: {
                remoteJid: from,
                fromMe: false,
                id: quotedInfo.stanzaId,
                participant: quotedInfo.participant || from
            },
            message: viewOnceContent
        };

        console.log("Attempting to download...");
        const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: console });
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
