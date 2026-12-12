"""HTTP routes for the auth API: the inbound adapter."""

from collections.abc import Iterator
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi import Request as HTTPRequest
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict

from edutech_be.application import auth
from edutech_be.application.auth import AuthPorts, TokenLifetimes
from edutech_be.application.ports import AuthStore

# Every HTTP route lives in this file, with its full path, so the list is easy to scan.
router = APIRouter()
_bearer = HTTPBearer(auto_error=False)


def _drop_schema_description(schema: dict[str, Any]) -> None:
    """Drop the class docstring that Pydantic copies into the OpenAPI schema."""
    schema.pop("description", None)


class _ApiModel(BaseModel):
    """Base for request and response bodies. Docstrings stay out of the schema."""

    model_config = ConfigDict(json_schema_extra=_drop_schema_description)


class RegisterRequest(_ApiModel):
    """Body of POST /auth/register."""

    email: str
    password: str


class RegisterResponse(_ApiModel):
    """Body returned after a successful registration."""

    email: str


class LoginRequest(_ApiModel):
    """Body of POST /auth/login."""

    email: str
    password: str


class LoginResponse(_ApiModel):
    """Bearer tokens returned after a successful login."""

    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class RefreshRequest(_ApiModel):
    """Body of POST /auth/refresh and POST /auth/logout."""

    refresh_token: str


class AccessTokenResponse(_ApiModel):
    """Body returned by POST /auth/refresh: a new access token."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class MeResponse(_ApiModel):
    """Body of GET /auth/me: the signed-in user."""

    id: UUID
    email: str


def get_store(request: HTTPRequest) -> Iterator[AuthStore]:
    """Yield one auth store per request, inside one database transaction."""
    # One transaction per request, so a failed request leaves no partial rows.
    # The composition root decides which store that is.
    with request.app.state.open_auth_store() as store:
        yield store


def get_lifetimes(request: HTTPRequest) -> TokenLifetimes:
    """Return the token lifetimes that the composition root configured."""
    return request.app.state.token_lifetimes


def get_ports(request: HTTPRequest) -> AuthPorts:
    """Return the auth ports that the composition root configured."""
    return request.app.state.ports


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def _bearer_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> str:
    if credentials is None:
        raise _unauthorized("Not authenticated")
    return credentials.credentials


@router.post(
    "/auth/register",
    status_code=status.HTTP_201_CREATED,
    response_model=RegisterResponse,
)
def register(
    body: RegisterRequest,
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
) -> RegisterResponse:
    """Register a user: 201 on success, 422 for bad input, 409 if taken."""
    try:
        email = auth.register(store, ports, body.email, body.password)
    except auth.InvalidEmail:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Invalid email"
        ) from None
    except auth.WeakPassword:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Password must be 8 to 64 characters and not a common password",
        ) from None
    except auth.EmailTaken:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Email is already registered"
        ) from None
    return RegisterResponse(email=email)


@router.post(
    "/auth/login",
    response_model=LoginResponse,
)
def login(
    body: LoginRequest,
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
    lifetimes: Annotated[TokenLifetimes, Depends(get_lifetimes)],
) -> LoginResponse:
    """Sign in: return bearer tokens, or 401 for bad credentials."""
    try:
        pair = auth.login(store, ports, lifetimes, body.email, body.password)
    except auth.InvalidCredentials:
        raise _unauthorized("Invalid email or password") from None
    return LoginResponse(
        access_token=pair.access_token,
        refresh_token=pair.refresh_token,
        expires_in=pair.access_expires_in,
    )


@router.post(
    "/auth/refresh",
    response_model=AccessTokenResponse,
)
def refresh(
    body: RefreshRequest,
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
    lifetimes: Annotated[TokenLifetimes, Depends(get_lifetimes)],
) -> AccessTokenResponse:
    """Exchange a valid refresh token for a new access token, or 401."""
    try:
        token = auth.refresh(store, ports, lifetimes, body.refresh_token)
    except auth.InvalidToken:
        raise _unauthorized("Invalid or expired token") from None
    return AccessTokenResponse(access_token=token.token, expires_in=token.expires_in)


@router.post(
    "/auth/logout",
    status_code=status.HTTP_204_NO_CONTENT,
)
def logout(
    body: RefreshRequest,
    access_token: Annotated[str, Depends(_bearer_token)],
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
) -> None:
    """Revoke both tokens: 204 on success, or 401 if either is invalid."""
    try:
        auth.logout(store, ports, access_token, body.refresh_token)
    except auth.InvalidToken:
        raise _unauthorized("Invalid or expired token") from None


@router.get(
    "/auth/me",
    response_model=MeResponse,
)
def me(
    access_token: Annotated[str, Depends(_bearer_token)],
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
) -> MeResponse:
    """Return the user that owns the access token, or 401."""
    try:
        user = auth.get_current_user(store, ports, access_token)
    except auth.InvalidToken:
        raise _unauthorized("Invalid or expired token") from None
    return MeResponse(id=user.id, email=user.email)


@router.get("/health")
def health() -> dict[str, str]:
    """Report that the service is up."""
    # Load balancers and uptime checks call this, so keep it free of I/O.
    return {"status": "ok"}
