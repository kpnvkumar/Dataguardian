
import os
from dotenv import load_dotenv
from groq import Groq

load_dotenv()

api_key = os.getenv("GROq_API_KEY")
model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

if not api_key:
    raise RuntimeError("GROQ_API_KEY is missing.")

try:
    client = Groq(api_key=api_key)

    response = client.chat.completions.create(
        model=model,
        messages=[
            {
                "role": "user",
                "content": "Explain what DataGuardian does in one sentence."
            }
        ],
        temperature=0.5,
        max_tokens=150
    )

    print("\n--- GROQ DEBUG OUTPUT ---")
    print("Model:", response.model)
    print("Finish reason:", response.choices[0].finish_reason)
    print("Message object:", response.choices[0].message)
    print("Content:", repr(response.choices[0].message.content))
    print("-------------------------")

except Exception as error:
    print("Groq API connection failed:", str(error))
