"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const ReactCompareSlider = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSlider),
  { ssr: false }
);
const ReactCompareSliderImage = dynamic(
  () => import("react-compare-slider").then((m) => m.ReactCompareSliderImage),
  { ssr: false }
);

interface BeforeAfterSliderProps {
  beforeSrc?: string;
  afterSrc?: string;
}

export function BeforeAfterSlider({ beforeSrc, afterSrc }: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);

  const beforeUrl = beforeSrc || "/mock/mumbai-t1.jpg";
  const afterUrl = afterSrc || "/mock/mumbai-t2.jpg";

  const BeforeItem = (
    <ReactCompareSliderImage src={beforeUrl} alt="Before pass (T1)" />
  );

  const AfterItem = (
    <ReactCompareSliderImage src={afterUrl} alt="After pass (T2)" />
  );

  return (
    <div className="space-y-1">
      <div className="rounded-[2px] border border-[#303438] overflow-hidden h-40">
        <ReactCompareSlider
          defaultPosition={position}
          onPositionChange={(p) => setPosition(p)}
          itemOne={BeforeItem}
          itemTwo={AfterItem}
          style={{ height: "100%", width: "100%" }}
        />
      </div>
    </div>
  );
}
