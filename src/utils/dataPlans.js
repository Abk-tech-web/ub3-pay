// Reads a data plan name like "MTN 1.5GB -2DAYS -awoof" and works out size, validity and group.
export const GROUPS = ['Daily', 'Weekly', 'Monthly', 'Night', 'Other'];

export function parsePlan(label) {
  const raw = String(label || '');
  const sizeM = raw.match(/(\d+(?:\.\d+)?)\s*(MB|GB|TB)/i);
  const durM = raw.match(/(\d+)\s*-?\s*(DAYS?|WEEKS?|MONTHS?|HOURS?|HRS?)\b/i) || raw.match(/(\d+)\s*-?\s*(DAYS?|WEEKS?|MONTHS?|HOURS?|HRS?)/i);
  let days = null;
  let validity = '';
  if (durM) {
    const n = parseInt(durM[1], 10);
    const u = durM[2].toUpperCase();
    if (u.indexOf('WEEK') === 0) { days = n * 7; validity = n + (n === 1 ? ' week' : ' weeks'); }
    else if (u.indexOf('MONTH') === 0) { days = n * 30; validity = n + (n === 1 ? ' month' : ' months'); }
    else if (u.indexOf('H') === 0) { days = 1; validity = n + (n === 1 ? ' hour' : ' hours'); }
    else { days = n; validity = n + (n === 1 ? ' day' : ' days'); }
  }
  let group = 'Other';
  if (/night/i.test(raw)) group = 'Night';
  else if (days != null) group = days <= 2 ? 'Daily' : days <= 14 ? 'Weekly' : 'Monthly';
  else if (/daily/i.test(raw)) group = 'Daily';
  else if (/weekly/i.test(raw)) group = 'Weekly';
  else if (/month/i.test(raw)) group = 'Monthly';

  const size = sizeM ? sizeM[1] + sizeM[2].toUpperCase() : '';
  let extra = raw;
  if (sizeM) extra = extra.replace(sizeM[0], ' ');
  if (durM) extra = extra.replace(durM[0], ' ');
  extra = extra.replace(/\b(MTN|AIRTEL|GLO|9MOBILE|ETISALAT)\b/gi, ' ').replace(/awoof/gi, ' ').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { size, validity, days: days == null ? 9999 : days, group, extra };
}
