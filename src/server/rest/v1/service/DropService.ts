import DropValidatorRest from '../validator/DropValidatorRest';
import UtilsService from './UtilsService';
import AuthorizationService from './AuthorizationService';
import AppError from '../../../../exception/AppError';
import AppAuthError from '../../../../exception/AppAuthError';
import DropStorage from '../../../../storage/mongodb/DropStorage';
import { Action, Entity } from '../../../../types/Authorization';
import { DataResult } from '../../../../types/DataResult';
import { HttpDropsGetRequest, HttpDropGetRequest, HttpDropWaitListRequest } from '../../../../types/requests/HttpDropRequest';
import { ServerAction } from '../../../../types/Server';
import Drop, { DropStatus } from '../../../../types/Drop';
import Constants from '../../../../utils/Constants';
import Logging from '../../../../utils/Logging';
import { Request, Response, NextFunction } from 'express';
import { HTTPError } from '../../../../types/HTTPError';
import { HTTPAuthError } from '../../../../types/HTTPError';
import { StatusCodes } from 'http-status-codes';
import LockingHelper from '../../../../locking/LockingHelper';
import LockingManager from '../../../../locking/LockingManager';
import { EntityData } from '../../../../types/GlobalType';
import UserToken from '../../../../types/UserToken';

const MODULE_NAME = 'DropService';

