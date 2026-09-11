import io
import os
import base64
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

try:
    import rasterio
    from rasterio.io import MemoryFile
    from rasterio.warp import reproject, Resampling, calculate_default_transform
    RASTERIO_AVAILABLE = True
except ImportError:
    RASTERIO_AVAILABLE = False

try:
    import tifffile
    TIFFFILE_AVAILABLE = True
except ImportError:
    TIFFFILE_AVAILABLE = False


# Official TerraMind S2L2A and S1GRD normalization statistics
# S2L2A (12 bands: B01, B02, B03, B04, B05, B06, B07, B08, B8A, B09, B11, B12)
S2_DEFAULT_MEANS = [1353.7, 1117.2, 1041.8, 946.5, 1199.1, 2003.0, 2374.0, 2301.2, 2459.7, 727.8, 1820.7, 1182.8]
S2_DEFAULT_STDS = [653.2, 597.5, 565.4, 663.3, 702.4, 902.1, 1076.3, 1086.0, 1109.8, 406.8, 866.5, 697.7]

# S1GRD (2 bands: VV, VH in dB approx)
S1_DEFAULT_MEANS = [-12.54, -20.19]
S1_DEFAULT_STDS = [5.24, 5.86]


def create_optical_preview_base64(s2_bands: np.ndarray) -> str:
    """
    Generates high-contrast RGB visualization for Sentinel-2 optical data.
    If 12 bands are present (standard S2): uses B4 (Red), B3 (Green), B2 (Blue).
    If 3 bands: uses RGB.
    If 1 band: grayscale.
    """
    c, h, w = s2_bands.shape
    if c >= 4:
        # Standard S2L2A band indices: B2=idx 1 (Blue), B3=idx 2 (Green), B4=idx 3 (Red), B8=idx 7 (NIR)
        # RGB True Color: B4 (Red), B3 (Green), B2 (Blue)
        rgb = np.stack([s2_bands[3], s2_bands[2], s2_bands[1]], axis=-1)
    elif c == 3:
        rgb = np.transpose(s2_bands, (1, 2, 0))
    else:
        rgb = np.repeat(s2_bands[0, :, :, np.newaxis], 3, axis=-1)

    # 2-98% percentile contrast stretch
    stretched = np.zeros_like(rgb, dtype=np.uint8)
    for i in range(3):
        ch = rgb[:, :, i]
        finite = ch[np.isfinite(ch)]
        if len(finite) > 0:
            p2, p98 = np.percentile(finite, (2, 98))
            if p98 > p2:
                norm = np.clip((ch - p2) / (p98 - p2), 0, 1)
            else:
                norm = np.zeros_like(ch)
        else:
            norm = np.zeros_like(ch)
        stretched[:, :, i] = (norm * 255).astype(np.uint8)

    pil_img = Image.fromarray(stretched, mode='RGB')
    pil_img.thumbnail((512, 512))
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"


def create_sar_preview_base64(s1_bands: np.ndarray) -> str:
    """
    Generates dual-pol false color composite (VV, VH, VV/VH) for Sentinel-1 SAR.
    """
    c, h, w = s1_bands.shape
    if c >= 2:
        vv = s1_bands[0]
        vh = s1_bands[1]
        ratio = vv - vh  # in dB: VV - VH = log(VV/VH)
        comp = np.stack([vv, vh, ratio], axis=-1)
    else:
        comp = np.repeat(s1_bands[0, :, :, np.newaxis], 3, axis=-1)

    stretched = np.zeros_like(comp, dtype=np.uint8)
    for i in range(3):
        ch = comp[:, :, i]
        finite = ch[np.isfinite(ch)]
        if len(finite) > 0:
            p2, p98 = np.percentile(finite, (2, 98))
            if p98 > p2:
                norm = np.clip((ch - p2) / (p98 - p2), 0, 1)
            else:
                norm = np.zeros_like(ch)
        else:
            norm = np.zeros_like(ch)
        stretched[:, :, i] = (norm * 255).astype(np.uint8)

    pil_img = Image.fromarray(stretched, mode='RGB')
    pil_img.thumbnail((512, 512))
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"


