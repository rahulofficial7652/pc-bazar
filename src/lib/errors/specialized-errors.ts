import { AppError } from "./AppError";
import { ERROR_CODES } from "./errorCodes";
import { ERROR_MESSAGES } from "./errorMessages";

/**
 * Validation Errors - For invalid input, missing fields, format errors
 */
export class ValidationError extends AppError {
    constructor(message: string, meta?: unknown, clientMessage?: string) {
        super({
            internalMessage: message,
            clientMessage: clientMessage ?? message,
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            isOperational: true,
            meta,
        });
    }
}

export class InvalidInputError extends AppError {
    constructor(
        message: string = "Invalid input provided",
        meta?: unknown,
        clientMessage?: string
    ) {
        super({
            internalMessage: message,
            clientMessage: clientMessage ?? message,
            statusCode: 400,
            code: ERROR_CODES.INVALID_INPUT,
            isOperational: true,
            meta,
        });
    }
}

/**
 * Business Logic Errors - Resource not found, duplicates, etc.
 */
export class ResourceNotFoundError extends AppError {
    constructor(
        resource: string = "Resource",
        meta?: unknown,
        clientMessage?: string
    ) {
        const msg = `${resource} not found`;
        super({
            internalMessage: msg,
            clientMessage: clientMessage ?? msg,
            statusCode: 404,
            code: ERROR_CODES.RESOURCE_NOT_FOUND,
            isOperational: true,
            meta,
        });
    }
}

export class DuplicateResourceError extends AppError {
    constructor(
        resource: string = "Resource",
        meta?: unknown,
        clientMessage?: string
    ) {
        const msg = `${resource} already exists`;
        super({
            internalMessage: msg,
            clientMessage: clientMessage ?? msg,
            statusCode: 409,
            code: ERROR_CODES.DUPLICATE_RESOURCE,
            isOperational: true,
            meta,
        });
    }
}

/**
 * Authentication & Authorization Errors
 */
export class UnauthorizedError extends AppError {
    constructor(
        message: string = "Authentication required",
        meta?: unknown,
        clientMessage?: string
    ) {
        super({
            internalMessage: message,
            clientMessage: clientMessage ?? message,
            statusCode: 401,
            code: ERROR_CODES.UNAUTHORIZED,
            isOperational: true,
            meta,
        });
    }
}

export class ForbiddenError extends AppError {
    constructor(
        message: string = "Access forbidden",
        meta?: unknown,
        clientMessage?: string
    ) {
        super({
            internalMessage: message,
            clientMessage: clientMessage ?? message,
            statusCode: 403,
            code: ERROR_CODES.FORBIDDEN,
            isOperational: true,
            meta,
        });
    }
}

export class TokenExpiredError extends AppError {
    constructor(
        message: string = "Token has expired",
        meta?: unknown,
        clientMessage?: string
    ) {
        super({
            internalMessage: message,
            clientMessage: clientMessage ?? message,
            statusCode: 401,
            code: ERROR_CODES.TOKEN_EXPIRED,
            isOperational: true,
            meta,
        });
    }
}

/**
 * Database Errors (Non-operational: hide internal details from clients)
 */
export class DatabaseError extends AppError {
    constructor(
        internalMessage: string = "Database operation failed",
        meta?: unknown
    ) {
        super({
            internalMessage,
            clientMessage: ERROR_MESSAGES[ERROR_CODES.DATABASE_ERROR],
            statusCode: 500,
            code: ERROR_CODES.DATABASE_ERROR,
            isOperational: false,
            meta,
        });
    }
}

/**
 * Internal/System Errors (Non-operational: hide internal details from clients)
 */
export class InternalServerError extends AppError {
    constructor(
        internalMessage: string = "Internal server error",
        meta?: unknown
    ) {
        super({
            internalMessage,
            clientMessage: ERROR_MESSAGES[ERROR_CODES.INTERNAL_SERVER_ERROR],
            statusCode: 500,
            code: ERROR_CODES.INTERNAL_SERVER_ERROR,
            isOperational: false,
            meta,
        });
    }
}
