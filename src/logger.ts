import winston from "winston";

const { combine, timestamp, printf, colorize } = winston.format;

const fmt = printf(({ level, message, timestamp: ts }) => {
  return `${ts} [${level}] ${message}`;
});

export const log = winston.createLogger({
  level: process.env.LOG_LEVEL ?? "info",
  format: combine(timestamp({ format: "HH:mm:ss" }), fmt),
  transports: [
    new winston.transports.Console({ format: combine(colorize(), timestamp({ format: "HH:mm:ss" }), fmt) }),
    new winston.transports.File({ filename: "data/pipeline.log", maxsize: 5_000_000, maxFiles: 3 }),
  ],
});
