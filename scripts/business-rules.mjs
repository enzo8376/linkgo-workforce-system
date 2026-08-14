export function canEditDriverDate(dateIso,todayIso,lockDays){const d=new Date(dateIso+'T00:00:00+08:00');const t=new Date(todayIso+'T00:00:00+08:00');t.setDate(t.getDate()+lockDays);return d>t}
export function remainingQuota(slots,current){return Math.max(0,Number(slots||0)-Number(current||0))}
export function mapLegacyStatus(s){const v=String(s||'');if(v.includes('休'))return'REST';if(v.includes('支援'))return'SUPPORT';return'WORK'}
