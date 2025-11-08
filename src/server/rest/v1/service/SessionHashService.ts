import { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import AppError from '../../../../exception/AppError';
import { HTTPError } from '../../../../types/HTTPError';
import UserStorage from '../../../../storage/mongodb/UserStorage';
import Utils from '../../../../utils/Utils';
import User, { UserStatus } from '../../../../types/User';

const MODULE_NAME = 'SessionHashService';

export default class SessionHashService {
  public static async checkUserValidity(req: Request, res: Response, next: NextFunction): Promise<void> {
    const userID = req.user.id;
    const userHashID = req.user.userHashID;
    try {
      // Get User
      const user = await UserStorage.getUser(userID);
      if (!user) {
        throw new AppError({
          errorCode: StatusCodes.UNAUTHORIZED,
          message: `User ID '${userID}' does not exist`,
          module: MODULE_NAME, method: 'checkUserValidity',
          user: req.user,
          detailedMessages: {
            request: req.url,
            headers: res.getHeaders(),
          }
        });
      }
      if (user.status !== UserStatus.ACTIVE) {
        throw new AppError({
          errorCode: StatusCodes.UNAUTHORIZED,
          message: 'User is not active',
          module: MODULE_NAME, method: 'checkUserValidity',
          user: req.user,
          detailedMessages: {
            request: req.url,
            headers: res.getHeaders(),
          }
        });
      }
      // Set in HTTP request
      req.user.user = user;
      // Check User's Hash
      if (userHashID !== SessionHashService.buildUserHashID(user)) {
        throw new AppError({
          errorCode: HTTPError.USER_ACCOUNT_CHANGED,
          message: 'Request rejected: User data in token is outdated',
          module: MODULE_NAME, method: 'checkUserValidity',
          user: req.user,
          detailedMessages: {
            request: req.url,
            headers: res.getHeaders(),
          }
        });
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  public static buildUserHashID(user: User): string {
    // Generate User Hash
    if (user) {
      return Utils.hash(`${Utils.getLanguageFromLocale(user.locale)}/${user.email}/${user.role}/${user.status}`);
    }
  }
}
