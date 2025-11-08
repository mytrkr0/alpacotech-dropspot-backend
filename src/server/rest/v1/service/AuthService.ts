import { ExtractJwt, Strategy } from 'passport-jwt';
import { Handler, NextFunction, Request, RequestHandler, Response } from 'express';
import { HttpLoginRequest, HttpResetPasswordRequest } from '../../../../types/requests/HttpUserRequest';
import User, { UserRole, UserStatus } from '../../../../types/User';

import AppError from '../../../../exception/AppError';
import AuthValidatorRest from '../validator/AuthValidatorRest';
import Authorizations from '../../../../authorization/Authorizations';
import Configuration from '../../../../utils/Configuration';
import Constants from '../../../../utils/Constants';
import { Details } from 'express-useragent';
import { HTTPError } from '../../../../types/HTTPError';
import I18nManager from '../../../../utils/I18nManager';
import Logging from '../../../../utils/Logging';
import { ServerAction } from '../../../../types/Server';
import SettingStorage from '../../../../storage/mongodb/SettingStorage';
import { StatusCodes } from 'http-status-codes';
import UserStorage from '../../../../storage/mongodb/UserStorage';
import Utils from '../../../../utils/Utils';
import UtilsService from './UtilsService';
import jwt from 'jsonwebtoken';
import moment from 'moment';
import passport from 'passport';

const centralSystemRestConfig = Configuration.getCentralSystemRestServiceConfig();
let jwtOptions;

// Init JWT auth options
if (centralSystemRestConfig) {
  // Set
  jwtOptions = {
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: centralSystemRestConfig.userTokenKey
  };
  // Use
  passport.use(new Strategy(jwtOptions, (jwtPayload, done) =>
    // Return the token decoded right away
    done(null, jwtPayload)
  ));
}

const MODULE_NAME = 'AuthService';

export default class AuthService {
  public static initialize(): Handler {
    return passport.initialize();
  }

  public static authenticate(): RequestHandler {
    return passport.authenticate('jwt', { session: false });
  }

