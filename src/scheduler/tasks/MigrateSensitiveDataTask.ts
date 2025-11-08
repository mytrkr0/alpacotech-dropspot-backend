import Cypher from '../../utils/Cypher';
import SettingStorage from '../../storage/mongodb/SettingStorage';
import { TaskConfig } from '../../types/TaskConfig';
import SchedulerTask from '../SchedulerTask';



export default class MigrateSensitiveDataTask extends SchedulerTask {
  public async processTask(config: TaskConfig): Promise<void> {
    const keySettings = await SettingStorage.getCryptoSettings();
    if (keySettings?.crypto.migrationToBeDone) {
      await Cypher.handleCryptoSettingsChange();
    }
  }
}
