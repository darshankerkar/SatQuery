# VERIFIED TerraMind Integration Package

This folder contains the cleanly extracted, verified TerraMind implementation from the independent project. 

--------------------------------------------------
## 1. PURPOSE
--------------------------------------------------
This folder contains the VERIFIED TerraMind implementation extracted from the independent project. It serves as a highly portable, self-contained reference implementation to be safely imported into the main project without breaking anything.

--------------------------------------------------
## 2. MODEL
--------------------------------------------------
**Exact model:**
`terramind_v1_tiny_generate`

**Exact construction:**
```python
from terratorch.registry import FULL_MODEL_REGISTRY

self.backbone = FULL_MODEL_REGISTRY.build(
    "terramind_v1_tiny_generate",
    modalities=["S1GRD", "S2L2A"],
    output_modalities=["LULC"],
    pretrained=True,
    standardize=True,
)
```

--------------------------------------------------
## 3. CHECKPOINTS
--------------------------------------------------
The model weights are strictly downloaded from the official pretrained sources:
- Generative Model: `ibm-esa-geospatial/TerraMind-1.0-tiny`
- Tokenizer: `ibm-esa-geospatial/TerraMind-1.0-Tokenizer-LULC`

The model is loaded natively through the TerraTorch/HuggingFace pretrained mechanism (`pretrained=True`). This folder deliberately excludes the multi-gigabyte `.bin` or `.pth` weight files, as they will be automatically retrieved by the main project during initialization.

--------------------------------------------------
## 4. S2 PREPROCESSING
--------------------------------------------------
The S2 Optical preprocessing ensures strict adherence to TerraMind expectations:
- Maintains exactly 12 bands in the verified order: `B01, B02, B03, B04, B05, B06, B07, B08, B8A, B09, B11, B12`.
- Passing **raw reflectance** values up to 10000.0 into the model without manual normalization.
- Because `standardize=True` is provided to the registry builder, TerraMind automatically triggers its internal `self.pretraining_mean` and `self.pretraining_std` application safely. 
- No double standardization is performed.

--------------------------------------------------
## 5. S1 PREPROCESSING
--------------------------------------------------
The S1 preprocessing accurately handles the conversion from the input GeoTIFF's scaled linear power representation into the required physical logarithmic dB format using the exact formula:

```python
# Convert from scaled linear to physical float representation
s1_linear = s1_raw / 10000.0

# Convert to decibels (dB), clamping to prevent log10(0)
s1_db = 10.0 * torch.log10(
    torch.clamp(s1_linear, min=1e-6)
)
```
- Ordering is preserved strictly as `[VV, VH]`.
- **DO NOT** use `10 * log10(s1_raw)` directly on the scaled TIFF (it must be divided by 10000.0 first if `s1_raw.max() > 100`).
- **DO NOT** convert data if it is already determined to be in dB (i.e. contains negative values). The provided `multimodal_engine.py` dynamically handles these safety checks.

--------------------------------------------------
## 6. OUTPUT
--------------------------------------------------
The model generates the LULC latent tokens, which the tokenizer decodes spatially.
**Output:** `out["LULC"]`

**Expected form:** A floating point logit tensor of shape `[B, 10, H, W]`.
- `B`: Batch size (typically 1).
- `10`: The 10 distinct channels corresponding to the official ESRI Annual TerraMind LULC tokenizer classes.
- `H, W`: The spatial size (e.g. 224x224).

This output array is not fabricated; it comes natively from TerraMind's generative diffusion process mapped through the `ViTDecoder`.

--------------------------------------------------
## 7. PREDICTION
--------------------------------------------------
Because the tokenizer head was trained using standard `cross_entropy`, the output arrays are pure raw logits. 

The exact verified derivation is:
```python
probabilities = torch.softmax(lulc_logits, dim=1)
predicted_mask = torch.argmax(probabilities, dim=1)
```
No other prediction or deterministic mapping logic is allowed.

--------------------------------------------------
## 8. CONFIDENCE
--------------------------------------------------
A confidence map is extracted by taking the highest probability for each pixel after the Softmax function is applied:

```python
confidence_map = torch.max(probabilities, dim=1).values
mean_confidence = float(confidence_map.mean())
```
This metric represents the **Mean Maximum Softmax Probability** over the tile. It measures the certainty of the model's logits; it is **NOT** a ground-truth accuracy measure.

--------------------------------------------------
## 9. FORBIDDEN CHANGES
--------------------------------------------------
This integration MUST NOT be augmented with extraneous heuristics. Under no circumstances should the following be added or mixed with the TerraMind inference block:
- Custom segmentation heads
- Random weights or random classifier initializations
- Hardcoded indices like NDVI, NDWI, or NDBI for final predictions
- Threshold-based pixel classification
- Handcrafted rule-based water or cloud detection
- Arbitrary class weighting matrices
- Synthetic masks or fake confidence injections
- Prediction blending
- Manual class corrections
- Geographic rule-based corrections

The raw TerraMind output MUST remain the absolute sole prediction source.

--------------------------------------------------
## 10. 224x224
--------------------------------------------------
The current verified implementation safely operates on a localized 224x224 tile natively.
**Do NOT** force resize an entire massive geographical scene down to 224x224, as this corrupts spectral resolution. Large-scene tiled sliding window inference is a future architectural enhancement and is NOT part of this current baseline integration package.

--------------------------------------------------
## 11. WHAT WAS FIXED
--------------------------------------------------
The previous broken implementations contained several fundamentally flawed components which have been systematically replaced by the verified approach:

**OLD:** `BACKBONE_REGISTRY` mapping with a standalone, uninitialized classification head (representation-only pipeline).
**NEW:** `FULL_MODEL_REGISTRY` invoking `terramind_v1_tiny_generate`, which connects natively to the pre-trained HuggingFace Generative tokenizers.

**OLD:** Fabricated or randomly-weighted 10-class segmentation output.
**NEW:** Native TerraMind LULC generation through diffusion of latent tokens and the `LULC_ViTB` detokenizer.

**OLD:** Incorrect double-standardization of Sentinel-2 inputs.
**NEW:** Direct passing of reflectance to the `multimodal_engine` where TerraTorch handles it cleanly internally via `standardize=True`.

**OLD:** Incorrect S1 scaling failing to properly execute the DB conversion on the scaled TIFF.
**NEW:** Scaled-linear → dB conversion specifically accounting for values stored in 10000x scaling factor.

--------------------------------------------------
## 12. PORTING GUIDE
--------------------------------------------------
Files included in this folder:

- **`multimodal_engine.py`**: **REQUIRED**. This contains the verified `FULL_MODEL_REGISTRY` model load and the `run_optical_sar_analysis` block that handles the actual inference pass, softmax, argmax, and statistical aggregation.
- **`sentinel_pair.py`**: **REQUIRED**. Contains the official co-registration, resampling to `[224, 224]`, S1 scaling math, and S2 band indexing.
- **`requirements.txt`**: **REQUIRED**. Contains the minimal pip dependencies specific to executing the `terratorch` backbone and reading spatial arrays safely.
- **`test_terramind.py`**: **TEST-ONLY**. A standalone validation script designed to be run during porting. It requires the `sentinel2_12band_224.tif` and `sentinel1_vvvh_224.tif` paths from the preparation task to prove the newly ported instance generates the same valid 10-class arrays.
- **`README.md`**: **DOCUMENTATION-ONLY**. A strict architectural guide defining exactly what the agent should and should not touch.
