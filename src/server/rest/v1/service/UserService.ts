
import UserValidatorRest from '../validator/UserValidatorRest';
import Utils from '../../../../utils/Utils';
import UtilsService from './UtilsService';
import _ from 'lodash';
import { StatusCodes } from 'http-status-codes';
import AppError from '../../../../exception/AppError';
import UserStorage from '../../../../storage/mongodb/UserStorage';
import { Action } from '../../../../types/Authorization';
import { UserDataResult, DataResult } from '../../../../types/DataResult';
import { HttpUsersGetRequest } from '../../../../types/requests/HttpUserRequest';
import { ServerAction } from '../../../../types/Server';
import User, { UserRole } from '../../../../types/User';
import Constants from '../../../../utils/Constants';
import Logging from '../../../../utils/Logging';
import AuthorizationService from './AuthorizationService';
import { Request, Response, NextFunction } from 'express';
import { HTTPError } from '../../../../types/HTTPError';

const MODULE_NAME = 'UserService';

export default class UserService {
  public static async handleDeleteUser(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const userID = UserValidatorRest.getInstance().validateUserDeleteReq(req.query).ID.toString();
    // Check and Get User
    const user = await UtilsService.checkAndGetUserAuthorization(req.user, userID, Action.DELETE, action, null, {}, false);
    // Delete User
    await UserStorage.deleteUser(user.id);
    // Log
    await Logging.logInfo({
      user: req.user, actionOnUser: user,
      module: MODULE_NAME, method: 'handleDeleteUser',
      message: `User with ID '${user.id}' has been deleted successfully`,
      action: action
    });
    res.json(Constants.REST_RESPONSE_SUCCESS);
    next();
  }

  public static async handleUpdateUser(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    let statusHasChanged = false;
    // Filter
    const filteredRequest = UserValidatorRest.getInstance().validateUserUpdateReq(req.body);
    // Check and Get User
    let user = await UtilsService.checkAndGetUserAuthorization(req.user, filteredRequest.id, Action.UPDATE, action, filteredRequest);
    // Check email already exists
    if (filteredRequest.email) {
      const userWithEmail = await UserStorage.getUserByEmail(filteredRequest.email);
      if (userWithEmail && user.id !== userWithEmail.id) {
        throw new AppError({
          errorCode: HTTPError.USER_EMAIL_ALREADY_EXIST_ERROR,
          message: `Email '${filteredRequest.email}' already exists`,
          module: MODULE_NAME, method: 'handleUpdateUser',
          user: req.user,
          action: action
        });
      }
    }
    // Check if Status has been changed
    if (filteredRequest.status && filteredRequest.status !== user.status) {
      statusHasChanged = true;
    }
    // Update timestamp
    const lastChangedBy = { id: req.user.id };
    const lastChangedOn = new Date();
    // Check User validity
    UtilsService.checkIfUserValid(filteredRequest, user, req);
    // Update user
    user = {
      ...user,
      ...filteredRequest,
      lastChangedBy: lastChangedBy,
      lastChangedOn: lastChangedOn,
    };
    // Update User (override TagIDs because it's not of the same type as in filteredRequest)
    await UserStorage.saveUser(user, true);
    // Save User's password
    if (filteredRequest.password) {
      // Update the password
      const newPasswordHashed = await Utils.hashPasswordBcrypt(filteredRequest.password);
      await UserStorage.saveUserPassword(filteredRequest.id,
        {
          password: newPasswordHashed,
          passwordWrongNbrTrials: 0,
          passwordResetHash: null,
          passwordBlockedUntil: null
        });
    }
    // Update User Admin Data
    await UserService.updateUserAdminData(user, user.projectFields);
    // Log
    await Logging.logInfo({
      user: req.user, actionOnUser: user,
      module: MODULE_NAME, method: 'handleUpdateUser',
      message: 'User has been updated successfully',
      action: action
    });
    res.json(Constants.REST_RESPONSE_SUCCESS);
    next();
  }

  public static async handleGetUser(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = UserValidatorRest.getInstance().validateUserGetReq(req.query);
    UtilsService.assertIdIsProvided(action, filteredRequest.ID, MODULE_NAME, 'handleGetUser', req.user);
    // Check and Get User
    const user = await UtilsService.checkAndGetUserAuthorization(req.user, filteredRequest.ID.toString(), Action.READ, action, null, {
      withImage: true
    }, true);
    res.json(user);
    next();
  }

