import test from 'node:test';import assert from 'node:assert/strict';import{canEditDriverDate,remainingQuota,mapLegacyStatus}from'../scripts/business-rules.mjs';
test('7-day lock means day 8 is editable',()=>{assert.equal(canEditDriverDate('2026-08-21','2026-08-14',7),false);assert.equal(canEditDriverDate('2026-08-22','2026-08-14',7),true)});
test('quota never negative',()=>assert.equal(remainingQuota(2,3),0));
test('legacy statuses map',()=>{assert.equal(mapLegacyStatus('休假'),'REST');assert.equal(mapLegacyStatus('支援'),'SUPPORT');assert.equal(mapLegacyStatus('正常上線'),'WORK')});
