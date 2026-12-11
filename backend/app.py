from fastapi import FastAPI
from . import auth

app = FastAPI(title="Ticket Book")
app.include_router(auth.router)
