import type { ITiddlerFields } from 'tiddlywiki';

/** Dictionary formats identified by the log's `activity-log-type` field. */
export enum LogFileTypes {
  Date = 'date',
  DailyCount = 'daily-count',
  DailyCountRLE = 'daily-count-rle',
  DayInterval = 'day-interval',
}

export function logType(value: string | undefined, fallback = LogFileTypes.Date): LogFileTypes {
  if (!value) return fallback;
  const type = Object.values(LogFileTypes).find(format => String(format) === value);
  if (!type) throw new Error('UnknownFormat');
  return type;
}

export function isDaily(type: LogFileTypes) {
  return type === LogFileTypes.DailyCount || type === LogFileTypes.DailyCountRLE;
}

export const DAY_INTERVAL = 86_400_000;
export type IDailyCountKey = `${LogFileTypes.DailyCount | LogFileTypes.DailyCountRLE}${number}`;
export type IDayIntervalKey = `${LogFileTypes.DayInterval}${number}`;
export type IDateKey = string;
export type IActivityLogKey = string;

export interface IActivityLogFile {
  exists: boolean;
  items: Map<IActivityLogKey, string>;
  title: string;
  type: LogFileTypes;
  modifiedAt?: number;
}

export interface IActivityLogTiddlerFields extends ITiddlerFields {
  'activity-log-type': LogFileTypes;
  type: 'application/x-tiddler-dictionary';
}

/** A timed check-in or the total of date-only check-ins on a local day. */
export interface IActivity {
  time: number;
  count: number;
  allDay: boolean;
}
