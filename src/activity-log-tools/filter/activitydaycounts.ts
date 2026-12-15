import { dailySeries } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { IFilterOperator } from 'tiddlywiki';

/** Accept a TW timestamp or a relative day, e.g. `[<log>activitydaycounts[-6],[0]]`. */
function parseDay(value: string) {
  const date = new Date();
  if (/^[+-]?\d{1,7}$/.test(value)) date.setDate(date.getDate() + Number(value));
  else date.setTime($tw.utils.parseDate(value)?.getTime() ?? Number.NaN);
  date.setHours(0, 0, 0, 0);
  return date;
}

export const activitydaycounts = ((source, operator) => {
  const results: string[] = [];
  const [start, end] = operator.operands.map(parseDay);
  source((tiddler, title) => {
    if (!tiddler?.fields['activity-log-type'] || operator.operands.length < 2) {
      results.push('');
      return;
    }
    const { counts } = start <= end ? dailySeries(title, start, end) : dailySeries(title, end, start);
    results.push(counts.join(','));
  });
  return results;
}) satisfies IFilterOperator;
