
from slowapi import Limiter
from slowapi.util import get_remote_address

# Shared rate limiter for DataGuardian
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[]
)
