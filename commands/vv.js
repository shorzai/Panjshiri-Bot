import { downloadMediaMessage } from '@whiskeysockets/baileys';

// تابع کمکی برای پیدا کردن عمیق پیام ریپلای شده
function getQuotedContext(m) {
    const getContext = (msg) => {
        if (!msg) return null;
        if (msg.contextInfo) return msg.contextInfo;
        for (const key in msg) {
            if (typeof msg[key] === 'object' && msg[key] !== null) {
                const found = getContext(msg[key]);
                if (found) return found;
            }
        }
        return null;
    };
    return getContext(m.message);
}

// تابع کمکی برای باز کردن قفل تمام ساختارهای ویو وانس
function extractMedia(msg) {
    if (!msg) return null;
    
    // اگر پیام در لایه‌های ناپدید شونده باشد
    if (msg.ephemeralMessage) return extractMedia(msg.ephemeralMessage.message);

    // حالت‌های ویو وانس
    if (msg.viewOnceMessageV2) return extractMedia(msg.viewOnceMessageV2.message);
    if (msg.viewOnceMessage) return extractMedia(msg.viewOnceMessage.message);
    if (msg.viewOnceMessageV2Extension) return extractMedia(msg.viewOnceMessageV2Extension.message);

    // حالت عکس مستقیم
    if (msg.imageMessage) return { type: 'imageMessage', data: msg.imageMessage };
    
    // حالت ویدیو مستقیم
    if (msg.videoMessage) return { type: 'videoMessage', data: msg.videoMessage };

    return null;
}

export default async function vv(sock, from, body, m) {
    try {
        const contextInfo = getQuotedContext(m);

        if (!contextInfo || !contextInfo.quotedMessage) {
            return sock.sendMessage(from, { text: "❌ Please reply to a View Once message." }, { quoted: m });
        }

        const quotedMsg = contextInfo.quotedMessage;
        const media = extractMedia(quotedMsg);

        if (!media) {
            return sock.sendMessage(from, { text: "❌ The quoted message is not an image or video." }, { quoted: m });
        }

        // ساخت پیام فیک برای دانلود (با حفظ ساختار اصلی)
        const fakeMsg = {
            key: {
                remoteJid: from,
                fromMe: false,
                id: contextInfo.stanzaId,
                participant: contextInfo.participant || from
            },
            message: quotedMsg
        };

        // دانلود با ساختار اصلی (چون کلید رمز داخل ساختار اصلی است)
        const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: console });

        // ارسال عکس به صورت معمولی
        await sock.sendMessage(from, {
            [media.type]: buffer,
            caption: media.data.caption || ''
        }, { quoted: m });

    } catch (e) {
        console.log("VV ERROR:", e);
        // نمایش خطای دقیق به کاربر
        let errMsg = e.message;
        if (errMsg.includes("empty media key")) {
            errMsg = "The media key is missing. (Did you view the image before using the command?)";
        }
        await sock.sendMessage(from, { text: `⚠️ Error: ${errMsg}` }, { quoted: m });
    }
}
