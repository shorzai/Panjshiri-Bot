import { downloadContentFromMessage } from "@whiskeysockets/baileys";
import { PDFDocument } from "pdf-lib";

function unwrapMessage(message) {
    while (message) {
        if (message.ephemeralMessage?.message) {
            message = message.ephemeralMessage.message;
        } else if (message.viewOnceMessage?.message) {
            message = message.viewOnceMessage.message;
        } else if (message.viewOnceMessageV2?.message) {
            message = message.viewOnceMessageV2.message;
        } else if (message.viewOnceMessageV2Extension?.message) {
            message = message.viewOnceMessageV2Extension.message;
        } else {
            break;
        }
    }
    return message;
}

function getImage(message) {
    const msg = unwrapMessage(message);
    return msg?.imageMessage || null;
}

async function downloadImage(imageMessage) {
    const stream = await downloadContentFromMessage(imageMessage, "image");
    const chunks = [];

    for await (const chunk of stream) {
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

async function pdf2(sock, from, body, m) {
    try {
        const currentMessage = unwrapMessage(m.message || {});
        const context =
            currentMessage?.extendedTextMessage?.contextInfo ||
            currentMessage?.imageMessage?.contextInfo;

        const quotedMessage = context?.quotedMessage;

        const imageMessage =
            getImage(m.message) ||
            getImage(quotedMessage);

        if (!imageMessage) {
            return await sock.sendMessage(from, {
                text: "📄 تبدیل عکس به PDF\n\nلطفاً روی عکس ریپلای کن و بنویس:\n\n!pdf2\n\n📌 فرمت JPG و PNG پشتیبانی می‌شود."
            }, { quoted: m });
        }

        await sock.sendMessage(from, {
            text: "⏳ عکس دریافت شد، در حال ساخت PDF..."
        }, { quoted: m });

        const imageBuffer = await downloadImage(imageMessage);

        if (!imageBuffer.length) {
            throw new Error("عکس دریافت نشد.");
        }

        const pdfDoc = await PDFDocument.create();

        let embeddedImage;

        if (
            imageMessage.mimetype?.includes("png") ||
            imageBuffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        ) {
            embeddedImage = await pdfDoc.embedPng(imageBuffer);
        } else {
            embeddedImage = await pdfDoc.embedJpg(imageBuffer);
        }

        const A4_WIDTH = 595.28;
        const A4_HEIGHT = 841.89;
        const margin = 25;

        const scale = Math.min(
            (A4_WIDTH - margin * 2) / embeddedImage.width,
            (A4_HEIGHT - margin * 2) / embeddedImage.height
        );

        const width = embeddedImage.width * scale;
        const height = embeddedImage.height * scale;

        const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);

        page.drawImage(embeddedImage, {
            x: (A4_WIDTH - width) / 2,
            y: (A4_HEIGHT - height) / 2,
            width,
            height
        });

        const pdfBytes = await pdfDoc.save();

        await sock.sendMessage(from, {
            document: Buffer.from(pdfBytes),
            mimetype: "application/pdf",
            fileName: `RAEES-PDF2-${Date.now()}.pdf`,
            caption: "✅ عکس با موفقیت به PDF تبدیل شد!\n\n👑 RAEES SULTAN BOT"
        }, { quoted: m });

    } catch (error) {
        console.error("PDF2 ERROR:", error);

        await sock.sendMessage(from, {
            text: `❌ تبدیل عکس به PDF ناموفق شد:\n${error.message}`
        }, { quoted: m });
    }
}

export default pdf2;
