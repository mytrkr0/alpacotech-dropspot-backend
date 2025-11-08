import { HttpDropCreateRequest, HttpDropDeleteRequest, HttpDropGetRequest, HttpDropUpdateRequest, HttpDropsGetRequest, HttpDropJoinRequest, HttpDropLeaveRequest, HttpDropClaimRequest, HttpDropWaitListRequest } from '../../../../types/requests/HttpDropRequest';
import Schema from '../../../../types/validator/Schema';
import SchemaValidator from '../../../../validator/SchemaValidator';
import fs from 'fs';
import global from '../../../../types/GlobalType';

export default class DropValidatorRest extends SchemaValidator {
  private static instance: DropValidatorRest | null = null;
  private dropCreate: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-create.json`, 'utf8'));
  private dropGet: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-get.json`, 'utf8'));
  private dropDelete: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-delete.json`, 'utf8'));
  private dropsGet: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drops-get.json`, 'utf8'));
  private dropUpdate: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-update.json`, 'utf8'));
  private dropJoin: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-join.json`, 'utf8'));
  private dropLeave: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-leave.json`, 'utf8'));
  private dropClaim: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-claim.json`, 'utf8'));
  private dropWaitList: Schema = JSON.parse(fs.readFileSync(`${global.appRoot}/assets/server/rest/v1/schemas/drop/drop-waitlist.json`, 'utf8'));

  private constructor() {
    super('DropValidatorRest');
  }

  public static getInstance(): DropValidatorRest {
    if (!DropValidatorRest.instance) {
      DropValidatorRest.instance = new DropValidatorRest();
    }
    return DropValidatorRest.instance;
  }

  public validateDropCreateReq(data: Record<string, unknown>): HttpDropCreateRequest {
    return this.validate(this.dropCreate, data);
  }

  public validateDropGetReq(data: Record<string, unknown>): HttpDropGetRequest {
    return this.validate(this.dropGet, data);
  }

  public validateDropDeleteReq(data: Record<string, unknown>): HttpDropDeleteRequest {
    return this.validate(this.dropDelete, data);
  }

  public validateDropsGetReq(data: Record<string, unknown>): HttpDropsGetRequest {
    return this.validate(this.dropsGet, data);
  }

  public validateDropUpdateReq(data: Record<string, unknown>): HttpDropUpdateRequest {
    return this.validate(this.dropUpdate, data);
  }

  public validateDropJoinReq(data: Record<string, unknown>): HttpDropJoinRequest {
    return this.validate(this.dropJoin, data);
  }

  public validateDropLeaveReq(data: Record<string, unknown>): HttpDropLeaveRequest {
    return this.validate(this.dropLeave, data);
  }

  public validateDropClaimReq(data: Record<string, unknown>): HttpDropClaimRequest {
    return this.validate(this.dropClaim, data);
  }

  public validateDropWaitListReq(data: Record<string, unknown>): HttpDropWaitListRequest {
    return this.validate(this.dropWaitList, data);
  }
}

