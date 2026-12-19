import { DAY_INTERVAL, type IActivity, isDaily, LogFileTypes } from '../log-file-types/LogFileTypes';

type Dictionary = Record<string, string>;
type Counts = Record<string, number>;
/** Older previews marked synthetic noon timestamps with a bare count map. */
export type DayCounts = { days: Counts } | Counts;

export function dayKey(time: number | Date) {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function localDate(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (dayKey(date) !== key) throw new Error('InvalidDate');
  return date;
}

/** Walk backwards from the last day in a row. Skip zero runs without materializing them. */
function readDaily(end: number, row: string, counts: Counts) {
  const date = new Date(end);
  for (const token of row.split(',').reverse()) {
    const match = /^(\d+)(?:\*(\d+))?$/.exec(token);
    if (!match) throw new Error('InvalidCount');
    const count = Number(match[1]);
    const length = Number(match.at(2) ?? 1);
    if (!Number.isSafeInteger(count) || !Number.isSafeInteger(length) || length < 1 || length > 31) throw new Error('InvalidCount');
    if (count === 0) {
      date.setDate(date.getDate() - length);
      continue;
    }
    for (let index = 0; index < length; index++) {
      const key = dayKey(date);
      counts[key] = (counts[key] ?? 0) + count;
      date.setDate(date.getDate() - 1);
    }
  }
}

/** In newer rows the leading zero denotes the anchor itself. Legacy rows only contain gaps. */
function readIntervals(end: number, row: string, times: number[]) {
  const gaps = row.split(',').map(value => value.trim() ? Number(value) : Number.NaN);
  if (gaps.some(gap => !Number.isFinite(gap) || gap < 0)) throw new Error('InvalidInterval');
  if (gaps[0] === 0) {
    times.push(end);
    gaps.shift();
  }
  for (const gap of gaps.reverse()) {
    end -= Math.round(gap * DAY_INTERVAL);
    times.push(end);
  }
}

/** The same chronological records drive charts, filters, conversion and backfill. */
export function decode(data: Dictionary, type: LogFileTypes, dateOnly?: DayCounts): IActivity[] {
  const times: number[] = [];
  const counts: Counts = {};
  const placeholders = dateOnly && !('days' in dateOnly) ? dateOnly : undefined;
  if (dateOnly) {
    const totals = 'days' in dateOnly ? dateOnly.days : dateOnly;
    if (!totals || typeof totals !== 'object' || Array.isArray(totals)) throw new Error('InvalidCount');
    for (const [key, count] of Object.entries(totals)) {
      localDate(key);
      if (!Number.isSafeInteger(count) || count < 1) throw new Error('InvalidCount');
      if (!placeholders) counts[key] = count;
    }
  }
  for (const [key, value] of Object.entries(data)) {
    if (type === LogFileTypes.Date) {
      if (!/^\d+$/.test(key) || !/^-?\d+$/.test(value)) throw new Error('InvalidTimestamp');
      times.push(Number(value));
      continue;
    }
    const anchor = key.slice(type.length);
    const end = Number(anchor);
    if (!key.startsWith(type) || !/^-?\d+$/.test(anchor) || !Number.isFinite(new Date(end).getTime())) throw new Error('InvalidTimestamp');
    if (type === LogFileTypes.DayInterval) readIntervals(end, value, times);
    else readDaily(end, value, counts);
  }
  const events: IActivity[] = [];
  for (const time of times) {
    const date = new Date(time);
    if (!Number.isFinite(date.getTime())) throw new Error('InvalidTimestamp');
    if (placeholders && time === date.setHours(12, 0, 0, 0)) {
      const key = dayKey(date);
      if ((counts[key] ?? 0) < placeholders[key]) {
        counts[key] = (counts[key] ?? 0) + 1;
        continue;
      }
    }
    events.push({ time, count: 1, allDay: false });
  }
  for (const [key, count] of Object.entries(counts)) {
    if (!Number.isSafeInteger(count) || count < 1) throw new Error('InvalidCount');
    events.push({ time: localDate(key).getTime(), count, allDay: true });
  }
  return events.sort((a, b) => a.time - b.time);
}

export function countDays(events: IActivity[]): Counts {
  const counts: Counts = {};
  for (const { time, count } of events) {
    const key = dayKey(time);
    counts[key] = (counts[key] ?? 0) + count;
    if (!Number.isSafeInteger(counts[key])) throw new Error('InvalidCount');
  }
  return counts;
}

function encodeRuns(values: number[]) {
  const runs: string[] = [];
  for (let start = 0; start < values.length;) {
    let end = start + 1;
    while (end < values.length && values[end] === values[start]) end++;
    const length = end - start;
    runs.push(length === 1 ? String(values[start]) : `${values[start]}*${length}`);
    start = end;
  }
  return runs.join(',');
}

/** Each row spans at most one calendar month. Use local dates so DST doesn't add or drop a day. */
function encodeDaily(counts: Counts, type: LogFileTypes): Dictionary {
  const keys = Object.keys(counts).sort();
  const data: Dictionary = {};
  while (keys.length > 0) {
    const last = keys.pop()!;
    let first = last;
    while (keys.at(-1)?.startsWith(last.slice(0, 7))) first = keys.pop()!;
    const values: number[] = [];
    const end = localDate(last);
    // A midnight DST jump can carry 01:00 into subsequent days. Compare local dates, not wall-clock times.
    for (const date = localDate(first); dayKey(date) <= last; date.setDate(date.getDate() + 1)) {
      values.push(counts[dayKey(date)] ?? 0);
    }
    data[`${type}${end.getTime()}`] = type === LogFileTypes.DailyCountRLE ? encodeRuns(values) : values.join(',');
  }
  return data;
}

function encodeIntervals(times: number[]): Dictionary {
  const data: Dictionary = {};
  for (let start = 0; start < times.length;) {
    let end = Math.min(start + 30, times.length);
    // Equal timestamps must share a row, otherwise two rows can have the same dictionary key.
    while (end < times.length && times[end] === times[end - 1]) end++;
    const gaps = times.slice(start, end).map((time, index) => index === 0 ? 0 : (time - times[start + index - 1]) / DAY_INTERVAL);
    data[`${LogFileTypes.DayInterval}${times[end - 1]}`] = gaps.join(',');
    start = end;
  }
  return data;
}

/** Store one total per local day, never one synthetic timestamp per check-in. */
export function encode(events: IActivity[], type: LogFileTypes): { data: Dictionary; dayCounts?: string } {
  if (isDaily(type)) return { data: encodeDaily(countDays(events), type) };
  const dateOnly = events.filter(event => event.allDay);
  const times = events.filter(event => !event.allDay).map(event => event.time).sort((a, b) => a - b);
  const data = type === LogFileTypes.Date
    ? Object.fromEntries(times.map((time, index) => [index, String(time)]))
    : encodeIntervals(times);
  return { data, dayCounts: dateOnly.length ? JSON.stringify({ days: countDays(dateOnly) }) : undefined };
}
