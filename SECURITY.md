# Security Notes

- 不要將 `.env`、資料庫密碼、Google Service Account JSON Key commit 到 GitHub。
- GitHub Repository 請使用 Private。
- 正式部署建議 GitHub OIDC / Workload Identity Federation。
- PostgreSQL 密碼使用 Google Secret Manager。
- 初始管理密碼第一次登入後立即變更。
- 配送員手機號碼在 V5 DB 中預設只保存 bcrypt hash + 末四碼。
- 管理操作與排班異動寫入 audit_logs。
- 正式 Cloud SQL 開啟 automated backups / point-in-time recovery。
