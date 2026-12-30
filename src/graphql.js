const { createSchema, createYoga } = require("graphql-yoga");
const { GraphQLError } = require("graphql");
const { UserRole } = require("@prisma/client");

const prisma = require("./lib/prisma");
const { notifyRequestStatusChanged } = require("./lib/notifications");

const requestInclude = {
  room: {
    include: {
      building: true
    }
  },
  requester: {
    select: {
      id: true,
      name: true,
      role: true
    }
  },
  assignedTo: {
    select: {
      id: true,
      name: true,
      role: true
    }
  }
};

function createError(message, code) {
  return new GraphQLError(message, {
    extensions: { code }
  });
}

const typeDefs = /* GraphQL */ `
  enum UserRole {
    REQUESTER
    TECHNICIAN
    ADMIN
  }

  enum RequestCategory {
    ELECTRICITY
    PLUMBING
    CLEANING
    FURNITURE
    OTHER
  }

  enum RequestPriority {
    LOW
    NORMAL
    HIGH
  }

  enum RequestStatus {
    SUBMITTED
    ASSIGNED
    IN_PROGRESS
    RESOLVED
  }

  type User {
    id: ID!
    name: String!
    role: UserRole!
  }

  type Building {
    name: String!
    address: String
  }

  type Room {
    number: String!
    floor: Int
    building: Building!
  }

  type MaintenanceRequest {
    id: ID!
    title: String!
    description: String!
    category: RequestCategory!
    priority: RequestPriority!
    status: RequestStatus!
    room: Room!
    requester: User!
    assignedTo: User
  }

  type Query {
    maintenanceRequests: [MaintenanceRequest!]!
  }

  type Mutation {
    updateRequestStatus(id: ID!, status: RequestStatus!): MaintenanceRequest!
  }
`;

const resolvers = {
  Query: {
    maintenanceRequests: async (_parent, _args, context) => {
      const user = context.user;
      const where = {};

      if (user.role === UserRole.REQUESTER) {
        where.requesterId = user.userId;
      } else if (user.role === UserRole.TECHNICIAN) {
        where.assignedToId = user.userId;
      } else if (user.role !== UserRole.ADMIN) {
        throw createError("Access denied", "FORBIDDEN");
      }

      return prisma.maintenanceRequest.findMany({
        where,
        include: requestInclude,
        orderBy: { createdAt: "desc" }
      });
    }
  },

  Mutation: {
    updateRequestStatus: async (_parent, { id, status }, context) => {
      const user = context.user;
      const requestId = Number(id);

      if (!Number.isInteger(requestId) || requestId <= 0) {
        throw createError("Invalid request ID", "BAD_USER_INPUT");
      }

      if (
        user.role !== UserRole.TECHNICIAN &&
        user.role !== UserRole.ADMIN
      ) {
        throw createError("You do not have permission to change request status", "FORBIDDEN");
      }

      const existing = await prisma.maintenanceRequest.findUnique({
        where: { id: requestId }
      });

      if (!existing) {
        throw createError("Maintenance request not found", "NOT_FOUND");
      }

      if (
        user.role === UserRole.TECHNICIAN &&
        existing.assignedToId !== user.userId
      ) {
        throw createError("You can only update assigned requests", "FORBIDDEN");
      }

      const updated = await prisma.maintenanceRequest.update({
        where: { id: requestId },
        data: { status },
        include: requestInclude
      });

      notifyRequestStatusChanged(updated);

      return updated;
    }
  }
};

const yoga = createYoga({
  schema: createSchema({ typeDefs, resolvers }),
  context: ({ req }) => ({
    user: req.user
  })
});

module.exports = yoga;
