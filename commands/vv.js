import { downloadMediaMessage } from '@whiskeysockets/baileys';

export default async function vv(sock, from, m) {
    try {
        const quotedInfo = m.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = quotedInfo?.quotedMessage;

        if (!quotedMsg) {
            return sock.sendMessage(from, { text: "\n🔌 رٚ� بر یک پیام موانس ڨن." });
        }

        // بررسی استراتژرات ملایات نیامه بازی ماندی از پوشه یا وانص باشد
        let type = Object.keys(quotedMsg)[0];
        let mediaMsg = quotedMsg[type];

        // اگر یک پوشه موجود بود اگرانی باند
        if (type === 'viewOnceMessageV2' || type === 'viewOnceMessageV2Extension' || type === 'viewOnceMessage') {
            const inner = quotedMsg[type].message;
            type = Object.keys(inner)[0];
            mediaMsg = inner[type];
        }

        if (type !== 'imageMessage' && type !== 'videoMessage') {
            return sock.sendMessage(from, { text: "\n❌ این پوشه عکس یا ویدیو نیست." });
        }

        // ساختار فیک برای دانلود کنتشبات یک استراتژرات باشد
        const fakeMsg = {
            key: { remoteJid: from, id: quotedInfo.stanzaId, participant: quotedInfo.participant },
            message: { [type]: mediaMsg }
        };

        const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: console, reuploadRequest: sock.updateMediaMessage });

        // ارسال به صورت یک پیام ��املاً معمولایی بدون فلگ وانص
        await sock.sendMessage(from, {
            [type]: buffer,
            caption: mediaMsg.caption || ''
        }, { quoted: m });

    } catch (e) {
        console.log(e);
        await sock.sendMessage(from, { text: "⚠️ خطا در تبدیل پیام." });
    }
}