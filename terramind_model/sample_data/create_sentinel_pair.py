import os
import numpy as np
import rasterio
from rasterio.transform import from_origin

def generate_coregistered_sentinel_pair(out_dir: str):
    os.makedirs(out_dir, exist_ok=True)
    height, width = 256, 256
    
    # Grid coordinates
    x = np.linspace(-3, 3, width)
    y = np.linspace(-3, 3, height)
    xx, yy = np.meshgrid(x, y)
    
    # 1. Geographic Features Simulation
    # River / Water: curving path through middle
    river = (yy - 0.5 * np.sin(xx * 1.5))
    water_mask = np.abs(river) < 0.35
    
    # Urban Built-up: high density clustered on west side of river
    urban_density = np.exp(-((xx + 1.2)**2 + (yy - 0.2)**2) / 1.8)
    urban_mask = (urban_density > 0.4) & (~water_mask) & (np.random.rand(height, width) > 0.15)
    
    # Vegetation / Agriculture: floodplains and eastern zones
    veg_density = np.exp(-((xx - 1.2)**2 + (yy + 0.3)**2) / 2.2)
    veg_mask = (veg_density > 0.3) & (~water_mask) & (~urban_mask)
    
    # Bare soil / Other: remaining areas
    other_mask = (~water_mask) & (~urban_mask) & (~veg_mask)
    
    # -------------------------------------------------------------
    # 2. Sentinel-2 Multispectral Simulation (12 bands BOA Reflectance 0-10000)
    # Bands: B1(Aerosol), B2(Blue), B3(Green), B4(Red), B5(RE1), B6(RE2), B7(RE3), B8(NIR), B8A(NarrowNIR), B9(WaterVapour), B11(SWIR1), B12(SWIR2)
    # -------------------------------------------------------------
    s2_bands = np.zeros((12, height, width), dtype=np.float32)
    
    # Water: high blue/green, zero NIR/SWIR
    for b_idx, (b_name, w_val, u_val, v_val, o_val) in enumerate([
        ("B01", 1200, 1400, 1100, 1500),
        ("B02", 1100, 1300, 600, 1400),  # Blue
        ("B03", 900,  1500, 1100, 1600), # Green
        ("B04", 450,  1900, 650,  2100), # Red
        ("B05", 350,  2100, 1500, 2300), # RedEdge1
        ("B06", 300,  2300, 2900, 2500), # RedEdge2
        ("B07", 280,  2400, 3500, 2600), # RedEdge3
        ("B08", 250,  2600, 3900, 2700), # NIR (Very high in vegetation, low in water)
        ("B8A", 240,  2650, 4000, 2750), # Narrow NIR
        ("B09", 400,  800,  600,  900),  # Water Vapour
        ("B11", 150,  3200, 1800, 3100), # SWIR1 (High in built-up, zero in water)
        ("B12", 100,  2900, 950,  2800)  # SWIR2
    ]):
        band = np.zeros((height, width), dtype=np.float32)
        band[water_mask] = w_val + np.random.normal(0, 40, np.sum(water_mask))
        band[urban_mask] = u_val + np.random.normal(0, 120, np.sum(urban_mask))
        band[veg_mask] = v_val + np.random.normal(0, 100, np.sum(veg_mask))
        band[other_mask] = o_val + np.random.normal(0, 90, np.sum(other_mask))
        s2_bands[b_idx] = np.clip(band, 0, 10000)

    # -------------------------------------------------------------
    # 3. Sentinel-1 SAR Simulation (2 bands: VV, VH in dB)
    # -------------------------------------------------------------
    # Water: specular reflection away from sensor -> very dark (-24 dB VV, -30 dB VH)
    # Urban: corner double-bounce -> very bright (-4 dB VV, -10 dB VH)
    # Veg: diffuse volume scattering -> moderate (-14 dB VV, -20 dB VH)
    s1_vv = np.zeros((height, width), dtype=np.float32)
    s1_vh = np.zeros((height, width), dtype=np.float32)
    
    s1_vv[water_mask] = -24.5 + np.random.normal(0, 1.2, np.sum(water_mask))
    s1_vh[water_mask] = -30.0 + np.random.normal(0, 1.0, np.sum(water_mask))
    
    s1_vv[urban_mask] = -4.5 + np.random.normal(0, 2.5, np.sum(urban_mask))
    s1_vh[urban_mask] = -10.5 + np.random.normal(0, 2.0, np.sum(urban_mask))
    
    s1_vv[veg_mask] = -14.0 + np.random.normal(0, 1.5, np.sum(veg_mask))
    s1_vh[veg_mask] = -20.5 + np.random.normal(0, 1.2, np.sum(veg_mask))
    
    s1_vv[other_mask] = -18.0 + np.random.normal(0, 1.8, np.sum(other_mask))
    s1_vh[other_mask] = -25.0 + np.random.normal(0, 1.5, np.sum(other_mask))
    
    s1_bands = np.stack([s1_vv, s1_vh], axis=0)

    # Georeference: Delhi / Yamuna corridor (EPSG:4326)
    # Upper-left: 77.1000 E, 28.7000 N, resolution ~10m (0.0001 deg)
    transform = from_origin(77.1000, 28.7000, 0.0001, 0.0001)

    s2_path = os.path.join(out_dir, "sample_sentinel2_optical.tif")
    with rasterio.open(
        s2_path, 'w',
        driver='GTiff',
        height=height, width=width,
        count=12,
        dtype=rasterio.float32,
        crs='EPSG:4326',
        transform=transform
    ) as dst:
        for i in range(12):
            dst.write(s2_bands[i], i + 1)
        dst.update_tags(
            MISSION="SENTINEL-2",
            PRODUCT="S2L2A_BOA_REFLECTANCE",
            BANDS="B01,B02,B03,B04,B05,B06,B07,B08,B8A,B09,B11,B12",
            REGION="Delhi / NCR Co-Registered Pair",
            PROJECT="SatQuery AI (SIH26167)"
        )
    print(f"Created Sentinel-2 GeoTIFF: {s2_path} ({os.path.getsize(s2_path)/1024:.1f} KB)")

    s1_path = os.path.join(out_dir, "sample_sentinel1_sar.tif")
    with rasterio.open(
        s1_path, 'w',
        driver='GTiff',
        height=height, width=width,
        count=2,
        dtype=rasterio.float32,
        crs='EPSG:4326',
        transform=transform
    ) as dst:
        dst.write(s1_bands[0], 1)
        dst.set_band_description(1, 'Sentinel-1 VV Backscatter (dB)')
        dst.write(s1_bands[1], 2)
        dst.set_band_description(2, 'Sentinel-1 VH Backscatter (dB)')
        dst.update_tags(
            MISSION="SENTINEL-1",
            PRODUCT="S1GRD_BACKSCATTER_DB",
            POLARIZATIONS="VV,VH",
            REGION="Delhi / NCR Co-Registered Pair",
            PROJECT="SatQuery AI (SIH26167)"
        )
    print(f"Created Sentinel-1 GeoTIFF: {s1_path} ({os.path.getsize(s1_path)/1024:.1f} KB)")

if __name__ == "__main__":
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)))
    generate_coregistered_sentinel_pair(out_dir)
