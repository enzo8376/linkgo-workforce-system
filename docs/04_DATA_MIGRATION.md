# 04｜V4.10 → V5 正式資料搬移

不要直接停掉 V4.10。

正確切換方式：

```text
V4.10 繼續正式使用
        ↓
V5 建置 / 測試
        ↓
V4 資料 CSV 匯出
        ↓
匯入 V5 測試
        ↓
筆數 / 人數 / 排班天數比對
        ↓
選一個切換時間
        ↓
V4 停止新增
        ↓
最後一次增量匯入
        ↓
V5 正式上線
```

## 需要匯出的檔案

1. 司機資料表 → `drivers.csv`
2. 門市配置表 → `stores.csv`
3. 早晚班擴充表 → `shift-stores.csv`
4. 排班行事曆 → `schedules.csv`
5. 歷史出勤備份總表 → `attendance.csv`（可選）

放在：

```text
data-import/
```

執行：

```bash
npm run import:v4
```

## 匯入後至少核對

### 配送員

```sql
SELECT count(*) FROM drivers;
```

與原司機資料表有效人數比較。

### 門市時段

```sql
SELECT st.region,st.district,st.name,sh.label,sh.required_drivers
FROM stores st JOIN store_shifts sh ON sh.store_id=st.id
ORDER BY st.region,st.district,st.name,sh.code;
```

確認大型門市早 / 晚班有正確拆開。

### 排班筆數

```sql
SELECT to_char(work_date,'YYYY-MM') ym,count(*)
FROM schedules
GROUP BY 1 ORDER BY 1;
```

### 每位配送員每月上線天數

```sql
SELECT d.driver_code,d.name,to_char(s.work_date,'YYYY-MM') ym,
       count(*) FILTER (WHERE s.status IN ('WORK','SUPPORT')) AS work_days
FROM schedules s JOIN drivers d ON d.id=s.driver_id
GROUP BY d.driver_code,d.name,to_char(s.work_date,'YYYY-MM')
ORDER BY ym,d.driver_code;
```

這張結果可直接拿去跟原「月度調度總表」的人員排班天數比對。
