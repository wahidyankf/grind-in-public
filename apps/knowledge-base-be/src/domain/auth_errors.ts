// Domain errors carry no transport detail. The inbound adapter maps each one to a status code.
export class InvalidEmailError extends Error {}
export class WeakPasswordError extends Error {}
export class EmailTakenError extends Error {}
export class InvalidCredentialsError extends Error {}
