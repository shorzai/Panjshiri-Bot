import fs from 'node:fs';

const CHANNEL = 'https://whatsapp.com/channel/0029VbDOqY8DOQIcTC1Epm2H';
const OWNER = 'https://wa.me/93794384087';

const categories = {
  ai: {
    title: '🤖 AI CONTROL CENTER',
    description: 'ابزارهای هوش مصنوعی',
    commands: [
      'aiimage', 'aiimage2', 'aiedit2', 'editphoto',
      'airemovebg2', 'aicolorize2', 'aiupscale2',
      'headshot', 'faceswap', 'aivideo', 'aivideo2',
      'aivoice', 'deepseek', 'gpt', 'mathai'
    ]
  },
  download: {
    title: '📥 DOWNLOAD CENTER',
    description: 'دانلود موزیک، ویدیو و فایل',
    commands: [
      'play', 'play2', 'play3', 'video', 'video2',
      'download', 'ytdl', 'movie', 'spotify', 'apk'
    ]
  },
  security: {
    title: '🛡️ SECURITY CENTER',
    description: 'امنیت و محافظت',
    commands: [
      'antilink', 'antibad', 'badword', 'antispam',
      'antidelete', 'anticall', 'antireply', 'ban',
      'unban', 'block', 'unblock', 'virus', 'virose'
    ]
  },
  group: {
    title: '👥 GROUP MANAGEMENT',
    description: 'مدیریت گروه',
    commands: [
      'group', 'add', 'kick', 'promote', 'demote',
      'tagall', 'hidetag', 'listadmin', 'linkgc',
      'subject', 'desc', 'welcome', 'close', 'open'
    ]
  },
  fun: {
    title: '🎮 FUN & ENTERTAINMENT',
    description: 'سرگرمی و بازی',
    commands: [
      'fun', 'meme', 'joke', 'truth', 'dare',
      'roast', 'love', 'rpg', 'mafia', 'hunt',
      'gamble', 'emoji', 'emojimix', 'animeai'
    ]
  },
  tools: {
    title: '⚙️ SMART TOOLS',
    description: 'ابزارهای کاربردی',
    commands: [
      'calc', 'translate', 'weather', 'weather2',
      'news', 'qr', 'ocr', 'pdf', 'pdf2',
      'sticker', 'tts', 'dict', 'shorten',
      'ipinfo', 'dns', 'whois', 'ping'
    ]
  },
  owner: {
    title: '👑 OWNER & BOT',
    description: 'اطلاعات و امکانات ربات',
    commands: [
      'owner', 'alive', 'info', 'profile',
      'runtime', 'uptime', 'stats', 'broadcast',
      'setname', 'autobio', 'autochat'
    ]
  }
};

function availableCommands() {
  return new Set(
    fs.readdirSync(new URL('.', import.meta.url))
      .filter(file => file.endsWith('.js'))
      .map(file => file.slice(0, -3).toLowerCase())
  );
}

function getTime() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kabul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(new Date());
}

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kabul',
      hour: 'numeric',
      hour12: false
    }).format(new Date())
  );

  if (hour >= 5 && hour < 12) return 'صبح بخیر ☀️';
  if (hour >= 12 && hour < 17) return 'ظهر بخیر 🌤️';
  if (hour >= 17 && hour < 20) return 'شام بخیر 🌇';
  return 'شب خوش 🌙';
}

async function sendList(sock, from, m, title, description, rows) {
  const sections = [];

  for (let i = 0; i < rows.length; i += 10) {
    sections.push({
      title: i === 0 ? title : `MORE OPTIONS ${Math.floor(i / 10) + 1}`,
      rows: rows.slice(i, i + 10)
    });
  }

  await sock.sendMessage(from, {
    text: description,
    footer: '♛ SULTAN SHIRZAI PANJSHIRI',
    title,
    buttonText: '✦ SELECT OPTION',
    sections
  }, { quoted: m });
}

