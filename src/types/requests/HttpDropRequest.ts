import HttpDatabaseRequest from './HttpDatabaseRequest';
import HttpByIDRequest from './HttpByIDRequest';
import Drop from '../Drop';

export interface HttpDropGetRequest extends HttpByIDRequest {
    ID: string;
}

export interface HttpDropDeleteRequest extends HttpByIDRequest {
    ID: string;
}

export interface HttpDropCreateRequest extends Drop {
}

export interface HttpDropUpdateRequest extends Drop {
}

export interface HttpDropsGetRequest extends HttpDatabaseRequest {
    Search?: string;
    DropID?: string;
    Status?: string;
}

export interface HttpDropJoinRequest extends HttpByIDRequest {
    ID: string;
}

export interface HttpDropLeaveRequest extends HttpByIDRequest {
    ID: string;
}

export interface HttpDropClaimRequest extends HttpByIDRequest {
    ID: string;
}

export interface HttpDropWaitListRequest extends HttpByIDRequest {
    ID: string;
    ProjectFields?: string;
}

