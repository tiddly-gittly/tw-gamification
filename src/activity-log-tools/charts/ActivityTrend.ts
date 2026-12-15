import { dailySeries } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/activityRange.js';
import type { IChart, IChartAttributes } from './chart';
export { shouldUpdate } from './chart';

/** The check-in card and full history share the same four-week series. */
export function onUpdate(chart: IChart, _state: unknown, attributes: IChartAttributes) {
  const today = new Date();
  const first = new Date(today);
  first.setDate(today.getDate() - 27);
  const { days, counts } = dailySeries(attributes.logTitle, first, today);
  const mini = attributes.mini === 'yes';
  chart.setOption({
    tooltip: { trigger: 'axis' },
    grid: mini ? { left: 2, right: 2, top: 4, bottom: 4 } : { left: 36, right: 12, top: 16, bottom: 36, containLabel: true },
    xAxis: { type: 'category', data: days, show: !mini, boundaryGap: false },
    yAxis: { type: 'value', show: !mini, minInterval: 1 },
    series: [{ type: 'line', data: counts, symbol: 'circle', symbolSize: mini ? 5 : 8, areaStyle: { opacity: 0.3 } }],
  });
}
