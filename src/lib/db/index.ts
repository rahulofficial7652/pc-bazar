import mongoose, { Mongoose } from "mongoose";
import { logger } from "@/lib/utils/logger";

const MONGODB_URI = process.env.MONGODB_URI as string;

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is missing in .env file");
}

interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

declare global {
  var mongoose: MongooseCache;
}

let cached: MongooseCache = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

/**
 * Enhanced connectDB with detailed logging and error tracking
 */
export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    logger.info("Connecting to MongoDB...");
    const startTime = Date.now();

    cached.promise = mongoose
      .connect(MONGODB_URI, opts)
      .then((mongooseInstance) => {
        const duration = Date.now() - startTime;

        if (duration > 2000) {
          logger.warn("SLOW_DB_CONNECTION", {
            durationMs: duration,
            thresholdMs: 2000,
          });
        }

        logger.info("MongoDB Connected Successfully", { durationMs: duration });

        mongoose.connection.on("error", (err) => {
          logger.error("MongoDB Runtime Error", err);
        });

        mongoose.connection.on("disconnected", () => {
          logger.warn("MongoDB Disconnected! Attempting to reconnect...");
        });

        return mongooseInstance;
      })
      .catch((error) => {
        const duration = Date.now() - startTime;
        logger.error(`MongoDB Connection Failed after ${duration}ms`, error);

        cached.promise = null;

        error.customMessage = "Database Connection Error";
        error.timestamp = new Date().toISOString();

        throw error;
      });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

if (process.env.NODE_ENV !== "production") {
  mongoose.set("debug", (collectionName, method, query) => {
    logger.info(`Mongoose: ${collectionName}.${method}`, { query });
  });
}
