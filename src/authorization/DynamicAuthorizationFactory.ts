import { DynamicAuthorizationAssertName, DynamicAuthorizationDataSourceData, DynamicAuthorizationDataSourceName, DynamicAuthorizationFilterName } from '../types/Authorization';
import BasicUserDynamicAuthorizationAssert from './dynamic-assert/BasicUserDynamicAuthorizationAssert';
import DynamicAuthorizationAssert from './DynamicAuthorizationAssert';
import DynamicAuthorizationDataSource from './DynamicAuthorizationDataSource';
import DynamicAuthorizationFilter from './DynamicAuthorizationFilter';
import ExcludeActionDynamicAuthorizationDataSource from './dynamic-data-source/ExcludeActionDynamicAuthorizationDataSource';
import ExcludeActionDynamicAuthorizationFilter from './dynamic-filters/ExcludeActionDynamicAuthorizationFilter';
import LocalIssuerDynamicAuthorizationFilter from './dynamic-filters/LocalIssuerDynamicAuthorizationFilter';
import OwnUserDynamicAuthorizationAssert from './dynamic-assert/OwnUserDynamicAuthorizationAssert';

import OwnUserDynamicAuthorizationFilter from './dynamic-filters/OwnUserDynamicAuthorizationFilter';

import UserMandatoryDynamicAuthorizationAssert from './dynamic-assert/UserMandatoryDynamicAuthorizationAssert';
import UserToken from '../types/UserToken';

export default class DynamicAuthorizationFactory {
  public static async getDynamicFilter(userToken: UserToken,
    filterName: DynamicAuthorizationFilterName,
    existingDataSources?: Map<DynamicAuthorizationDataSourceName, DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>>):
    Promise<DynamicAuthorizationFilter> {
    // Check invertion of filter
    let negateFilter = false;
    if (filterName?.startsWith('-')) {
      negateFilter = true;
      filterName = filterName.substring(1) as DynamicAuthorizationFilterName;
    }
    // Return the implementation
    let dynamicFilter: DynamicAuthorizationFilter;
    switch (filterName) {
      case DynamicAuthorizationFilterName.OWN_USER:
        dynamicFilter = new OwnUserDynamicAuthorizationFilter(userToken, negateFilter);
        break;
      case DynamicAuthorizationFilterName.EXCLUDE_ACTION:
        dynamicFilter = new ExcludeActionDynamicAuthorizationFilter(userToken, negateFilter);
        break;
      case DynamicAuthorizationFilterName.LOCAL_ISSUER:
        dynamicFilter = new LocalIssuerDynamicAuthorizationFilter(userToken, negateFilter);
        break;
    }
    // Init Data Source
    if (dynamicFilter) {
      await DynamicAuthorizationFactory.initFilterDataSources(userToken, dynamicFilter, existingDataSources);
    }
    return dynamicFilter;
  }

  public static getDynamicAssert(userToken: UserToken, assertName: DynamicAuthorizationAssertName): DynamicAuthorizationAssert {
    // Check invertion of filter
    let negateAssert = false;
    if (assertName?.startsWith('-')) {
      negateAssert = true;
      assertName = assertName.substring(1) as DynamicAuthorizationAssertName;
    }
    // Return the implementation
    let dynamicAssert: DynamicAuthorizationAssert;
    switch (assertName) {

      case DynamicAuthorizationAssertName.OWN_USER:
        dynamicAssert = new OwnUserDynamicAuthorizationAssert(userToken, negateAssert);
        break;
      case DynamicAuthorizationAssertName.BASIC_USER:
        dynamicAssert = new BasicUserDynamicAuthorizationAssert(userToken, negateAssert);
        break;
      case DynamicAuthorizationAssertName.USER_MANDATORY:
        dynamicAssert = new UserMandatoryDynamicAuthorizationAssert(userToken, negateAssert);
        break;

    }
    return dynamicAssert;
  }

  public static async getDynamicDataSource(user: UserToken,
    dataSourceName: DynamicAuthorizationDataSourceName): Promise<DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>> {
    let dataSource: DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>;
    switch (dataSourceName) {
      case DynamicAuthorizationDataSourceName.EXCLUDE_ACTION:
        dataSource = new ExcludeActionDynamicAuthorizationDataSource(user);
        break;
    }
    // Load data
    if (dataSource) {
      await dataSource.loadData();
    }
    return dataSource;
  }

  private static async initFilterDataSources(user: UserToken, dynamicFilter: DynamicAuthorizationFilter,
    existingDataSources?: Map<DynamicAuthorizationDataSourceName, DynamicAuthorizationDataSource<DynamicAuthorizationDataSourceData>>): Promise<void> {
    // Get Data Source
    const dataSourceNames = dynamicFilter.getApplicableDataSources();
    for (const dataSourceName of dataSourceNames) {
      let dataSource = existingDataSources.get(dataSourceName);
      if (!dataSource) {
        // Create the data source
        dataSource = await DynamicAuthorizationFactory.getDynamicDataSource(user, dataSourceName);
        // Add
        existingDataSources.set(dataSourceName, dataSource);
      }
      // Set
      dynamicFilter.setDataSource(dataSourceName, dataSource);
    }
  }
}
