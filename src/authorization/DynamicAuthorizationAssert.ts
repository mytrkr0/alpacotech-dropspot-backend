import { Entity } from '../types/Authorization';
import { EntityData } from '../types/GlobalType';
import UserToken from '../types/UserToken';

export default abstract class DynamicAuthorizationAssert {
  protected userToken: UserToken;
  protected negateAssert: boolean;

  public constructor(user: UserToken, negateAssert: boolean) {
    this.userToken = user;
    this.negateAssert = negateAssert;
  }

  public isNegateAssert(): boolean {
    return this.negateAssert;
  }

  public abstract processAssert(entityData: EntityData): boolean;

  public abstract getApplicableEntities(): Entity[];
}
