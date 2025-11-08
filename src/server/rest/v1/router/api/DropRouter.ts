import { RESTServerRoute, ServerAction } from '../../../../../types/Server';
import express, { NextFunction, Request, Response } from 'express';

import DropService from '../../service/DropService';
import RouterUtils from '../../../../../utils/RouterUtils';

export default class DropRouter {
  private router: express.Router;

  public constructor() {
    this.router = express.Router();
  }

  /*
  
  POST /auth/signup
GET /drops
POST /drops/:id/join
POST /drops/:id/leave
POST /drops/:id/claim

(Admin)
POST /admin/drops
PUT /admin/drops/:id
DELETE /admin/drops/:id
  */

  public buildRoutes(): express.Router {
    this.buildRouteCreate();
    this.buildRouteUpdate();
    this.buildRouteDelete();
    this.buildRouteDrops();
    this.buildRouteDrop();
    this.buildRouteDropJoin();
    this.buildRouteDropLeave();
    this.buildRouteDropClaim();

    // Wait List
    this.buildRouteDropWaitList();
    // User Claim
    this.buildRouteDropUserClaim();

    return this.router;
  }

  private buildRouteCreate(): void {
    this.router.post(`/${RESTServerRoute.REST_DROPS}`, (req: Request, res: Response, next: NextFunction) => {
      void RouterUtils.handleRestServerAction(DropService.handleCreateDrop.bind(this), ServerAction.DROP_CREATE, req, res, next);
    });
  }

  private buildRouteUpdate(): void {
    this.router.put(`/${RESTServerRoute.REST_DROP}`, (req: Request, res: Response, next: NextFunction) => {
      req.body.id = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleUpdateDrop.bind(this), ServerAction.DROP_UPDATE, req, res, next);
    });
  }

  private buildRouteDelete(): void {
    this.router.delete(`/${RESTServerRoute.REST_DROP}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleDeleteDrop.bind(this), ServerAction.DROP_DELETE, req, res, next);
    });
  }

  private buildRouteDrops(): void {
    this.router.get(`/${RESTServerRoute.REST_DROPS}`, (req: Request, res: Response, next: NextFunction) => {
      void RouterUtils.handleRestServerAction(DropService.handleGetDrops.bind(this), ServerAction.DROPS, req, res, next);
    });
  }

  private buildRouteDrop(): void {
    this.router.get(`/${RESTServerRoute.REST_DROP}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleGetDrop.bind(this), ServerAction.DROP, req, res, next);
    });
  }

  private buildRouteDropJoin(): void {
    this.router.post(`/${RESTServerRoute.REST_DROP_JOIN}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleJoinDrop.bind(this), ServerAction.DROP_JOIN, req, res, next);
    });
  }

  private buildRouteDropLeave(): void {
    this.router.post(`/${RESTServerRoute.REST_DROP_LEAVE}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleLeaveDrop.bind(this), ServerAction.DROP_LEAVE, req, res, next);
    });
  }

  private buildRouteDropClaim(): void {
    this.router.post(`/${RESTServerRoute.REST_DROP_CLAIM}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleClaimDrop.bind(this), ServerAction.DROP_CLAIM, req, res, next);
    });
  }

  private buildRouteDropWaitList(): void {
    this.router.post(`/${RESTServerRoute.REST_DROP_WAITLIST}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleWaitListDrop.bind(this), ServerAction.DROP_WAITLIST, req, res, next);
    });
  }

  private buildRouteDropUserClaim(): void {
    this.router.get(`/${RESTServerRoute.REST_DROP_CLAIM_USER}`, (req: Request, res: Response, next: NextFunction) => {
      req.query.ID = req.params.id;
      void RouterUtils.handleRestServerAction(DropService.handleGetUserClaim.bind(this), ServerAction.DROP_CLAIM, req, res, next);
    });
  }
}
