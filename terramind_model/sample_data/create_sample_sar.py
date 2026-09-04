import os
import numpy as np
import rasterio
from rasterio.transform import from_origin

def generate_sample_sar_geotiff(output_path: str):
    """
    Generates a realistic synthetic Sentinel-1 dual-pol (VV, VH) SAR GeoTIFF
    with geospatial coordinates and typical radar backscatter characteristics.
    """
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    height, width = 256, 256
    
    # 1. Base structure: land/water boundary and roughness variation
    x = np.linspace(-3, 3, width)
    y = np.linspace(-3, 3, height)
    xx, yy = np.meshgrid(x, y)
    
    # Land mask
    terrain = np.sin(xx) * np.cos(yy) + 0.3 * np.sin(2 * xx)
    water_mask = terrain < -0.3
    urban_mask = (terrain > 0.6) & (np.random.rand(height, width) > 0.4)
    
    # Synthetic VV backscatter in dB (-25 to -5 dB)
    vv = -14.0 + 4.0 * terrain + np.random.normal(0, 1.8, (height, width))
    vv[water_mask] = -24.0 + np.random.normal(0, 1.2, np.sum(water_mask)) # Calmer water -> very low backscatter
    vv[urban_mask] = -4.0 + np.random.normal(0, 2.5, np.sum(urban_mask))  # Double bounce -> high backscatter
    
    # Synthetic VH backscatter in dB (-30 to -12 dB)
    vh = vv - 6.5 + np.random.normal(0, 1.2, (height, width))
    vh[water_mask] = -28.0 + np.random.normal(0, 1.0, np.sum(water_mask))
    vh[urban_mask] = -10.0 + np.random.normal(0, 2.0, np.sum(urban_mask))
    
    # Stack bands: Band 1 = VV, Band 2 = VH
    sar_data = np.stack([vv.astype(np.float32), vh.astype(np.float32)], axis=0)
    
    # Georeference: Delhi / NCR region approx coordinates
    # Upper left corner: 77.10 E, 28.70 N, resolution 0.0001 deg (~10m)
    transform = from_origin(77.1000, 28.7000, 0.0001, 0.0001)
    
    with rasterio.open(
        output_path,
        'w',
        driver='GTiff',
        height=height,
        width=width,
        count=2,
        dtype=rasterio.float32,
        crs='EPSG:4326',
        transform=transform,
    ) as dst:
        dst.write(sar_data[0], 1)
        dst.set_band_description(1, 'Sentinel-1 VV Backscatter (dB)')
        dst.write(sar_data[1], 2)
        dst.set_band_description(2, 'Sentinel-1 VH Backscatter (dB)')
        dst.update_tags(
            MISSION='SENTINEL-1',
            POLARIZATION='VV,VH',
            ACQUISITION_MODE='IW_GRDH_1SDV',
            PROJECT='SatQuery AI (SIH26167)'
        )
        
    print(f"Sample Sentinel-1 SAR GeoTIFF created at: {output_path} ({os.path.getsize(output_path) / 1024:.1f} KB)")

if __name__ == "__main__":
    out_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sample_sentinel1_sar.tif")
    generate_sample_sar_geotiff(out_file)
