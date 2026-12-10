
import logging
import os

import redis
from slowapi import Limiter
from slowapi.util import get_remote_address

# Use Redis when configured; fall back to memory for local development.
REDIS_URL = os.getenv("REDIS_URL", "memory://")

logger = logging.getLogger(__name__)

limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[],
    storage_uri=REDIS_URL
)


def check_redis_connection() -> bool | None:
    if REDIS_URL == "memory://":
        return None

    client = redis.Redis.from_url(
        REDIS_URL,
        socket_connect_timeout=10
    )
    try:
        return client.ping()
    except redis.exceptions.RedisError as error:
        logger.warning("Redis health check failed: %s", error)
        return False
    finally:
        client.close()
