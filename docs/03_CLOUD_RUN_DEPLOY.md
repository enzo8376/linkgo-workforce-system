# 03｜GitHub → Google Cloud Run 正式部署

正式架構：

```text
GitHub
  ↓
Cloud Run (Next.js / API)
  ↓
Cloud SQL PostgreSQL
```

建議 Region 使用 `asia-east1`（台灣）。Cloud Run 與 Cloud SQL 儘量使用同一 Region。

---

# 第一階段：Google Cloud 建資料庫

## 1. 建 Google Cloud Project

Google Cloud Console → 建立 Project，例如：

```text
linkgo-workforce-prod
```

啟用 Billing。

## 2. 建 Cloud SQL PostgreSQL

Google Cloud Console → Cloud SQL → Create instance → PostgreSQL。

建議：

```text
Instance ID：linkgo-postgres
Region：asia-east1
Database version：PostgreSQL 16 或目前受支援版本
```

第一版可先選較小規格，正式量增加再升級。

## 3. 建 Database

Cloud SQL → Databases → Create database：

```text
linkgo
```

## 4. 建 Database User

Cloud SQL → Users → Add user account：

```text
linkgo_app
```

產生一組長且隨機的密碼，先不要寫進 GitHub。

---

# 第二階段：Secret Manager

建立兩個 Secret：

```text
linkgo-db-password
linkgo-seed-admin-password
```

內容：

- `linkgo-db-password`：剛才 PostgreSQL `linkgo_app` 的密碼。
- `linkgo-seed-admin-password`：第一次登入 LINKGO 管理端的強密碼（至少 12 碼）。

---

# 第三階段：Cloud Run Runtime Service Account

建立一個 Service Account，例如：

```text
linkgo-runtime
```

至少給：

- Cloud SQL Client
- Secret Manager Secret Accessor

Cloud Run 服務執行時使用這個帳號。

---

# 第四階段：第一次部署（最簡單）

你可以先不用 GitHub Actions，直接用 Cloud Run Console 連 GitHub：

1. Cloud Run → Create service。
2. 選擇從 Repository / Continuous deployment 建立。
3. 連接 GitHub Repository：`linkgo-workforce-system`。
4. Branch：`main`。
5. Region：`asia-east1`。
6. Allow unauthenticated：開啟（登入安全由 LINKGO 系統本身處理）。
7. Cloud SQL Connections：加入 `linkgo-postgres`。
8. Runtime Service Account：選 `linkgo-runtime`。

環境變數：

```text
DB_HOST=/cloudsql/<PROJECT_ID>:asia-east1:linkgo-postgres
DB_PORT=5432
DB_NAME=linkgo
DB_USER=linkgo_app
DB_SSL=false
SEED_ADMIN_USERNAME=admin
TZ=Asia/Taipei
```

Secret 環境變數：

```text
DB_PASSWORD → linkgo-db-password:latest
SEED_ADMIN_PASSWORD → linkgo-seed-admin-password:latest
```

Container 每次新版本啟動時會先跑：

```text
migration → seed（若尚未有 SUPER_ADMIN）→ start
```

migration 有 PostgreSQL advisory lock，不會因多個 instance 同時啟動而重複套用同一版本。

---

# 第五階段：健康檢查

部署成功後開：

```text
https://你的CloudRun網址/api/health
```

看到：

```json
{"ok":true,"service":"linkgo-workforce-v5","database":"ok"}
```

代表 Web App 與 PostgreSQL 都正常。

---

# 第六階段：第一次正式登入

```text
帳號：SEED_ADMIN_USERNAME
密碼：linkgo-seed-admin-password Secret 的內容
```

登入後：

`系統設定 → 變更管理密碼`

請立即換成正式管理密碼。

---

# 第七階段：啟用 GitHub Actions 自動部署（進階）

Repository 已包含：

```text
.github/workflows/deploy-cloud-run.yml
```

建議使用 GitHub OIDC / Workload Identity Federation，不要把 GCP Service Account JSON Key 長期存進 GitHub Secret。

GitHub Repository → Settings → Secrets and variables → Actions → Variables，建立：

```text
GCP_PROJECT_ID
GCP_REGION=asia-east1
GCP_WORKLOAD_IDENTITY_PROVIDER
GCP_DEPLOY_SERVICE_ACCOUNT
CLOUD_RUN_SERVICE=linkgo-workforce
CLOUD_SQL_CONNECTION=<PROJECT_ID>:asia-east1:linkgo-postgres
DB_NAME=linkgo
DB_USER=linkgo_app
SEED_ADMIN_USERNAME=admin
```

之後 push 到 `main`，GitHub Actions 即會進行正式部署。

若你第一次設定 OIDC 覺得步驟太多，可以先維持 Cloud Run Console 的 GitHub Continuous Deployment；系統本身不受影響。
