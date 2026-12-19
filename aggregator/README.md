# Aggregator
Runs on your own computer (free). Needs a Firebase service account key and a free Gemini key.

    pip install -r requirements.txt
    set GEMINI_API_KEY=...                       (Windows; use export on Mac/Linux)
    set GOOGLE_APPLICATION_CREDENTIALS=C:\path\serviceAccount.json
    python aggregate.py

Never commit the service account file (it is in .gitignore).
