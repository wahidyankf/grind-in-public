// Auth records the domain works with: plain values, with no storage or framework types.
export type PublicUser = { id: string; email: string };
export type StoredUser = PublicUser & { passwordHash: string };
export type NewUser = { email: string; passwordHash: string };
