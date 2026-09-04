import os
import glob
import logging
from typing import Dict, Optional, Tuple
import numpy as np
import rasterio

logger = logging.getLogger("ChangeFormer.SentinelExtractor")


class Sentinel2SafeExtractor:
    """
    Automated inspector and extractor for Sentinel-2 L2A .SAFE products:
    - Automatically discovers GRANULE folder and image data (IMG_DATA)
    - Locates 10m resolution bands:
        B04: Red
        B03: Green
        B02: Blue
        B08: Near-Infrared (optional)
    - Extracts cropped/tiled RGB GeoTIFFs formatted for ChangeFormer
    """
    def __init__(self, safe_path: str):
        self.safe_path = safe_path
        if not os.path.isdir(safe_path):
            raise FileNotFoundError(f"SAFE directory not found: {safe_path}")
        self.band_paths = self._find_band_files()

    def _find_band_files(self) -> Dict[str, str]:
        # Search for .jp2 files under GRANULE
        jp2_files = glob.glob(os.path.join(self.safe_path, "**", "*.jp2"), recursive=True)
        bands = {}
        for p in jp2_files:
            fname = os.path.basename(p)
            for b in ["B02", "B03", "B04", "B08", "TCI"]:
                if f"_{b}_" in fname or fname.endswith(f"_{b}.jp2") or f"_{b}_10m" in fname:
                    bands[b] = p
        logger.info(f"Discovered {len(bands)} Sentinel-2 bands in {self.safe_path}: {list(bands.keys())}")
        return bands

    def extract_rgb_crop(
        self,
        output_path: str,
        crop_x: int = 1000,
        crop_y: int = 1000,
        crop_size: int = 256
    ) -> str:
        """
        Extracts a (crop_size x crop_size) RGB patch from B04 (Red), B03 (Green), B02 (Blue)
        and writes it out as a standard GeoTIFF with preserved georeferencing.
        """
        # If True Color Image (TCI) is available, it provides calibrated 10m RGB
        if "TCI" in self.band_paths:
            tci_path = self.band_paths["TCI"]
            with rasterio.open(tci_path) as src:
                window = rasterio.windows.Window(crop_x, crop_y, crop_size, crop_size)
                rgb = src.read(window=window)
                win_transform = rasterio.windows.transform(window, src.transform)
                profile = src.profile.copy()
                profile.update({
                    "driver": "GTiff",
                    "count": 3,
                    "height": crop_size,
                    "width": crop_size,
                    "transform": win_transform
                })
        else:
            # Construct from individual 10m bands: B04 (Red), B03 (Green), B02 (Blue)
            assert "B04" in self.band_paths and "B03" in self.band_paths and "B02" in self.band_paths, \
                f"Missing required 10m RGB bands (B04, B03, B02). Found: {list(self.band_paths.keys())}"
            
            with rasterio.open(self.band_paths["B04"]) as r_src, \
                 rasterio.open(self.band_paths["B03"]) as g_src, \
                 rasterio.open(self.band_paths["B02"]) as b_src:
                window = rasterio.windows.Window(crop_x, crop_y, crop_size, crop_size)
                r = r_src.read(1, window=window)
                g = g_src.read(1, window=window)
                b = b_src.read(1, window=window)
                
                # Stretch reflectance values [0, 10000] -> [0, 255]
                def stretch(band):
                    clipped = np.clip(band / 3000.0 * 255.0, 0, 255)
                    return clipped.astype(np.uint8)
                
                rgb = np.stack([stretch(r), stretch(g), stretch(b)], axis=0)
                win_transform = rasterio.windows.transform(window, r_src.transform)
                profile = r_src.profile.copy()
                profile.update({
                    "driver": "GTiff",
                    "count": 3,
                    "dtype": "uint8",
                    "height": crop_size,
                    "width": crop_size,
                    "transform": win_transform
                })

        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        with rasterio.open(output_path, "w", **profile) as dst:
            dst.write(rgb)
            
        logger.info(f"Extracted Sentinel-2 RGB tile to {output_path}")
        return output_path
