import { get, priced, quoted } from "./change";
import { pdf, type Person, upload } from "./helpers";

const change = async (p: Person) => `/api/changes/${(await quoted(p, { family: "SECRET-A" })).id}`;
/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/changes/[id]": { make: change, change: { do: "about", change: { family: "stolen" } } },
  "/api/changes/[id]/notes": { make: async (p) => `${await change(p)}/notes`, change: { option: "any" } },
  "/api/notes/[id]": { make: async (p) => { const c = await priced(p, { family: "SECRET-A" }); return `/api/notes/${(await p.ok("POST", `/api/changes/${c.id}/notes`, { option: get<{ id: string }[]>(c, "options")[0].id })).note.id}`; } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];
