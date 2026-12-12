// Seconds since the Unix epoch. Only the composition root passes this in; the auth code receives the time.
export function currentSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
