'use strict';

const { kvGet, kvPut } = require('./redis');
const { getModerationState, applyModeration, revokeModeration } = require('./moderation');
const { writeAudit } = require('./audit');

function envNumber(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) ? n : fallback;
}

const INITIAL_SCORE = Math.max(0, Math.min(100, envNumber('TRUST_INITIAL_SCORE', 100)));
const MAX_SCORE = 100;
const MUTE_THRESHOLD = envNumber('TRUST_MUTE_THRESHOLD', 40);
const BAN_THRESHOLD = envNumber('TRUST_BAN_THRESHOLD', 20);
const RECOVERY_INTERVAL_MS = envNumber('TRUST_RECOVERY_HOURS', 24) * 3600 * 1000;
const RECOVERY_AMOUNT = envNumber('TRUST_RECOVERY_AMOUNT', 1);
const AUTO_MUTE_HOURS = envNumber('TRUST_AUTO_MUTE_HOURS', 24);
const AUTO_BAN_HOURS = envNumber('TRUST_AUTO_BAN_HOURS', 168);

const SCORE_RULES = {
  dailyLogin: 1,
  forumPost: 2,
  forumComment: 1,
  toolApproved: 5,
  toolRejected: -5,
  feedback: 1,
  warn: -10,
  mute: -20,
  ban: -50,
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, Math.round(Number(n) || 0)));
}

