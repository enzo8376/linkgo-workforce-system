# 01｜只用 GitHub 建立專案（不用 VS Code）

## A. 建立 Private Repository

1. 登入 GitHub。
2. 右上角 `+` → `New repository`。
3. Repository name：`linkgo-workforce-system`。
4. Visibility：選 `Private`。
5. 不要勾選 README / .gitignore / License，因為本部署包已經都有。
6. Create repository。

## B. 將本部署包上傳 GitHub

建議做法：

1. 在電腦先解壓縮 `LINKGO_Workforce_V5.zip`。
2. 進入剛建立的 GitHub Repository。
3. `Add file` → `Upload files`。
4. 將「解壓縮資料夾裡面的所有檔案與資料夾」拖進 GitHub。
5. Commit message：`Initial LINKGO V5`。
6. Commit directly to `main`。

注意：不要再多包一層 `LINKGO_Workforce_V5/`，GitHub Repository 根目錄應該直接看得到：

```text
package.json
Dockerfile
src/
database/
scripts/
.github/
```

## C. 開 GitHub Codespaces

1. Repository → 綠色 `Code`。
2. `Codespaces`。
3. `Create codespace on main`。
4. 第一次建立時會執行 `.devcontainer/devcontainer.json`。
5. 等 Terminal 顯示 migration / seed 完成。

完成後 Terminal 輸入：

```bash
npm run dev
```

## D. 開啟測試網站

1. Codespaces 下方切到 `PORTS`。
2. 找 Port `3000`。
3. 點右側網址 / Open in Browser。
4. 看到 LINKGO 登入頁即成功。

## E. 如果 Codespaces 初始化失敗

依序執行：

```bash
cp -n .env.example .env
docker compose up -d db
node scripts/wait-for-db.mjs
npm install
npm run bootstrap
npm run dev
```

## F. 第一次登入

`.env.example` 預設開發用管理員：

```text
帳號：admin
密碼：ChangeMe_123456
```

這只是 Codespaces 測試環境。正式 Cloud Run 不要使用這組密碼。
