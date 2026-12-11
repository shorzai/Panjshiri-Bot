import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, body, m) {
    try {
        // ارسال پیام تست برای اطمینان از اجرای دستور
        await sock.sendMessage(from, { text: "🔍 Checking message..." }, { quoted: m });

        // 1. پیدا کردن کانتکست ریپلای در هر جای پیام
        let contextInfo = null;
        if (m.message) {
            for (const key of Object.keys(m.message)) {
                if (m.message[key]?.contextInfo) {
                    contextInfo = m.message[key].contextInfo;
                    break;
                }
            }
        }

        if (!contextInfo || !contextInfo.quotedMessage) {
            return sock.sendMessage(from, { text: "❌ لطفاً انگشت خود را روی عکس نگه دارید و گزینه Reply (پاسخ) را بزنید." }, { quoted: m });
        }

        const quotedMsg = contextInfo.quotedMessage;
        let mediaType = null;
        let mediaMsg = null;

        // 2. جستجوی دقیق برای پیدا کردن عکس یا ویدیو در تمام ساختارهای ممکن
        if (quotedMsg.imageMessage) {
            mediaType = 'imageMessage';
            mediaMsg = quotedMsg.imageMessage;
        } else if (quotedMsg.videoMessage) {
            mediaType = 'videoMessage';
            mediaMsg = quotedMsg.videoMessage;
        } else if (quotedMsg.viewOnceMessageV2?.message?.imageMessage) {
            mediaType = 'imageMessage';
            mediaMsg = quotedMsg.viewOnceMessageV2.message.imageMessage;
        } else if (quotedMsg.viewOnceMessageV2?.message?.videoMessage) {
            mediaType = 'videoMessage';
            mediaMsg = quotedMsg.viewOnceMessageV2.message.videoMessage;
        } else if (quotedMsg.viewOnceMessage?.message?.imageMessage) {
            mediaType = 'imageMessage';
            mediaMsg = quotedMsg.viewOnceMessage.message.imageMessage;
        } else if (quotedMsg.viewOnceMessage?.message?.videoMessage) {
            mediaType = 'videoMessage';
            mediaMsg = quotedMsg.viewOnceMessage.message.videoMessage;
        }

        if (!mediaType) {
            // اگر هیچ‌کدام پیدا نشد، ساختار را در لاگ سرور چاپ می‌کنیم
            console.log("UNKNOWN STRUCTURE:", JSON.stringify(quotedMsg, null, 2));
            return sock.sendMessage(from, { text: "❌ ساختار این پیام ناشناخته است (عکس یا ویدیو نیست)." }, { quoted: m });
        }

        // 3. دانلود و ارسال مجدد به عنوان پیام معمولی
        const fakeMsg = {
            key: {
                remoteJid: from,
                fromMe: false,
                id: contextInfo.stanzaId,
                participant: contextInfo.participant || from
            },
            message: { [mediaType]: mediaMsg }
        };

        const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: console });

        await sock.sendMessage(from, {
            [mediaType]: buffer,
            caption: mediaMsg.caption || ''
        }, { quoted: m });

    } catch (e) {
        console.log("VV ERROR:", e);
        await sock.sendMessage(from, { text: `⚠️ خطای دانلود: ${e.message}` }, { quoted: m });
    }
}
