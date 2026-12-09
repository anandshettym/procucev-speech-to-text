# VoiceFlow AI

A multilingual speech-to-text application built for
the Procucev AI Tech Hiring Assignment.

## Features

- Multilingual speech recognition
- Near-real-time audio transcription
- Faster-Whisper and AI4Bharat Indic Conformer
- MySQL database integration
- Transcription history with CRUD operations

## Technologies

Python, Flask, MySQL, HTML, CSS, JavaScript,
Faster-Whisper, AI4Bharat and FFmpeg.

## Installation

1. Install Python 3.11, MySQL and FFmpeg.
2. Install dependencies:
   pip install -r requirements.txt
3. Configure the database using schema.sql.
4. Create a .env file using .env.example.
5. Obtain access to the AI4Bharat model on Hugging Face.
6. Run python app.py.
7. Open http://localhost:5000.

## Deployment Status

Temporary public access through Cloudflare Tunnel.
Permanent cloud deployment is pending.

## Limitations

- Chunk-based transcription rather than true streaming.
- Model loading requires sufficient RAM.
- Mixed-language accuracy may vary.
- Public demo does not include user authentication.

## Author

Anand M.