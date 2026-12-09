
let mediaRecorder;
let stream;
let detectedLanguage = "";
let selectedLanguage = "auto";
let isRecording = false;
let recordingTimer;
let processingQueue = Promise.resolve();
let failedChunks = 0;

const CHUNK_DURATION = 10000;

const indicLanguages = ["kn", "hi", "te", "ta", "ml"];

const languageNames = {
    auto: "Auto Detect",
    kn: "Kannada",
    en: "English",
    hi: "Hindi",
    te: "Telugu",
    ta: "Tamil",
    ml: "Malayalam"
};


// Update language and AI model information
function updateLanguageInfo() {

    selectedLanguage =
        document.getElementById("languageSelect").value;

    document.getElementById("languageMode").innerText =
        languageNames[selectedLanguage];

    document.getElementById("modelName").innerText =
        indicLanguages.includes(selectedLanguage)
            ? "IndicConformer"
            : "Faster-Whisper Small";
}


// Start recording
async function startRecording() {

    document.getElementById("startBtn").disabled = true;
    document.getElementById("languageSelect").disabled = true;

    updateLanguageInfo();

    try {

        stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                channelCount: 1
            }
        });

        isRecording = true;
        processingQueue = Promise.resolve();
        detectedLanguage = "";
        failedChunks = 0;

        document.getElementById("transcription").value = "";
        document.getElementById("language").innerText = "-";

        document.getElementById("stopBtn").disabled = false;

        document.getElementById("status").innerText =
            "Listening...";

        document.querySelector(".waveform")
            .classList.add("active");

        recordChunk();

    } catch (error) {

        isRecording = false;

        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        document.getElementById("startBtn").disabled = false;
        document.getElementById("stopBtn").disabled = true;
        document.getElementById("languageSelect").disabled = false;

        document.querySelector(".waveform")
            .classList.remove("active");

        document.getElementById("status").innerText =
            "Microphone error";

        alert("Microphone error: " + error.message);
    }
}


// Record audio in chunks
function recordChunk() {

    if (!isRecording) return;

    let chunks = [];

    let recorder = new MediaRecorder(stream);

    mediaRecorder = recorder;

    recorder.ondataavailable = (event) => {

        if (event.data.size > 0) {
            chunks.push(event.data);
        }
    };

    recorder.onstop = async () => {

        let audioBlob = new Blob(chunks, {
            type: recorder.mimeType
        });

        if (audioBlob.size > 0) {

            processingQueue = processingQueue.then(
                () => sendAudio(audioBlob)
            );
        }

        if (isRecording) {

            recordChunk();

        } else {

            stream.getTracks().forEach(
                track => track.stop()
            );

            document.getElementById("status").innerText =
                "Finishing transcription...";

            await processingQueue;

            document.getElementById("status").innerText =
                failedChunks > 0
                    ? "Completed with some transcription errors"
                    : "Transcription completed!";

            document.getElementById("startBtn").disabled = false;

            document.getElementById("languageSelect").disabled = false;
        }
    };

    recorder.start();

    recordingTimer = setTimeout(() => {

        if (recorder.state === "recording") {
            recorder.stop();
        }

    }, CHUNK_DURATION);
}


// Send audio and selected language to Flask
async function sendAudio(audioBlob) {

    let formData = new FormData();

    formData.append("language", selectedLanguage);

    let extension = audioBlob.type.includes("mp4")
        ? "mp4"
        : audioBlob.type.includes("ogg")
            ? "ogg"
            : "webm";

    formData.append(
        "audio",
        audioBlob,
        "recording." + extension
    );

    try {

        document.getElementById("status").innerText =
            isRecording
                ? "Listening and transcribing..."
                : "Processing audio...";

        let response = await fetch("/transcribe", {
            method: "POST",
            body: formData
        });

        let result = await response.json();

        if (!response.ok) {

            throw new Error(
                result.error || "Transcription failed"
            );
        }

        if (result.text && result.text.trim()) {

            let textarea =
                document.getElementById("transcription");

            textarea.value += result.text.trim() + " ";

            detectedLanguage = result.language;

            document.getElementById("language").innerText =
                languageNames[detectedLanguage] ||
                detectedLanguage;

            textarea.scrollTop = textarea.scrollHeight;
        }

        if (isRecording) {

            document.getElementById("status").innerText =
                "Listening...";
        }

    } catch (error) {

        failedChunks++;

        console.error("Transcription error:", error);

        document.getElementById("status").innerText =
            "Transcription error: " + error.message;
    }
}


