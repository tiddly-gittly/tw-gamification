import { addActivityToLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/addActivityToLog.js';
import { createActivityLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/createActivityLog.js';
import { getActivityLog } from '$:/plugins/linonetwo/activity-log-tools/log-file-tools/getActivityLog.js';
import { logType } from '../log-file-types/LogFileTypes';
import { ActivityLogAction } from './ActivityLogAction';

class ActionCreateActivityLog extends ActivityLogAction {
  protected run(title: string) {
    const type = logType(this.getAttribute('$logType'));
    const overwrite = this.getAttribute('$overwrite') === 'yes';
    // Validate before overwriting an existing log.
    const time = ['yes', 'true'].includes(this.getAttribute('$addRecord', '')) ? this.timestamp() : undefined;
    createActivityLog(type, { title }, { overwrite });
    if (time !== undefined) addActivityToLog(getActivityLog(title, type), time);
    return true;
  }
}

declare let exports: { 'action-create-activity-log': typeof ActionCreateActivityLog };
exports['action-create-activity-log'] = ActionCreateActivityLog;