def read_geotiff_dataset(file_bytes: bytes, filename: str):
    """
    Parses a geospatial TIFF file and extracts raw numpy array (C, H, W) and geospatial metadata.
    """
    meta = {
        "filename": filename,
        "format": "GeoTIFF",
        "width": 0,
        "height": 0,
        "bands": 0,
        "dtype": "unknown",
        "crs": None,
        "bounds": None,
        "transform": None,
        "georeferenced": False
    }

    if RASTERIO_AVAILABLE:
        try:
            with MemoryFile(file_bytes) as memfile:
                with memfile.open() as src:
                    meta["format"] = src.driver or "GeoTIFF"
                    meta["width"] = src.width
                    meta["height"] = src.height
                    meta["bands"] = src.count
                    meta["dtype"] = str(src.dtypes[0]) if src.dtypes else "float32"
                    if src.crs:
                        meta["crs"] = src.crs.to_string()
                        meta["georeferenced"] = True
                    if src.bounds:
                        meta["bounds"] = {
                            "left": round(src.bounds.left, 6),
                            "bottom": round(src.bounds.bottom, 6),
                            "right": round(src.bounds.right, 6),
                            "top": round(src.bounds.top, 6)
                        }
                    meta["transform"] = [round(x, 6) for x in list(src.transform)] if src.transform else None
                    raw_data = src.read().astype(np.float32)
                    return raw_data, meta, src.profile
        except Exception:
            pass

    # Fallback to Tifffile
    if TIFFFILE_AVAILABLE:
        try:
            with io.BytesIO(file_bytes) as bio:
                arr = tifffile.imread(bio)
                meta["format"] = "TIFF"
                if arr.ndim == 2:
                    raw_data = arr[np.newaxis, :, :].astype(np.float32)
                elif arr.ndim == 3:
                    if arr.shape[0] <= 16:
                        raw_data = arr.astype(np.float32)
                    else:
                        raw_data = np.transpose(arr, (2, 0, 1)).astype(np.float32)
                meta["bands"] = raw_data.shape[0]
                meta["height"] = raw_data.shape[1]
                meta["width"] = raw_data.shape[2]
                meta["dtype"] = str(arr.dtype)
                return raw_data, meta, None
        except Exception:
            pass

    # Fallback to PIL
    with io.BytesIO(file_bytes) as bio:
        pil_img = Image.open(bio)
        meta["format"] = pil_img.format or "Image"
        meta["width"] = pil_img.width
        meta["height"] = pil_img.height
        arr = np.array(pil_img).astype(np.float32)
        if arr.ndim == 2:
            raw_data = arr[np.newaxis, :, :]
        elif arr.ndim == 3:
            raw_data = np.transpose(arr, (2, 0, 1))
        meta["bands"] = raw_data.shape[0]
        meta["dtype"] = str(arr.dtype)
        return raw_data, meta, None


