import { Markup, Scenes, Telegraf, session } from 'telegraf';
import { connectToDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import Event from '../src/models/Event.js';
import {
  formatReadinessChecklist,
  getMissingMandatoryItems,
  joinEventScene
} from './scenes/joinEvent.js';
import { getStudentEventStatus } from './services/backendAdapter.js';
import { checkLinkRateLimit } from './services/rateLimit.js';
import { redeemLinkCode, resolveLinkedUser } from './services/telegramLink.js';

const START_MESSAGE = [
  'Welcome to *TrustPass Bot*!',
  '',
  'Use this bot to join an event with its Room ID, check which documents are already in your vault, upload missing ones, and get your PIN-locked QR entry pass right in Telegram.',
  '',
  '⚠️ *Privacy notice:* Documents sent through Telegram pass through Telegram\'s and our bot\'s servers before encryption, unlike the website where encryption happens on your device before anything is sent.',
  '',
  'To get started:',
  '1. Open your TrustPass web dashboard and click *Link Telegram* in your account menu.',
  '2. Send `/link <6-CHAR-CODE>` here.'
].join('\n');

export function createBot(token = env.BOT_TOKEN) {
  if (!token) {
    throw new Error('BOT_TOKEN is not configured');
  }

  const bot = new Telegraf(token);
  const stage = new Scenes.Stage([joinEventScene]);

  bot.use(session());
  bot.use(stage.middleware());

  bot.start(async (ctx) => {
    await ctx.reply(START_MESSAGE, { parse_mode: 'Markdown' });
  });

  bot.command('link', async (ctx) => {
    const rl = checkLinkRateLimit(ctx.chat.id);
    if (!rl.allowed) {
      await ctx.reply(`Too many link attempts. Please wait ${rl.retryAfterMin} minute(s) and try again.`);
      return;
    }

    const parts = ctx.message.text.trim().split(/\s+/);
    const code = parts[1];
    if (!code) {
      await ctx.reply('Usage: `/link <6-CHAR-CODE>` (get your code from the TrustPass web dashboard).', {
        parse_mode: 'Markdown'
      });
      return;
    }

    const res = await redeemLinkCode(ctx.chat.id, code);
    if (res.error) {
      await ctx.reply(`❌ ${res.error}`);
      return;
    }

    console.info(`[telegram-bot] chatId=${ctx.chat.id} action=account_linked`);
    await ctx.reply(
      `✅ Linked as *${res.user.name}*`,
      {
        parse_mode: 'Markdown',
        ...Markup.inlineKeyboard([[Markup.button.callback('Join an event', 'prompt_join_event')]])
      }
    );
  });

  bot.action('prompt_join_event', async (ctx) => {
    await ctx.answerCbQuery();
    const linked = await resolveLinkedUser(ctx.chat.id);
    if (!linked) {
      await ctx.reply('Please link your TrustPass account first using `/link <code>`.', { parse_mode: 'Markdown' });
      return;
    }
    await ctx.scene.enter('join-event');
  });

  bot.command('event', async (ctx) => {
    const linked = await resolveLinkedUser(ctx.chat.id);
    if (!linked) {
      await ctx.reply('Please link your TrustPass account first using `/link <code>` from your web dashboard.', {
        parse_mode: 'Markdown'
      });
      return;
    }

    const parts = ctx.message.text.trim().split(/\s+/);
    const roomCode = parts[1] || '';
    await ctx.scene.enter('join-event', roomCode ? { initialRoomCode: roomCode } : {});
  });

  bot.command('cancel', async (ctx) => {
    await ctx.scene.leave();
    await ctx.reply('Flow cancelled. Use `/event <ROOM_CODE>` or `/status` anytime.', { parse_mode: 'Markdown' });
  });

  bot.command('status', async (ctx) => {
    const linked = await resolveLinkedUser(ctx.chat.id);
    if (!linked) {
      await ctx.reply('Not linked yet. Generate a code on your web dashboard and send `/link <code>`.', {
        parse_mode: 'Markdown'
      });
      return;
    }

    const eventId = ctx.scene?.state?.eventId || linked.lastEventId;
    if (!eventId) {
      await ctx.reply(
        `Linked as *${linked.user.name}*. You haven't joined an event yet.\nSend \`/event <ROOM_CODE>\` to start.`,
        {
          parse_mode: 'Markdown',
          ...Markup.inlineKeyboard([[Markup.button.callback('Join an event', 'prompt_join_event')]])
        }
      );
      return;
    }

    const event = await Event.findById(eventId).select('name roomId').lean();
    if (!event) {
      await ctx.reply('Send `/event <ROOM_CODE>` to join an event.', { parse_mode: 'Markdown' });
      return;
    }

    const { readinessRes, activePass } = await getStudentEventStatus(linked.user, event._id);
    if (activePass) {
      const diffMin = Math.max(0, Math.round((new Date(activePass.expiresAt).getTime() - Date.now()) / 60_000));
      await ctx.reply(
        `Event: *${event.name}* (\`${event.roomId}\`)\nPass status: *Active*\nShort Code: \`${activePass.shortCode}\`\nExpires in: ~${diffMin} min`,
        { parse_mode: 'Markdown' }
      );
      return;
    }

    const readiness = readinessRes.data?.readiness || [];
    const missing = getMissingMandatoryItems(readiness);
    await ctx.reply(
      `Event: *${event.name}* (\`${event.roomId}\`)\n${formatReadinessChecklist(readiness)}\n\n${
        missing.length === 0
          ? 'All mandatory docs are ready! Send `/event ' + event.roomId + '` to set your PIN and generate your pass.'
          : `${missing.length} mandatory doc(s) remaining. Send \`/event ${event.roomId}\` to resume uploading.`
      }`,
      { parse_mode: 'Markdown' }
    );
  });

  // Catch-all for unlinked users sending any other message/file
  bot.on('message', async (ctx) => {
    const linked = await resolveLinkedUser(ctx.chat.id);
    if (!linked) {
      await ctx.reply('Please link your TrustPass account first using `/link <code>` from your web dashboard.', {
        parse_mode: 'Markdown'
      });
      return;
    }
    await ctx.reply(
      'Send `/event <ROOM_CODE>` to join an event, or `/status` to check your progress.',
      {
        parse_mode: 'Markdown',
        ...Markup.inlineKeyboard([[Markup.button.callback('Join an event', 'prompt_join_event')]])
      }
    );
  });

  bot.catch((err, ctx) => {
    console.error(`[telegram-bot] chatId=${ctx?.chat?.id ?? 'unknown'} error=${err?.message || 'unknown'}`);
  });

  return bot;
}

export async function startBot() {
  await connectToDatabase();
  const bot = createBot();
  await bot.launch();
  console.info(`TrustPass Telegram bot started (@${env.BOT_USERNAME})`);

  const shutdown = (signal) => {
    bot.stop(signal);
    process.exit(0);
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('bot.js')) {
  startBot().catch((err) => {
    console.error('Failed to start TrustPass Telegram bot:', err?.message || err);
    process.exit(1);
  });
}
