import { expect, test } from '@playwright/test';
import { countDays, type DayCounts, decode, encode, localDate } from '../../../../src/activity-log-tools/log-file-tools/activityLogCodec';
import { type IActivity, LogFileTypes } from '../../../../src/activity-log-tools/log-file-types/LogFileTypes';

const timed = (time: number): IActivity => ({ time, count: 1, allDay: false });
const first = new Date(2026, 9, 30, 9, 15).getTime();
const sample = [timed(first), timed(first), timed(first + 123), timed(new Date(2026, 10, 2, 18).getTime())];

function roundTrip(events: IActivity[], type: LogFileTypes) {
  const { data, dayCounts } = encode(events, type);
  return decode(data, type, dayCounts ? JSON.parse(dayCounts) as DayCounts : undefined);
}

for (const source of Object.values(LogFileTypes)) {
  test(`${source}: all four conversions preserve local dates, counts and historical precision`, () => {
    const history = roundTrip(sample, source);
    for (const target of Object.values(LogFileTypes)) {
      const converted = roundTrip(history, target);
      expect(countDays(converted)).toEqual({ '2026-10-30': 3, '2026-11-02': 1 });
      if (target === LogFileTypes.Date || target === LogFileTypes.DayInterval) expect(converted).toEqual(history);
      else expect(converted.every(event => event.allDay)).toBe(true);
    }
  });
}

test('interval rows retain duplicate anchors, millisecond gaps and legacy rows without a leading zero', () => {
  const events = [...Array.from({ length: 65 }, () => timed(first)), ...sample];
  expect(roundTrip(events, LogFileTypes.DayInterval)).toEqual(events);
  expect(decode({ [`day-interval${first}`]: '1,2' }, LogFileTypes.DayInterval)).toEqual([
    timed(first - 3 * 86_400_000),
    timed(first - 2 * 86_400_000),
  ]);
});

test('RLE compresses consecutive days and preserves gaps without expanding daily totals', () => {
  const days = [1, 2, 3, 7].map(day => ({ time: new Date(2026, 9, day).getTime(), count: 10_000, allDay: true }));
  expect(Object.values(encode(days, LogFileTypes.DailyCountRLE).data)).toEqual(['10000*3,0*3,10000']);
  expect(roundTrip(days, LogFileTypes.DailyCountRLE)).toEqual(days);
  expect(() => decode({ 'daily-count-rle1234': '1*0' }, LogFileTypes.DailyCountRLE)).toThrow('InvalidCount');
  expect(() => localDate('2026-02-30')).toThrow('InvalidDate');
});

test('an actual noon check-in stays distinct from the date-only total', () => {
  const day = localDate('2026-10-30');
  const events = [{ time: day.getTime(), count: 2, allDay: true }, timed(day.setHours(12))];
  expect(roundTrip(events, LogFileTypes.Date)).toEqual(events);
  expect(roundTrip(events, LogFileTypes.DayInterval)).toEqual(events);
  const noon = String(day.getTime());
  expect(decode({ 0: noon, 1: noon, 2: noon }, LogFileTypes.Date, { '2026-10-30': 2 })).toEqual(events);
});

test('timed formats keep large daily totals compact without manufacturing timestamps', () => {
  const events = [{ time: localDate('2026-10-30').getTime(), count: 1_000_000, allDay: true }];
  for (const type of [LogFileTypes.Date, LogFileTypes.DayInterval]) {
    expect(encode(events, type).data).toEqual({});
    expect(roundTrip(events, type)).toEqual(events);
  }
});
