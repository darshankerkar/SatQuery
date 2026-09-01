import os
import pystac_client
import planetary_computer
import odc.stac
import xarray as xr
import rioxarray
import rasterio

def main():
    print("=== Downloading Real Sentinel Data from Planetary Computer ===")
    
    # Area of Interest (e.g., somewhere in the Netherlands)
    bbox = [4.8, 52.3, 4.9, 52.4] # Amsterdam area
    time_range = "2023-05-01/2023-05-31"

    catalog = pystac_client.Client.open(
        "https://planetarycomputer.microsoft.com/api/stac/v1",
        modifier=planetary_computer.sign_inplace,
    )

    print("Searching for Sentinel-2 L2A...")
    s2_search = catalog.search(
        collections=["sentinel-2-l2a"],
        bbox=bbox,
        datetime=time_range,
        query={"eo:cloud_cover": {"lt": 10}},
        max_items=1,
    )
    s2_items = list(s2_search.items())
    if not s2_items:
        raise ValueError("No S2 items found!")
    print(f"Found S2 item: {s2_items[0].id}")

    print("Searching for Sentinel-1 GRD...")
    s1_search = catalog.search(
        collections=["sentinel-1-grd"],
        bbox=bbox,
        datetime=time_range,
        max_items=1,
    )
    s1_items = list(s1_search.items())
    if not s1_items:
        raise ValueError("No S1 items found!")
    print(f"Found S1 item: {s1_items[0].id}")

    # We need 224x224 at 10m resolution. That is 2.24 km x 2.24 km.
    # We will load the data with odc-stac directly into the correct shape.
    
    # TerraMind S2L2A expects B01, B02, B03, B04, B05, B06, B07, B08, B8A, B09, B11, B12
    s2_bands = ["B01", "B02", "B03", "B04", "B05", "B06", "B07", "B08", "B8A", "B09", "B11", "B12"]
    print("Loading Sentinel-2 L2A...")
    s2_ds = odc.stac.load(
        s2_items,
        bands=s2_bands,
        bbox=bbox,
        crs="EPSG:32631", # UTM Zone 31N for Amsterdam
        resolution=10,
        chunks={"x": 512, "y": 512, "time": 1},
    )
    
    # Slice to exactly 224x224
    s2_ds = s2_ds.isel(time=0, x=slice(0, 224), y=slice(0, 224))
    
    print("Loading Sentinel-1 GRD...")
    s1_bands = ["vv", "vh"]
    s1_ds = odc.stac.load(
        s1_items,
        bands=s1_bands,
        geobox=s2_ds.odc.geobox, # Ensure perfect co-registration with S2 grid!
        chunks={"x": 512, "y": 512, "time": 1},
    )
    s1_ds = s1_ds.isel(time=0)

    # Convert to rioxarray datasets and save
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sample_data")
    os.makedirs(out_dir, exist_ok=True)
    
    # Assemble S2 DataArray
    s2_da = s2_ds.to_array(dim="band")
    # Cast to float32
    s2_da = s2_da.astype("float32")
    
    # Save S2
    s2_path = os.path.join(out_dir, "real_s2l2a.tif")
    s2_da.rio.to_raster(s2_path)
    print(f"Saved S2 L2A to {s2_path} with shape {s2_da.shape}")
    
    # Assemble S1 DataArray
    s1_da = s1_ds.to_array(dim="band")
    # Cast to float32
    s1_da = s1_da.astype("float32")
    
    # Save S1
    s1_path = os.path.join(out_dir, "real_s1grd.tif")
    s1_da.rio.to_raster(s1_path)
    print(f"Saved S1 GRD to {s1_path} with shape {s1_da.shape}")
    
    print("Done!")

if __name__ == "__main__":
    main()
