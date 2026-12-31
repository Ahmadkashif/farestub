/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Farestub",
  /** Short, lower case. Used for cookies and file names. */
  slug: "farestub",
  port: 5237,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. Changes are counted by the month. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 3, storageMb: 200, changes: 15 } } as Plan,
  plans: [
    { id: "desk", name: "One desk", monthly: 39, currency: "USD", stripePriceEnv: "STRIPE_PRICE_DESK", limits: { members: 3, storageMb: 2000, changes: 60 } },
    { id: "office", name: "Whole office", monthly: 89, currency: "USD", stripePriceEnv: "STRIPE_PRICE_OFFICE", limits: { members: 15, storageMb: 10000, changes: 400 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};
