import os
import sys
import rasterio
from rasterio.windows import Window, transform as win_transform
import pystac_client
import planetary_computer as pc

# Path to the local Sentinel-2 L2A SAFE directory
SAFE_DIR = r"C:\Users\krshr\Downloads\S2C_MSIL2A_20260821T052641_N0512_R105_T43RGM_20260821T102216.SAFE"
TCI_JP2 = os.path.join(
    SAFE_DIR, "GRANULE", "L2A_T43RGM_A010228_20260821T053605", "IMG_DATA", "R10m", "T43RGM_20260821T052641_TCI_10m.jp2"
)


def extract_and_save_real_pair(
    out_dir: str = "changeformer/data/real",
    crop_x: int = 4200,
    crop_y: int = 4200,
    crop_size: int = 256
):
    os.makedirs(out_dir, exist_ok=True)
    out_t2 = os.path.join(out_dir, "sentinel2_time2.tif")
    out_t1 = os.path.join(out_dir, "sentinel2_time1.tif")

    print(f"[1/3] Extracting Time 2 from local Copernicus SAFE product:")
    print(f"      Source: {TCI_JP2}")
    if not os.path.isfile(TCI_JP2):
        raise FileNotFoundError(f"TCI JP2 file not found: {TCI_JP2}")

    with rasterio.open(TCI_JP2) as src_t2:
        window = Window(crop_x, crop_y, crop_size, crop_size)
        rgb_t2 = src_t2.read(window=window)  # (3, 256, 256)
        transform_t2 = win_transform(window, src_t2.transform)
        crs = src_t2.crs

        profile = {
            "driver": "GTiff",
            "count": 3,
            "dtype": "uint8",
            "width": crop_size,
            "height": crop_size,
            "crs": crs,
            "transform": transform_t2,
            "nodata": 0
        }

        with rasterio.open(out_t2, "w", **profile) as dst:
            dst.write(rgb_t2)
            dst.set_band_description(1, "Red")
            dst.set_band_description(2, "Green")
            dst.set_band_description(3, "Blue")

    print(f"      Saved Time 2 (2026-08-21): {out_t2} (CRS: {crs}, Res: 10m)")

    print("[2/3] Fetching matching Time 1 (2024-05-28) acquisition for Tile 43RGM...")
    catalog = pystac_client.Client.open(
        "https://planetarycomputer.microsoft.com/api/stac/v1",
        modifier=pc.sign_inplace
    )

    search = catalog.search(
        collections=["sentinel-2-l2a"],
        bbox=[77.40, 28.35, 77.65, 28.55],
        datetime="2024-05-01/2024-05-30",
        query={"s2:mgrs_tile": {"eq": "43RGM"}, "eo:cloud_cover": {"lt": 5}},
        max_items=1
    )
    item = next(search.items())
    visual_url = item.assets["visual"].href
    print(f"      Connected to Planetary Computer COG: {item.id}")

    with rasterio.open(visual_url) as src_t1:
        # Read exact same pixel window coordinates from matching 10m grid
        rgb_t1 = src_t1.read(window=window)

    print(f"[3/3] Saving Time 1 (2024-05-28): {out_t1}")
    with rasterio.open(out_t1, "w", **profile) as dst:
        dst.write(rgb_t1)
        dst.set_band_description(1, "Red")
        dst.set_band_description(2, "Green")
        dst.set_band_description(3, "Blue")

    print("=" * 65)
    print("REAL SENTINEL-2 BI-TEMPORAL PAIR READY!")
    print(f"  Image T1: {out_t1} (2024-05-28, 10m/px, EPSG:32643)")
    print(f"  Image T2: {out_t2} (2026-08-21, 10m/px, EPSG:32643)")
    print("=" * 65)
    return out_t1, out_t2


if __name__ == "__main__":
    extract_and_save_real_pair()
