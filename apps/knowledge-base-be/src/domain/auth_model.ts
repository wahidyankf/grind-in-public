// Auth records the domain works with: plain values, with no storage or framework types.
export interface PublicUser {
  readonly id: string;
  readonly email: string;
}
export type StoredUser = PublicUser & { readonly passwordHash: string };
export interface NewUser {
  readonly email: string;
  readonly passwordHash: string;
}
