export default async function aimenu(sock, from, body, m) {
  const menu = `
╭━━━〔 🤖 AI CENTER 〕━━━╮
┃
┃ 👑 RAEES SULTAN BOT
┃ ✨ مرکز هوش مصنوعی
┃
┣━━〔 🎨 دستورات تصویر 〕━━
┃
┃ 🎨 !aiimage
┃ ساخت تصویر با هوش مصنوعی
┃
┃ 👤 !headshot
┃ عکس پرتره حرفه‌ای
┃
┃ 🖼️ !editphoto
┃ ویرایش عکس
┃
┃ 🔄 !faceswap
┃ تعویض چهره عکس
┃
┃ ✂️ !mhremovebg
┃ حذف پس‌زمینه
┃
┃ 😂 !mhmeme
┃ ساخت میم
┃
┃ 🎞️ !gif
┃ ساخت GIF
┃
┃ 👕 !clothes
┃ تغییر لباس
┃
┣━━〔 🎬 دستورات ویدیو 〕━━
┃
┃ 🎥 !imagetovideo
┃ تبدیل عکس به ویدیو
┃
┃ 🎬 !aivideo2
┃ ساخت ویدیو از متن
┃
┣━━〔 📌 راهنمای استفاده 〕━━
┃
┃ 📸 دستورات عکس:
┃ عکس را Reply کن و دستور را بفرست.
┃
┃ 🎬 دستورات ویدیو:
┃ توضیح حرکت را همراه دستور بنویس.
┃
╰━━━━━━━━━━━━━━━━━━╯

👑 RAEES SULTAN BOT
💫 AI POWERED
`;

  await sock.sendMessage(from, {
    text: menu
  }, { quoted: m });
}
