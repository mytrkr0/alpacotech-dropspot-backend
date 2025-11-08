import { RESTServerRoute, ServerAction } from '../../../../../types/Server';
import express, { NextFunction, Request, Response } from 'express';

import RouterUtils from '../../../../../utils/RouterUtils';
import UserService from '../../service/UserService';

export default class UserRouter {
  private router: express.Router;

  public constructor() {
    this.router = express.Router();
  }

  public buildRoutes(): express.Router {
    this.buildRouteUsers();
    this.buildRouteUser();
    this.buildRouteCreateUser();
    this.buildRouteUpdateUser();
    this.buildRouteDeleteUser();
    this.buildRouteUserGetImage();
    return this.router;
  }

  private buildRouteUsers(): void {
    this.router.get(`/${RESTServerRoute.REST_USERS}`, (req: Request, res: Response, next: NextFunction) => {
      void RouterUtils.handleRestServerAction(UserService.handleGetUsers.bind(this), ServerAction.USERS, req, res, next);
    });
  }

  private buildRouteUser(): void {
    this.router.get(`/${RESTServerRoute.REST_USER}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(UserService.handleGetUser.bind(this), ServerAction.USER, req, res, next);
    });
  }

  private buildRouteCreateUser(): void {
    this.router.post(`/${RESTServerRoute.REST_USERS}`, (req: Request, res: Response, next: NextFunction) => {
      void RouterUtils.handleRestServerAction(UserService.handleCreateUser.bind(this), ServerAction.USER_CREATE, req, res, next);
    });
  }

  private buildRouteUpdateUser(): void {
    this.router.put(`/${RESTServerRoute.REST_USER}`, (req: Request, res: Response, next: NextFunction) => {
      req.body.id = req.params.id;
      void RouterUtils.handleRestServerAction(UserService.handleUpdateUser.bind(this), ServerAction.USER_UPDATE, req, res, next);
    });
  }

  private buildRouteDeleteUser(): void {
    this.router.delete(`/${RESTServerRoute.REST_USER}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(UserService.handleDeleteUser.bind(this), ServerAction.USER_DELETE, req, res, next);
    });
  }

  private buildRouteUserGetImage(): void {
    this.router.get(`/${RESTServerRoute.REST_USER_IMAGE}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(UserService.handleGetUserImage.bind(this), ServerAction.USER_IMAGE, req, res, next);
    });
  }
}