export default class DropService {
    public static async handleDeleteDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const dropID = DropValidatorRest.getInstance().validateDropDeleteReq(req.query).ID.toString();
        // Check and Get Drop
        const drop = await DropService.checkAndGetDropAuthorization(req.user, dropID, Action.DELETE, action, null, {}, false);
        // Delete Drop
        await DropStorage.deleteDrop(drop.id);
        // Log
        await Logging.logInfo({
            user: req.user, actionOnUser: req.user,
            module: MODULE_NAME, method: 'handleDeleteDrop',
            message: `Drop with ID '${drop.id}' has been deleted successfully`,
            action: action
        });
        res.json(Constants.REST_RESPONSE_SUCCESS);
        next();
    }

    public static async handleUpdateDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropUpdateReq(req.body);
        // Check and Get Drop
        let drop = await DropService.checkAndGetDropAuthorization(req.user, filteredRequest.id, Action.UPDATE, action, filteredRequest);
        // Update timestamp
        const lastChangedBy = { id: req.user.id };
        const lastChangedOn = new Date();
        // Update drop
        drop = {
            ...drop,
            ...filteredRequest,
            lastChangedBy: lastChangedBy,
            lastChangedOn: lastChangedOn,
        };
        // Update Drop
        await DropStorage.saveDrop(drop, true);
        // Log
        await Logging.logInfo({
            user: req.user, actionOnUser: req.user,
            module: MODULE_NAME, method: 'handleUpdateDrop',
            message: 'Drop has been updated successfully',
            action: action
        });
        res.json(Constants.REST_RESPONSE_SUCCESS);
        next();
    }

    public static async handleGetDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropGetReq(req.query);
        UtilsService.assertIdIsProvided(action, filteredRequest.ID, MODULE_NAME, 'handleGetDrop', req.user);
        // Check and Get Drop
        const drop = await DropService.checkAndGetDropAuthorization(req.user, filteredRequest.ID.toString(), Action.READ, action, null, {}, true);
        res.json(drop);
        next();
    }

    public static async handleGetDrops(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropsGetReq(req.query);
        // Get Drops
        res.json(await DropService.getDrops(req, filteredRequest));
        next();
    }

    public static async handleCreateDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropCreateReq(req.body);
        // Validate dates
        const startAt = new Date(filteredRequest.startAt);
        const claimStartAt = new Date(filteredRequest.claimStartAt);

        if (isNaN(startAt.getTime())) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'Invalid startAt date',
                module: MODULE_NAME, method: 'handleCreateDrop',
                user: req.user,
                action: action
            });
        }

        if (isNaN(claimStartAt.getTime())) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'Invalid claimStartAt date',
                module: MODULE_NAME, method: 'handleCreateDrop',
                user: req.user,
                action: action
            });
        }

        if (claimStartAt < startAt) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'claimStartAt must be after or equal to startAt',
                module: MODULE_NAME, method: 'handleCreateDrop',
                user: req.user,
                action: action
            });
        }

        // Create
        const newDrop: Drop = {
            ...filteredRequest,
            title: filteredRequest.title,
            startAt: startAt,
            claimStartAt: claimStartAt,
            maxClaims: filteredRequest.maxClaims,
            createdBy: { id: req.user.id },
            createdOn: new Date(),
            status: DropStatus.ACTIVE,
        } as Drop;
        // Create the Drop
        newDrop.id = await DropStorage.saveDrop(newDrop, true);
        // Log
        await Logging.logInfo({
            user: req.user, actionOnUser: req.user,
            module: MODULE_NAME, method: 'handleCreateDrop',
            message: `Drop with ID '${newDrop.id}' has been created successfully`,
            action: action
        });
        res.json(Object.assign({ id: newDrop.id }, Constants.REST_RESPONSE_SUCCESS));
        next();
    }

    public static async handleJoinDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropJoinReq(req.params.id ? { ID: req.params.id } : req.query);
        const dropID = filteredRequest.ID.toString();

        // Record rapid action attempt (for spam detection)
        await DropStorage.recordRapidActionAttempt(req.user.id, action, dropID);

        // Check and Get Drop
        const drop = await DropService.checkAndGetDropAuthorization(req.user, dropID, Action.JOIN, action);
        // Check if drop has started
        const now = new Date();
        if (drop.startAt > now) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'Drop has not started yet',
                module: MODULE_NAME, method: 'handleJoinDrop',
                user: req.user,
                action: action
            });
        }

        // Acquire lock for drop join operation
        const dropLock = await LockingHelper.acquireDropJoinLock(drop.id, req.user.id);
        if (!dropLock) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'Cannot acquire lock for drop join operation',
                module: MODULE_NAME, method: 'handleJoinDrop',
                user: req.user,
                action: action
            });
        }

        try {
            // Check if already in waitlist
            const isInWaitList = await DropStorage.isUserInWaitList(drop.id, req.user.id);
            if (isInWaitList) {
                throw new AppError({
                    errorCode: HTTPError.GENERAL_ERROR,
                    message: 'User is already in waitlist for this drop',
                    module: MODULE_NAME, method: 'handleJoinDrop',
                    user: req.user,
                    action: action
                });
            }
            // Add to waitlist with priority score calculation
            await DropStorage.addToWaitList(drop.id, req.user.id, drop.startAt, action);
            // Log
            await Logging.logInfo({
                user: req.user, actionOnUser: req.user,
                module: MODULE_NAME, method: 'handleJoinDrop',
                message: `User '${req.user.id}' joined waitlist for drop '${drop.id}'`,
                action: action
            });
            res.json(Constants.REST_RESPONSE_SUCCESS);
            next();
        } finally {
            // Release lock
            await LockingManager.release(dropLock);
        }
    }

    public static async handleLeaveDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropLeaveReq(req.params.id ? { ID: req.params.id } : req.query);
        const dropID = filteredRequest.ID.toString();

        // Record rapid action attempt (for spam detection)
        await DropStorage.recordRapidActionAttempt(req.user.id, action, dropID);

        // Check and Get Drop
        const drop = await DropService.checkAndGetDropAuthorization(req.user, dropID, Action.LEAVE, action);
        // Check if in waitlist
        const isInWaitList = await DropStorage.isUserInWaitList(drop.id, req.user.id);
        if (!isInWaitList) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'User is not in waitlist for this drop',
                module: MODULE_NAME, method: 'handleLeaveDrop',
                user: req.user,
                action: action
            });
        }

        // Remove from waitlist
        await DropStorage.removeFromWaitList(drop.id, req.user.id);
        // Log
        await Logging.logInfo({
            user: req.user, actionOnUser: req.user,
            module: MODULE_NAME, method: 'handleLeaveDrop',
            message: `User '${req.user.id}' left waitlist for drop '${drop.id}'`,
            action: action
        });
        res.json(Constants.REST_RESPONSE_SUCCESS);
        next();
    }

    public static async handleClaimDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropClaimReq(req.params.id ? { ID: req.params.id } : req.query);
        const dropID = filteredRequest.ID.toString();

        // Record rapid action attempt (for spam detection)
        await DropStorage.recordRapidActionAttempt(req.user.id, action, dropID);

        // Check and Get Drop
        const drop = await DropService.checkAndGetDropAuthorization(req.user, dropID, Action.CLAIM, action);

        // Check if claim time has started
        const now = new Date();
        if (drop.claimStartAt > now) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'Claim time has not started yet',
                module: MODULE_NAME, method: 'handleClaimDrop',
                user: req.user,
                action: action
            });
        }

        // Check if drop is still active
        if (drop.status !== DropStatus.ACTIVE) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: `Drop is ${drop.status}, cannot claim`,
                module: MODULE_NAME, method: 'handleClaimDrop',
                user: req.user,
                action: action
            });
        }

        // Acquire lock for drop claim operation
        const dropLock = await LockingHelper.acquireDropClaimLock(drop.id, req.user.id);
        if (!dropLock) {
            throw new AppError({
                errorCode: HTTPError.GENERAL_ERROR,
                message: 'Cannot acquire lock for drop claim operation',
                module: MODULE_NAME, method: 'handleClaimDrop',
                user: req.user,
                action: action
            });
        }

        try {
            // Check if user is in waitlist (re-check after lock acquisition)
            const isInWaitList = await DropStorage.isUserInWaitList(drop.id, req.user.id);
            if (!isInWaitList) {
                throw new AppError({
                    errorCode: HTTPError.GENERAL_ERROR,
                    message: 'User must be in waitlist to claim the drop',
                    module: MODULE_NAME, method: 'handleClaimDrop',
                    user: req.user,
                    action: action
                });
            }

            // Check if already claimed (re-check after lock acquisition)
            const alreadyClaimed = await DropStorage.isUserClaimedDrop(drop.id, req.user.id);
            if (alreadyClaimed) {
                throw new AppError({
                    errorCode: HTTPError.GENERAL_ERROR,
                    message: 'User has already claimed this drop',
                    module: MODULE_NAME, method: 'handleClaimDrop',
                    user: req.user,
                    action: action
                });
            }

            // Claim drop (with priority score re-validation inside)
            const claim = await DropStorage.claimDrop(drop.id, req.user.id, drop.startAt, action);
            // Log
            await Logging.logInfo({
                user: req.user, actionOnUser: req.user,
                module: MODULE_NAME, method: 'handleClaimDrop',
                message: `User '${req.user.id}' claimed drop '${drop.id}' with code '${claim.claimCode}'`,
                action: action
            });
            res.json({ claimCode: claim.claimCode, claimId: claim.id });
            next();
        } finally {
            // Release lock
            await LockingManager.release(dropLock);
        }
    }

    public static async handleGetUserClaim(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropGetReq(req.query);
        // Assert ID is provided
        UtilsService.assertIdIsProvided(action, filteredRequest.ID, MODULE_NAME, 'handleGetUserClaim', req.user);

        // Check and Get Drop
        const drop = await DropService.checkAndGetDropAuthorization(req.user, filteredRequest.ID, Action.READ, action);

        // Get user's claim for this drop
        const userClaim = await DropStorage.getClaimByUserID(req.user.id, filteredRequest.ID);

        // If user has not claimed the drop, return 404 (not found) - this is a normal case
        if (!userClaim) {
            throw new AppError({
                errorCode: StatusCodes.NOT_FOUND,
                message: 'User has not claimed this drop',
                module: MODULE_NAME, method: 'handleGetUserClaim',
                user: req.user,
                action: action
            });
        }

        // Log
        await Logging.logInfo({
            user: req.user, actionOnUser: req.user,
            module: MODULE_NAME, method: 'handleGetUserClaim',
            message: `Retrieved claim for drop '${filteredRequest.ID}'`,
            action: action
        });
        res.json(userClaim);
        next();
    }

    public static async handleWaitListDrop(action: ServerAction, req: Request, res: Response, next: NextFunction): Promise<void> {
        // Filter
        const filteredRequest = DropValidatorRest.getInstance().validateDropWaitListReq(req.params.id ? { ID: req.params.id } : req.query);
        const dropID = filteredRequest.ID.toString();
        // Check and Get Drop
        const drop = await DropService.checkAndGetDropAuthorization(req.user, dropID, Action.READ, action);

        // Get waitlist for this drop
        const waitListsResult = await DropStorage.getWaitLists(
            { dropID: drop.id },
            {
                limit: Constants.DB_PARAMS_DEFAULT_RECORD.limit,
                skip: Constants.DB_PARAMS_DEFAULT_RECORD.skip,
                sort: UtilsService.httpSortFieldsToMongoDB(undefined),
                onlyRecordCount: false
            },
            filteredRequest.ProjectFields ? filteredRequest.ProjectFields.split('|') : undefined
        );

        // Log
        await Logging.logInfo({
            user: req.user, actionOnUser: req.user,
            module: MODULE_NAME, method: 'handleWaitListDrop',
            message: `Retrieved waitlist for drop '${drop.id}'`,
            action: action
        });
        res.json(waitListsResult);
        next();
    }

    private static async getDrops(req: Request, filteredRequest: HttpDropsGetRequest): Promise<DataResult<Drop>> {
        // Get authorization filters
        const authorizationDropsFilters = await AuthorizationService.checkAndGetDropsAuthorizations(req.user, Action.LIST, filteredRequest);
        // Get drops
        const drops = await DropStorage.getDrops(
            {
                search: filteredRequest.Search,
                dropIDs: (filteredRequest.DropID ? filteredRequest.DropID.split('|') : null),
                statuses: (filteredRequest.Status ? filteredRequest.Status.split('|') : null),
                ...authorizationDropsFilters.filters
            },
            {
                limit: filteredRequest.Limit,
                skip: filteredRequest.Skip,
                sort: UtilsService.httpSortFieldsToMongoDB(filteredRequest.SortFields),
                onlyRecordCount: filteredRequest.OnlyRecordCount
            },
            authorizationDropsFilters.projectFields
        );
        // Assign projected fields
        if (authorizationDropsFilters.projectFields) {
            drops.projectFields = authorizationDropsFilters.projectFields;
        }
        // Assign Metadata
        if (authorizationDropsFilters.metadata) {
            drops.metadata = authorizationDropsFilters.metadata;
        }
        // Add authorization flags for each drop (including waitlist/claim status)
        if (!filteredRequest.OnlyRecordCount && drops.result && drops.result.length > 0) {
            for (const drop of drops.result) {
                await AuthorizationService.addDropAuthorizations(req.user, drop, authorizationDropsFilters);
            }
        }
        return drops;
    }

    private static async checkAndGetDropAuthorization(userToken: UserToken, dropID: string, authAction: Action,
        action: ServerAction, entityData?: EntityData, additionalFilters: Record<string, any> = {}, applyProjectFields = false): Promise<Drop> {
        // Check mandatory fields
        UtilsService.assertIdIsProvided(action, dropID, MODULE_NAME, 'checkAndGetDropAuthorization', userToken);
        // Get dynamic auth
        const authorizations = await AuthorizationService.checkAndGetDropAuthorizations(userToken, { ID: dropID }, authAction, entityData);
        // Get Drop
        const drop = await DropStorage.getDrop(dropID,
            {
                ...additionalFilters,
                ...authorizations.filters
            },
            applyProjectFields ? authorizations.projectFields : null
        );
        UtilsService.assertObjectExists(action, drop, `Drop ID '${dropID}' does not exist`, MODULE_NAME, 'checkAndGetDropAuthorization', userToken);
        // Assign projected fields
        if (authorizations.projectFields) {
            drop.projectFields = authorizations.projectFields;
        }
        // Assign Metadata
        if (authorizations.metadata) {
            drop.metadata = authorizations.metadata;
        }
        // Add actions
        await AuthorizationService.addDropAuthorizations(userToken, drop, authorizations);
        const authorized = AuthorizationService.canPerformAction(drop, authAction);
        if (!authorized) {
            throw new AppAuthError({
                errorCode: HTTPAuthError.FORBIDDEN,
                user: userToken,
                action: authAction, entity: Entity.DROP,
                module: MODULE_NAME, method: 'checkAndGetDropAuthorization',
                value: dropID
            });
        }
        return drop;
    }
}

