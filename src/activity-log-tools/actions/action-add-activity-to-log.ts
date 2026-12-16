import { addActivityToLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/addActivityToLog.js';
import { getActivityLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/getActivityLog.js';
import { logType } from '../log-file-types/LogFileTypes';
import { ActivityLogAction } from './ActivityLogAction';

class ActionAddActivityToLog extends ActivityLogAction {
  protected run(title: string) {
    const log = getActivityLog(title, logType(this.getAttribute('$logType')));
    addActivityToLog(log, this.timestamp());
    return true;
  }
}

declare let exports: { 'action-add-activity-to-log': typeof ActionAddActivityToLog };
exports['action-add-activity-to-log'] = ActionAddActivityToLog;
