export default async function vv(sock, from, m) {
    try {
        // در همه بخشهای داردی زیادی ریپلاٌ است وک، باشد
        let contextInfo = null;
        if (m.message) {
            for (const key of Object.keys(m.message)) {
                if (m.message[key]?.contextInfo) {
                    contextInfo = m.message[key].contextInfo;
                    break;
                }
            }
        }

        const quotedMsg = contextInfo?.quotedMessage;
        if (!quotedMsg) {
            return sock.sendMessage(from, { text: "Please reply to a View Once message." }, { quoted: m });
        }

        let type = Object.keys(quotedMsg)[0];
        let mediaMsg = quotedMsg[type];

        // اګر این عکس یاویدیو در داخل پوشه ویا باشد
        if (type === 'viewOnceMessageV2' || type === 'viewOnceMessage' || type === 'viewOnceMessageV2Extension') {
            const innerMsg = mediaMsg.message;
            if (!innerMsg) {
                return sock.sendMessage(from, { text: "Media already opened." }, { quoted: m });
            }
            type = Object.keys(innerMsg)[0];
            mediaMsg = innerMsg[type];
        }

        if (type === 'imageMessage' || type === 'videoMessage') {
            // تیک ویو انداز را از ىاملاً بردارد تا عکسه معمولایی شود
            let cleanMedia = { ...mediaMsg };
            delete cleanMedia.viewOnce;
            await sock.relayMessage(from, { [type]: cleanMedia }, {});
        } else {
            await sock.sendMessage(from, { text: "Not an image or video." }, { quoted: m });
        }
    } catch (e) {
        console.log(e);
    }
}