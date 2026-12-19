import { type IActivityLogFile, LogFileTypes, logType } from '../log-file-types/LogFileTypes';

/** An existing log owns its format; the caller supplies only the creation default. */
export function getActivityLog(title: string, fallback: LogFileTypes): IActivityLogFile {
  const tiddler = $tw.wiki.getTiddler(title);
  const items = $tw.wiki.getTiddlerDataCached<Record<string, string>>(title, {});
  return {
    title,
    exists: !!tiddler,
    items: new Map(Object.entries(items)),
    type: logType(tiddler?.getFieldString('activity-log-type'), fallback),
    modifiedAt: tiddler?.fields.modified?.getTime(),
  };
}
