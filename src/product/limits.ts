import { db } from "../server/db.ts";
import { dayOf, today } from "../server/zone.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  // Changes started since the first of this month in the workspace's time zone. A month starts up to 14 hours before it does in UTC.
  changes: (id) => {
    const first = `${today({ id }).slice(0, 7)}-01`, made = db().prepare("select created_at at from change where workspace_id = ? and created_at >= date(?, '-1 day')").all(id, first) as { at: string }[];
    return made.filter((x) => dayOf({ id }, x.at) >= first).length;
  },
};
