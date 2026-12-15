import { localDate } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { dailySeries } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { IFilterOperator } from 'tiddlywiki';

/** Count check-ins on one local calendar day, independent of storage format. */
export const dailycountstat = ((source, { operand }) => {
  const results: string[] = [];
  const day = !operand || operand === 'today' ? new Date() : localDate(operand);
  source((_tiddler, title) => {
    results.push(String(dailySeries(title, day, day).counts[0]));
  });
  return results;
}) satisfies IFilterOperator;

export const medicinecheckinstat = dailycountstat;
