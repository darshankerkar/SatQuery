# VQA Models & Pre-trained Weight Downloaders

This directory contains Jupyter notebooks and Python scripts designed for downloading, setting up, and testing pre-trained Vision-Language Models (VLMs) and Visual Question Answering (VQA) architectures.

---

## 🐍 Python Scripts

### 1. `imp.py` (VLM + Groq API Integration Pipeline)
An end-to-end integration script that:
1. Accepts an input image & natural language query.
2. Runs the **Mini-InternVL2** VLM to extract raw visual features & observations.
3. Passes the extracted visual observations and user query to the **Groq API** (`groq/compound-mini` / `llama-3.3-70b-versatile`).
4. Generates and prints a structured, expert Geospatial Intelligence Report.

**Usage:**
```bash
python imp.py --image path/to/image.jpg --query "Analyze urban density and infrastructure."
```
*Or simply run `python imp.py` for interactive input prompts.*

---

### 2. `test_mini_internvl2.py`
A standalone Python script to test the **Mini-InternVL2** vision-language model locally or on GPU.

**Usage:**
```bash
python test_mini_internvl2.py --image path/to/image.jpg --query "Describe this scene."
```

**Optional Arguments:**
- `--model`: Hugging Face repo ID or local model path (default: `OpenGVLab/Mini-InternVL2-2B-DA-DriveLM`).
- `--image`: Path to the image file (*required*).
- `--query`: Natural language question/prompt (default: *"Describe this image in detail and highlight key features."*).
- `--max-tiles`: Maximum image tiles for high-res dynamic aspect ratio tiling (default: `12`).
- `--max-tokens`: Maximum new tokens to generate (default: `512`).

---

## 📓 Jupyter Notebooks

### 1. `GeoChat_7B_Inference.ipynb`
**Model:** [`MBZUAI/geochat-7B`](https://huggingface.co/MBZUAI/geochat-7B) (CVPR 2024)  
**Task Domain:** Remote Sensing & Satellite Multimodal Visual Question Answering (VQA)

* **Automatic Weight Downloading:** Automatically fetches pre-trained model weights (~13 GB) from Hugging Face Hub on first run.
* **Capabilities:**
  * 🛰️ Satellite image captioning
  * ❓ Visual Question Answering (VQA) on optical & aerial imagery
  * 📍 Bounding box visual grounding & object localization
* **Hardware Requirements:**
  * **Recommended:** CUDA GPU with ≥16 GB VRAM for FP16 inference.
  * **Quantization Support:** Optional 4-bit (`USE_4BIT = True`) or 8-bit (`USE_8BIT = True`) loading via `bitsandbytes` to reduce VRAM requirements to ~6–8 GB.

---

### 2. `Mini_InternVL2_DriveLM_Colab.ipynb`
**Model:** [`OpenGVLab/Mini-InternVL2-2B-DA-DriveLM`](https://huggingface.co/OpenGVLab/Mini-InternVL2-2B-DA-DriveLM)  
**Task Domain:** Compact Vision-Language Understanding

* **Automatic Weight Downloading:** Downloads pre-trained weights (~5 GB) from Hugging Face Hub onto Google Colab.
* **Capabilities:**
  * 🖼️ Dynamic aspect-ratio image preprocessing and tiling
  * 🚘 Fine-grained scene analysis and visual reasoning
  * 💬 Interactive multi-turn visual Q&A
* **Execution Environment:** Ready for Google Colab with free T4 GPU accelerator runtime.
