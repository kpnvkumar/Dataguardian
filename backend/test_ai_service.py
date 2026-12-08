
from app.services.ai_service import generate_ai_response

result = generate_ai_response(
    system_prompt="You are a privacy analysis assistant.",
    user_prompt="Explain why protecting personal email addresses is important in two sentences."
)

print("\nDataGuardian AI Analysis:")
print(result)
