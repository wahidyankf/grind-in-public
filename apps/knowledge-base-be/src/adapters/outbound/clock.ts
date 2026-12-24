// Seconds since the Unix epoch. Only the composition root passes this in; the auth code receives the time.
const MS_PER_SECOND = 1000;

export function currentSeconds(): number {
  return Math.floor(Date.now() / MS_PER_SECOND);
}
