import { Markup, Scenes } from 'telegraf';
import {
  fetchEventReadiness,
  generatePassForEvent,
  getDocLabel,
  joinEventById,
  lookupEventByRoomCode
} from '../services/backendAdapter.js';
import { processAndStoreTelegramDocument } from '../services/fileHandler.js';
import { renderPassQrPng } from '../services/qrRender.js';
import { checkDocUploadRateLimit, checkEventCodeRateLimit } from '../services/rateLimit.js';
import { resolveLinkedUser, setLastEventForChat } from '../services/telegramLink.js';

function logBotOutcome(chatId, action, startedAt, extra = '') {
  const ms = Date.now() - startedAt;
  console.info(`[telegram-bot] chatId=${chatId} action=${action} durationMs=${ms}${extra ? ` ${extra}` : ''}`);
}

export function formatEventSummary(event) {
  const lines = [
    `*${event.name}*`,
    event.organizerName ? `Organizer: ${event.organizerName}` : null,
    event.date ? `Date: ${new Date(event.date).toISOString().slice(0, 10)}` : null,
    event.venue ? `Venue: ${event.venue}` : null,
    event.reportingTime ? `Reporting time: ${event.reportingTime}` : null,
    `Room Code: \`${event.roomId}\``,
    '',
    '*Required documents:*'
  ].filter(Boolean);

  for (const doc of event.requiredDocs || []) {
    const tag = doc.mandatory ? 'Mandatory' : 'Optional';
    const note = doc.notes ? ` — ${doc.notes}` : '';
    lines.push(`• ${getDocLabel(doc.type)} (${tag})${note}`);
  }
  return lines.join('\n');
}

export function formatReadinessChecklist(readiness = []) {
  const lines = ['*Vault readiness check:*'];
  for (const item of readiness) {
    const label = getDocLabel(item.type);
    if (item.status === 'missing') {
      const reqTag = item.mandatory ? 'Mandatory' : 'Optional';
      const note = item.notes ? ` — ${item.notes}` : '';
      lines.push(`❌ ${label} (${reqTag})${note}`);
    } else if (item.status === 'problem') {
      lines.push(`⚠️ ${label} (Needs attention — problem detected)`);
    } else {
      const trustTag = item.source === 'digilocker-verified' ? 'government verified' : 'self-declared';
      lines.push(`✅ ${label} (${trustTag})`);
    }
  }
  return lines.join('\n');
}

export function getMissingMandatoryItems(readiness = []) {
  return readiness.filter((item) => item.mandatory && item.status === 'missing');
}

