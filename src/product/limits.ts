import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  // Changes started since the first of this month, UTC.
  changes: (id) => (db().prepare("select count(*) n from change where workspace_id = ? and created_at >= strftime('%Y-%m-01', 'now')").get(id) as { n: number }).n,
};
