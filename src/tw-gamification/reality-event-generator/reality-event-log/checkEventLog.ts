import { readEvents } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { IActivityLogFile } from 'src/activity-log-tools/log-file-types/LogFileTypes';
import type { IRealityEventCacheCacheItem } from '../../types/RealityEventCacheTypes';
import type { formatDuplicationFields } from '../deduplication/formatDuplicationFields';

export function checkEventLogDebounceDuplication(
  { event }: IRealityEventCacheCacheItem,
  eventLog: IActivityLogFile | undefined,
  configs: ReturnType<typeof formatDuplicationFields>,
): boolean {
  if (!eventLog || configs['debounce-generator-title'] !== 'yes') return false;
  // Logs have no triggering tiddler title or precise time for date-only check-ins.
  if (configs['debounce-tiddler-title'] === 'yes' && configs['debounce-tiddler-condition'] === 'and') return false;
  const events = readEvents(eventLog.title);
  for (let index = events.length - 1; index >= 0; index--) {
    const { time, allDay } = events[index];
    if (event.timestamp - time >= configs['debounce-duration']) break;
    if (!allDay && time <= event.timestamp) return true;
  }
  return false;
}
