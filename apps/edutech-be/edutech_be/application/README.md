# Application

The auth use cases in `auth.py`, and the outbound port they call in `ports.py`. The layer orchestrates the domain and
receives every external capability through `AuthPorts` or a port, so it never imports an adapter, `config`, or a
framework.
