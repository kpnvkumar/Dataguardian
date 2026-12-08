
from fastapi import APIRouter, HTTPException, status
from pymongo.errors import DuplicateKeyError

from app.config.database import users_collection
from app.config.security import (
    hash_password,
    verify_password,
    create_access_token
)
from app.schemas.auth import RegisterRequest, LoginRequest

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)

from fastapi import Depends
from app.config.security import get_current_user


@router.get("/me")
def get_profile(current_user: dict = Depends(get_current_user)):
    return {
        "id": str(current_user["_id"]),
        "name": current_user["name"],
        "email": current_user["email"],
        "role": current_user["role"]
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(user: RegisterRequest):

    email = str(user.email).lower().strip()

    existing_user = users_collection.find_one({
        "email": email
    })

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    new_user = {
        "name": user.name.strip(),
        "email": email,
        "password_hash": hash_password(user.password),
        "role": "user",
        "is_active": True
    }

    try:
        result = users_collection.insert_one(new_user)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    return {
        "message": "Registration successful",
        "user": {
            "id": str(result.inserted_id),
            "name": new_user["name"],
            "email": new_user["email"],
            "role": new_user["role"]
        }
    }


@router.post("/login")
def login(user: LoginRequest):

    email = str(user.email).lower().strip()

    existing_user = users_collection.find_one({
        "email": email
    })

    if not existing_user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not existing_user.get("is_active", False):
        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )

    if not verify_password(
        user.password,
        existing_user["password_hash"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    token = create_access_token(
        str(existing_user["_id"])
    )

    return {
        "message": "Login successful",
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(existing_user["_id"]),
            "name": existing_user["name"],
            "email": existing_user["email"],
            "role": existing_user["role"]
        }
    }
