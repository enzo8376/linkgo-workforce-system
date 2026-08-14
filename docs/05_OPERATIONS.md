# 05｜日常維運方式

## 平常營運不需要進 GitHub

日常應該都在管理後台完成：

- 新增 / 停用配送員
- 綁定門市時段
- 新增門市
- 新增早班 / 晚班
- 修改需求人數
- 設定機動名額
- 人工補排 / 支援
- 查報表
- 查異動紀錄
- 開關排班 / 預約

## 什麼時候才需要 GitHub

只有：

- 新功能
- UI 修改
- Bug 修正
- Database migration
- 正式版本發布

## 建議 GitHub 流程

```text
feature branch
  ↓
Pull Request
  ↓
GitHub CI build
  ↓
確認
  ↓
merge main
  ↓
Cloud Run deploy
```

## 資料備份

正式資料存在 Cloud SQL PostgreSQL。

請在 Cloud SQL 設定：

- Automated backups
- Point-in-time recovery

Audit Log 是「誰改了什麼」，Database Backup 是「發生事故如何還原」，兩者不要混在一起。

## APP 安裝

本系統是 PWA。

Android Chrome：

```text
選單 → 加到主畫面 / 安裝應用程式
```

iPhone Safari：

```text
分享 → 加入主畫面
```

之後會以接近獨立 APP 的方式開啟。

## 版本原則

建議：

```text
V5.0.x：Bug 修正
V5.1.x：小功能
V5.2.x：新模組
V6.0：重大資料架構變更
```
