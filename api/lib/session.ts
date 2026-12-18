import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { authSessions, users } from "@db/schema";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@contracts/constants";
import type { PublicUser } from "@contracts/types";
import { env } from "./env";
import { getDb } from "../queries/connection";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readToken(req: Request): string | null {
  const cookies = req.headers.get("cookie") ?? "";
  for (const part of cookies.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE_NAME) return rest.join("=") || null;
  }
  return null;
}

function cookieSuffix(): string {
  const secure = env.isProduction ? "; Secure" : "";
  return `; Path=${env.basePath || "/"}; HttpOnly; SameSite=Lax${secure}`;
}

export async function createSession(
  userId: string,
  resHeaders: Headers
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  await getDb()
    .insert(authSessions)
    .values({
      userId,
      tokenHash: hashToken(token),
      expiresAt,
    });
  resHeaders.append(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=${token}; Max-Age=${SESSION_MAX_AGE_SECONDS}${cookieSuffix()}`
  );
}

export async function getSessionUser(req: Request): Promise<PublicUser | null> {
  const token = readToken(req);
  if (!token) return null;
  const [user] = await getDb()
    .select({ id: users.id, email: users.email, timezone: users.timezone })
    .from(authSessions)
    .innerJoin(users, eq(users.id, authSessions.userId))
    .where(
      and(
        eq(authSessions.tokenHash, hashToken(token)),
        gt(authSessions.expiresAt, new Date())
      )
    )
    .limit(1);
  return user ?? null;
}

export async function destroySession(
  req: Request,
  resHeaders: Headers
): Promise<void> {
  const token = readToken(req);
  if (token) {
    await getDb()
      .delete(authSessions)
      .where(eq(authSessions.tokenHash, hashToken(token)));
  }
  resHeaders.append(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=; Max-Age=0${cookieSuffix()}`
  );
}
