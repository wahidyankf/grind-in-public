# Adapters

Code at the edge of the hexagon. `inbound/` maps HTTP requests to application calls. `outbound/` implements the ports
with Argon2, jose, zod, `pg`, and the system clock. An adapter never imports another adapter. The composition root,
`src/main.ts`, is the one place that builds the outbound adapters and binds them to the ports.
