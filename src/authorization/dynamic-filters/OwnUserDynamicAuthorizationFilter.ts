import { AuthorizationFilter, DynamicAuthorizationDataSourceName, Entity } from '../../types/Authorization';

import DynamicAuthorizationFilter from '../DynamicAuthorizationFilter';
import { EntityData } from '../../types/GlobalType';
import OwnUserDynamicAuthorizationDataSource from '../dynamic-data-source/OwnUserDynamicAuthorizationDataSource';
import Utils from '../../utils/Utils';

export default class OwnUserDynamicAuthorizationFilter extends DynamicAuthorizationFilter {
  public processFilter(authorizationFilters: AuthorizationFilter, extraFilters: Record<string, any>, entityData?: EntityData): void {
    // Get User ID
    const ownUserDataSource = this.getDataSource(DynamicAuthorizationDataSourceName.OWN_USER) as OwnUserDynamicAuthorizationDataSource;
    // If data source is not set, use userToken.id directly
    const userID = ownUserDataSource?.getData()?.userID || this.userToken.id;
    // Flag
    let authFilterUsed = false;
    // Clear
    authorizationFilters.filters.userIDs = [];
    authorizationFilters.filters.ownUserTags = [];
    if (userID) {
      // Force the filter
      authorizationFilters.filters.userIDs = [userID];
      // Check if filter is provided
      if (Utils.objectHasProperty(extraFilters, 'UserID') && !Utils.isNullOrUndefined(extraFilters['UserID'])) {
        // Update flag
        authFilterUsed = true;
        const filteredUserIDs: string[] = extraFilters['UserID'].split('|');
        // Override
        authorizationFilters.filters.userIDs = filteredUserIDs.filter(
          (user) => authorizationFilters.filters.userIDs.includes(user));
        // Check auth
        if (!Utils.isEmptyArray(authorizationFilters.filters.userIDs)) {
          authorizationFilters.authorized = true;
        }
      }
    }
    // No auth filter, we authorize
    if (!authFilterUsed) {
      authorizationFilters.authorized = true;
    }
    // Remove sensible data if not authorized and filter is provided
    if (!authorizationFilters.authorized) {
      Utils.removeSensibeDataFromEntity(extraFilters, entityData);
    }
  }

  public getApplicableEntities(): Entity[] {
    return [];
  }

  public getApplicableDataSources(): DynamicAuthorizationDataSourceName[] {
    return [
      DynamicAuthorizationDataSourceName.OWN_USER
    ];
  }
}
