# ChangeFormerV6 Model Architecture & Specifications

**Project**: SatQuery AI (SIH26167)  
**Component**: Multi-image Bi-Temporal Change Detection Specialist Module  
**Primary Source**: Official Implementation by Wele Gedara Chaminda Bandara & Vishal M. Patel (IGARSS 2022)  
**Repository**: [https://github.com/wgcban/ChangeFormer](https://github.com/wgcban/ChangeFormer)  
**Paper**: *A Transformer-Based Siamese Network for Change Detection* ([IEEE IGARSS 2022](https://ieeexplore.ieee.org/document/9883686) / [arXiv:2201.01293](https://arxiv.org/abs/2201.01293))

---

## 1. Architectural Overview

ChangeFormer is a Transformer-based Siamese network designed specifically for bi-temporal remote sensing change detection. Unlike pure CNN Siamese networks (which suffer from limited receptive fields) or hybrid CNN-Transformers (which only process CNN feature maps via cross-attention), ChangeFormer employs a **hierarchical Transformer encoder in a Siamese structure** combined with a **multi-scale convolutional difference and fusion decoder**.

```mermaid
graph TD
    subgraph Siamese Encoder (Shared Weights)
        T1["Satellite Image T1 (B, 3, 256, 256)"] --> Enc1["EncoderTransformer_v3"]
        T2["Satellite Image T2 (B, 3, 256, 256)"] --> Enc2["EncoderTransformer_v3"]
        Enc1 -.->|Weight Sharing| Enc2
    end

    Enc1 --> F1["Multi-Scale Features T1: (c1, c2, c3, c4)"]
    Enc2 --> F2["Multi-Scale Features T2: (c1, c2, c3, c4)"]

    subgraph Difference & Fusion Decoder
        F1 & F2 --> MLP["Linear MLP Projections (Stages 1-4)"]
        MLP --> Diff["Difference Modules (conv_diff)"]
        Diff --> Pred["Multiscale Auxiliary Heads (make_prediction)"]
        Diff --> Fuse["Linear Fusion Layer (1x1 Conv + BN)"]
        Fuse --> Upsample["Upsampling Residual Blocks (2x -> 2x)"]
        Upsample --> OutHead["Change Probability Conv (3x3)"]
    end

    OutHead --> Logits["Change Logits (B, 2, 256, 256)"]
    Logits --> Argmax["Argmax / Softmax"]
    Argmax --> Mask["Binary Change Mask (0: Unchanged, 255: Changed)"]
```

---

## 2. Siamese Encoder Structure (`EncoderTransformer_v3`)

### Weight Sharing
The exact same `EncoderTransformer_v3` instance processes both input $T_1$ (time 1) and $T_2$ (time 2). This guarantees that feature spaces across both temporal phases are symmetrically mapped and directly comparable.

### Hierarchical Stages
The encoder processes inputs across 4 hierarchical stages, generating multi-scale feature representations from fine details to global semantic context:

| Stage | Scale | Resolution ($H \times W$) | Embedding Dim | Depth | Heads | Reduction Ratio ($R$) |
|---|---|---|---|---|---|---|
| **Stage 1** | $1/4$ | $64 \times 64$ | 64 | 3 | 1 | 8 |
| **Stage 2** | $1/8$ | $32 \times 32$ | 128 | 3 | 2 | 4 |
| **Stage 3** | $1/16$ | $16 \times 16$ | 320 | 4 | 4 | 2 |
| **Stage 4** | $1/32$ | $8 \times 8$ | 512 | 3 | 8 | 1 |

### Overlapping Patch Embedding (`OverlapPatchEmbed`)
Unlike standard ViT which splits images into non-overlapping patches (which disrupts boundary continuity), ChangeFormer uses overlapping patch embeddings:
- Stage 1 uses patch size $7 \times 7$, stride 4, padding 3.
- Stages 2, 3, and 4 use patch size $7 \times 7$, stride 2, padding 3.
- Preserves 2D local spatial continuity across patch boundaries.

### Efficient Self-Attention with Spatial Reduction (`Attention`)
To handle high-resolution remote-sensing imagery without quadratic memory blowup, the Attention module reduces the sequence length of Keys ($K$) and Values ($V$) by a spatial reduction ratio $R$:
$$\text{Spatial Reduction}: x' = \text{Conv2D}(C, C, \text{kernel}=R, \text{stride}=R)(x)$$
Sequence length for $K, V$ decreases from $H \times W$ to $\frac{H \times W}{R^2}$, drastically reducing computational and VRAM footprint on GPUs like the RTX 3050.

### Mix-FFN (`Mlp` with `DWConv`)
Each Transformer block incorporates a $3 \times 3$ Depth-Wise Convolution between the two Linear layers:
$$\text{MixFFN}(x) = \text{Linear}_2(\text{GELU}(\text{DWConv}_{3 \times 3}(\text{Linear}_1(x))))$$
This injects position information dynamically, removing the need for rigid positional embeddings and allowing variable input resolutions.

---

## 3. Difference & Fusion Decoder (`DecoderTransformer_v3`)

1. **MLP Projections**: Projects features from all 4 stages into a uniform embedding dimension ($d = 256$):
   $$\hat{c}_i^1 = \text{MLP}(c_i^1), \quad \hat{c}_i^2 = \text{MLP}(c_i^2) \quad \text{for } i \in \{1, 2, 3, 4\}$$
2. **Convolutional Difference Modules (`conv_diff`)**:
   Instead of simple subtraction or cosine distance, ChangeFormer concatenates projected features and processes them through convolutional difference layers:
   $$\text{diff}_i = \text{Conv}_{3 \times 3}(\text{ReLU}(\text{BN}(\text{Conv}_{3 \times 3}([\hat{c}_i^1, \hat{c}_i^2]))))$$
3. **Hierarchical Top-Down Feature Aggregation**:
   Coarser difference features are upsampled and iteratively added to finer features:
   - $\text{diff}_3 \gets \text{diff}_3 + \text{BilinearUp}_{2 \times}(\text{diff}_4)$
   - $\text{diff}_2 \gets \text{diff}_2 + \text{BilinearUp}_{2 \times}(\text{diff}_3)$
   - $\text{diff}_1 \gets \text{diff}_1 + \text{BilinearUp}_{2 \times}(\text{diff}_2)$
4. **Linear Fusion**:
   All 4 difference feature maps are upsampled to $1/4$ resolution ($64 \times 64$), concatenated ($4 \times 256 = 1024$ channels), and fused via a $1 \times 1$ convolution back to 256 channels.
5. **Progressive Upsampling & Prediction Head**:
   - $2 \times$ transposed convolution + Residual Block ($64 \to 128$)
   - $2 \times$ transposed convolution + Residual Block ($128 \to 256$)
   - $3 \times 3$ convolution yielding 2 output channels:
     $$\text{Channel 0}: \text{Logit for No-Change}, \quad \text{Channel 1}: \text{Logit for Changed}$$

---

## 4. Input & Output Tensor Specifications

| Dimension | Specification | Details |
|---|---|---|
| **Input Shape** | $(B, 3, 256, 256)$ | Batch of bi-temporal pairs: $(T_1, T_2)$ |
| **Input Channels** | 3 (RGB) | Band order: Red, Green, Blue |
| **Input Range** | $[-1.0, 1.0]$ | Standardized via $\text{mean}=[0.5, 0.5, 0.5]$, $\text{std}=[0.5, 0.5, 0.5]$ |
| **Output Shape** | $(B, 2, 256, 256)$ | Unnormalized logits for binary change |
| **Mask Shape** | $(H, W)$ uint8 | Values: $0$ (Unchanged) or $255$ (Changed) |
| **Confidence Map** | $(H, W)$ float32 | $\text{Softmax}(\text{logits})_{[:, 1]}$ probability in $[0.0, 1.0]$ |

---

## 5. Pretrained Checkpoint Details

- **Origin**: Official Release from Author's GitHub (`CD_ChangeFormerV6_LEVIR_..._embed_dim_256.zip`)
- **Trained Dataset**: LEVIR-CD (Large-scale Visible Remote Sensing Change Detection)
- **Image Characteristics**: 0.5m/pixel high-resolution optical imagery covering diverse building construction, destruction, and urban expansion over 5 to 14 years.
- **Checkpoint File**: `changeformer/checkpoints/best_ckpt.pt` (Size: 492.7 MB)
- **Validation Acc on LEVIR**: $>91\%$ F1 score on benchmark evaluation.

---

## 6. Critical Architectural Limitations for SIH26167

> [!IMPORTANT]
> **Spatial Change Detection vs. Semantic Explanation**:
> 1. **Binary Change Mask Only**: ChangeFormer is fundamentally a **binary change detector** ($0 = \text{No Change}$, $1 = \text{Change}$). It detects *where* physical surface changes occurred between $T_1$ and $T_2$.
> 2. **No Native Semantic Classes**: The pretrained model does **not** identify whether the detected change is building construction, vegetation loss, water emergence, or road creation.
> 3. **SatQuery AI Routing Role**: In the SIH architecture:
>    $$\text{Bi-temporal Query} \longrightarrow \text{ChangeFormer} \longrightarrow \text{Change Mask \& Geo-Stats} \longrightarrow \text{VLM / LLM Layer} \longrightarrow \text{User Explanation}$$
>    ChangeFormer provides the spatial ground truth; downstream modules (e.g. TerraMind or a Vision-Language layer) provide the semantic classification.
