import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch";
import type { PublicUser } from "@contracts/types";
import { getSessionUser } from "./lib/session";

export type TrpcContext = {
  req: Request;
  resHeaders: Headers;
  user: PublicUser | null;
};

export async function createContext(
  opts: FetchCreateContextFnOptions,
): Promise<TrpcContext> {
  return {
    req: opts.req,
    resHeaders: opts.resHeaders,
    user: await getSessionUser(opts.req),
  };
}
