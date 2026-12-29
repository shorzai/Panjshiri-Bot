import fs from "fs";
import sharp from "sharp";

const CHANNEL = "https://whatsapp.com/channel/0029VbDOqY8DOQIcTC1Epm2H";
const OWNER = "https://wa.me/93794384087";

function esc(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&apos;"
    }[ch]));
}

function getAfghanistanTime() {
    const now = new Date();
    const hour = Number(new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kabul",
        hour: "2-digit",
        hourCycle: "h23"
    }).format(now));

    const time = new Intl.DateTimeFormat("fa-AF", {
        timeZone: "Asia/Kabul",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    }).format(now);

    let greeting = "شب خوش";
    if (hour >= 5 && hour < 12) greeting = "صبح بخیر";
    else if (hour >= 12 && hour < 17) greeting = "ظهر بخیر";
    else if (hour >= 17 && hour < 21) greeting = "شام بخیر";

    return { time, greeting };
}

// دسته‌بندی خودکار بر اساس نام فایل دستور
const categories = [
    {
        title: "هوش مصنوعی و AI",
        icon: "🤖",
        test: /^(ai|ai-|a[i]?image|aiedit|airemove|aicolor|aiupscale|aivideo|aivoice|animeai|blackbox|chatbot|deepseek|gpt|pgrai|pgrai|mathai|imagine|smart|editphoto|headshot|faceswap|clothes|cartoon|colorize|enhance|ocr|detect)/
    },
    {
        title: "دانلود و رسانه",
        icon: "📥",
        test: /^(play|song|music|video|video2|download|ytdl|movie|spotify|lyrics|apk|upload|reader|readvo|vv|pv|save|ssweb|imagetovideo)/
    },
    {
        title: "امنیت و محافظت",
        icon: "🛡️",
        test: /^(anti|badword|watch|ban|unban|block|unblock|hack|check|otp|virus|virose|crash|advcrash|destroy|war|marshal|power|pgrwar)/
    },
    {
        title: "مدیریت گروه",
        icon: "👥",
        test: /^(add|addall|kick|kickall|promote|demote|removeadmin|tagall|hidetag|ghosttag|listadmin|listonline|linkgc|gcinfo|group|getgroups|getname|getpp|welcome|mute|unmute|open|close|pin|subject|desc|revoke|leave|join|lock|unlock)/
    },
    {
        title: "سیستم خودکار",
        icon: "⚙️",
        test: /^auto/
    },
    {
        title: "سرگرمی و بازی",
        icon: "🎮",
        test: /^(rpg|economy|profile|level|rank|gamble|hunt|mafia|box|quote|roast|fact|love|dare|truth|fun|random|confess|meme|emoji|emojimix|fakechat|poem|punch|social|socialnet|truth|capsule)/
    },
    {
        title: "ابزارهای کاربردی",
        icon: "🧰",
        test: /^(calc|bin|carbon|color|country|currency|dict|dns|device|hash|font|qr|shorten|setname|bio|weather|weather2|echo|say|clear|delete|count|stats|reverse|tts|gitip|ipinfo|whois|find|translate|reader|pdf|pdf2|sticker|ascii|quote|random|news|prayer|time|remind)/
    },
    {
        title: "Shadow و Showder",
        icon: "🌑",
        test: /^(shadow|showder|topshadow)/
    },
    {
        title: "مالک و مدیریت ربات",
        icon: "👑",
        test: /^(owner|onwer|broadcast|alive|ping|runtime|uptime|info|myid|id|menu|allmenu|aimenu|help|site|server|restore|power)/
    }
];

function collectCommands() {
    const files = fs.readdirSync("./commands")
        .filter(file => file.endsWith(".js"))
        .filter(file => !file.startsWith("."))
        .sort((a, b) => a.localeCompare(b));

    const all = files.map(file => file.slice(0, -3));
    const used = new Set();
    const sections = [];

    for (const category of categories) {
        const commands = all.filter(name =>
            !used.has(name) && category.test.test(name)
        );

        if (commands.length) {
            commands.forEach(name => used.add(name));
            sections.push({
                title: category.title,
                icon: category.icon,
                commands
            });
        }
    }

    const other = all.filter(name => !used.has(name));
    if (other.length) {
        sections.push({
            title: "سایر دستورات",
            icon: "✨",
            commands: other
        });
    }

    return { all, sections };
}

