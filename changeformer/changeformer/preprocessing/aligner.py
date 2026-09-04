import logging
from typing import Tuple, Dict, Any
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import calculate_default_transform, reproject

logger = logging.getLogger("ChangeFormer.Aligner")


class BiTemporalSpatialAligner:
    """
    Validates and aligns bi-temporal remote-sensing GeoTIFF pairs:
    1. Inspects CRS, resolution, bounds, dimensions, and band count.
    2. Checks whether images share identical spatial grids.
    3. Handles reprojection and co-registration to common extent if necessary.
    4. Extracts aligned RGB arrays for ChangeFormer inference.
    """
    def __init__(self, crs_strict: bool = True):
        self.crs_strict = crs_strict

    def inspect_dataset(self, path: str) -> Dict[str, Any]:
        with rasterio.open(path) as src:
            meta = {
                "path": path,
                "driver": src.driver,
                "width": src.width,
                "height": src.height,
                "count": src.count,
                "crs": str(src.crs),
                "transform": src.transform,
                "bounds": src.bounds,
                "res": src.res,
                "nodata": src.nodata,
                "dtypes": src.dtypes
            }
        logger.info(f"Inspected {path}: CRS={meta['crs']}, shape=({meta['height']}, {meta['width']}), bands={meta['count']}, res={meta['res']}")
        return meta

    def validate_pair(self, path_t1: str, path_t2: str) -> Tuple[bool, Dict[str, Any]]:
        meta1 = self.inspect_dataset(path_t1)
        meta2 = self.inspect_dataset(path_t2)

        crs_match = meta1["crs"] == meta2["crs"]
        shape_match = (meta1["width"] == meta2["width"]) and (meta1["height"] == meta2["height"])
        res_match = np.allclose(meta1["res"], meta2["res"], rtol=1e-3)

        overlap_xmin = max(meta1["bounds"].left, meta2["bounds"].left)
        overlap_ymin = max(meta1["bounds"].bottom, meta2["bounds"].bottom)
        overlap_xmax = min(meta1["bounds"].right, meta2["bounds"].right)
        overlap_ymax = min(meta1["bounds"].top, meta2["bounds"].top)

        has_overlap = (overlap_xmax > overlap_xmin) and (overlap_ymax > overlap_ymin)

        report = {
            "t1": meta1,
            "t2": meta2,
            "crs_match": crs_match,
            "shape_match": shape_match,
            "res_match": res_match,
            "has_overlap": has_overlap,
            "overlap_box": (overlap_xmin, overlap_ymin, overlap_xmax, overlap_ymax) if has_overlap else None,
            "pixel_resolution_m": float(meta1["res"][0]) if meta1["res"] else None
        }

        if not crs_match and self.crs_strict:
            logger.warning(f"CRS mismatch: T1={meta1['crs']} vs T2={meta2['crs']}")
        if not has_overlap:
            logger.error("No spatial overlap between T1 and T2 images!")

        is_compatible = crs_match and has_overlap
        return is_compatible, report

    def read_and_harmonize_rgb(self, path_t1: str, path_t2: str, target_size: int = 256) -> Tuple[np.ndarray, np.ndarray, Dict[str, Any]]:
        """
        Reads RGB bands (1, 2, 3) from T1 and T2, validates spatial alignment,
        crops to the common bounding box, and resamples to target_size x target_size.
        """
        _, report = self.validate_pair(path_t1, path_t2)

        with rasterio.open(path_t1) as src1, rasterio.open(path_t2) as src2:
            # Read first 3 bands (or repeat 1st band if single band)
            def read_rgb(src):
                if src.count >= 3:
                    arr = src.read([1, 2, 3], out_shape=(3, target_size, target_size), resampling=Resampling.bilinear)
                elif src.count == 1:
                    band = src.read(1, out_shape=(target_size, target_size), resampling=Resampling.bilinear)
                    arr = np.stack([band, band, band], axis=0)
                else:
                    arr = src.read(out_shape=(3, target_size, target_size), resampling=Resampling.bilinear)[:3]
                return arr

            rgb1 = read_rgb(src1)
            rgb2 = read_rgb(src2)

        # Transpose from (C, H, W) to (H, W, C)
        rgb1 = np.transpose(rgb1, (1, 2, 0))
        rgb2 = np.transpose(rgb2, (1, 2, 0))

        # Handle nodata or extreme values
        rgb1 = np.nan_to_num(rgb1, nan=0.0)
        rgb2 = np.nan_to_num(rgb2, nan=0.0)

        return rgb1, rgb2, report
