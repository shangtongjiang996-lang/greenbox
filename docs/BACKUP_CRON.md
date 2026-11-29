# 自动备份配置

## 前置条件

在 Render 环境变量中配置：

```text
B2_BUCKET_NAME
B2_ENDPOINT
B2_KEY_ID
B2_APP_KEY
BACKUP_CRON_SECRET
```

`BACKUP_CRON_SECRET` 请使用随机长字符串，不要与管理员密码相同。

## 立即测试

```bash
curl -i -X POST https://greenboxhweb.com/api/internal/backup \
  -H "X-Backup-Secret: 你的BACKUP_CRON_SECRET"
```

成功返回：

```json
{
  "success": true,
  "status": {
    "lastAt": 1795926000000,
    "key": "backups/greenbox-2026-11-29T12-00-00.json",
    "size": 123456,
    "keys": 300
  }
}
```

## Render Cron Job

在 Render 创建 Cron Job：

```text
Schedule: 0 3 * * *
Command:
curl -fsS -X POST https://greenboxhweb.com/api/internal/backup \
  -H "X-Backup-Secret: $BACKUP_CRON_SECRET"
```

每天 03:00 执行一次。

## B2 保留策略

建议在 B2 对 `backups/` 前缀配置生命周期：

```text
保留最近 30 天
```

或者在 Render Cron 中额外调用清理脚本。

## 恢复流程

1. 从 B2 下载最近的备份 JSON。
2. 打开管理后台。
3. 进入“备份恢复”。
4. 选择文件。
5. 输入 `RESTORE`。
6. 确认恢复。

恢复是合并模式，不会删除当前存在但备份中不存在的键。

## 安全

- `BACKUP_CRON_SECRET` 只放在环境变量和 Render Cron 中。
- 不要把备份 JSON 提交到 Git。
- 不要把 B2 Key 写入前端。
- 定期实际执行一次恢复演练。
- 恢复后检查站点数据、用户、工具和论坛是否正常。
