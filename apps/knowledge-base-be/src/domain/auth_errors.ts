// Domain errors carry no transport detail. The inbound adapter maps each one to a status code.
export class InvalidEmailError extends Error {
  public override name = "InvalidEmailError";
}

export class WeakPasswordError extends Error {
  public override name = "WeakPasswordError";
}

export class EmailTakenError extends Error {
  public override name = "EmailTakenError";
}

export class InvalidCredentialsError extends Error {
  public override name = "InvalidCredentialsError";
}
