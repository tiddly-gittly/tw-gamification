import { dailySeries } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { ITiddlyWiki } from 'tiddlywiki';

export function execute({ log, days }: { log: string; days: number }, { $tw }: { $tw: ITiddlyWiki }) {
  const { wiki } = $tw;
  if (!Number.isInteger(days) || days < 1 || days > 31) throw new Error('Expected 1–31 days');
  const entry = typeof log === 'string' && log.length <= 256 && wiki.tiddlerExists(log) && wiki.getTiddler(log);
  if (
    !entry || wiki.isSystemTiddler(log) || entry.isDraft() || !entry.hasTag('$:/Tags/ActivityLog') ||
    entry.fields.type !== 'application/x-tiddler-dictionary' || !entry.fields['activity-log-type']
  ) {
    throw new Error('Expected an existing activity log');
  }
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  const series = dailySeries(log, start, end);
  return { first: series.days[0], last: series.days[series.days.length - 1], counts: series.counts };
}
