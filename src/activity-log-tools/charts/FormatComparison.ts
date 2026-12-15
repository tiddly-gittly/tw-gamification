import { encode } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityLogCodec.js';
import { readEvents } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import { isDaily, LogFileTypes } from '../log-file-types/LogFileTypes';
import { lingo } from '../utils/lingo';
import type { IChart, IChartAttributes } from './chart';
export { shouldUpdate } from './chart';

// Only storage is measured. The other axes are qualitative ratings explained in the tooltip.
const formats = [
  { type: LogFileTypes.Date, precision: 5, lookup: 2, readability: 4 },
  { type: LogFileTypes.DailyCount, precision: 2, lookup: 5, readability: 4 },
  { type: LogFileTypes.DailyCountRLE, precision: 2, lookup: 3, readability: 2 },
  { type: LogFileTypes.DayInterval, precision: 5, lookup: 2, readability: 2 },
];
const dimensions = ['Storage', 'Precision', 'ReadCost', 'Readability'];

interface ITooltipItem {
  dataIndex: number;
  seriesIndex: number;
  marker: string;
  seriesName: string;
  value: number;
}

export function onUpdate(chart: IChart, _state: unknown, { logTitle }: IChartAttributes) {
  const events = readEvents(logTitle);
  const count = events.reduce((sum, event) => event.allDay ? sum + event.count : sum, 0);
  const encoder = new TextEncoder();
  const options = formats.map(format => {
    const { type } = format;
    const { data, dayCounts } = encode(events, type);
    const metadata = dayCounts ? `activity-log-day-counts: ${dayCounts}\n` : '';
    const bytes = encoder.encode(metadata + $tw.utils.makeTiddlerDictionary(data)).length;
    const calendar = isDaily(type) ? lingo('Calendar/AllDay') : lingo(count ? 'Calendar/Converted' : 'Calendar/Timed', { count });
    return { ...format, name: lingo(`Format/${type}`), bytes, calendar };
  });
  const minimum = Math.min(...options.map(option => option.bytes));
  const hints = dimensions.map(key => lingo(`Chart/${key}Hint`));
  function formatter(items: ITooltipItem[]) {
    const lines = items.map(({ seriesIndex, seriesName, dataIndex, marker, value }) => {
      const { bytes, calendar } = options[seriesIndex];
      const size = dataIndex === 0 ? ` · ${bytes} B` : '';
      return `${marker}${seriesName}: ${value}${size}<br>${calendar}`;
    });
    return [hints[items[0].dataIndex], ...lines].join('<br>');
  }
  chart.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter },
    legend: { type: 'scroll' },
    grid: { left: 12, right: 12, top: 60, bottom: 12, containLabel: true },
    xAxis: { type: 'value', min: 0, max: 5 },
    yAxis: { type: 'category', data: dimensions.map(key => lingo(`Chart/${key}`)) },
    series: options.map(({ name, bytes, precision, lookup, readability }) => ({
      name,
      type: 'bar',
      data: [bytes ? Number((minimum / bytes * 5).toFixed(1)) : 5, precision, lookup, readability],
    })),
  });
}