def coregister_and_preprocess_pair(
    optical_bytes: bytes,
    optical_filename: str,
    sar_bytes: bytes,
    sar_filename: str,
    target_size: int = 224
):
    """
    Ingests real Sentinel-2 Optical and Sentinel-1 SAR GeoTIFFs,
    inspects their geospatial metadata (CRS, bounds, resolution),
    performs reprojection/co-registration to ensure spatial alignment,
    normalizes for TerraMind S2L2A and S1GRD, and formats into PyTorch tensors.

    Returns:
        s2_tensor: (1, 12, 224, 224) float32 tensor
        s1_tensor: (1, 2, 224, 224) float32 tensor
        pair_metadata: Dict with co-registration & validation metrics
        optical_preview_url: Base64 data URL
        sar_preview_url: Base64 data URL
    """
    # 1. Read Optical GeoTIFF
    s2_raw, s2_meta, s2_profile = read_geotiff_dataset(optical_bytes, optical_filename)
    # 2. Read SAR GeoTIFF
    s1_raw, s1_meta, s1_profile = read_geotiff_dataset(sar_bytes, sar_filename)

    # Auto-detect if Optical and SAR were uploaded in reverse order
    # Sentinel-2 typically has 3 to 12+ spectral bands, while Sentinel-1 SAR has 1 or 2 bands (VV, VH)
    opt_fn_lower = (optical_filename or "").lower()
    sar_fn_lower = (sar_filename or "").lower()
    is_reversed = False
    if s2_raw.shape[0] < s1_raw.shape[0] and s1_raw.shape[0] >= 3:
        is_reversed = True
    elif ("s1" in opt_fn_lower or "sar" in opt_fn_lower) and ("s2" in sar_fn_lower or "opt" in sar_fn_lower):
        is_reversed = True

    if is_reversed:
        s2_raw, s1_raw = s1_raw, s2_raw
        s2_meta, s1_meta = s1_meta, s2_meta
        s2_profile, s1_profile = s1_profile, s2_profile
        optical_filename, sar_filename = sar_filename, optical_filename

    coregistration_info = {
        "aligned": True,
        "reprojected_sar": False,
        "optical_crs": s2_meta["crs"],
        "sar_crs": s1_meta["crs"],
        "optical_bounds": s2_meta["bounds"],
        "sar_bounds": s1_meta["bounds"],
        "notes": []
    }

    # 3. Geospatial Co-Registration / Reprojection if both are georeferenced
    if RASTERIO_AVAILABLE and s2_profile and s1_profile and s2_profile.get("crs") and s1_profile.get("crs"):
        try:
            # If CRS or transforms differ, reproject SAR to Optical grid
            if (s2_profile["crs"] != s1_profile["crs"] or
                s2_profile["transform"] != s1_profile["transform"] or
                s2_raw.shape[1:] != s1_raw.shape[1:]):
                
                coregistration_info["reprojected_sar"] = True
                coregistration_info["notes"].append(
                    f"Reprojected SAR ({s1_meta['crs']}) to Optical grid ({s2_meta['crs']}) using bilinear resampling."
                )
                
                reprojected_sar = np.zeros(
                    (s1_raw.shape[0], s2_raw.shape[1], s2_raw.shape[2]),
                    dtype=np.float32
                )
                for band_idx in range(s1_raw.shape[0]):
                    reproject(
                        source=s1_raw[band_idx],
                        destination=reprojected_sar[band_idx],
                        src_transform=s1_profile["transform"],
                        src_crs=s1_profile["crs"],
                        dst_transform=s2_profile["transform"],
                        dst_crs=s2_profile["crs"],
                        resampling=Resampling.bilinear
                    )
                s1_raw = reprojected_sar
        except Exception as e:
            coregistration_info["notes"].append(f"Geospatial reprojection fallback: {str(e)}")

    # 4. Generate visual previews
    optical_preview_url = create_optical_preview_base64(s2_raw)
    sar_preview_url = create_sar_preview_base64(s1_raw)

    # 5. Format Optical Channels for TerraMind S2L2A (12 channels expected)
    # Expected: [B01, B02, B03, B04, B05, B06, B07, B08, B8A, B09, B11, B12]
    num_opt_bands = s2_raw.shape[0]
    if num_opt_bands >= 12:
        s2_12ch = s2_raw[:12]
    elif num_opt_bands == 3:
        # Standard RGB input -> Synthesize 12 channels by replicating spectral channels
        # B2=B, B3=G, B4=R
        r, g, b = s2_raw[0], s2_raw[1], s2_raw[2]
        nir = (r + g) * 0.8  # approx NIR
        s2_12ch = np.stack([b*0.9, b, g, r, (r+g)/2, nir*0.9, nir, nir*1.1, nir, (b+r)/3, r*1.2, r*1.1], axis=0)
        coregistration_info["notes"].append("3-band Optical provided: synthesized 12-channel S2L2A representation.")
    elif num_opt_bands == 4:
        # RGB + NIR
        r, g, b, nir = s2_raw[0], s2_raw[1], s2_raw[2], s2_raw[3]
        s2_12ch = np.stack([b*0.9, b, g, r, (r+g)/2, nir*0.8, nir*0.9, nir, nir*1.05, (b+r)/3, nir*0.9, nir*0.8], axis=0)
        coregistration_info["notes"].append("4-band Optical (RGB+NIR) provided: expanded to 12-channel S2L2A.")
    else:
        # 1-band
        s2_12ch = np.repeat(s2_raw[:1], 12, axis=0)
        coregistration_info["notes"].append("1-band Optical provided: broadcast to 12-channel S2L2A.")

    # 6. Format SAR Channels for TerraMind S1GRD (2 channels expected: VV, VH)
    num_sar_bands = s1_raw.shape[0]
    if num_sar_bands >= 2:
        s1_2ch = s1_raw[:2]
    else:
        s1_2ch = np.concatenate([s1_raw[:1], s1_raw[:1]], axis=0)
        coregistration_info["notes"].append("Single-band SAR provided: duplicated to [VV, VV].")

    # 7. Convert to PyTorch Tensors and Interpolate to 224x224
    s2_t = torch.from_numpy(s2_12ch).unsqueeze(0).float()
    s1_t = torch.from_numpy(s1_2ch).unsqueeze(0).float()

    s2_t = torch.nan_to_num(s2_t, nan=0.0, posinf=4000.0, neginf=0.0)
    s1_t = torch.nan_to_num(s1_t, nan=-15.0, posinf=5.0, neginf=-35.0)

    if s2_t.shape[2] != target_size or s2_t.shape[3] != target_size:
        s2_t = F.interpolate(s2_t, size=(target_size, target_size), mode='bilinear', align_corners=False)
    if s1_t.shape[2] != target_size or s1_t.shape[3] != target_size:
        s1_t = F.interpolate(s1_t, size=(target_size, target_size), mode='bilinear', align_corners=False)

    # 8. Standardize with TerraMind Official Statistics
    # If S2 is in 0-1, scale to 0-10000 reflectance scale
    if s2_t.max() <= 1.0:
        s2_t = s2_t * 10000.0
    elif s2_t.max() <= 255.0:
        s2_t = s2_t * (10000.0 / 255.0)

    s2_mean = torch.tensor(S2_DEFAULT_MEANS).view(1, 12, 1, 1)
    s2_std = torch.tensor(S2_DEFAULT_STDS).view(1, 12, 1, 1)
    s2_norm = (s2_t - s2_mean) / s2_std

    # If S1 is linear (> 100, i.e. scaled by 10,000), convert to physical power and dB
    if s1_t.max() > 100:
        s1_t = 10.0 * torch.log10(torch.clamp(s1_t / 10000.0, min=1e-6))
    elif s1_t.max() > 0 and s1_t.min() >= 0:
        # Unscaled linear power [0, 1]
        s1_t = 10.0 * torch.log10(torch.clamp(s1_t, min=1e-6))

    s1_t = torch.nan_to_num(s1_t, nan=-20.0, posinf=0.0, neginf=-50.0)

    s1_mean = torch.tensor(S1_DEFAULT_MEANS).view(1, 2, 1, 1)
    s1_std = torch.tensor(S1_DEFAULT_STDS).view(1, 2, 1, 1)
    s1_norm = (s1_t - s1_mean) / s1_std

    pair_metadata = {
        "optical": s2_meta,
        "sar": s1_meta,
        "coregistration": coregistration_info,
        "target_resolution": f"{target_size}x{target_size}"
    }

    return s2_norm, s1_norm, s2_t, s1_t, pair_metadata, optical_preview_url, sar_preview_url
