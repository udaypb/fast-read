# TTS server

Optional local text-to-speech server for ReadFast, built on [Spark-TTS](https://github.com/SparkAudio/Spark-TTS) and FastAPI.

## Setup

Requires Python 3.10 or 3.11 and [uv](https://docs.astral.sh/uv/).

```bash
cd server/tts-server

# Spark-TTS source code
git clone https://github.com/SparkAudio/Spark-TTS vendor/Spark-TTS

# Model weights (about 2 GB)
huggingface-cli download SparkAudio/Spark-TTS-0.5B --local-dir pretrained_models/Spark-TTS-0.5B

uv sync
uv run python run.py
```

`vendor/`, `pretrained_models/` and `generated_audio/` are ignored by Git.