export default async function menu2(sock, from, body, m, args = []) {
  const action = String(args[0] || '').toLowerCase();
  const available = availableCommands();

  // Execute a command selected from the interactive menu.
  if (action === 'run') {
    const name = String(args[1] || '').toLowerCase();

    if (!/^[a-z0-9_-]+$/.test(name) || !available.has(name)) {
      return sock.sendMessage(from, {
        text: '❌ این دستور موجود نیست.'
      }, { quoted: m });
    }

    try {
      const module = await import(new URL(`${name}.js`, import.meta.url));
      if (typeof module.default !== 'function') {
        throw new Error('Command export not found');
      }

      return await module.default(sock, from, `!${name}`, m, []);
    } catch (error) {
      console.error('MENU2 COMMAND ERROR:', name, error);
      return sock.sendMessage(from, {
        text: '❌ اجرای این دستور ممکن نشد.'
      }, { quoted: m });
    }
  }

  // Show all available commands.
  if (action === 'all') {
    const names = [...available]
      .filter(name => name !== 'menu2' && name !== 'm')
      .sort();

    const rows = names.map(name => ({
      title: `!${name}`,
      description: 'اجرای دستور',
      rowId: `!menu2 run ${name}`
    }));

    return sendList(
      sock, from, m,
      '📚 ALL COMMANDS',
      `مجموع دستورات: ${names.length}`,
      rows
    );
  }

  // Show a category submenu.
  if (categories[action]) {
    const category = categories[action];

    const names = category.commands.filter(name => available.has(name));

    const rows = names.map(name => ({
      title: `!${name}`,
      description: 'برای اجرای این دستور انتخاب کن',
      rowId: `!menu2 run ${name}`
    }));

    rows.push({
      title: '↩️ BACK TO MAIN MENU',
      description: 'بازگشت به منوی اصلی',
      rowId: '!menu2'
    });

    return sendList(
      sock, from, m,
      category.title,
      category.description,
      rows
    );
  }

  // Main menu.
  const total = [...available].filter(
    name => name !== 'menu2' && name !== 'm'
  ).length;

  const sessions = globalThis.activeSockets?.size ?? 0;

  const rows = Object.entries(categories).map(([key, category]) => ({
    title: category.title,
    description: category.description,
    rowId: `!menu2 ${key}`
  }));

  rows.push({
    title: '📚 ALL COMMANDS',
    description: `نمایش تمام ${total} دستور`,
    rowId: '!menu2 all'
  });

  rows.push({
    title: '📢 OFFICIAL CHANNEL',
    description: 'کانال رسمی سلطان',
    rowId: '!menu2 channel'
  });

  rows.push({
    title: '👑 OWNER SUPPORT',
    description: 'ارتباط با مالک ربات',
    rowId: '!menu2 ownerlink'
  });

  if (action === 'channel') {
    return sock.sendMessage(from, {
      text: `📢 کانال رسمی:\n${CHANNEL}`
    }, { quoted: m });
  }

  if (action === 'ownerlink') {
    return sock.sendMessage(from, {
      text: `👑 ارتباط با مالک:\n${OWNER}`
    }, { quoted: m });
  }

  const user = m?.pushName || 'دوست عزیز';

  return sendList(
    sock,
    from,
    m,
    '♛ SULTAN CONTROL CENTER',
    `👑 SULTAN SHIRZAI PANJSHIRI

سلام ${user}!
${greeting()}

━━━━━━━━━━━━━━━━━━
🟢 BOT STATUS: ONLINE
🔗 ACTIVE SESSIONS: ${sessions}
📚 COMMANDS: ${total}
🕒 KABUL TIME: ${getTime()}
━━━━━━━━━━━━━━━━━━

به مرکز کنترل سلطان خوش آمدی.
برای ورود به هر بخش، آن را انتخاب کن.`,
    rows
  );
}
