'use strict';

const crypto = require('crypto');

const BACKUP_EXCLUDE_PREFIXES = [
  'session:', '__lock:', 'rl:', 'notif:rate:', 'notif:day:',
  'feedback:rate:', 'tool_submit:', 'toolup:fail:', 'usertool:storage:rate:',
  'chat_quota:', 'chat_limit:', 'gomoku:', 'presence:', '2fa_challenge:',
];
const BACKUP_MAX_KEYS = 20000;
const BACKUP_MAX_BYTES = 80 * 1024 * 1024;
const BACKUP_KEY_RE = /^backups\/greenbox-[A-Za-z0-9._TZ-]+\.json$/;

function isBackupKey(key) {
  if (typeof key !== 'string' || !key || key.length > 512) return false;
  return !BACKUP_EXCLUDE_PREFIXES.some(prefix => key.startsWith(prefix));
}

// 治理元数据与审计记录用于追溯，不能被旧备份回滚。
function isRestoreProtectedKey(key) {
  return key === 'audit_logs' || (typeof key === 'string' && key.startsWith('backup_'));
}

// 只对键和值计算摘要，避免 createdAt 等元数据影响校验结果。
function computeBackupChecksum(keys) {
  const hash = crypto.createHash('sha256');
  hash.update('greenbox-backup-keys-v1\n');
  for (const key of Object.keys(keys).sort()) {
    hash.update(JSON.stringify([key, keys[key]]));
    hash.update('\n');
  }
  return 'sha256:' + hash.digest('hex');
}

function createBackupKey(date) {
  const d = date instanceof Date ? date : new Date();
  const stamp = d.toISOString().replace(/[:.]/g, '-').replace('Z', '');
  return `backups/greenbox-${stamp}-${crypto.randomBytes(4).toString('hex')}.json`;
}

function invalid(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode || 400;
  return error;
}

function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
      payload.format !== 'greenbox-backup' || !payload.keys ||
      typeof payload.keys !== 'object' || Array.isArray(payload.keys)) {
    throw invalid('不是 GreenBox 备份文件');
  }
  const version = payload.version == null ? 1 : Number(payload.version);
  if (!Number.isInteger(version) || version < 1 || version > 1) {
    throw invalid('不支持的备份版本');
  }
  const rawEntries = Object.entries(payload.keys);
  if (rawEntries.length > BACKUP_MAX_KEYS) throw invalid('备份键数量过多', 413);
  if (payload.keyCount != null && Number(payload.keyCount) !== rawEntries.length) {
    throw invalid('备份键数量与声明不一致，文件可能不完整');
  }
  if (payload.checksum != null && typeof payload.checksum !== 'string') {
    throw invalid('备份校验和格式无效');
  }
  const checksumPresent = typeof payload.checksum === 'string' && payload.checksum.length > 0;
  if (checksumPresent && payload.checksum.toLowerCase() !== computeBackupChecksum(payload.keys)) {
    throw invalid('备份校验和不匹配，文件可能已损坏或被修改');
  }

  let totalBytes = 0;
  let restorableBytes = 0;
  let skippedInvalid = 0;
  let skippedProtected = 0;
  const invalidKeys = [];
  const protectedKeys = [];
  const entries = [];
  for (const [key, value] of rawEntries) {
    if (!isBackupKey(key) || typeof value !== 'string') {
      skippedInvalid += 1;
      if (invalidKeys.length < 10) invalidKeys.push(key);
      continue;
    }
    const bytes = Buffer.byteLength(value, 'utf8');
    totalBytes += bytes;
    if (totalBytes > BACKUP_MAX_BYTES) throw invalid('备份内容超过 80MB', 413);
    if (isRestoreProtectedKey(key)) {
      skippedProtected += 1;
      if (protectedKeys.length < 10) protectedKeys.push(key);
      continue;
    }
    restorableBytes += bytes;
    entries.push([key, value]);
  }

  const createdAt = typeof payload.createdAt === 'string' ? payload.createdAt : '';
  return {
    version,
    createdAt,
    keyCount: rawEntries.length,
    entries,
    restorable: entries.length,
    skipped: skippedInvalid + skippedProtected,
    skippedInvalid,
    skippedProtected,
    invalidKeys,
    protectedKeys,
    totalBytes,
    restorableBytes,
    checksumPresent,
    checksumVerified: checksumPresent,
  };
}

function inspectBackupPayload(payload, options) {
  const opts = options || {};
  const checked = validateBackupPayload(payload);
  const existing = opts.existingKeys instanceof Set ? opts.existingKeys : new Set(opts.existingKeys || []);
  let overwriteCount = 0;
  for (const [key] of checked.entries) {
    if (existing.has(key)) overwriteCount += 1;
  }
  const now = Number(opts.now) || Date.now();
  const retentionDays = Number(opts.retentionDays) > 0 ? Number(opts.retentionDays) : 14;
  const createdMs = checked.createdAt ? new Date(checked.createdAt).getTime() : NaN;
  const ageDays = Number.isFinite(createdMs) ? Math.max(0, (now - createdMs) / 86400000) : null;
  const warnings = [];
  if (!checked.checksumPresent) warnings.push('这份备份没有校验和，无法检测文件是否被修改');
  if (checked.skippedInvalid) warnings.push(`备份中有 ${checked.skippedInvalid} 个键属于临时数据或格式无效，恢复时会跳过`);
  if (checked.skippedProtected) warnings.push(`备份中有 ${checked.skippedProtected} 个审计或备份治理键，恢复时不会覆盖`);
  if (!checked.createdAt) warnings.push('备份创建时间缺失或格式无法识别');
  else if (ageDays != null && ageDays > retentionDays) warnings.push(`该备份已超过 ${retentionDays} 天保留期，请确认仍需要恢复`);
  return {
    ok: true,
    format: 'greenbox-backup',
    version: checked.version,
    createdAt: checked.createdAt || null,
    ageDays: ageDays == null ? null : Math.round(ageDays * 10) / 10,
    keyCount: checked.keyCount,
    restorable: checked.restorable,
    skipped: checked.skipped,
    skippedInvalid: checked.skippedInvalid,
    skippedProtected: checked.skippedProtected,
    invalidKeys: checked.invalidKeys,
    protectedKeys: checked.protectedKeys,
    totalBytes: checked.totalBytes,
    restorableBytes: checked.restorableBytes,
    checksumPresent: checked.checksumPresent,
    checksumVerified: checked.checksumVerified,
    overwriteCount,
    newCount: checked.restorable - overwriteCount,
    existingChecked: existing.size,
    warnings,
  };
}

module.exports = {
  BACKUP_EXCLUDE_PREFIXES,
  BACKUP_MAX_KEYS,
  BACKUP_MAX_BYTES,
  BACKUP_KEY_RE,
  isBackupKey,
  isRestoreProtectedKey,
  computeBackupChecksum,
  createBackupKey,
  validateBackupPayload,
  inspectBackupPayload,
};
