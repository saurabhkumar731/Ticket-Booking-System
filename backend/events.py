from typing import Annotated

from pydantic import BaseModel, AwareDatetime, Field, StringConstraints

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
Positive = Annotated[int, Field(strict=True, ge=1, le=1000000)]


class EventDetails(BaseModel):
    code: Text
    name: Text
    venue: Text
    category: Text
    starts_at: AwareDatetime
    price_cents: int = Field(strict=True, ge=0, le=100000000)

class NewEvent(EventDetails):
    seats: int = Field(strict=True, ge=0, le=1000000)


class Seats(BaseModel):
    seats: Positive



class Order(BaseModel):
    tickets: Positive