function formatExpiryCountdown(expiresAtIso) {
  const diffSec = Math.max(0, Math.floor((new Date(expiresAtIso).getTime() - Date.now()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  return `${h}h ${m}m`;
}

async function promptNextMissingDoc(ctx) {
  const missing = ctx.wizard.state.missingDocs || [];
  const idx = ctx.wizard.state.currentMissingIndex || 0;
  if (idx >= missing.length) {
    return false;
  }
  const current = missing[idx];
  const label = getDocLabel(current.type);
  const note = current.notes ? `\nNote: ${current.notes}` : '';
  await ctx.reply(
    `Step ${idx + 1} of ${missing.length}: Please send your *${label}* as a photo or file (JPEG, PNG, WebP, or PDF, max 8 MB).${note}`,
    {
      parse_mode: 'Markdown',
      ...Markup.inlineKeyboard([[Markup.button.callback('Cancel', 'wizard_cancel')]])
    }
  );
  return true;
}

async function promptForPin(ctx) {
  ctx.wizard.selectStep(3);
  await ctx.reply(
    'All mandatory documents are ready!\n\nChoose a 4 to 6 digit PIN for this pass and send it as text.\n\n⚠️ Remember this PIN — you\'ll need to tell it to the person checking you in.',
    Markup.inlineKeyboard([[Markup.button.callback('Cancel', 'wizard_cancel')]])
  );
}

async function handleRoomCodeLookup(ctx, roomCode) {
  const chatId = String(ctx.chat.id);
  const t0 = Date.now();
  const linked = await resolveLinkedUser(chatId);
  if (!linked) {
    await ctx.reply('Please link your TrustPass account first using `/link <code>` from your web dashboard.', {
      parse_mode: 'Markdown'
    });
    return ctx.scene.leave();
  }

  const rl = checkEventCodeRateLimit(chatId);
  if (!rl.allowed) {
    logBotOutcome(chatId, 'event_lookup_rate_limited', t0);
    await ctx.reply(`Too many event code attempts. Please try again in ${rl.retryAfterMin} minute(s).`);
    return ctx.scene.leave();
  }

  const lookupRes = await lookupEventByRoomCode(linked.user, roomCode);
  if (!lookupRes.success || !lookupRes.data?.event) {
    logBotOutcome(chatId, 'event_lookup_not_found', t0);
    await ctx.reply('No open event found for this code. Double-check the Room ID and try `/event <ROOM_CODE>` again.', {
      parse_mode: 'Markdown'
    });
    return ctx.scene.leave();
  }

  const event = lookupRes.data.event;
  if (event.status !== 'active') {
    logBotOutcome(chatId, 'event_lookup_closed', t0);
    await ctx.reply('No open event found for this code (this event is closed).');
    return ctx.scene.leave();
  }

  await ctx.reply(formatEventSummary(event), { parse_mode: 'Markdown' });

  const joinRes = await joinEventById(linked.user, event.id);
  if (!joinRes.success) {
    await ctx.reply(`Could not join event: ${joinRes.error || 'Unknown error'}`);
    return ctx.scene.leave();
  }
  await setLastEventForChat(chatId, event.id);

  const readinessRes = await fetchEventReadiness(linked.user, event.id);
  if (!readinessRes.success || !readinessRes.data) {
    await ctx.reply(`Could not check vault readiness: ${readinessRes.error || 'Unknown error'}`);
    return ctx.scene.leave();
  }

  const { readiness, readinessPercentage } = readinessRes.data;
  const missingDocs = getMissingMandatoryItems(readiness);

  ctx.wizard.state.eventId = event.id;
  ctx.wizard.state.eventName = event.name;
  ctx.wizard.state.missingDocs = missingDocs;
  ctx.wizard.state.currentMissingIndex = 0;

  await ctx.reply(
    `${formatReadinessChecklist(readiness)}\n\nReadiness: *${readinessPercentage}%*`,
    { parse_mode: 'Markdown' }
  );
  logBotOutcome(chatId, 'event_joined_readiness', t0, `missing=${missingDocs.length}`);

  if (missingDocs.length === 0) {
    await promptForPin(ctx);
    return;
  }

  ctx.wizard.selectStep(1);
  await ctx.reply(
    `You have ${missingDocs.length} missing mandatory document(s).`,
    Markup.inlineKeyboard([
      [Markup.button.callback('Upload missing documents', 'wizard_start_uploads')],
      [Markup.button.callback('Cancel', 'wizard_cancel')]
    ])
  );
}

export const joinEventScene = new Scenes.WizardScene(
  'join-event',
  // Step 0: Wait for Room Code text (or immediately process if passed in scene state)
  async (ctx) => {
    const initialCode = ctx.wizard.state?.initialRoomCode;
    if (initialCode) {
      delete ctx.wizard.state.initialRoomCode;
      return handleRoomCodeLookup(ctx, initialCode);
    }
    if (ctx.message && 'text' in ctx.message) {
      const text = ctx.message.text.trim();
      if (text.startsWith('/cancel')) {
        await ctx.reply('Flow cancelled. Use `/event <ROOM_CODE>` or `/status` anytime.', { parse_mode: 'Markdown' });
        return ctx.scene.leave();
      }
      return handleRoomCodeLookup(ctx, text);
    }
    await ctx.reply('Please send the event Room ID as text (for example `ABC123`), or send `/cancel`.', {
      parse_mode: 'Markdown'
    });
  },
  // Step 1: Wait for "Upload missing documents" or "Cancel" inline button
  async (ctx) => {
    await ctx.reply('Please tap "Upload missing documents" or "Cancel" above (or send `/cancel`).', {
      parse_mode: 'Markdown'
    });
  },
  // Step 2: Receive missing documents one at a time
  async (ctx) => {
    const chatId = String(ctx.chat.id);
    const t0 = Date.now();
    const linked = await resolveLinkedUser(chatId);
    if (!linked) {
      await ctx.reply('Your session is not linked. Run `/link <code>` first.', { parse_mode: 'Markdown' });
      return ctx.scene.leave();
    }

    if (ctx.message && 'text' in ctx.message && ctx.message.text.trim().startsWith('/cancel')) {
      await ctx.reply('Upload flow cancelled. Your already-uploaded documents are saved in your vault.');
      return ctx.scene.leave();
    }

    const msg = ctx.message || {};
    let fileId = null;
    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      fileId = msg.photo[msg.photo.length - 1].file_id;
    } else if (msg.document?.file_id) {
      fileId = msg.document.file_id;
    }

    if (!fileId) {
      await ctx.reply('Please send a photo or file attachment (JPEG, PNG, WebP, or PDF). Plain text cannot be used as a document.');
      return;
    }

    const rl = checkDocUploadRateLimit(chatId);
    if (!rl.allowed) {
      logBotOutcome(chatId, 'doc_upload_rate_limited', t0);
      await ctx.reply(`Upload rate limit reached (max 20/hour). Please try again in ${rl.retryAfterMin} minute(s).`);
      return;
    }

    const missing = ctx.wizard.state.missingDocs || [];
    const idx = ctx.wizard.state.currentMissingIndex || 0;
    const targetDoc = missing[idx];
    if (!targetDoc) {
      await promptForPin(ctx);
      return;
    }

    const label = getDocLabel(targetDoc.type);
    await ctx.reply(`Encrypting and verifying your ${label}...`);

    try {
      const fileLink = await ctx.telegram.getFileLink(fileId);
      const stored = await processAndStoreTelegramDocument({
        fileUrl: fileLink.href,
        docType: targetDoc.type,
        user: linked.user
      });

      if (!stored.success) {
        logBotOutcome(chatId, 'doc_upload_failed', t0, `docType=${targetDoc.type}`);
        await ctx.reply(`❌ Could not accept ${label}: ${stored.error}\nPlease resend a valid photo or PDF.`);
        return;
      }

      // Re-run readiness check for this event and verify this document matches
      const readinessRes = await fetchEventReadiness(linked.user, ctx.wizard.state.eventId);
      if (!readinessRes.success || !readinessRes.data) {
        await ctx.reply(`Saved ${label}, but could not verify readiness: ${readinessRes.error || 'Unknown error'}`);
        return;
      }

      const itemStatus = readinessRes.data.readiness.find((r) => r.type === targetDoc.type);
      if (!itemStatus || itemStatus.status === 'missing') {
        await ctx.reply(`❌ ${label} was uploaded, but did not satisfy the event requirement. Please resend.`);
        return;
      }
      if (itemStatus.status === 'problem') {
        await ctx.reply(`⚠️ ${label} was saved, but a mismatch/problem was detected. You can resend a clearer document or check your web vault.`);
        return;
      }

      logBotOutcome(chatId, 'document_uploaded', t0, `docType=${targetDoc.type}`);
      await ctx.reply(`✅ ${label} added and matches the requirement`);

      ctx.wizard.state.currentMissingIndex = idx + 1;
      const hasMore = await promptNextMissingDoc(ctx);
      if (hasMore) return;

      // Re-run full readiness check before pass generation (never assume linearly)
      const fullCheck = await fetchEventReadiness(linked.user, ctx.wizard.state.eventId);
      const remaining = getMissingMandatoryItems(fullCheck.data?.readiness || []);
      if (remaining.length > 0) {
        ctx.wizard.state.missingDocs = remaining;
        ctx.wizard.state.currentMissingIndex = 0;
        await promptNextMissingDoc(ctx);
        return;
      }

      await promptForPin(ctx);
    } catch (err) {
      logBotOutcome(chatId, 'doc_upload_error', t0, `docType=${targetDoc.type}`);
      await ctx.reply(`❌ Upload failed (${err?.message || 'unexpected error'}). Please resend your ${label}.`);
    }
  },
  // Step 3: Receive 4-6 digit PIN and generate pass + QR PNG
  async (ctx) => {
    const chatId = String(ctx.chat.id);
    const t0 = Date.now();
    const linked = await resolveLinkedUser(chatId);
    if (!linked) {
      await ctx.reply('Please link your TrustPass account first using `/link <code>`.', { parse_mode: 'Markdown' });
      return ctx.scene.leave();
    }

    if (!ctx.message || !('text' in ctx.message)) {
      await ctx.reply('Please send a 4 to 6 digit numeric PIN as text (for example `4829`).', {
        parse_mode: 'Markdown'
      });
      return;
    }

    const pin = ctx.message.text.trim();
    if (pin.startsWith('/cancel')) {
      await ctx.reply('Pass generation cancelled. Your documents remain saved in your vault.');
      return ctx.scene.leave();
    }
    if (!/^\d{4,6}$/.test(pin)) {
      await ctx.reply('PIN must be 4 to 6 digits (numbers only). Please try again.');
      return;
    }

    const passRes = await generatePassForEvent({
      user: linked.user,
      eventId: ctx.wizard.state.eventId,
      pin
    });

    if (!passRes.success || !passRes.data) {
      logBotOutcome(chatId, 'pass_generation_failed', t0);
      await ctx.reply(`❌ Could not generate pass: ${passRes.error || 'Unknown error'}`);
      return ctx.scene.leave();
    }

    const { passId, shortCode, merkleRoot, expiresAt } = passRes.data;
    const qrPng = await renderPassQrPng({ passId, shortCode, merkleRoot });
    const countdown = formatExpiryCountdown(expiresAt);

    logBotOutcome(chatId, 'pass_generated', t0, `eventId=${ctx.wizard.state.eventId}`);

    await ctx.replyWithPhoto(
      { source: qrPng, filename: `trustpass-${shortCode}.png` },
      {
        caption: [
          `🎉 You're all set. Your entry pass for *${ctx.wizard.state.eventName}* is ready.`,
          '',
          `Short Code: \`${shortCode}\``,
          `Expires in: ${countdown}`,
          'Remember your PIN — you\'ll need to tell it to the person checking you in.'
        ].join('\n'),
        parse_mode: 'Markdown'
      }
    );

    return ctx.scene.leave();
  }
);

joinEventScene.action('wizard_start_uploads', async (ctx) => {
  await ctx.answerCbQuery();
  ctx.wizard.selectStep(2);
  const started = await promptNextMissingDoc(ctx);
  if (!started) {
    await promptForPin(ctx);
  }
});

joinEventScene.action('wizard_cancel', async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply('Cancelled. Send `/event <ROOM_CODE>` or `/status` anytime.', { parse_mode: 'Markdown' });
  return ctx.scene.leave();
});
