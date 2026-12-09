CREATE DATABASE IF NOT EXISTS speech_to_text
CHARACTER SET utf8mb4;

USE speech_to_text;

CREATE TABLE IF NOT EXISTS transcriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    transcription TEXT NOT NULL,
    language VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);