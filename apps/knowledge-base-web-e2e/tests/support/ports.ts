const { E2E_WEB_PORT, E2E_API_PORT } = process.env;
// The ports the e2e stack listens on. Local runs set E2E_WEB_PORT and E2E_API_PORT so they never meet another process.
// The API defaults to 8210, not the backend's own default of 8200, so the default-port spec case can use 8200.
export const WEB_PORT = Number(E2E_WEB_PORT ?? 3200);
export const API_PORT = Number(E2E_API_PORT ?? 8210);
export const WEB_ORIGIN = `http://127.0.0.1:${WEB_PORT}`;
export const API_ORIGIN = `http://localhost:${API_PORT}`;