// Stop recording
function stopRecording() {

    isRecording = false;

    clearTimeout(recordingTimer);

    document.getElementById("stopBtn").disabled = true;

    document.querySelector(".waveform")
        .classList.remove("active");

    document.getElementById("status").innerText =
        "Finishing transcription...";

    if (
        mediaRecorder &&
        mediaRecorder.state === "recording"
    ) {
        mediaRecorder.stop();
    }
}


// CREATE - Save transcription
async function saveTranscription() {

    if (document.getElementById("startBtn").disabled) {

        alert("Please wait until transcription is completed");
        return;
    }

    let text = document.getElementById("transcription")
        .value.trim();

    if (!text) {

        alert("No transcription to save");
        return;
    }

    try {

        let response = await fetch("/save", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                text: text,
                language: detectedLanguage || selectedLanguage
            })
        });

        if (!response.ok) {

            throw new Error("Unable to save transcription");
        }

        alert("Saved successfully!");

        loadHistory();

    } catch (error) {

        alert(error.message);
    }
}


// READ - Display transcription history
async function loadHistory() {

    let history = document.getElementById("history");

    try {

        let response = await fetch("/history");

        if (!response.ok) {

            throw new Error("Unable to load history");
        }

        let records = await response.json();

        history.innerHTML = "";

        if (records.length === 0) {

            history.innerText = "No saved transcriptions";
            return;
        }

        records.forEach(record => {

            let div = document.createElement("div");

            div.className = "record";

            let text = document.createElement("p");

            text.textContent = record.transcription;

            let language = document.createElement("p");

            language.textContent =
                "Language: " +
                (languageNames[record.language] ||
                    record.language);

            let date = document.createElement("p");

            date.textContent =
                "Created: " +
                new Date(record.created_at).toLocaleString();

            let edit = document.createElement("button");

            edit.textContent = "Edit";

            edit.onclick = () =>
                editRecord(record.id, record.transcription);

            let remove = document.createElement("button");

            remove.textContent = "Delete";

            remove.className = "delete";

            remove.onclick = () =>
                deleteRecord(record.id);

            div.append(
                text,
                language,
                date,
                edit,
                remove
            );

            history.appendChild(div);
        });

        searchHistory();

    } catch (error) {

        history.innerText = error.message;
    }
}


// UPDATE - Edit transcription
async function editRecord(id, oldText) {

    let newText = prompt(
        "Edit transcription:",
        oldText
    );

    if (!newText || !newText.trim()) return;

    try {

        let response = await fetch(`/update/${id}`, {

            method: "PUT",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                text: newText.trim()
            })
        });

        if (!response.ok) {

            throw new Error("Update failed");
        }

        loadHistory();

    } catch (error) {

        alert(error.message);
    }
}


// DELETE - Delete transcription
async function deleteRecord(id) {

    if (!confirm("Delete this transcription?")) return;

    try {

        let response = await fetch(`/delete/${id}`, {

            method: "DELETE"
        });

        if (!response.ok) {

            throw new Error("Delete failed");
        }

        loadHistory();

    } catch (error) {

        alert(error.message);
    }
}


// Copy transcription
async function copyText() {

    let text = document.getElementById("transcription").value;

    if (!text.trim()) {

        alert("No transcription available");
        return;
    }

    try {

        await navigator.clipboard.writeText(text);

        alert("Copied successfully!");

    } catch (error) {

        alert("Unable to copy text");
    }
}


// Download transcription
function downloadText() {

    let text = document.getElementById("transcription").value;

    if (!text.trim()) {

        alert("No transcription available");
        return;
    }

    let blob = new Blob([text], {
        type: "text/plain;charset=utf-8"
    });

    let url = URL.createObjectURL(blob);

    let link = document.createElement("a");

    link.href = url;

    link.download = "transcription.txt";

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}


// Search transcription history
function searchHistory() {

    let query = document.getElementById("search")
        .value.toLowerCase();

    let records = document.querySelectorAll(".record");

    records.forEach(record => {

        let text = record.textContent.toLowerCase();

        record.style.display =
            text.includes(query) ? "" : "none";
    });
}


// Initialize application
window.onload = function () {

    document.getElementById("languageSelect")
        .addEventListener("change", updateLanguageInfo);

    updateLanguageInfo();

    loadHistory();
};
