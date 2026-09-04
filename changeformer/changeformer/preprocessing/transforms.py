import logging
import numpy as np
from PIL import Image
import torch
import torchvision.transforms.functional as TF

logger = logging.getLogger("ChangeFormer.Preprocessing")


def defensive_tensor_check(tensor: torch.Tensor, name: str = "tensor") -> torch.Tensor:
    """
    Defensively validate tensor attributes, log values, and clean NaN/Inf.
    """
    nan_count = torch.isnan(tensor).sum().item()
    inf_count = torch.isinf(tensor).sum().item()

    if nan_count > 0 or inf_count > 0:
        logger.warning(
            f"[{name}] Detected {nan_count} NaNs and {inf_count} Infs! Applying torch.nan_to_num..."
        )

    clean_tensor = torch.nan_to_num(tensor, nan=0.0, posinf=0.0, neginf=0.0)

    stats = {
        "name": name,
        "shape": list(clean_tensor.shape),
        "dtype": str(clean_tensor.dtype),
        "min": float(clean_tensor.min().item()) if clean_tensor.numel() > 0 else 0.0,
        "max": float(clean_tensor.max().item()) if clean_tensor.numel() > 0 else 0.0,
        "nan_count": nan_count,
        "inf_count": inf_count,
    }
    logger.info(f"[{name}] shape={stats['shape']}, dtype={stats['dtype']}, min={stats['min']:.3f}, max={stats['max']:.3f}")
    return clean_tensor


def normalize_image_tensor(tensor: torch.Tensor) -> torch.Tensor:
    """
    Normalize tensor from [0, 1] to [-1, 1] using official ChangeFormer mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5].
    """
    # If values are in [0, 255], normalize to [0, 1] first
    if tensor.max() > 1.0:
        tensor = tensor / 255.0

    # TF.normalize applies (x - mean) / std
    return TF.normalize(tensor, mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5])


def prepare_bitemporal_tensors(img_t1, img_t2, img_size: int = 256):
    """
    Accepts PIL Images, numpy arrays, or torch tensors for T1 and T2.
    Resizes to (img_size, img_size), normalizes to [-1, 1], validates defensively,
    and returns batched (1, 3, H, W) tensors.
    """
    def _to_tensor(img, tag):
        if isinstance(img, str):
            img = Image.open(img).convert("RGB")
        elif isinstance(img, np.ndarray):
            if img.ndim == 2:
                img = np.stack([img] * 3, axis=-1)
            elif img.ndim == 3 and img.shape[0] in [1, 3, 4]:
                # Channel first (C, H, W) -> (H, W, C)
                img = np.transpose(img[:3], (1, 2, 0))
            img = Image.fromarray(img.astype(np.uint8))
        
        if isinstance(img, Image.Image):
            if img.size != (img_size, img_size):
                img = img.resize((img_size, img_size), Image.BILINEAR)
            t = TF.to_tensor(img)  # (3, H, W), range [0, 1]
        elif isinstance(img, torch.Tensor):
            t = img.float()
            if t.ndim == 3 and t.shape[0] in [1, 3]:
                if t.shape[1] != img_size or t.shape[2] != img_size:
                    t = TF.resize(t, [img_size, img_size])
            elif t.ndim == 4:
                t = t.squeeze(0)
            if t.shape[0] == 1:
                t = t.repeat(3, 1, 1)
        else:
            raise TypeError(f"Unsupported image type: {type(img)}")

        t = defensive_tensor_check(t, name=f"{tag}_raw")
        t = normalize_image_tensor(t)
        t = defensive_tensor_check(t, name=f"{tag}_normalized")
        return t.unsqueeze(0)  # (1, 3, H, W)

    t1_tensor = _to_tensor(img_t1, "T1")
    t2_tensor = _to_tensor(img_t2, "T2")

    return t1_tensor, t2_tensor
