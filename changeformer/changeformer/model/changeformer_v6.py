import os
import torch
import torch.nn as nn
from functools import partial
from changeformer.model.encoder import EncoderTransformer_v3
from changeformer.model.decoder import DecoderTransformer_v3


class ChangeFormerV6(nn.Module):
    """
    Official ChangeFormerV6 Architecture:
    A Transformer-Based Siamese Network for Remote-Sensing Change Detection.
    - Siamese Hierarchical Transformer Encoder (weights shared for T1 and T2)
    - Multi-scale Hierarchical Difference and Fusion Decoder
    - Binary Change Output Map (Channel 0: No Change, Channel 1: Changed)
    """
    def __init__(self, input_nc=3, output_nc=2, decoder_softmax=False, embed_dim=256):
        super().__init__()
        self.embed_dims = [64, 128, 320, 512]
        self.depths = [3, 3, 4, 3]
        self.embedding_dim = embed_dim
        self.drop_rate = 0.1
        self.attn_drop = 0.1
        self.drop_path_rate = 0.1

        # Shared Siamese Transformer Encoder
        self.Tenc_x2 = EncoderTransformer_v3(
            img_size=256, patch_size=7, in_chans=input_nc, num_classes=output_nc,
            embed_dims=self.embed_dims, num_heads=[1, 2, 4, 8], mlp_ratios=[4, 4, 4, 4],
            qkv_bias=True, qk_scale=None, drop_rate=self.drop_rate,
            attn_drop_rate=self.attn_drop, drop_path_rate=self.drop_path_rate,
            norm_layer=partial(nn.LayerNorm, eps=1e-6),
            depths=self.depths, sr_ratios=[8, 4, 2, 1]
        )

        # Difference and Fusion Decoder
        self.TDec_x2 = DecoderTransformer_v3(
            input_transform='multiple_select', in_index=[0, 1, 2, 3], align_corners=False,
            in_channels=self.embed_dims, embedding_dim=self.embedding_dim, output_nc=output_nc,
            decoder_softmax=decoder_softmax, feature_strides=[2, 4, 8, 16]
        )

    def forward(self, x1, x2):
        """
        Forward pass through Siamese architecture:
        x1: Image at Time T1 (B, 3, H, W)
        x2: Image at Time T2 (B, 3, H, W)
        Returns: list of multiscale predictions, where outputs[-1] is the full-resolution change logits (B, 2, H, W)
        """
        fx1 = self.Tenc_x2(x1)
        fx2 = self.Tenc_x2(x2)
        cp = self.TDec_x2(fx1, fx2)
        return cp

    def load_checkpoint(self, checkpoint_path, device='cpu'):
        """Load pretrained weights from official ChangeFormer checkpoint."""
        if not os.path.isfile(checkpoint_path):
            raise FileNotFoundError(f"Checkpoint not found at: {checkpoint_path}")
        
        try:
            checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=False)
        except TypeError:
            checkpoint = torch.load(checkpoint_path, map_location=device)
        
        # State dict might be under 'model_G_state_dict' or direct
        if 'model_G_state_dict' in checkpoint:
            state_dict = checkpoint['model_G_state_dict']
        elif 'state_dict' in checkpoint:
            state_dict = checkpoint['state_dict']
        else:
            state_dict = checkpoint

        # Handle potential module. prefix from DataParallel
        clean_state_dict = {}
        for k, v in state_dict.items():
            if k.startswith('module.'):
                clean_state_dict[k[7:]] = v
            else:
                clean_state_dict[k] = v

        missing, unexpected = self.load_state_dict(clean_state_dict, strict=False)
        print(f"Loaded checkpoint from: {checkpoint_path}")
        if missing:
            print(f"Missing keys: {len(missing)}")
        if unexpected:
            print(f"Unexpected keys: {len(unexpected)}")
        return self