  public static async handleGetUserImage(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const userID = UserValidatorRest.getInstance().validateUserGetReq(req.query).ID.toString();
    // Check and Get User
    const user = await UtilsService.checkAndGetUserAuthorization(req.user, userID, Action.READ, action);
    // Get the user image
    const userImage = await UserStorage.getUserImage(user.id);
    let image = userImage?.image;
    if (image) {
      // Header
      let header = 'image';
      let encoding: BufferEncoding = 'base64';
      if (image.startsWith('data:image/')) {
        header = image.substring(5, image.indexOf(';'));
        encoding = image.substring(image.indexOf(';') + 1, image.indexOf(',')) as BufferEncoding;
        image = image.substring(image.indexOf(',') + 1);
      }
      res.setHeader('Content-Type', header);
      res.send(Buffer.from(image, encoding));
    } else {
      res.status(StatusCodes.NOT_FOUND);
    }
    next();
  }

  public static async handleGetUsers(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = UserValidatorRest.getInstance().validateUsersGetReq(req.query);
    // Get Users
    res.json(await UserService.getUsers(req, filteredRequest));
    next();
  }

  public static async handleCreateUser(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = UserValidatorRest.getInstance().validateUserCreateReq(req.body);
    // Check Mandatory fields
    UtilsService.checkIfUserValid(filteredRequest, null, req);
    // Get dynamic auth
    const authorizations = await AuthorizationService.checkAndGetUserAuthorizations(
      req.user, {}, Action.CREATE, filteredRequest);
    // Get the email
    const foundUser = await UserStorage.getUserByEmail(filteredRequest.email);
    if (foundUser) {
      throw new AppError({
        errorCode: HTTPError.USER_EMAIL_ALREADY_EXIST_ERROR,
        message: `Email '${filteredRequest.email}' already exists`,
        module: MODULE_NAME, method: 'handleCreateUser',
        user: req.user,
        action: action
      });
    }
    // Create
    const newUser: User = {
      ...filteredRequest,
      name: filteredRequest.name,
      email: filteredRequest.email,
      createdBy: { id: req.user.id },
      createdOn: new Date(),
      issuer: true,
    } as User;
    // Create the User
    newUser.id = await UserStorage.saveUser(newUser, true);
    // Save password
    if (newUser.password) {
      const newPasswordHashed = await Utils.hashPasswordBcrypt(newUser.password);
      await UserStorage.saveUserPassword(newUser.id,
        {
          password: newPasswordHashed,
          passwordWrongNbrTrials: 0,
          passwordResetHash: null,
          passwordBlockedUntil: null
        });
    }
    // Update User Admin Data
    await UserService.updateUserAdminData(newUser, authorizations.projectFields);
    // Log
    await Logging.logInfo({
      user: req.user, actionOnUser: req.user,
      module: MODULE_NAME, method: 'handleCreateUser',
      message: `User with ID '${newUser.id}' has been created successfully`,
      action: action
    });
    res.json(Object.assign({ id: newUser.id }, Constants.REST_RESPONSE_SUCCESS));
    next();
  }

  private static async getUsers(req: Request, filteredRequest: HttpUsersGetRequest): Promise<DataResult<User>> {
    // Get authorization filters
    const authorizationUsersFilters = await AuthorizationService.checkAndGetUsersAuthorizations(req.user, Action.LIST, filteredRequest);
    // Get users
    const users = await UserStorage.getUsers(
      {
        search: filteredRequest.Search,
        userIDs: (filteredRequest.UserID ? filteredRequest.UserID.split('|') : null),
        roles: (filteredRequest.Role ? filteredRequest.Role.split('|') : null),
        statuses: (filteredRequest.Status ? filteredRequest.Status.split('|') : null),
        ...authorizationUsersFilters.filters
      },
      {
        limit: filteredRequest.Limit,
        skip: filteredRequest.Skip,
        sort: UtilsService.httpSortFieldsToMongoDB(filteredRequest.SortFields),
        onlyRecordCount: filteredRequest.OnlyRecordCount
      },
      authorizationUsersFilters.projectFields
    );
    // Assign projected fields
    if (authorizationUsersFilters.projectFields) {
      users.projectFields = authorizationUsersFilters.projectFields;
    }
    // Add Auth flags
    if (filteredRequest.WithAuth) {
      await AuthorizationService.addUsersAuthorizations(req.user, users as UserDataResult, authorizationUsersFilters);
    }
    return users;
  }


  private static async updateUserAdminData(user: User, projectFields: string[]) {
    // Save User Status
    if (Utils.objectHasProperty(user, 'status') &&
      projectFields.includes('status')) {
      await UserStorage.saveUserStatus(user.id, user.status);
    }
    // Save User Role
    if (Utils.objectHasProperty(user, 'role') && projectFields.includes('role')) {
      await UserStorage.saveUserRole(user.id, user.role);
      // Check Admin
      if (user.role === UserRole.ADMIN) {
        await UserStorage.clearUserSiteAdmin(user.id);
      }
    }
  }
}
