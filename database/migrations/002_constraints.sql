-- 防止同一位司機在同一天出現兩筆有效排班，由 schedules UNIQUE(driver_id, work_date) 保證。
-- 這裡額外建立常用查詢索引。
CREATE INDEX IF NOT EXISTS idx_shifts_store_active ON store_shifts(store_id, active);
CREATE INDEX IF NOT EXISTS idx_quotas_shift_date ON mobile_quotas(shift_id, work_date);
CREATE INDEX IF NOT EXISTS idx_drivers_type_active ON drivers(driver_type, active);
