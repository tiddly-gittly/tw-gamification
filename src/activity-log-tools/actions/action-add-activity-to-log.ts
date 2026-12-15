import { widget as Widget } from '$:/core/modules/widgets/widget.js';
import { addActivityToLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/addActivityToLog.js';
import { getActivityLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/getActivityLog.js';
import { IChangedTiddlers, IWidgetEvent } from 'tiddlywiki';
import { LogFileTypes, logType } from '../log-file-types/LogFileTypes';

class ActionAddActivityToLog extends Widget {
  public refresh(changedTiddlers: IChangedTiddlers) {
    const changedAttributes = this.computeAttributes();
    if (Object.keys(changedAttributes).length > 0) {
      this.refreshSelf();
      return true;
    }
    return this.refreshChildren(changedTiddlers);
  }

  public render(parent: Element, nextSibling: Element) {
    this.computeAttributes();
    super.render(parent, nextSibling);
  }

  logTitle?: string;
  logType?: LogFileTypes;
  timestamp?: number;
  hasInvalidTimestamp = false;

  public execute() {
    this.logTitle = this.getAttribute('$logTitle');
    this.logType = logType(this.getAttribute('$logType'));

    const attributeTimestamp = this.getAttribute('$timestamp');
    if (attributeTimestamp === undefined) {
      this.timestamp = undefined;
      this.hasInvalidTimestamp = false;
    } else {
      const parsedTimestamp = Number(attributeTimestamp);
      this.timestamp = Number.isFinite(parsedTimestamp) && parsedTimestamp > 0 ? parsedTimestamp : undefined;
      this.hasInvalidTimestamp = this.timestamp === undefined;
    }
    super.execute();
  }

  public allowActionPropagation() {
    return false;
  }

  public invokeAction(_triggeringWidget: Widget, _event: IWidgetEvent): boolean | undefined {
    if (!this.logTitle || this.logTitle.trim() === '') return false;
    if (this.hasInvalidTimestamp) return false;
    const timestamp = this.timestamp ?? Date.now();
    if (!Number.isFinite(timestamp) || timestamp <= 0) return false;
    const logType = this.logType ?? LogFileTypes.Date;
    const activityLog = getActivityLog(this.logTitle, logType);
    addActivityToLog(activityLog, timestamp);
    return true;
  }
}

declare let exports: {
  'action-add-activity-to-log': typeof ActionAddActivityToLog;
};
exports['action-add-activity-to-log'] = ActionAddActivityToLog;
