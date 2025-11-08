import { AuthorizationFilter, DynamicAuthorizationDataSourceData, DynamicAuthorizationDataSourceName, Entity } from '../types/Authorization';

import DynamicAuthorizationDataSource from './DynamicAuthorizationDataSource';
import { EntityData } from '../types/GlobalType';

import UserToken from '../types/UserToken';

export default abstract class DynamicAuthorizationFilter {

  protected userToken: UserToken;
  private negateFilter: boolean;
  private dataSources: Map<DynamicAuthorizationDataSourceName, DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>> = new Map();

  public constructor(user: UserToken, negateFilter: boolean) {

    this.userToken = user;
    this.negateFilter = negateFilter;
  }

  public isNegateFilter(): boolean {
    return this.negateFilter;
  }

  public getDataSources(): DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>[] {
    return Array.from(this.dataSources.values());
  }

  public getDataSource(dataSourceName: DynamicAuthorizationDataSourceName): DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData> {
    return this.dataSources.get(dataSourceName);
  }

  public setDataSource(dataSourceName: DynamicAuthorizationDataSourceName,
    dataSource: DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>): void {
    this.dataSources.set(dataSourceName, dataSource);
  }

  public abstract processFilter(authorizationFilters: AuthorizationFilter, extraFilters: Record<string, any>, entityData?: EntityData): void;

  public abstract getApplicableEntities(): Entity[];

  public abstract getApplicableDataSources(): DynamicAuthorizationDataSourceName[];
}
