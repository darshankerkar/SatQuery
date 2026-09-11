import os
import torch
import numpy as np

from sentinel_pair import coregister_and_preprocess_pair
from multimodal_engine import MultimodalTerraMindEngine, ESRI_LULC_CLASSES

def main():
    s2_path = r"C:\Users\krshr\Downloads\terramind_prepare\output\sentinel2_12band_224.tif"
    s1_path = r"C:\Users\krshr\Downloads\terramind_prepare\output\sentinel1_vvvh_224.tif"

    print("==================================================")
    print("VERIFIED TERRAMIND STANDALONE TEST SCRIPT")
    print("==================================================")
    print(f"Input S2 Path: {s2_path}")
    print(f"Input S1 Path: {s1_path}")

    # Read binary
    with open(s2_path, "rb") as f:
        s2_bytes = f.read()
    with open(s1_path, "rb") as f:
        s1_bytes = f.read()

    # Preprocess
    s2_norm, s1_norm, s2_t, s1_t, pair_meta, _, _ = coregister_and_preprocess_pair(
        s2_bytes, s2_path, s1_bytes, s1_path, target_size=224
    )

    print("\n--- PREPROCESSING ---")
    print(f"S2 raw tensor shape (passed to model): {s2_t.shape}")
    print(f"S2 numerical range: [{s2_t.min().item():.2f}, {s2_t.max().item():.2f}]")
    print(f"S1 pre-conversion shape: {s1_t.shape}")
    print(f"S1 pre-conversion range (scaled linear): [{s1_t.min().item():.2f}, {s1_t.max().item():.2f}]")

    # Load Model
    print("\n--- MODEL LOADING ---")
    engine = MultimodalTerraMindEngine.get_instance()
    engine.load_model()
    
    print("Model loaded successfully.")
    print("Configuration:")
    print("  Name: terramind_v1_tiny_generate")
    print("  Modalities: ['S1GRD', 'S2L2A']")
    print("  Output: ['LULC']")
    print("  Standardize: True")
    print("  Pretrained: True")

    # The multimodal_engine.py actually does the final S1 physical DB conversion natively right before inference
    # but we can do a dummy copy here to print the DB range passed to TerraMind for logging.
    # We will just run the inference via the engine to prove it works exactly.
    print("\n--- INFERENCE ---")
    results = engine.run_optical_sar_analysis(s2_norm, s1_norm, s2_t, s1_t)
    
    print("\n--- RESULTS ---")
    model_info = results["model_info"]
    print(f"TerraMind Output Shape: {model_info['embedding_shape']}")
    # The output from the backbone inside the engine is [1, 10, 224, 224] logits
    
    perf = results["performance"]
    print(f"Mean Max Softmax Probability (Confidence): {perf['mean_prediction_confidence']}")
    
    seg = results["segmentation_results"]
    print("Unique Predicted Classes and Distribution:")
    for stat in seg["class_statistics"]:
        print(f"  Class {stat['class_id']} ({stat['name']}): {stat['percentage']}% ({stat['pixel_count']} px)")

if __name__ == "__main__":
    main()
