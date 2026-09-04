import torch
import torch.nn as nn
import torch.nn.functional as F
from changeformer.model.layers import (
    MLP, conv_diff, make_prediction, resize,
    UpsampleConvLayer, ResidualBlock, ConvLayer
)


class DecoderTransformer_v3(nn.Module):
    """
    Multi-Scale Hierarchical Difference and Fusion Decoder:
    - Linear projection (MLP) on 4 scales
    - Stage-wise difference convs (conv_diff)
    - Intermediate multiscale predictions (make_prediction)
    - Multi-scale linear fusion
    - Upsampling residual blocks to full 256x256 resolution
    - Binary change probability output (2 classes)
    """
    def __init__(self, input_transform='multiple_select', in_index=[0, 1, 2, 3], align_corners=False,
                 in_channels=[64, 128, 320, 512], embedding_dim=256, output_nc=2,
                 decoder_softmax=False, feature_strides=[2, 4, 8, 16]):
        super().__init__()
        assert len(feature_strides) == len(in_channels)
        self.feature_strides = feature_strides
        self.input_transform = input_transform
        self.in_index = in_index
        self.align_corners = align_corners
        self.in_channels = in_channels
        self.embedding_dim = embedding_dim
        self.output_nc = output_nc

        c1_in, c2_in, c3_in, c4_in = self.in_channels

        # MLP decoder heads for each stage
        self.linear_c4 = MLP(input_dim=c4_in, embed_dim=self.embedding_dim)
        self.linear_c3 = MLP(input_dim=c3_in, embed_dim=self.embedding_dim)
        self.linear_c2 = MLP(input_dim=c2_in, embed_dim=self.embedding_dim)
        self.linear_c1 = MLP(input_dim=c1_in, embed_dim=self.embedding_dim)

        # Difference modules (concatenated T1 and T2 feature representations)
        self.diff_c4 = conv_diff(in_channels=2 * self.embedding_dim, out_channels=self.embedding_dim)
        self.diff_c3 = conv_diff(in_channels=2 * self.embedding_dim, out_channels=self.embedding_dim)
        self.diff_c2 = conv_diff(in_channels=2 * self.embedding_dim, out_channels=self.embedding_dim)
        self.diff_c1 = conv_diff(in_channels=2 * self.embedding_dim, out_channels=self.embedding_dim)

        # Intermediate multiscale prediction heads
        self.make_pred_c4 = make_prediction(in_channels=self.embedding_dim, out_channels=self.output_nc)
        self.make_pred_c3 = make_prediction(in_channels=self.embedding_dim, out_channels=self.output_nc)
        self.make_pred_c2 = make_prediction(in_channels=self.embedding_dim, out_channels=self.output_nc)
        self.make_pred_c1 = make_prediction(in_channels=self.embedding_dim, out_channels=self.output_nc)

        # Linear fusion layer across all 4 scales
        self.linear_fuse = nn.Sequential(
            nn.Conv2d(in_channels=self.embedding_dim * len(in_channels), out_channels=self.embedding_dim, kernel_size=1),
            nn.BatchNorm2d(self.embedding_dim)
        )

        # Final prediction head: upsampling residual blocks
        self.convd2x = UpsampleConvLayer(self.embedding_dim, self.embedding_dim, kernel_size=4, stride=2)
        self.dense_2x = nn.Sequential(ResidualBlock(self.embedding_dim))
        self.convd1x = UpsampleConvLayer(self.embedding_dim, self.embedding_dim, kernel_size=4, stride=2)
        self.dense_1x = nn.Sequential(ResidualBlock(self.embedding_dim))
        self.change_probability = ConvLayer(self.embedding_dim, self.output_nc, kernel_size=3, stride=1, padding=1)

        self.output_softmax = decoder_softmax
        self.active = nn.Sigmoid()

    def _transform_inputs(self, inputs):
        if self.input_transform == 'multiple_select':
            inputs = [inputs[i] for i in self.in_index]
        return inputs

    def forward(self, inputs1, inputs2):
        x_1 = self._transform_inputs(inputs1)
        x_2 = self._transform_inputs(inputs2)

        c1_1, c2_1, c3_1, c4_1 = x_1
        c1_2, c2_2, c3_2, c4_2 = x_2

        n, _, h, w = c4_1.shape
        outputs = []

        # Stage 4: x1/32 scale
        _c4_1 = self.linear_c4(c4_1).permute(0, 2, 1).reshape(n, -1, c4_1.shape[2], c4_1.shape[3])
        _c4_2 = self.linear_c4(c4_2).permute(0, 2, 1).reshape(n, -1, c4_2.shape[2], c4_2.shape[3])
        _c4 = self.diff_c4(torch.cat((_c4_1, _c4_2), dim=1))
        p_c4 = self.make_pred_c4(_c4)
        outputs.append(p_c4)
        _c4_up = resize(_c4, size=c1_2.size()[2:], mode='bilinear', align_corners=False)

        # Stage 3: x1/16 scale
        _c3_1 = self.linear_c3(c3_1).permute(0, 2, 1).reshape(n, -1, c3_1.shape[2], c3_1.shape[3])
        _c3_2 = self.linear_c3(c3_2).permute(0, 2, 1).reshape(n, -1, c3_2.shape[2], c3_2.shape[3])
        _c3 = self.diff_c3(torch.cat((_c3_1, _c3_2), dim=1)) + F.interpolate(_c4, scale_factor=2, mode="bilinear")
        p_c3 = self.make_pred_c3(_c3)
        outputs.append(p_c3)
        _c3_up = resize(_c3, size=c1_2.size()[2:], mode='bilinear', align_corners=False)

        # Stage 2: x1/8 scale
        _c2_1 = self.linear_c2(c2_1).permute(0, 2, 1).reshape(n, -1, c2_1.shape[2], c2_1.shape[3])
        _c2_2 = self.linear_c2(c2_2).permute(0, 2, 1).reshape(n, -1, c2_2.shape[2], c2_2.shape[3])
        _c2 = self.diff_c2(torch.cat((_c2_1, _c2_2), dim=1)) + F.interpolate(_c3, scale_factor=2, mode="bilinear")
        p_c2 = self.make_pred_c2(_c2)
        outputs.append(p_c2)
        _c2_up = resize(_c2, size=c1_2.size()[2:], mode='bilinear', align_corners=False)

        # Stage 1: x1/4 scale
        _c1_1 = self.linear_c1(c1_1).permute(0, 2, 1).reshape(n, -1, c1_1.shape[2], c1_1.shape[3])
        _c1_2 = self.linear_c1(c1_2).permute(0, 2, 1).reshape(n, -1, c1_2.shape[2], c1_2.shape[3])
        _c1 = self.diff_c1(torch.cat((_c1_1, _c1_2), dim=1)) + F.interpolate(_c2, scale_factor=2, mode="bilinear")
        p_c1 = self.make_pred_c1(_c1)
        outputs.append(p_c1)

        # Linear Fusion of difference representations across all 4 scales
        _c = self.linear_fuse(torch.cat((_c4_up, _c3_up, _c2_up, _c1), dim=1))

        # Progressive upsampling back to original resolution (2x -> 2x = 4x total upsampling)
        x = self.convd2x(_c)
        x = self.dense_2x(x)
        x = self.convd1x(x)
        x = self.dense_1x(x)

        # Final prediction logits (2 classes: no-change / change)
        cp = self.change_probability(x)
        outputs.append(cp)

        if self.output_softmax:
            outputs = [self.active(pred) for pred in outputs]

        return outputs
