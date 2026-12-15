import { NextResponse } from "next/server";
import { AppError } from "./AppError";
import { ERROR_CODES } from "./errorCodes";
import { ERROR_MESSAGES } from "./errorMessages";
import {
    DuplicateResourceError,
    InvalidInputError,
    ValidationError,
} from "./specialized-errors";
import { logger } from "@/lib/utils/logger";

interface SerializedError {
    name?: string;
    message?: string;
    stack?: string;
    code?: unknown;
}

function serializeError(error: unknown): SerializedError | unknown {
    if (error instanceof Error) {
        return {
            name: error.name,
            message: error.message,
            stack: error.stack,
            code: (error as { code?: unknown }).code,
        };
    }
    return error;
}

function serializeMeta(meta: unknown): unknown {
    if (meta && typeof meta === "object" && "originalError" in meta) {
        const record = meta as Record<string, unknown>;
        return {
            ...record,
            originalError: serializeError(record.originalError),
        };
    }
    return meta;
}

function normalizeMongooseError(error: unknown): unknown {
    if (error instanceof AppError) {
        return error;
    }

    if (error && typeof error === "object") {
        const err = error as {
            name?: string;
            message?: string;
            code?: number;
            path?: string;
            value?: unknown;
            errors?: Record<string, { message?: string }>;
            keyValue?: Record<string, unknown>;
            cause?: { code?: number; keyValue?: Record<string, unknown> };
        };

        // Mongoose CastError (e.g. invalid ObjectId)
        if (err.name === "CastError") {
            return new InvalidInputError(
                err.message || "Invalid identifier format",
                { path: err.path, value: err.value, originalError: error },
                "Invalid ID format"
            );
        }

        // Mongoose schema ValidationError
        if (err.name === "ValidationError") {
            const firstMessage = err.errors
                ? Object.values(err.errors)[0]?.message
                : undefined;
            return new ValidationError(
                err.message || "Mongoose validation failed",
                { errors: err.errors, originalError: error },
                firstMessage || ERROR_MESSAGES[ERROR_CODES.VALIDATION_ERROR]
            );
        }

        // MongoDB duplicate key error (E11000)
        const mongoCode = err.code ?? err.cause?.code;
        if (mongoCode === 11000) {
            const keyValue = err.keyValue ?? err.cause?.keyValue;
            const duplicateFields = keyValue ? Object.keys(keyValue).join(", ") : "";
            const clientMsg = duplicateFields
                ? `${duplicateFields} already exists`
                : ERROR_MESSAGES[ERROR_CODES.DUPLICATE_RESOURCE];
            return new DuplicateResourceError(
                duplicateFields || "Resource",
                { keyValue, originalError: error },
                clientMsg
            );
        }
    }

    return error;
}

export const handleRouteError = (
    error: unknown,
    context: string = "Unknown Context"
) => {
    const normalizedError = normalizeMongooseError(error);

    if (normalizedError instanceof AppError) {
        logger.apiError(context, {
            code: normalizedError.code,
            statusCode: normalizedError.statusCode,
            isOperational: normalizedError.isOperational,
            internalMessage: normalizedError.internalMessage,
            meta: serializeMeta(normalizedError.meta),
            stack: normalizedError.stack,
        });

        if (normalizedError.isOperational) {
            return NextResponse.json(
                {
                    success: false,
                    error: {
                        code: normalizedError.code,
                        message: normalizedError.clientMessage,
                    },
                },
                { status: normalizedError.statusCode }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: {
                    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
                    message: ERROR_MESSAGES[ERROR_CODES.INTERNAL_SERVER_ERROR],
                },
            },
            { status: 500 }
        );
    }

    const systemError =
        normalizedError instanceof Error
            ? normalizedError
            : new Error(String(normalizedError));

    logger.apiError(context, {
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        statusCode: 500,
        isOperational: false,
        internalMessage: systemError.message,
        stack: systemError.stack,
    });

    return NextResponse.json(
        {
            success: false,
            error: {
                code: ERROR_CODES.INTERNAL_SERVER_ERROR,
                message: ERROR_MESSAGES[ERROR_CODES.INTERNAL_SERVER_ERROR],
            },
        },
        { status: 500 }
    );
};
