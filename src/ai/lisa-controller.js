import {
  buildLisaSystemInstruction,
  normalizeAudienceMode,
  normalizeLisaLanguage,
} from './lisa-personality.js';
import {
  buildOfflineGuidance,
  extractSessionEntities,
  findRelevantKnowledge,
} from './lisa-knowledge.js';
import { inspectUserInput, sanitizeAssistantOutput } from './lisa-safety.js';
import { createGeminiTextProvider } from './gemini-text-provider.js';

/**
 * LISA Conversation Controller (Hybrid Gemini + Grounded RAG + Entity Memory)
 * ---------------------------------------------------------------------------
 * Coordinates safety checks, audience/language personality, CyberShield 360
 * knowledge grounding, tracked session entities (amounts/platforms/roles),
 * rolling summarization, interrupted-turn markers, and safe offline fallback.
 */

/**
 * Filter sensitive credentials, contact details, or Junior PII from historical
 * text before passing bounded continuity context to Live Voice.
 */
function sanitizeSeedText(rawText) {
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const safetyCheck = inspectUserInput(clean, { audienceMode: 'junior', language: 'en' });
  if (!safetyCheck.allowed && safetyCheck.reason !== 'empty') {
    return '[Sensitive details withheld]';
  }

  let redacted = clean
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email redacted]')
    .replace(/\b[a-z0-9._-]{2,}@[a-z]{2,}\b/gi, '[upi-id redacted]')
    .replace(/\b(?:otp|upi\s*pin|atm\s*pin|mpin|cvv|cvc|password|passcode)\b\s*(?:is|:|=)?\s*[A-Za-z0-9*#-]{3,16}/gi, '[secret redacted]')
    .replace(/\b(?:address|house\s*no|street|pincode|pin\s*code|school)\b[^.;\n]*/gi, '[personal info redacted]')
    .replace(/(?:\+?\d[\d\s-]{6,16}\d)/g, (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits === '1930' || digits.length < 7) return match;
      return '[number redacted]';
    });

  return redacted;
}