function makeMenuSvg(sections, pushname, time, greeting, sessions) {
    const width = 1500;
    const cardWidth = 700;
    const gap = 35;
    const leftX = 30;
    const rightX = leftX + cardWidth + gap;

    const cardHeight = section =>
        125 + Math.ceil(section.commands.length / 2) * 43;

    const columns = [
        sections.filter((_, i) => i % 2 === 0),
        sections.filter((_, i) => i % 2 === 1)
    ];

    const columnHeights = columns.map(items =>
        items.reduce((sum, item) => sum + cardHeight(item) + 25, 0)
    );

    const headerHeight = 390;
    const height = headerHeight + Math.max(...columnHeights) + 160;

    const imagePath = "./sultan/menu.jpg";
    let banner = "";

    if (fs.existsSync(imagePath)) {
        const base64 = fs.readFileSync(imagePath).toString("base64");
        banner = `
          <image href="data:image/jpeg;base64,${base64}"
            x="0" y="0" width="${width}" height="260"
            preserveAspectRatio="xMidYMid slice"/>
          <rect x="0" y="0" width="${width}" height="260"
            fill="#061321" opacity="0.48"/>
        `;
    }

    let svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
      xmlns:xlink="http://www.w3.org/1999/xlink"
      width="${width}" height="${height}"
      viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#061321"/>
          <stop offset="100%" stop-color="#17132e"/>
        </linearGradient>
        <linearGradient id="gold">
          <stop offset="0%" stop-color="#00e5c0"/>
          <stop offset="100%" stop-color="#d7ff63"/>
        </linearGradient>
        <linearGradient id="card">
          <stop offset="0%" stop-color="#123449"/>
          <stop offset="100%" stop-color="#20213d"/>
        </linearGradient>
      </defs>

      <rect width="100%" height="100%" fill="url(#bg)"/>
      ${banner}

      <text x="750" y="305" text-anchor="middle"
        font-family="DejaVu Sans,Arial" font-size="47"
        font-weight="bold" fill="url(#gold)">
        SULTAN SHIRZAI PANJSHIRI
      </text>

      <text x="750" y="350" text-anchor="middle"
        font-family="DejaVu Sans,Arial" font-size="25"
        fill="#ffffff">👑 RAEES SULTAN BOT • COMMAND CENTER</text>

      <text x="750" y="405" text-anchor="middle"
        font-family="DejaVu Sans,Arial" font-size="24"
        fill="#bcebe8">
        ${esc(greeting)}  •  افغانستان ${esc(time)}
      </text>

      <text x="750" y="445" text-anchor="middle"
        font-family="DejaVu Sans,Arial" font-size="22"
        fill="#ffffff">
        کاربر: ${esc(pushname)}  |  کل دستورات: ${allCount(sections)}
        |  سیشن‌های فعال: ${sessions}
      </text>
    `;

    function drawColumn(items, x) {
        let y = headerHeight + 20;

        for (const section of items) {
            const h = cardHeight(section);

            svg += `
              <rect x="${x}" y="${y}" width="${cardWidth}" height="${h}"
                rx="25" fill="url(#card)" stroke="#00d6bd" stroke-width="3"/>

              <rect x="${x + 4}" y="${y + 4}"
                width="${cardWidth - 8}" height="76"
                rx="20" fill="#0b4550"/>

              <text x="${x + cardWidth / 2}" y="${y + 51}"
                text-anchor="middle" font-family="DejaVu Sans,Arial"
                font-size="27" font-weight="bold" fill="#d7ff63">
                ${esc(section.icon)}  ${esc(section.title)}
                (${section.commands.length})
              </text>
            `;

            section.commands.forEach((cmd, index) => {
                const col = index % 2;
                const row = Math.floor(index / 2);
                const commandX = x + 35 + col * 330;
                const commandY = y + 125 + row * 43;

                svg += `
                  <text x="${commandX}" y="${commandY}"
                    font-family="DejaVu Sans,Arial" font-size="23"
                    fill="#ffffff">⬡ !${esc(cmd)}</text>
                `;
            });

            y += h + 25;
        }
    }

    function allCount(items) {
        return items.reduce((sum, section) =>
            sum + section.commands.length, 0);
    }

    drawColumn(columns[0], leftX);
    drawColumn(columns[1], rightX);

    svg += `
      <line x1="70" y1="${height - 100}" x2="1430" y2="${height - 100}"
        stroke="#00e5c0" stroke-width="3"/>
      <text x="750" y="${height - 55}" text-anchor="middle"
        font-family="DejaVu Sans,Arial" font-size="24"
        fill="#d7ff63" font-weight="bold">
        POWERED BY SULTAN SHIRZAI PANJSHIRI
      </text>
    </svg>`;

    return { svg, height };
}

async function rotateReaction(sock, m, from) {
    const emojis = ["👑", "⚡", "🔥", "💎"];
    try {
        for (let i = 0; i < emojis.length; i++) {
            await sock.sendMessage(from, {
                react: { text: emojis[i], key: m.key }
            });
            if (i < emojis.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 3000));
            }
        }
    } catch (error) {
        console.log("MENU REACTION:", error.message);
    }
}

export default async function menu(sock, from, body, m, args) {
    try {
        const pushname = m?.pushName || "کاربر";
        const { all, sections } = collectCommands();
        const { time, greeting } = getAfghanistanTime();
        const sessions = Number(globalThis.activeSockets?.size || 0);

        const { svg } = makeMenuSvg(
            sections, pushname, time, greeting, sessions
        );

        const menuBuffer = await sharp(Buffer.from(svg))
            .png()
            .toBuffer();

        // واکنش‌ها در پس‌زمینه اجرا می‌شوند تا ارسال منو منتظر نماند.
        void rotateReaction(sock, m, from);

        await sock.sendMessage(from, {
            image: menuBuffer,
            caption:
                `👑 *SULTAN SHIRZAI PANJSHIRI*\n` +
                `🤖 *RAEES SULTAN BOT*\n` +
                `👤 ${pushname}\n` +
                `📦 تعداد دستورات: ${all.length}\n` +
                `🔌 سیشن‌های فعال ربات: ${sessions}\n` +
                `🕒 وقت افغانستان: ${time}\n` +
                `✨ ${greeting}`,
            templateButtons: [
                {
                    index: 1,
                    urlButton: {
                        displayText: "📢 کانال رسمی",
                        url: CHANNEL
                    }
                },
                {
                    index: 2,
                    urlButton: {
                        displayText: "👑 ارتباط با مالک",
                        url: OWNER
                    }
                }
            ]
        }, { quoted: m });

    } catch (error) {
        console.error("MENU ERROR:", error);
        await sock.sendMessage(from, {
            text: "❌ منو ساخته نشد. لطفاً دوباره تلاش کن."
        }, { quoted: m });
    }
}
