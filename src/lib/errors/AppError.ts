import { ERROR_CODES } from "./errorCodes";
import { ERROR_MESSAGES } from "./errorMessages";

export interface AppErrorArgs {
    message?: string;
    clientMessage?: string;
    internalMessage?: string;
    statusCode: number;
    code: string;
    isOperational?: boolean;
    meta?: unknown;
}

export class AppError extends Error {
    public readonly statusCode: number;
    public readonly code: string;
    public readonly isOperational: boolean;
    public readonly clientMessage: string;
    public readonly internalMessage: string;
    public readonly meta?: unknown;

    constructor(args: AppErrorArgs) {
        const internal = args.internalMessage ?? args.message ?? "An error occurred";
        const operational = args.isOperational ?? true;
        const safeClient =
            args.clientMessage ??
            (operational
                ? args.message ?? ERROR_MESSAGES[args.code] ?? "An error occurred"
                : ERROR_MESSAGES[args.code] ?? ERROR_MESSAGES[ERROR_CODES.INTERNAL_SERVER_ERROR]);

        super(internal);

        this.name = new.target.name;
        this.statusCode = args.statusCode;
        this.code = args.code;
        this.isOperational = operational;
        this.clientMessage = safeClient;
        this.internalMessage = internal;
        this.meta = args.meta;

        Object.setPrototypeOf(this, new.target.prototype);
        Error.captureStackTrace(this, new.target);
    }

    public toJSON() {
        return {
            success: false,
            error: {
                code: this.code,
                message: this.isOperational
                    ? this.clientMessage
                    : ERROR_MESSAGES[ERROR_CODES.INTERNAL_SERVER_ERROR],
            },
        };
    }
}