export function createLisaController({ textProvider } = {}) {
  const provider = textProvider || createGeminiTextProvider();
  let messages = []; // Canonical strictly session-only in-memory transcript
  let conversationGeneration = 1;
  let turnSeq = 0;
  let messageSeq = 0;
  let lastTimestamp = 0;
  let activeChapterId = null;
  let previousChapterId = null;
  let lastAssistantText = '';
  let lastWasInterrupted = false;
  let sessionEntities = extractSessionEntities('');
  let syncedEventIds = new Set();
  let scopedTurnMessages = new Map(); // `${turnId}:${role}` -> canonical message object

  function nextTurnId() {
    turnSeq += 1;
    return `turn-${conversationGeneration}-${turnSeq}`;
  }

  function nextMessageId(role) {
    messageSeq += 1;
    return `msg-${conversationGeneration}-${messageSeq}-${role}`;
  }

  function nextTimestamp() {
    const now = Date.now();
    lastTimestamp = now > lastTimestamp ? now : lastTimestamp + 1;
    return lastTimestamp;
  }

  function appendCanonicalMessage({
    id,
    eventId,
    turnId,
    role,
    text,
    channel = 'text',
    completionState = 'complete',
    safetyStatus = 'clean',
    kind,
    source,
    modelName,
    topicId,
    sources,
    errorKind,
    errorMessage,
    interrupted = false,
  }) {
    const msgId = id || nextMessageId(role);
    const entry = {
      id: msgId,
      messageId: msgId,
      eventId: eventId || msgId,
      turnId: turnId || nextTurnId(),
      role,
      text,
      channel,
      timestamp: nextTimestamp(),
      completionState,
      safetyStatus,
      kind: kind || (role === 'user' ? 'user' : 'ai'),
      source: source || (role === 'user' ? 'user' : 'gemini'),
      ...(modelName ? { modelName } : {}),
      ...(topicId ? { topicId } : {}),
      ...(Array.isArray(sources) && sources.length > 0 ? { sources } : {}),
      ...(errorKind ? { errorKind } : {}),
      ...(errorMessage ? { errorMessage } : {}),
      ...(interrupted ? { interrupted: true } : {}),
    };

    messages.push(entry);
    if (messages.length > 120) {
      messages = messages.slice(-120);
    }
    if (entry.eventId) syncedEventIds.add(entry.eventId);
    if (entry.turnId) scopedTurnMessages.set(`${entry.turnId}:${entry.role}`, entry);
    return entry;
  }

  function clearConversation() {
    conversationGeneration += 1;
    messages = [];
    turnSeq = 0;
    messageSeq = 0;
    lastTimestamp = 0;
    activeChapterId = null;
    previousChapterId = null;
    lastAssistantText = '';
    lastWasInterrupted = false;
    sessionEntities = extractSessionEntities('');
    syncedEventIds.clear();
    scopedTurnMessages.clear();
    provider.resetSession();
    return conversationGeneration;
  }

  function getMessages() {
    return messages.slice();
  }

  function getVoiceSeedContext({ maxChars = 750 } = {}) {
    const cleanTurns = [];
    let skippedBlockedCount = 0;

    for (const msg of messages) {
      if (msg.channel === 'pipecat-voice') continue;
      if (
        msg.safetyStatus === 'blocked' ||
        msg.kind === 'safety-warning' ||
        msg.completionState === 'blocked'
      ) {
        skippedBlockedCount += 1;
        continue;
      }
      const safeSnippet = sanitizeSeedText(msg.text);
      if (!safeSnippet || safeSnippet === '[Sensitive details withheld]') {
        skippedBlockedCount += 1;
        continue;
      }
      const speaker = msg.role === 'user' ? 'User' : 'LISA';
      const note = msg.interrupted ? ' [interrupted]' : '';
      cleanTurns.push(`${speaker}: ${safeSnippet.slice(0, 85)}${note}`);
    }

    const recentTurns = cleanTurns.slice(-4);
    const rawSummary = provider.getSummary?.() || '';
    const safeSummary = rawSummary ? sanitizeSeedText(rawSummary).slice(0, 180) : '';

    const entityParts = [];
    if (sessionEntities.amounts.length) {
      entityParts.push(`Amounts: ${sanitizeSeedText(sessionEntities.amounts.join(', '))}`);
    }
    if (sessionEntities.platforms.length) {
      entityParts.push(`Platforms: ${sanitizeSeedText(sessionEntities.platforms.join(', '))}`);
    }
    if (sessionEntities.roles.length) {
      entityParts.push(`Roles: ${sanitizeSeedText(sessionEntities.roles.join(', '))}`);
    }
    if (sessionEntities.actions.length) {
      entityParts.push(`Actions: ${sanitizeSeedText(sessionEntities.actions.join(', '))}`);
    }

    if (recentTurns.length === 0 && !safeSummary && !activeChapterId && entityParts.length === 0) {
      return {
        text: '',
        charLength: 0,
        turnCount: 0,
        skippedBlockedCount,
        activeChapterId,
        conversationGeneration,
      };
    }

    const lines = [
      activeChapterId ? `Active topic: ${activeChapterId}` : '',
      entityParts.length ? `Non-PII entities: ${entityParts.join(' | ').slice(0, 180)}` : '',
      safeSummary ? `Summary: ${safeSummary}` : '',
      recentTurns.length ? `Recent turns:\n${recentTurns.join('\n')}` : '',
    ].filter(Boolean);

    const bounded = lines.join('\n').slice(0, maxChars);
    return {
      text: bounded,
      charLength: bounded.length,
      turnCount: recentTurns.length,
      skippedBlockedCount,
      activeChapterId,
      conversationGeneration,
    };
  }

  function syncExternalTurn({
    role = 'user',
    text = '',
    interrupted = false,
    channel = 'live-voice',
    kind,
    source = 'gemini-live',
    modelName,
    eventId = '',
    turnId = '',
    safetyStatus = 'clean',
    syncProvider = true,
    expectedGeneration,
  } = {}) {
    if (expectedGeneration !== undefined && expectedGeneration !== conversationGeneration) {
      return { synced: false, staleGeneration: true };
    }

    const clean = String(text || '').trim();
    if (!clean) return { synced: false };

    if (eventId && syncedEventIds.has(eventId)) {
      return { synced: false, duplicate: true };
    }

    const normalizedRole = role === 'user' ? 'user' : 'assistant';
    const isBlocked = safetyStatus === 'blocked' || kind === 'safety-warning';

    if (turnId) {
      const existing = scopedTurnMessages.get(`${turnId}:${normalizedRole}`);
      if (existing) {
        if (interrupted && existing.completionState !== 'interrupted') {
          existing.text = clean;
          existing.interrupted = true;
          existing.completionState = 'interrupted';
          if (eventId) syncedEventIds.add(eventId);
          lastAssistantText = clean;
          lastWasInterrupted = true;
          if (syncProvider) {
            provider.syncExternalTurn?.({
              role: 'model',
              text: clean,
              interrupted: true,
              eventId,
              turnId,
            });
          }
          return { synced: true, updated: true, message: existing };
        }
        return { synced: false, duplicate: true };
      }
    }

    const resolvedTurnId = turnId || nextTurnId();
    const msgId = nextMessageId(normalizedRole);
    const resolvedEventId = eventId || msgId;

    const entry = appendCanonicalMessage({
      id: msgId,
      eventId: resolvedEventId,
      turnId: resolvedTurnId,
      role: normalizedRole,
      text: clean,
      channel: isBlocked ? 'system' : channel,
      completionState: isBlocked ? 'blocked' : interrupted ? 'interrupted' : 'complete',
      safetyStatus: isBlocked ? 'blocked' : safetyStatus,
      kind: kind || (normalizedRole === 'user' ? channel : channel === 'pipecat-voice' ? 'pipecat-voice' : 'live-voice'),
      source,
      modelName,
      topicId: activeChapterId,
      interrupted: Boolean(interrupted),
    });

    if (normalizedRole === 'user' && !isBlocked && channel !== 'pipecat-voice') {
      sessionEntities = extractSessionEntities(clean, sessionEntities);
      const knowledge = findRelevantKnowledge(clean, {
        activeChapterId,
        previousChapterId,
      });
      if (knowledge.activeChapterId && knowledge.activeChapterId !== activeChapterId) {
        previousChapterId = activeChapterId || previousChapterId;
        activeChapterId = knowledge.activeChapterId;
      }
      if (syncProvider) {
        provider.syncExternalTurn?.({
          role: 'user',
          text: clean,
          eventId: resolvedEventId,
          turnId: resolvedTurnId,
        });
      }
    } else if (normalizedRole === 'assistant' && !isBlocked && channel !== 'pipecat-voice') {
      lastAssistantText = clean;
      lastWasInterrupted = Boolean(interrupted);
      if (syncProvider) {
        provider.syncExternalTurn?.({
          role: 'model',
          text: clean,
          interrupted: Boolean(interrupted),
          eventId: resolvedEventId,
          turnId: resolvedTurnId,
        });
      }
    }

    return { synced: true, message: entry };
  }

  function recordInterruptedTurn(spokenPartial = '', { turnId = '', eventId = '', expectedGeneration } = {}) {
    if (expectedGeneration !== undefined && expectedGeneration !== conversationGeneration) {
      return { recorded: false, staleGeneration: true };
    }

    const clean = String(spokenPartial || '').trim();
    lastWasInterrupted = true;
    provider.recordInterruptedTurn(clean, { turnId, eventId });

    if (clean) {
      lastAssistantText = clean;
      const target = turnId ? scopedTurnMessages.get(`${turnId}:assistant`) : messages.at(-1);
      if (target && target.role === 'assistant' && (!turnId || target.turnId === turnId)) {
        target.text = clean.includes('[Interrupted before completion]')
          ? clean
          : `${clean} [Interrupted before completion]`;
        target.interrupted = true;
        target.completionState = 'interrupted';
        return { recorded: true, message: target };
      }
    }
    return { recorded: false };
  }

  async function sendMessage(rawText, { audienceMode = 'student', language = 'en', channel = 'text' } = {}) {
    const callGeneration = conversationGeneration;
    const myTurnId = nextTurnId();
    const safeAudience = normalizeAudienceMode(audienceMode);
    const safeLang = normalizeLisaLanguage(language);

    const safetyCheck = inspectUserInput(rawText, {
      audienceMode: safeAudience,
      language: safeLang,
    });

    if (!safetyCheck.allowed) {
      if (safetyCheck.reason === 'empty') {
        return { ok: false, blocked: true, messages: getMessages() };
      }

      // Do not record raw sensitive inputs in conversation history
      appendCanonicalMessage({
        turnId: myTurnId,
        role: 'assistant',
        text: safetyCheck.warning,
        channel: 'system',
        completionState: 'blocked',
        safetyStatus: 'blocked',
        kind: 'safety-warning',
        source: 'safety-guard',
      });

      return {
        ok: true,
        blocked: true,
        messages: getMessages(),
      };
    }

    const userText = safetyCheck.cleanText;
    const responseLang = safetyCheck.detectedLanguage || safeLang;

    sessionEntities = extractSessionEntities(userText, sessionEntities);

    appendCanonicalMessage({
      turnId: myTurnId,
      role: 'user',
      text: userText,
      channel,
      completionState: 'complete',
      safetyStatus: 'clean',
      kind: 'user',
      source: channel === 'text' ? 'user' : channel,
    });

    const knowledge = findRelevantKnowledge(userText, {
      audienceMode: safeAudience,
      language: responseLang,
      activeChapterId,
      previousChapterId,
    });

    if (knowledge.activeChapterId && knowledge.activeChapterId !== activeChapterId) {
      previousChapterId = activeChapterId || previousChapterId;
      activeChapterId = knowledge.activeChapterId;
    }

    const baseInstruction = buildLisaSystemInstruction({
      audienceMode: safeAudience,
      language: responseLang,
    });

    const entityParts = [];
    if (sessionEntities.amounts.length) entityParts.push(`Amounts: ${sessionEntities.amounts.join(', ')}`);
    if (sessionEntities.platforms.length) entityParts.push(`Platforms/Apps: ${sessionEntities.platforms.join(', ')}`);
    if (sessionEntities.roles.length) entityParts.push(`Roles: ${sessionEntities.roles.join(', ')}`);
    if (sessionEntities.actions.length) entityParts.push(`Reported actions: ${sessionEntities.actions.join(', ')}`);

    const followUpLine = knowledge.followUp
      ? `Current user turn is a follow-up (${knowledge.followUp.type}) regarding "${knowledge.chapters?.[0]?.title || activeChapterId || 'the active topic'}". Build directly on earlier turns without repeating earlier canned paragraphs verbatim.`
      : '';
    const interruptLine = lastWasInterrupted
      ? 'Previous assistant response was interrupted before finishing; do not assume the user heard the unfinished end.'
      : '';
    const priorSummary = provider.getSummary?.() || '';

    // Put grounding & tracked state in systemInstruction so user chat history stays clean without prompt leakage
    const systemInstruction = [
      baseInstruction,
      '',
      'SESSION CONTEXT (INTERNAL GROUNDING — DO NOT QUOTE LABELS VERBATIM):',
      entityParts.length ? `Tracked non-PII session details: ${entityParts.join(' | ')}` : '',
      followUpLine,
      interruptLine,
      priorSummary ? `Earlier conversation summary: ${priorSummary}` : '',
      '',
      'ACTIVE VERIFIED REFERENCE:',
      knowledge.contextText,
    ]
      .filter(Boolean)
      .join('\n');

    const result = await provider.sendTurn({
      promptText: userText,
      userVisibleText: userText,
      systemInstruction,
      lang: responseLang,
    });

    // Clear-generation guard: ignore late async provider completion after Clear Conversation
    if (conversationGeneration !== callGeneration) {
      return {
        ok: false,
        cleared: true,
        messages: getMessages(),
      };
    }

    if (result.ok) {
      const cleanReply = sanitizeAssistantOutput(result.text);
      lastAssistantText = cleanReply;
      lastWasInterrupted = false;
      appendCanonicalMessage({
        turnId: myTurnId,
        role: 'assistant',
        text: cleanReply,
        channel,
        completionState: 'complete',
        safetyStatus: 'clean',
        kind: 'ai',
        source: 'gemini',
        modelName: result.modelName,
        topicId: activeChapterId,
        sources: knowledge.sources || [],
      });

      return {
        ok: true,
        source: 'gemini',
        messages: getMessages(),
      };
    }

    // Never falsely claim Gemini succeeded: surface honest error + safe offline CyberShield guidance
    const fallbackText = buildOfflineGuidance(userText, {
      audienceMode: safeAudience,
      language: responseLang,
      activeChapterId,
      previousChapterId,
      lastAssistantText,
      sessionEntities,
    });
    lastAssistantText = fallbackText;
    lastWasInterrupted = false;

    appendCanonicalMessage({
      turnId: myTurnId,
      role: 'assistant',
      text: fallbackText,
      channel,
      completionState: 'complete',
      safetyStatus: 'clean',
      kind: 'offline-fallback',
      source: 'offline-guide',
      topicId: activeChapterId,
      sources: knowledge.sources || [],
      errorKind: result.errorKind,
      errorMessage: result.errorMessage,
    });

    return {
      ok: false,
      source: 'offline-guide',
      topicId: activeChapterId,
      sources: knowledge.sources || [],
      errorKind: result.errorKind,
      errorMessage: result.errorMessage,
      messages: getMessages(),
    };
  }

  return {
    sendMessage,
    clearConversation,
    syncExternalTurn,
    recordInterruptedTurn,
    getMessages,
    getVoiceSeedContext,
    getConversationGeneration: () => conversationGeneration,
    getSessionEntities: () => ({ ...sessionEntities }),
    getConversationState: () => ({
      conversationGeneration,
      activeChapterId,
      previousChapterId,
      hasLastReply: Boolean(lastAssistantText),
      lastWasInterrupted,
      summary: provider.getSummary?.() || '',
    }),
    getStatus: () => provider.getStatus(),
  };
}