  public static async handleLogIn(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {

    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthSignInReq(req.body);
    const user = await UserStorage.getUserByEmail(filteredRequest.email);
    UtilsService.assertObjectExists(action, user, `User with email '${filteredRequest.email}' does not exist`,
      MODULE_NAME, 'handleLogIn', req.user);
    // Check if the number of trials is reached
    if (user.passwordWrongNbrTrials >= centralSystemRestConfig.passwordWrongNumberOfTrial) {
      // Check if the user is still locked
      if (user.status === UserStatus.LOCKED) {
        // Yes: Check date to reset pass
        if (user.passwordBlockedUntil && moment(user.passwordBlockedUntil).isBefore(moment())) {
          // Time elapsed: activate the account again
          await Logging.logInfo({
            actionOnUser: user,
            module: MODULE_NAME, method: 'handleLogIn', action: action,
            message: 'User has been unlocked after a period of time can try to login again'
          });
          // Save User Status
          await UserStorage.saveUserStatus(user.id, UserStatus.ACTIVE);
          // Init User Password
          await UserStorage.saveUserPassword(user.id,
            { passwordWrongNbrTrials: 0, passwordBlockedUntil: null, passwordResetHash: null });
          // Read user again
          const updatedUser = await UserStorage.getUser(user.id);
          // Check user
          await AuthService.checkUserLogin(action, updatedUser, filteredRequest, req, res, next);
        } else {
          // Return data
          throw new AppError({
            errorCode: HTTPError.USER_ACCOUNT_LOCKED_ERROR,
            message: 'User is locked',
            module: MODULE_NAME,
            method: 'handleLogIn'
          });
        }
      } else {
        // An admin has reactivated the account
        user.passwordWrongNbrTrials = 0;
        user.passwordBlockedUntil = null;
        // Check user
        await AuthService.checkUserLogin(action, user, filteredRequest, req, res, next);
      }
    } else {
      // Nbr trials OK: Check user
      await AuthService.checkUserLogin(action, user, filteredRequest, req, res, next);
    }
  }

  public static async handleRegisterUser(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthSignOnReq(req.body);
    // Override
    filteredRequest.status = UserStatus.ACTIVE;
    if (!filteredRequest.locale) {
      filteredRequest.locale = Constants.DEFAULT_LOCALE;
    }
    // Check reCaptcha
    await UtilsService.checkReCaptcha(action, 'handleRegisterUser', centralSystemRestConfig, filteredRequest.captcha, req.connection.remoteAddress);
    // Check email
    const user = await UserStorage.getUserByEmail(filteredRequest.email);
    if (user) {
      throw new AppError({
        errorCode: HTTPError.USER_EMAIL_ALREADY_EXIST_ERROR,
        message: 'Email already exists',
        module: MODULE_NAME,
        method: 'handleRegisterUser'
      });
    }
    // Generate a password
    const newPasswordHashed = await Utils.hashPasswordBcrypt(filteredRequest.password);
    // Create the user
    const newUser = UserStorage.createNewUser() as User;
    newUser.email = filteredRequest.email;
    newUser.name = filteredRequest.name;
    newUser.surname = filteredRequest.surname;
    newUser.locale = filteredRequest.locale;
    newUser.mobile = filteredRequest.mobile;
    newUser.createdOn = new Date();
    const verificationToken = Utils.generateToken(filteredRequest.email);
    const endUserLicenseAgreement = await UserStorage.getEndUserLicenseAgreement(Utils.getLanguageFromLocale(newUser.locale));
    // Save User
    newUser.id = await UserStorage.saveUser(newUser);
    // Save User Status
    await UserStorage.saveUserRole(newUser.id, UserRole.BASIC);
    // Save User Status
    await UserStorage.saveUserStatus(newUser.id, UserStatus.ACTIVE);
    // Get the i18n translation class
    const i18nManager = I18nManager.getInstanceForLocale(newUser.locale);
    // Save User password
    await UserStorage.saveUserPassword(newUser.id, {
      password: newPasswordHashed,
      passwordWrongNbrTrials: 0,
      passwordResetHash: null,
      passwordBlockedUntil: null
    });
    // Save User Account Verification
    await UserStorage.saveUserAccountVerification(newUser.id, { verificationToken });
    // Save User EULA
    await UserStorage.saveUserEULA(newUser.id, {
      eulaAcceptedOn: new Date(),
      eulaAcceptedVersion: endUserLicenseAgreement.version,
      eulaAcceptedHash: endUserLicenseAgreement.hash
    });
    await Logging.logInfo({
      user: newUser, action: action,
      module: MODULE_NAME,
      method: 'handleRegisterUser',
      message: `User with Email '${req.body.email as string}' has been created successfully`,
      detailedMessages: { params: req.body }
    });
    res.json(Constants.REST_RESPONSE_SUCCESS);
    next();
  }

  public static async checkAndSendResetPasswordConfirmationEmail(filteredRequest: Partial<HttpResetPasswordRequest>, action: ServerAction, req: Request,
    res: Response, next: NextFunction): Promise<void> {
    // No hash: Send email with init pass hash link
    if (!filteredRequest.captcha) {
      throw new AppError({
        errorCode: HTTPError.GENERAL_ERROR,
        message: 'The captcha is mandatory',
        module: MODULE_NAME,
        method: 'checkAndSendResetPasswordConfirmationEmail'
      });
    }
    // Check reCaptcha
    await UtilsService.checkReCaptcha(action, 'checkAndSendResetPasswordConfirmationEmail',
      centralSystemRestConfig, filteredRequest.captcha, req.connection.remoteAddress);
    // Generate a new password
    const user = await UserStorage.getUserByEmail(filteredRequest.email);
    UtilsService.assertObjectExists(action, user, `User with email '${filteredRequest.email}' does not exist`,
      MODULE_NAME, 'checkAndSendResetPasswordConfirmationEmail', req.user);
    const resetHash = Utils.generateUUID();
    // Init Password info
    await UserStorage.saveUserPassword(user.id, { passwordResetHash: resetHash });
    await Logging.logInfo({
      user: user, action: action,
      module: MODULE_NAME,
      method: 'checkAndSendResetPasswordConfirmationEmail',
      message: `User with Email '${req.body.email as string}' will receive an email to reset his password`
    });
    res.json(Constants.REST_RESPONSE_SUCCESS);
    next();
  }

  public static async resetUserPassword(filteredRequest: Partial<HttpResetPasswordRequest>,
    action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Get the user
    const user = await UserStorage.getUserByPasswordResetHash(filteredRequest.hash);
    UtilsService.assertObjectExists(action, user, `User with password reset hash '${filteredRequest.hash}' does not exist`,
      MODULE_NAME, 'handleUserPasswordReset', req.user);
    // Hash it
    const newHashedPassword = await Utils.hashPasswordBcrypt(filteredRequest.password);
    // Save new password
    await UserStorage.saveUserPassword(user.id,
      {
        password: newHashedPassword,
        passwordWrongNbrTrials: 0,
        passwordResetHash: null,
        passwordBlockedUntil: null
      }
    );
    // Unlock
    if (user.status === UserStatus.LOCKED) {
      await UserStorage.saveUserStatus(user.id, UserStatus.ACTIVE);
    }
    await Logging.logInfo({
      user: user, action: action,
      module: MODULE_NAME,
      method: 'handleUserPasswordReset',
      message: 'User\'s password has been reset successfully',
      detailedMessages: { params: req.body }
    });
    res.json(Constants.REST_RESPONSE_SUCCESS);
    next();
  }

  public static async handleUserPasswordReset(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthPasswordResetReq(req.body);
    // Check hash
    if (filteredRequest.hash) {
      // Send the new password
      await AuthService.resetUserPassword(filteredRequest, action, req, res, next);
    } else {
      // Send Confirmation Email for requesting a new password
      await AuthService.checkAndSendResetPasswordConfirmationEmail(filteredRequest, action, req, res, next);
    }
  }

  public static async handleCheckEndUserLicenseAgreement(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthEulaCheckReq(req.query);
    // Get User
    const user = await UserStorage.getUserByEmail(filteredRequest.Email);
    if (!user) {
      // Do not return error, only reject it
      res.json({ eulaAccepted: false });
      next();
      return;
    }
    // Get last Eula version
    const endUserLicenseAgreement = await UserStorage.getEndUserLicenseAgreement(Utils.getLanguageFromLocale(user.locale));
    if (user.eulaAcceptedHash === endUserLicenseAgreement.hash) {
      // Check if version matches
      res.json({ eulaAccepted: true });
      next();
      return;
    }
    // Check if version matches
    res.json({ eulaAccepted: false });
    next();
  }

  public static async handleGetEndUserLicenseAgreement(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthEulaReq(req.query);
    // Get it
    const endUserLicenseAgreement = await UserStorage.getEndUserLicenseAgreement(filteredRequest.Language);
    res.json(endUserLicenseAgreement);
    next();
  }

  public static async handleGetEndUserLicenseAgreementHtml(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthEulaReq(req.query);
    // Get it
    const endUserLicenseAgreement = await UserStorage.getEndUserLicenseAgreement(filteredRequest.Language);
    res.setHeader('Content-Type', 'text/html');
    res.send(endUserLicenseAgreement.text);
    next();
  }

  public static async handleVerifyEmail(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthEmailVerifyReq(req.query);
    // Check email
    const user = await UserStorage.getUserByEmail(filteredRequest.Email);
    UtilsService.assertObjectExists(action, user, `User with email '${filteredRequest.Email}' does not exist`,
      MODULE_NAME, 'handleVerifyEmail', req.user);
    // Check if account is already active
    if (user.status === UserStatus.ACTIVE) {
      throw new AppError({
        errorCode: HTTPError.USER_ACCOUNT_ALREADY_ACTIVE_ERROR,
        action: action,
        user: user,
        module: MODULE_NAME, method: 'handleVerifyEmail',
        message: 'Account is already active'
      });
    }
    // Check verificationToken
    if (user.verificationToken !== filteredRequest.VerificationToken) {
      throw new AppError({
        errorCode: HTTPError.INVALID_TOKEN_ERROR,
        action: action,
        user: user,
        module: MODULE_NAME, method: 'handleVerifyEmail',
        message: 'Wrong Verification Token'
      });
    }
    // Save User Status
    await UserStorage.saveUserStatus(user.id, UserStatus.ACTIVE);
    // Save User Verification Account
    await UserStorage.saveUserAccountVerification(user.id,
      { verificationToken: null, verifiedAt: new Date() });
    await Logging.logInfo({
      user: user, action: action,
      module: MODULE_NAME, method: 'handleVerifyEmail',
      message: 'User account has been successfully verified and activated',
      detailedMessages: { params: req.query }
    });
    res.json({ status: 'Success' });
    next();
  }

  public static async handleResendVerificationEmail(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Filter
    const filteredRequest = AuthValidatorRest.getInstance().validateAuthVerificationEmailResendReq(req.body);
    // Check reCaptcha
    await UtilsService.checkReCaptcha(action, 'handleResendVerificationEmail',
      centralSystemRestConfig, filteredRequest.captcha, req.connection.remoteAddress);
    // Is valid email?
    const user = await UserStorage.getUserByEmail(filteredRequest.email);
    UtilsService.assertObjectExists(action, user, `User with email '${filteredRequest.email}' does not exist`,
      MODULE_NAME, 'handleResendVerificationEmail', req.user);
    // Check if account is already active
    if (user.status === UserStatus.ACTIVE) {
      throw new AppError({
        errorCode: HTTPError.USER_ACCOUNT_ALREADY_ACTIVE_ERROR,
        message: 'Account is already active',
        module: MODULE_NAME,
        method: 'handleResendVerificationEmail',
        action: action,
        user: user
      });
    }
    let verificationToken: string;
    // Check verificationToken
    if (!user.verificationToken) {
      // Verification token was not created after registration
      // This should not happen
      // Generate new verificationToken
      verificationToken = Utils.generateToken(filteredRequest.email);
      user.verificationToken = verificationToken;
      // Save User Verification Account
      await UserStorage.saveUserAccountVerification(user.id, { verificationToken });
    } else {
      // Get existing verificationToken
      verificationToken = user.verificationToken;
    }
    await Logging.logInfo({
      user: user,
      action: action,
      module: MODULE_NAME,
      method: 'handleResendVerificationEmail',
      message: `User with Email '${filteredRequest.email}' has been created successfully`,
      detailedMessages: { params: req.body }
    });

    res.json(Constants.REST_RESPONSE_SUCCESS);
    next();
  }

  public static handleUserLogOut(action: ServerAction, req: Request, res: Response, next: NextFunction): void {
    res.status(StatusCodes.OK).send({});
  }

  public static async userLoginWrongPassword(action: ServerAction, user: User, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Add wrong trial + 1
    if (isNaN(user.passwordWrongNbrTrials)) {
      user.passwordWrongNbrTrials = 0;
    }
    const passwordWrongNbrTrials = user.passwordWrongNbrTrials + 1;
    // Check if the number of trial is reached
    if (passwordWrongNbrTrials >= centralSystemRestConfig.passwordWrongNumberOfTrial) {
      // Too many attempts, lock user
      // Save User Status
      await UserStorage.saveUserStatus(user.id, UserStatus.LOCKED);
      // Save User Blocked Date
      await UserStorage.saveUserPassword(user.id,
        {
          passwordWrongNbrTrials,
          passwordBlockedUntil: moment().add(centralSystemRestConfig.passwordBlockedWaitTimeMin, 'm').toDate()
        });
      throw new AppError({
        errorCode: HTTPError.USER_ACCOUNT_LOCKED_ERROR,
        message: 'User is locked',
        module: MODULE_NAME,
        method: 'checkUserLogin',
        action: action,
        user: user
      });
    } else {
      // Save User Nbr Password Trials
      await UserStorage.saveUserPassword(user.id, { passwordWrongNbrTrials });
      throw new AppError({
        errorCode: StatusCodes.NOT_FOUND,
        message: `User failed to log in, ${centralSystemRestConfig.passwordWrongNumberOfTrial - user.passwordWrongNbrTrials} trial(s) remaining`,
        module: MODULE_NAME,
        method: 'checkUserLogin',
        action: action,
        user: user
      });
    }
  }

  public static async userLoginSucceeded(action: ServerAction, user: User, req: Request, res: Response, next: NextFunction): Promise<void> {
    // Password / Login OK
    await Logging.logInfo({
      user: user,
      module: MODULE_NAME, method: 'checkUserLogin',
      action: action, message: 'User logged in successfully'
    });
    // Set Eula Info on Login Only
    if (action === ServerAction.LOGIN) {
      // Save EULA
      const endUserLicenseAgreement = await UserStorage.getEndUserLicenseAgreement(Utils.getLanguageFromLocale(user.locale));
      await UserStorage.saveUserEULA(user.id,
        {
          eulaAcceptedOn: new Date(),
          eulaAcceptedVersion: endUserLicenseAgreement.version,
          eulaAcceptedHash: endUserLicenseAgreement.hash
        }
      );
    }
    // Reset wrong number of trial
    await UserStorage.saveUserPassword(user.id, { passwordWrongNbrTrials: 0, passwordBlockedUntil: null, passwordResetHash: null });
    // Yes: build token
    const payload = await Authorizations.buildUserToken(user);
    // Build token
    let token = jwt.sign(payload, jwtOptions.secretOrKey, {
      expiresIn: centralSystemRestConfig.userTokenLifetimeHours * 3600
    });
    // Return it
    res.json({ token: token });
  }

  public static async checkUserLogin(action: ServerAction, user: User, filteredRequest: Partial<HttpLoginRequest>, req: Request, res: Response, next: NextFunction): Promise<void> {
    // User Found?
    if (!user) {
      throw new AppError({
        errorCode: StatusCodes.NOT_FOUND,
        message: `Unknown user tried to log in with email '${filteredRequest.email}'`,
        module: MODULE_NAME,
        method: 'checkUserLogin',
        user: user
      });
    }
    // Check password
    let match = false;
    if (user.password) {
      match = await Utils.checkPasswordBCrypt(filteredRequest.password, user.password);
    }
    // Check password hash
    if (match || (user.password === Utils.hashPassword(filteredRequest.password))) {
      // Check status
      switch (user.status) {
        case UserStatus.PENDING:
          throw new AppError({
            errorCode: HTTPError.USER_ACCOUNT_PENDING_ERROR,
            message: 'Account is pending! User must activate his account in his email',
            module: MODULE_NAME,
            method: 'checkUserLogin',
            user: user
          });
        case UserStatus.LOCKED:
          throw new AppError({
            errorCode: HTTPError.USER_ACCOUNT_LOCKED_ERROR,
            message: `Account is locked ('${user.status}')`,
            module: MODULE_NAME,
            method: 'checkUserLogin',
            user: user
          });
        case UserStatus.INACTIVE:
          throw new AppError({
            errorCode: HTTPError.USER_ACCOUNT_INACTIVE_ERROR,
            message: `Account is inactive ('${user.status}')`,
            module: MODULE_NAME,
            method: 'checkUserLogin',
            user: user
          });
        case UserStatus.BLOCKED:
          throw new AppError({
            errorCode: HTTPError.USER_ACCOUNT_BLOCKED_ERROR,
            message: `Account is blocked ('${user.status}')`,
            module: MODULE_NAME,
            method: 'checkUserLogin',
            user: user
          });
      }
      // Login OK
      await AuthService.userLoginSucceeded(action, user, req, res, next);
    } else {
      // Login KO
      await AuthService.userLoginWrongPassword(action, user, req, res, next);
    }
  }
}
