'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  isBackupKey, isRestoreProtectedKey, computeBackupChecksum, createBackupKey,
  validateBackupPayload, inspectBackupPayload, BACKUP_KEY_RE,
} = require('../backup-tools');

function makePayload(keys, extra) {
  return Object.assign({
    format: 'greenbox-backup',
    version: 1,
    createdAt: '2026-12-31T12:00:00.000Z',
    keyCount: Object.keys(keys).length,
    checksum: computeBackupChecksum(keys),
    keys,
  }, extra || {});
}

test('备份校验和与键的插入顺序无关，修改值会导致校验失败', () => {
  const a = { a: '1', b: '2' };
  const b = { b: '2', a: '1' };
  assert.equal(computeBackupChecksum(a), computeBackupChecksum(b));
  assert.notEqual(computeBackupChecksum(a), computeBackupChecksum({ a: '1', b: '3' }));

  const payload = makePayload(a);
  assert.equal(validateBackupPayload(payload).checksumVerified, true);
  payload.keys.b = 'tampered';
  assert.throws(() => validateBackupPayload(payload), /校验和不匹配/);
});

test('兼容旧备份：缺少校验和仍可校验，但不会标记为已验证', () => {
  const payload = makePayload({ users: '{}' });
  delete payload.checksum;
  delete payload.keyCount;
  const result = validateBackupPayload(payload);
  assert.equal(result.checksumPresent, false);
  assert.equal(result.checksumVerified, false);
  assert.equal(result.restorable, 1);
  const info = inspectBackupPayload(payload);
  assert.match(info.warnings.join('；'), /没有校验和/);
});

test('备份恢复前会跳过临时键与审计/备份治理键，并统计覆盖和新增数量', () => {
  const keys = {
    users: '{}',
    audit_logs: '[]',
    backup_history: '[]',
    'forum_post:1': '{}',
    'session:abc': 'x',
    '2fa_challenge:abc': 'x',
  };
  const info = inspectBackupPayload(makePayload(keys), {
    existingKeys: new Set(['users']),
    now: new Date('2026-12-31T13:00:00.000Z').getTime(),
    retentionDays: 14,
  });
  assert.equal(info.keyCount, 6);
  assert.equal(info.restorable, 2);
  assert.equal(info.skippedInvalid, 2);
  assert.equal(info.skippedProtected, 2);
  assert.equal(info.skipped, 4);
  assert.equal(info.overwriteCount, 1);
  assert.equal(info.newCount, 1);
  assert.match(info.warnings.join('；'), /临时数据或格式无效/);
  assert.match(info.warnings.join('；'), /审计或备份治理键/);

  const checked = validateBackupPayload(makePayload(keys));
  assert.deepEqual(checked.entries.map(entry => entry[0]).sort(), ['forum_post:1', 'users']);
  assert.equal(isRestoreProtectedKey('audit_logs'), true);
  assert.equal(isRestoreProtectedKey('backup_schedule'), true);
  assert.equal(isRestoreProtectedKey('users'), false);
});

test('校验会拒绝结构错误、版本不支持、键数量不一致及已过期警告', () => {
  assert.throws(() => validateBackupPayload(null), /不是 GreenBox 备份文件/);
  assert.throws(() => validateBackupPayload({ format: 'other', keys: {} }), /不是 GreenBox 备份文件/);
  assert.throws(() => validateBackupPayload({ format: 'greenbox-backup', version: 2, keys: {} }), /不支持的备份版本/);
  const mismatch = makePayload({ a: '1' });
  mismatch.keyCount = 2;
  assert.throws(() => validateBackupPayload(mismatch), /键数量与声明不一致/);
  const old = inspectBackupPayload(makePayload({ a: '1' }), {
    now: new Date('2027-02-01T00:00:00.000Z').getTime(), retentionDays: 14,
  });
  assert.match(old.warnings.join('；'), /超过 14 天保留期/);
});

test('云端备份 key 兼容旧格式并生成不重复的新 key', () => {
  assert.equal(isBackupKey('session:abc'), false);
  assert.equal(isBackupKey('2fa_challenge:abc'), false);
  assert.equal(isBackupKey('audit_logs'), true);
  assert.equal(BACKUP_KEY_RE.test('backups/greenbox-2026-12-31T20-30-01.json'), true);
  const k1 = createBackupKey(new Date('2026-12-31T20:30:01.123Z'));
  const k2 = createBackupKey(new Date('2026-12-31T20:30:01.123Z'));
  assert.equal(BACKUP_KEY_RE.test(k1), true);
  assert.equal(BACKUP_KEY_RE.test(k2), true);
  assert.notEqual(k1, k2);
});
