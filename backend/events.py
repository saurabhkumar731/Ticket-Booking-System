from typing import Annotated

from pydantic import AwareDatetime, BaseModel, Field, FutureDatetime, HttpUrl, StringConstraints, field_validator

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
Positive = Annotated[int, Field(strict=True, ge=1, le=1000000)]


class EventDetails(BaseModel):
    description: str | None = Field(None, max_length=1500)
    poster_url: str | None = None

    @field_validator("poster_url")
    @classmethod
    def secure_poster(cls, value):
        if value and HttpUrl(value).scheme != "https":
            raise ValueError("Use an HTTPS image link")
        return value or None

    code: Text
    name: Text
    venue: Text
    category: Text
    starts_at: Annotated[AwareDatetime, FutureDatetime]
    price_cents: int = Field(strict=True, ge=0, le=100000000)


class NewEvent(EventDetails):
    seats: int = Field(strict=True, ge=0, le=1000000)


class Seats(BaseModel):
    seats: Positive


class Order(BaseModel):
    tickets: Positive
    expected_price_cents: int | None = Field(None, strict=True, ge=0)
