from collections.abc import Iterator
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi import Request as HTTPRequest
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from edutech_be.application import auth
from edutech_be.application.auth import AuthPorts, TokenLifetimes
from edutech_be.application.ports import AuthStore

# Every HTTP route lives in this file, with its full path, so the list is easy to scan.
router = APIRouter()
_bearer = HTTPBearer(auto_error=False)


class RegisterRequest(BaseModel):
    email: str
    password: str


class RegisterResponse(BaseModel):
    email: str


class LoginRequest(BaseModel):
    email: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class RefreshRequest(BaseModel):
    refresh_token: str


class AccessTokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class MeResponse(BaseModel):
    id: UUID
    email: str


def get_store(request: HTTPRequest) -> Iterator[AuthStore]:
    # One transaction per request, so a failed request leaves no partial rows.
    # The composition root decides which store that is.
    with request.app.state.open_auth_store() as store:
        yield store


def get_lifetimes(request: HTTPRequest) -> TokenLifetimes:
    return request.app.state.token_lifetimes


def get_ports(request: HTTPRequest) -> AuthPorts:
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


@router.post("/auth/login", response_model=LoginResponse)
def login(
    body: LoginRequest,
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
    lifetimes: Annotated[TokenLifetimes, Depends(get_lifetimes)],
) -> LoginResponse:
    try:
        pair = auth.login(store, ports, lifetimes, body.email, body.password)
    except auth.InvalidCredentials:
        raise _unauthorized("Invalid email or password") from None
    return LoginResponse(
        access_token=pair.access_token,
        refresh_token=pair.refresh_token,
        expires_in=pair.access_expires_in,
    )


@router.post("/auth/refresh", response_model=AccessTokenResponse)
def refresh(
    body: RefreshRequest,
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
    lifetimes: Annotated[TokenLifetimes, Depends(get_lifetimes)],
) -> AccessTokenResponse:
    try:
        token = auth.refresh(store, ports, lifetimes, body.refresh_token)
    except auth.InvalidToken:
        raise _unauthorized("Invalid or expired token") from None
    return AccessTokenResponse(access_token=token.token, expires_in=token.expires_in)


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    body: RefreshRequest,
    access_token: Annotated[str, Depends(_bearer_token)],
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
) -> None:
    try:
        auth.logout(store, ports, access_token, body.refresh_token)
    except auth.InvalidToken:
        raise _unauthorized("Invalid or expired token") from None


@router.get("/auth/me", response_model=MeResponse)
def me(
    access_token: Annotated[str, Depends(_bearer_token)],
    store: Annotated[AuthStore, Depends(get_store)],
    ports: Annotated[AuthPorts, Depends(get_ports)],
) -> MeResponse:
    try:
        user = auth.get_current_user(store, ports, access_token)
    except auth.InvalidToken:
        raise _unauthorized("Invalid or expired token") from None
    return MeResponse(id=user.id, email=user.email)


@router.get("/health")
def health() -> dict[str, str]:
    # Load balancers and uptime checks call this, so keep it free of I/O.
    return {"status": "ok"}
