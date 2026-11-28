// Seconds since the Unix epoch. Only the HTTP routes read the real clock; the auth code receives the time.
export function currentSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
