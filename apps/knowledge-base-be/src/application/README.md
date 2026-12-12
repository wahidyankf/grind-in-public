# Application

The auth use cases in `auth.ts`, and the outbound ports they call in `ports.ts`. `register` and `login` receive every
outside capability through `AuthPorts`, so this layer never imports an adapter, `config`, or a framework.
