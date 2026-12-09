from transformers import AutoModel
from faster_whisper import WhisperModel
import torch
import numpy as np
import subprocess
import time

indic_model = None
whisper_model = None

INDIC_LANGUAGES = ["kn", "hi", "te", "ta", "ml"]


def transcribe_audio(audio_path, language="auto"):
    global indic_model, whisper_model

    start = time.time()

    process = subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-i", audio_path,
            "-f", "s16le",
            "-ac", "1",
            "-ar", "16000",
            "-"
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True
    )

    audio = np.frombuffer(
        process.stdout, dtype=np.int16
    ).astype(np.float32) / 32768.0

    if language in INDIC_LANGUAGES:

        if indic_model is None:
            indic_model = AutoModel.from_pretrained(
                "ai4bharat/indic-conformer-600m-multilingual",
                trust_remote_code=True
            )

        wav = torch.from_numpy(audio).unsqueeze(0)

        text = indic_model(wav, language, "ctc")

    else:

        if whisper_model is None:
            whisper_model = WhisperModel(
                "small",
                device="cpu",
                compute_type="int8"
            )

        segments, info = whisper_model.transcribe(
            audio,
            language=None if language == "auto" else language,
            task="transcribe",
            beam_size=1,
            vad_filter=True,
            condition_on_previous_text=False
        )

        text = " ".join(
            segment.text for segment in segments
        ).strip()

        language = info.language

    print("Transcription:", text)
    print("Language:", language)
    print("Processing time:", round(time.time() - start, 2))

    return {
        "text": text,
        "language": language
    }