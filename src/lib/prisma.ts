import { PrismaClient } from "@prisma/client";
import {
  isDatabaseUnavailableError,
  isFrontendDemoMode,
  runDemoModelOp,
} from "./demo-store";

const globalForPrisma = globalThis as unknown as {
  prismaRaw: PrismaClient | undefined;
  prisma: PrismaClient | undefined;
  demoModeSticky: boolean | undefined;
};

function getRawPrisma(): PrismaClient | null {
  if (isFrontendDemoMode() || globalForDemoSticky()) return null;
  if (!globalForPrisma.prismaRaw) {
    globalForPrisma.prismaRaw = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.prismaRaw;
}

function globalForDemoSticky() {
  return Boolean(globalForPrisma.demoModeSticky);
}

function createResilientPrisma(): PrismaClient {
  const modelCache = new Map<string, Record<string, (...args: unknown[]) => Promise<unknown>>>();
  type DynamicRecord = Record<string, unknown>;
  type DynamicDelegate = Record<string, (args?: Record<string, unknown>) => Promise<unknown>>;

  const rootHandler: ProxyHandler<object> = {
    get(_target, prop: string) {
      if (prop === "$transaction") {
        return async (arg: ((tx: PrismaClient) => Promise<unknown>) | Promise<unknown>[]) => {
          const raw = getRawPrisma();
          if (!raw) {
            if (typeof arg === "function") return arg(resilientPrisma);
            if (Array.isArray(arg)) return Promise.all(arg);
            return [];
          }
          try {
            if (typeof arg === "function") {
              return await (raw.$transaction as unknown as (fn: (tx: PrismaClient) => Promise<unknown>) => Promise<unknown>)(arg);
            }
            return await (raw.$transaction as (p: Promise<unknown>[]) => Promise<unknown[]>)(arg);
          } catch (err) {
            if (isDatabaseUnavailableError(err)) {
              globalForPrisma.demoModeSticky = true;
              if (typeof arg === "function") return arg(resilientPrisma);
              if (Array.isArray(arg)) return Promise.all(arg);
            }
            throw err;
          }
        };
      }

      if (prop === "$queryRaw" || prop === "$executeRaw" || prop === "$connect" || prop === "$disconnect") {
        return async (...args: unknown[]) => {
          const raw = getRawPrisma();
          if (!raw) {
            return prop === "$queryRaw" ? [{ ok: 1 }] : 0;
          }
          try {
            const fn = (raw as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[prop];
            return await fn.apply(raw, args);
          } catch (err) {
            if (isDatabaseUnavailableError(err)) {
              globalForPrisma.demoModeSticky = true;
              return prop === "$queryRaw" ? [{ ok: 1 }] : 0;
            }
            throw err;
          }
        };
      }

      if (typeof prop === "symbol" || prop.startsWith("_")) {
        const raw = getRawPrisma();
        return raw ? (raw as unknown as DynamicRecord)[prop] : undefined;
      }

      if (!modelCache.has(prop)) {
        const modelProxy = new Proxy(
          {},
          {
            get(_mTarget, method: string) {
              return async (args?: Record<string, unknown>) => {
                const raw = getRawPrisma();
                if (!raw) {
                  return runDemoModelOp(prop, method, args);
                }
                try {
                  const delegate = (raw as unknown as Record<string, DynamicDelegate>)[prop];
                  return await delegate[method](args);
                } catch (err) {
                  if (isDatabaseUnavailableError(err)) {
                    globalForPrisma.demoModeSticky = true;
                    return runDemoModelOp(prop, method, args);
                  }
                  throw err;
                }
              };
            },
          },
        );
        modelCache.set(prop, modelProxy);
      }

      return modelCache.get(prop);
    },
  };

  const resilientPrisma = new Proxy({}, rootHandler) as PrismaClient;
  return resilientPrisma;
}

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? createResilientPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
