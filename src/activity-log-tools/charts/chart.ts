import type { IChangedTiddlers } from 'tiddlywiki';

/** The subset of the ECharts plugin's JS addon API used by both charts. */
export interface IChart {
  setOption(options: Record<string, unknown>): void;
}
export interface IChartAttributes {
  logTitle: string;
  mini?: string;
}

export function shouldUpdate(_state: unknown, changes: IChangedTiddlers, _attributes: unknown, { logTitle }: IChartAttributes) {
  return logTitle in changes || '$:/language' in changes;
}