function beijingDay(ts) {
  return new Date((Number(ts) || Date.now()) + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function normalize(raw) {
  const state = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    score: clamp(state.score === undefined ? INITIAL_SCORE : state.score, 0, MAX_SCORE),
    createdAt: Number(state.createdAt) || 0,
    updatedAt: Number(state.updatedAt) || 0,
    lastRecoveryAt: Number(state.lastRecoveryAt) || 0,
    lastLoginDate: String(state.lastLoginDate || ''),
    autoMuteId: String(state.autoMuteId || ''),
    autoBanId: String(state.autoBanId || ''),
    history: Array.isArray(state.history) ? state.history.slice(0, 40) : [],
  };
}

function addHistory(state, delta, reason, actor) {
  if (!delta) return;
  state.history.unshift({
    delta,
    reason: String(reason || '').slice(0, 120),
    actor: String(actor || 'system').slice(0, 40),
    at: Date.now(),
    score: state.score,
  });
  state.history = state.history.slice(0, 40);
}

async function readState(username) {
  const key = `trust:${username}`;
  const raw = await kvGet(key);
  const state = normalize(raw);
  const now = Date.now();
  let dirty = !raw;
  if (!state.createdAt) state.createdAt = now;
  if (!state.lastRecoveryAt) state.lastRecoveryAt = now;
  if (!state.updatedAt) state.updatedAt = now;

  if (RECOVERY_INTERVAL_MS > 0 && state.lastRecoveryAt < now) {
    const periods = Math.floor((now - state.lastRecoveryAt) / RECOVERY_INTERVAL_MS);
    if (periods > 0) {
      const before = state.score;
      state.score = Math.min(MAX_SCORE, state.score + periods * RECOVERY_AMOUNT);
      state.lastRecoveryAt += periods * RECOVERY_INTERVAL_MS;
      state.updatedAt = now;
      state.history.unshift({
        delta: state.score - before,
        reason: '时间恢复',
        actor: 'time',
        at: now,
        score: state.score,
      });
      state.history = state.history.slice(0, 40);
      dirty = true;
    }
  }
  if (dirty) await kvPut(key, state);
  return state;
}

async function syncTrustModeration(username, state) {
  if (!state || !username || username === 'admin') return state;
  let mod = await getModerationState(username);
  let changed = false;

  if (state.autoBanId && (!mod.activeBan || mod.activeBanId !== state.autoBanId)) {
    state.autoBanId = '';
    changed = true;
  }
  if (state.autoMuteId && (!mod.activeMute || mod.activeMuteId !== state.autoMuteId)) {
    state.autoMuteId = '';
    changed = true;
  }

  if (state.autoBanId && state.score >= BAN_THRESHOLD) {
    await revokeModeration(username, state.autoBanId, 'trust-system', '信誉分已恢复到封禁线以上');
    state.autoBanId = '';
    changed = true;
    mod = await getModerationState(username);
  }
  if (state.autoMuteId && state.score >= MUTE_THRESHOLD) {
    await revokeModeration(username, state.autoMuteId, 'trust-system', '信誉分已恢复到禁言线以上');
    state.autoMuteId = '';
    changed = true;
    mod = await getModerationState(username);
  }

  if (state.score < BAN_THRESHOLD && !mod.activeBan) {
    const next = await applyModeration(
      username,
      'ban',
      { durationHours: AUTO_BAN_HOURS },
      `信誉分低于 ${BAN_THRESHOLD}（当前 ${state.score} 分）`,
      'trust-system'
    );
    state.autoBanId = next.activeBanId || '';
    changed = true;
    mod = next;
  }
  if (state.score < MUTE_THRESHOLD && !mod.activeMute && !mod.activeBan) {
    const next = await applyModeration(
      username,
      'mute',
      { durationHours: AUTO_MUTE_HOURS },
      `信誉分低于 ${MUTE_THRESHOLD}（当前 ${state.score} 分）`,
      'trust-system'
    );
    state.autoMuteId = next.activeMuteId || '';
    changed = true;
    mod = next;
  }

  if (changed) {
    state.updatedAt = Date.now();
    await kvPut(`trust:${username}`, state);
  }
  return state;
}

async function getTrustState(username) {
  if (!username || username === 'admin') return null;
  const state = await readState(username);
  return syncTrustModeration(username, state);
}

async function adjustTrust(username, delta, reason, options) {
  if (!username || username === 'admin') return null;
  const opts = options && typeof options === 'object' ? options : {};
  const change = clamp(delta, -MAX_SCORE, MAX_SCORE);
  if (!change) return getTrustState(username);
  const state = await readState(username);
  const before = state.score;
  state.score = clamp(before + change, 0, MAX_SCORE);
  if (state.score !== before) {
    state.updatedAt = Date.now();
    addHistory(state, state.score - before, reason, opts.actor || 'system');
    await kvPut(`trust:${username}`, state);
    await writeAudit(opts.actor || 'system', 'trust:adjust', username, reason || '', {
      delta: state.score - before,
      score: state.score,
    }).catch(() => {});
    await syncTrustModeration(username, state);
  }
  return state;
}

async function applyDailyLogin(username) {
  if (!username || username === 'admin') return null;
  const state = await readState(username);
  const day = beijingDay();
  if (state.lastLoginDate !== day) {
    state.lastLoginDate = day;
    const before = state.score;
    state.score = clamp(before + SCORE_RULES.dailyLogin, 0, MAX_SCORE);
    state.updatedAt = Date.now();
    addHistory(state, state.score - before, '每日登录', 'daily-login');
    await kvPut(`trust:${username}`, state);
  }
  return syncTrustModeration(username, state);
}

function trustMeta() {
  return {
    initialScore: INITIAL_SCORE,
    maxScore: MAX_SCORE,
    muteThreshold: MUTE_THRESHOLD,
    banThreshold: BAN_THRESHOLD,
    recoveryHours: Math.round((RECOVERY_INTERVAL_MS / 3600000) * 100) / 100,
    recoveryAmount: RECOVERY_AMOUNT,
    autoMuteHours: AUTO_MUTE_HOURS,
    autoBanHours: AUTO_BAN_HOURS,
    rules: SCORE_RULES,
  };
}

module.exports = {
  INITIAL_SCORE,
  MAX_SCORE,
  MUTE_THRESHOLD,
  BAN_THRESHOLD,
  SCORE_RULES,
  trustMeta,
  getTrustState,
  adjustTrust,
  applyDailyLogin,
  syncTrustModeration,
  beijingDay,
};
