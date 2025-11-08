import { DynamicAuthorizationDataSourceData, DynamicAuthorizationDataSourceName } from '../types/Authorization';
import UserToken from '../types/UserToken';

export default abstract class DynamicAuthorizationDataSource<T extends DynamicAuthorizationDataSourceData> {
  protected userToken: UserToken;
  private dataSourceData: T;

  public constructor(user: UserToken) {
    this.userToken = user;
  }

  public setData(dataSourceData: T): void {
    this.dataSourceData = dataSourceData;
  }

  public getData(): T {
    return this.dataSourceData;
  }

  public abstract getName(): DynamicAuthorizationDataSourceName;

  public abstract loadData(): Promise<void>;
}
