
import traceback
from flask import Flask, render_template, request, jsonify
from database import get_connection
from whisper_service import transcribe_audio
import os
import uuid

app = Flask(__name__)

os.makedirs("uploads", exist_ok=True)

app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024


@app.route("/")
def home():
    return render_template("index.html")


# Convert speech to text
@app.route("/transcribe", methods=["POST"])
def transcribe():

    if "audio" not in request.files:
        return jsonify({"error": "No audio received"}), 400

    audio = request.files["audio"]

    language = request.form.get("language", "auto")

    filename = str(uuid.uuid4()) + ".webm"
    filepath = os.path.join("uploads", filename)

    try:
        audio.save(filepath)

        print("Audio received:", filepath, flush=True)
        print("Selected language:", language, flush=True)

        result = transcribe_audio(filepath, language)

        return jsonify(result)

    except Exception as e:
        print("Transcription Error:", str(e), flush=True)
        traceback.print_exc()

        return jsonify({"error": str(e)}), 500

    finally:
        if os.path.exists(filepath):
            os.remove(filepath)


# CREATE - Save transcription
@app.route("/save", methods=["POST"])
def save():

    data = request.get_json()

    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute(
        "INSERT INTO transcriptions (transcription, language) VALUES (%s, %s)",
        (data["text"], data["language"])
    )

    conn.commit()

    cursor.close()
    conn.close()

    return jsonify({"message": "Saved successfully"})


# READ - Get transcription history
@app.route("/history", methods=["GET"])
def history():

    conn = get_connection()
    cursor = conn.cursor(dictionary=True)

    cursor.execute(
        "SELECT * FROM transcriptions ORDER BY created_at DESC"
    )

    records = cursor.fetchall()

    cursor.close()
    conn.close()

    return jsonify(records)


# UPDATE - Edit transcription
@app.route("/update/<int:id>", methods=["PUT"])
def update(id):

    data = request.get_json()

    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute(
        "UPDATE transcriptions SET transcription=%s WHERE id=%s",
        (data["text"], id)
    )

    conn.commit()

    cursor.close()
    conn.close()

    return jsonify({"message": "Updated successfully"})


# DELETE - Delete transcription
@app.route("/delete/<int:id>", methods=["DELETE"])
def delete(id):

    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute(
        "DELETE FROM transcriptions WHERE id=%s",
        (id,)
    )

    conn.commit()

    cursor.close()
    conn.close()

    return jsonify({"message": "Deleted successfully"})


if __name__ == "__main__":
    app.run(port=5000)
