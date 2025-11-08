
import AuthRouter from './auth/AuthRouter';
import AuthService from '../service/AuthService';
import LoggingRouter from './api/LogRouter';
import SessionHashService from '../service/SessionHashService';
import UserRouter from './api/UserRouter';
import UtilRouter from './util/UtilRouter';
import express from 'express';
import DropRouter from './api/DropRouter';

export default class GlobalRouterV1 {
  private router: express.Router;

  public constructor() {
    this.router = express.Router();
  }

  public buildRoutes(): express.Router {
    this.buildRouteAuth();
    this.buildRouteAPI();
    this.buildRouteUtil();
    return this.router;
  }

  protected buildRouteAuth(): void {
    this.router.use('/auth', new AuthRouter().buildRoutes());
  }

  protected buildRouteAPI(): void {
    this.router.use('/api',
      AuthService.authenticate(),
      SessionHashService.checkUserValidity.bind(this),
      [
        new DropRouter().buildRoutes(),
        new LoggingRouter().buildRoutes(),
        new UserRouter().buildRoutes(),
      ]);
  }

  protected buildRouteUtil(): void {
    this.router.use('/util', new UtilRouter().buildRoutes());
  }
}
