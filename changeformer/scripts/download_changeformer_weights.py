import urllib.request
import zipfile
import os
import sys

url = "https://github.com/wgcban/ChangeFormer/releases/download/v0.1.0/CD_ChangeFormerV6_LEVIR_b16_lr0.0001_adamw_train_test_200_linear_ce_multi_train_True_multi_infer_False_shuffle_AB_False_embed_dim_256.zip"
zip_path = "changeformer/checkpoints/downloaded.zip"
os.makedirs("changeformer/checkpoints", exist_ok=True)

print("[1/3] Downloading ChangeFormer LEVIR-CD pretrained weights (~490MB)...")
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})

with urllib.request.urlopen(req) as resp, open(zip_path, "wb") as out_file:
    total_size = int(resp.headers.get("content-length", 0))
    block_size = 1024 * 1024  # 1MB chunks
    downloaded = 0
    last_reported = 0
    while True:
        chunk = resp.read(block_size)
        if not chunk:
            break
        out_file.write(chunk)
        downloaded += len(chunk)
        mb = downloaded / (1024 * 1024)
        if mb - last_reported >= 25:
            print(f"Downloaded: {mb:.1f} MB / {total_size / (1024*1024):.1f} MB ({downloaded/total_size*100:.1f}%)")
            last_reported = mb

print("\n[2/3] Extracting checkpoint...")
with zipfile.ZipFile(zip_path, "r") as z:
    for item in z.namelist():
        if item.endswith(".pt"):
            out_ckpt = "changeformer/checkpoints/best_ckpt.pt"
            with open(out_ckpt, "wb") as f:
                f.write(z.read(item))
            print(f"[3/3] Extracted: {out_ckpt} ({os.path.getsize(out_ckpt)/(1024*1024):.1f} MB)")

if os.path.exists(zip_path):
    os.remove(zip_path)
print("[OK] ChangeFormer best_ckpt.pt is ready!")
