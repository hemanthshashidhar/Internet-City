"""Provider-facing observations before lifecycle normalization."""

from typing import NotRequired, Protocol, TypedDict

Endpoint = tuple[str, int]


class SocketRow(TypedDict):
    id: str
    pid: int | None
    app: str
    category: str
    protocol: str
    local: Endpoint | tuple[()]
    remote: Endpoint | tuple[()]
    state: str
    scope: str
    queues: NotRequired[tuple[int, int] | None]


class Provider(Protocol):
    def sample(self, tick: int) -> tuple[list[SocketRow], tuple[int, int] | None]: ...
