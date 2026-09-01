import os
import time
import psutil
import torch
import rioxarray
import matplotlib.pyplot as plt
from terratorch.registry import FULL_MODEL_REGISTRY

def format_bytes(bytes_value):
    for unit in ['B', 'KB', 'MB', 'GB']:
        if bytes_value < 1024.0:
            return f"{bytes_value:.2f} {unit}"
        bytes_value /= 1024.0
    return f"{bytes_value:.2f} TB"

def get_process_memory():
    process = psutil.Process(os.getpid())
    return process.memory_info().rss

def test_generation():
    print("=== TerraMind Any-to-Any Generation Test (Real Data) ===")
    
    # 1. Device Setup
    if torch.cuda.is_available():
        device = 'cuda'
        print(f"Device: {torch.cuda.get_device_name(0)}")
        print(f"Total VRAM: {format_bytes(torch.cuda.get_device_properties(0).total_memory)}")
    else:
        device = 'cpu'
        print("Device: CPU")
        
    print(f"\nInitial RAM usage: {format_bytes(get_process_memory())}")
    if device == 'cuda':
        torch.cuda.reset_peak_memory_stats()
        print(f"Initial VRAM allocated: {format_bytes(torch.cuda.memory_allocated())}")

    # 2. Data Preparation
    print("\n--- Loading Coregistered Sentinel-1 and Sentinel-2 ---")
    s2_path = os.path.join("sample_data", "real_s2l2a.tif")
    s1_path = os.path.join("sample_data", "real_s1grd.tif")
    
    if not os.path.exists(s2_path) or not os.path.exists(s1_path):
        print(f"Data not found at {s2_path} and {s1_path}. Please run download_real_sentinel.py first.")
        return

    s2_rx = rioxarray.open_rasterio(s2_path)
    s1_rx = rioxarray.open_rasterio(s1_path)
    
    print("S1:")
    print(f"CRS: {s1_rx.rio.crs}")
    print(f"Bounds: {s1_rx.rio.bounds()}")
    print(f"Resolution: {s1_rx.rio.resolution()}")
    print(f"Shape: {s1_rx.shape}")
    
    print("S2:")
    print(f"CRS: {s2_rx.rio.crs}")
    print(f"Bounds: {s2_rx.rio.bounds()}")
    print(f"Resolution: {s2_rx.rio.resolution()}")
    print(f"Shape: {s2_rx.shape}")
    
    # Assert alignment
    assert s1_rx.rio.bounds() == s2_rx.rio.bounds(), "Bounds do not match!"
    assert s1_rx.shape[1:] == s2_rx.shape[1:], "Shapes do not match!"
    print("Aligned: YES")

    # Add Batch Dimension [1, C, H, W] and fill NaNs
    s2_tensor = torch.nan_to_num(torch.Tensor(s2_rx.values).unsqueeze(0), nan=0.0).to(device)
    s1_tensor = torch.nan_to_num(torch.Tensor(s1_rx.values).unsqueeze(0), nan=0.0).to(device)

    print(f"S1GRD Tensor Shape: {s1_tensor.shape}")
    print(f"S2L2A Tensor Shape: {s2_tensor.shape}")

    # 3. Model Loading
    print("\n--- Loading terramind_v1_tiny_generate model ---")
    start_time = time.time()
    try:
        model = FULL_MODEL_REGISTRY.build(
            'terramind_v1_tiny_generate',
            modalities=['S1GRD', 'S2L2A'],
            output_modalities=['LULC'],
            pretrained=True,
            standardize=True, # Built-in TerraMind preprocessing
        )
        model = model.to(device)
        model.eval()
        print(f"Model loaded in {time.time() - start_time:.2f}s")
    except Exception as e:
        print(f"Failed to load model: {e}")
        import traceback
        traceback.print_exc()
        return

    if device == 'cuda':
        print(f"VRAM allocated after load: {format_bytes(torch.cuda.memory_allocated())}")
        print(f"VRAM reserved after load: {format_bytes(torch.cuda.memory_reserved())}")

    # 4. Generation
    input_dict = {
        'S1GRD': s1_tensor,
        'S2L2A': s2_tensor
    }

    print("\n--- Running Any-to-Any Generation (Output: LULC) ---")
    start_time = time.time()
    # Apply inference mode for RTX 3050 constraints
    with torch.inference_mode():
        try:
            # The generation uses timesteps, 10 is usually standard for validation
            output_dict = model(input_dict, verbose=True, timesteps=10)
            print(f"Forward pass completed in {time.time() - start_time:.2f}s")
            
            lulc_out = output_dict.get('LULC')
            if lulc_out is not None:
                print(f"Output LULC shape: {lulc_out.shape}")
                print(f"Output LULC type: {type(lulc_out)}")
            else:
                print("LULC output not found in the output dictionary.")
                print(f"Available outputs: {list(output_dict.keys())}")
                return
        except Exception as e:
            print(f"Forward pass failed: {e}")
            import traceback
            traceback.print_exc()
            return

    # 5. Save Output
    print("\n--- Saving LULC Output ---")
    os.makedirs("outputs", exist_ok=True)
    out_path = os.path.join("outputs", "terramind_lulc.png")
    
    # TerraMind LULC is typically returned as logits or class indices. 
    # Let's inspect shape to determine how to plot.
    lulc_out_np = lulc_out.squeeze().cpu().numpy()
    
    if len(lulc_out_np.shape) == 3:
        # Assuming logits [Classes, H, W] -> argmax
        print("LULC shape has 3 dims, applying argmax across channels.")
        lulc_out_np = lulc_out_np.argmax(axis=0)
    elif len(lulc_out_np.shape) == 2:
        # Already class indices
        print("LULC shape has 2 dims, saving directly.")
    else:
        print(f"Unexpected LULC shape {lulc_out_np.shape}, trying to save anyway.")

    plt.figure(figsize=(6, 6))
    plt.imshow(lulc_out_np, cmap='tab20')
    plt.title("TerraMind Generated LULC")
    plt.axis('off')
    plt.savefig(out_path, bbox_inches='tight')
    print(f"Saved LULC visualization to {out_path}")

    # 6. Memory Profiling
    print("\n--- Memory Usage Summary ---")
    print(f"Final RAM usage: {format_bytes(get_process_memory())}")
    if device == 'cuda':
        print(f"Peak VRAM allocated: {format_bytes(torch.cuda.max_memory_allocated())}")
        print(f"Peak VRAM reserved: {format_bytes(torch.cuda.max_memory_reserved())}")

if __name__ == '__main__':
    test_generation()
