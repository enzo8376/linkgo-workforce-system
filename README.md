# LINKGO Workforce Operations Platform V5

LINKGO 配送人員上線安排暨營運管理系統。

這個版本是將原 Apps Script + Google Sheet V4.10 重構為正式 Web App / PWA：

- Next.js 16 + TypeScript
- PostgreSQL
- 正式司機 / 區隊長上線安排
- 機動司機缺口預約
- 管理端 Dashboard
- 排班管理
- 配送員管理
- 門市 / 早晚班時段管理
- 機動名額
- 出勤資料匯入與判定
- 月度調度報表 / 出勤報表 / CSV 匯出
- Audit Log 異動紀錄
- PWA 可加到手機主畫面
- GitHub Codespaces
- GitHub Actions CI/CD
- Google Cloud Run + Cloud SQL PostgreSQL

## 最快開始：完全不用本機 VS Code

請先閱讀：

1. `docs/01_GITHUB_ONLY_SETUP.md`
2. `docs/02_FIRST_RUN.md`
3. `docs/03_CLOUD_RUN_DEPLOY.md`
4. `docs/04_DATA_MIGRATION.md`
5. `docs/05_OPERATIONS.md`

## 本地 / Codespaces 開發

Codespaces 會透過 `.devcontainer/devcontainer.json` 自動：

1. 安裝 npm 套件
2. 啟動 PostgreSQL Docker
3. 建立 `.env`
4. 執行資料庫 migration
5. 建立初始 SUPER_ADMIN

完成後執行：

```bash
npm run dev
```

在 Codespaces 的 Ports 面板開啟 3000 即可。

## 測試帳號

系統不內建固定帳密。

初始管理員由 `.env` 或 Cloud Run Secret 提供：

```env
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=ChangeMe_123456
```

第一次登入後請到「系統設定 → 變更管理密碼」修改。

## 核心資料安全

- PostgreSQL `UNIQUE(driver_id, work_date)` 防止同一配送員同日重複排班。
- 正式司機送出採資料版本 Revision 檢查，舊頁面不能覆蓋新資料。
- 機動預約使用 `SERIALIZABLE` transaction + `FOR UPDATE` 鎖定名額列，避免同時搶最後一個名額超收。
- 管理端人工調整以 transaction 完成。
- 重要變更寫入 `audit_logs`。
- Google Sheet 不再是資料來源。

## Health Check

部署後可開：

```text
/api/health
```

正常會回：

```json
{"ok":true,"service":"linkgo-workforce-v5","database":"ok"}
```

## V4.10 資料搬移

將 V4.10 Google Sheet 匯出成 CSV 放進 `data-import/`，再執行：

```bash
npm run import:v4
```

完整說明：`docs/04_DATA_MIGRATION.md`
