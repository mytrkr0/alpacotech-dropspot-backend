import { Action, AuthorizationContext, AuthorizationDefinition, Entity } from '../types/Authorization';
import { IDictionary, IFunctionCondition } from 'role-acl';

export const AUTHORIZATION_DEFINITION: AuthorizationDefinition = {
  admin: {
    grants: [
      {
        resource: Entity.USER,
        action: [Action.LIST, Action.EXPORT],
        attributes: [
          'id', 'name', 'surname', 'email', 'role', 'status', 'createdOn', 'createdBy.name', 'createdBy.surname',
          'lastChangedOn', 'lastChangedBy.name', 'lastChangedBy.surname', 'eulaAcceptedOn', 'eulaAcceptedVersion', 'locale',
        ],
        condition: {
          Fn: 'custom:dynamicAuthorizations',
          args: {
            asserts: [],
            filters: [],
            metadata: {
              status: {
                visible: true,
                mandatory: true,
              }
            },
          }
        }
      },
      {
        resource: Entity.USER, action: Action.IN_ERROR,
        attributes: [
          'id', 'name', 'surname', 'email', 'role', 'status',
          'createdOn', 'lastChangedOn', 'errorCodeDetails', 'errorCode'
        ],
        condition: {
          Fn: 'custom:dynamicAuthorizations',
          args: {
            asserts: [],
            filters: [],
            metadata: {
              status: {
                visible: true,
                mandatory: true,
              }
            },
          }
        }
      },
      {
        resource: Entity.USER, action: Action.DELETE,
        condition: {
          Fn: 'custom:dynamicAuthorizations',
          args: {
            asserts: [],
            filters: ['-OwnUser', 'LocalIssuer']
          }
        }
      },
      {
        resource: Entity.USER, action: [Action.READ, Action.CREATE],
        attributes: [
          'id', 'name', 'surname', 'email', 'role', 'status', 'locale',
          'notificationsActive', 'notifications', 'phone', 'mobile', 'iNumber',
        ]
      },
      {
        resource: Entity.USER, action: Action.UPDATE,
        condition: {
          Fn: 'custom:dynamicAuthorizations',
          args: {
            asserts: [],
            filters: ['LocalIssuer']
          }
        },
        attributes: [
          'id', 'name', 'surname', 'email', 'role', 'status', 'locale', 'plateID',
          'notificationsActive', 'notifications', 'phone', 'mobile', 'iNumber',
        ]
      },

      {
        resource: Entity.LOGGING, action: [Action.LIST, Action.EXPORT],
        attributes: [
          'id', 'level', 'timestamp', 'type', 'source', 'host', 'action', 'message',
          'user.name', 'user.surname', 'actionOnUser.name', 'actionOnUser.surname', 'hasDetailedMessages', 'method', 'module',
        ]
      },
      {
        resource: Entity.LOGGING, action: Action.READ,
        attributes: [
          'id', 'level', 'timestamp', 'type', 'source', 'host', 'action', 'message',
          'user.name', 'user.surname', 'actionOnUser.name', 'actionOnUser.surname', 'hasDetailedMessages', 'detailedMessages'
        ]
      },
      {
        resource: Entity.DROP, action: [Action.LIST, Action.READ],
        attributes: [
          'id', 'title', 'description', 'startAt', 'claimStartAt', 'maxClaims', 'status',
          'createdOn', 'createdBy.id', 'createdBy.name', 'createdBy.surname',
          'lastChangedOn', 'lastChangedBy.id', 'lastChangedBy.name', 'lastChangedBy.surname'
        ]
      },
      {
        resource: Entity.DROP, action: [Action.CREATE, Action.UPDATE, Action.DELETE],
        attributes: [
          'id', 'title', 'description', 'startAt', 'claimStartAt', 'maxClaims', 'status',
          'createdOn', 'createdBy.id', 'createdBy.name', 'createdBy.surname',
          'lastChangedOn', 'lastChangedBy.id', 'lastChangedBy.name', 'lastChangedBy.surname'
        ]
      },
    ]
  },
  basic: {
    grants: [
      {
        resource: Entity.USER, action: Action.READ,
        condition: {
          Fn: 'custom:dynamicAuthorizations',
          args: {
            asserts: [],
            filters: ['OwnUser']
          }
        },
        attributes: [
          'id', 'name', 'surname', 'email', 'role', 'locale',
          'notificationsActive', 'notifications', 'phone', 'mobile', 'iNumber', 'costCenter',
          'address.address1', 'address.address2', 'address.postalCode', 'address.city',
          'address.department', 'address.region', 'address.country', 'address.coordinates'
        ]
      },
      {
        resource: Entity.USER, action: Action.UPDATE,
        condition: {
          Fn: 'custom:dynamicAuthorizations',
          args: {
            asserts: ['BasicUser'],
            filters: ['OwnUser']
          }
        },
        attributes: [
          'id', 'name', 'surname', 'email', 'role', 'locale',
          'notificationsActive', 'notifications', 'phone', 'mobile', 'iNumber', 'costCenter',
          'address.address1', 'address.address2', 'address.postalCode', 'address.city',
          'address.department', 'address.region', 'address.country', 'address.coordinates'
        ]
      },
      {
        resource: Entity.DROP, action: [Action.LIST, Action.READ],
        attributes: ['id', 'title', 'description', 'startAt', 'claimStartAt', 'maxClaims', 'status', 'createdOn', 'lastChangedOn']
      },
      {
        resource: Entity.DROP, action: [Action.JOIN, Action.LEAVE, Action.CLAIM],

      },
    ]
  },
};

export const AUTHORIZATION_CONDITIONS: IDictionary<IFunctionCondition> = {
  dynamicAuthorizations: (context: Record<string, any>, args: AuthorizationContext): boolean => {
    // Pass the dynamic filters to the context
    // Used by the caller to execute dynamic filters
    if (context) {
      // Filters
      if (!context.filters) {
        context.filters = [];
      }
      if (!context.filtersSet && args.filters) {
        context.filters = [
          ...args.filters
        ];
        context.filtersSet = true;
      }
      // Assertions
      if (!context.asserts) {
        context.asserts = [];
      }
      if (!context.assertsSet && args.asserts) {
        context.asserts = [
          ...args.asserts
        ];
        context.assertsSet = true;
      }
      // Metadata
      if (!context.metadata) {
        context.metadata = {};
      }
      if (!context.metadataSet && args.metadata) {
        context.metadata = args.metadata;
        context.metadataSet = true;
      }
    }
    return true;
  }
};
