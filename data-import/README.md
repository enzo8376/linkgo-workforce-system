# V4.10 → V5 資料匯入

請從原 Google 試算表分別「檔案 → 下載 → CSV」後，改成以下檔名放進本資料夾：

- `drivers.csv`：司機資料表（至少：人員編號、姓名、手機號碼、類別、綁定門市、備註）
- `stores.csv`：門市配置表（縣市、行政區、門市、到店時間、區隊長、需求人數）
- `shift-stores.csv`：早晚班擴充表（欄位同上，可沒有資料）
- `schedules.csv`：排班行事曆 A～K
- `attendance.csv`：歷史出勤備份總表（可選）

在 Codespaces 先完成資料庫初始化，再執行：

```bash
npm run import:v4
```

匯入器會：
1. 將「門市 - 早上時段 / 晚上時段」拆成正式的 Store + Shift。
2. 建立配送員帳號，手機號碼只保存 bcrypt hash 與末四碼。
3. 建立目前綁定門市。
4. 匯入排班歷史。
5. 若提供 attendance.csv，將實到/支援/休假上線資料匯入出勤紀錄。

正式切換前請依 `docs/DATA_MIGRATION.md` 做筆數比對。
