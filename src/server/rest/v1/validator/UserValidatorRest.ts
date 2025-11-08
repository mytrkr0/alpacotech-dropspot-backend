import { HttpUserCreateRequest, HttpUserDeleteRequest, HttpUserGetRequest, HttpUserUpdateRequest, HttpUsersGetRequest } from '../../../../types/requests/HttpUserRequest';
import Schema from '../../../../types/validator/Schema';
import SchemaValidator from '../../../../validator/SchemaValidator';
import fs from 'fs';
import global from '../../../../types/GlobalType';

export default class UserValidatorRest extends SchemaValidator {
  private static instance: UserValidatorRest | null = null;
  private userCreate: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/user/user-create.json`, 'utf8'));
  private userGet: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/user/user-get.json`, 'utf8'));
  private userDelete: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/user/user-delete.json`, 'utf8'));
  private usersGet: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/user/users-get.json`, 'utf8'));
  private userUpdate: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/user/user-update.json`, 'utf8'));

  private constructor() {
    super('UserValidatorRest');
  }

  public static getInstance(): UserValidatorRest {
    if (!UserValidatorRest.instance) {
      UserValidatorRest.instance = new UserValidatorRest();
    }
    return UserValidatorRest.instance;
  }

  public validateUserCreateReq(data: Record<string, unknown>): HttpUserCreateRequest {
    return this.validate(this.userCreate, data);
  }

  public validateUserGetReq(data: Record<string, unknown>): HttpUserGetRequest {
    return this.validate(this.userGet, data);
  }

  public validateUserDeleteReq(data: Record<string, unknown>): HttpUserDeleteRequest {
    return this.validate(this.userDelete, data);
  }

  public validateUsersGetReq(data: Record<string, unknown>): HttpUsersGetRequest {
    return this.validate(this.usersGet, data);
  }

  public validateUserUpdateReq(data: Record<string, unknown>): HttpUserUpdateRequest {
    return this.validate(this.userUpdate, data);
  }

}
