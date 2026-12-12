# Test Doubles

Doubles that the edutech-web unit tests use in place of code that reads or changes the outside world.

- `next-font-google.ts`: stands in for `next/font/google`. The unit config aliases the module here.

Coverage does not count these files, because they sit outside `app/` and `domain/`. Biome's hermetic import and global
rules, and its clock and entropy plugins, check them.
