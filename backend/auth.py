import hashlib

from fastapi.security import HTTPBearer
from pydantic import BaseModel, Field

bearer = HTTPBearer(auto_error=False)


class Credentials(BaseModel):
    email: str = Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=254)
    password: str = Field(min_length=8, max_length=256)


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()
