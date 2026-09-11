"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Loader2, Plus, X, Image as ImageIcon } from "lucide-react";
import { setItemIDB, getItemIDB } from "@/lib/idb";
import type { AnalysisResult } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ContinueChatBarProps {
  result: AnalysisResult;
  primaryImageSrc?: string;
}

interface AttachedRaster {
  file?: File;
  previewUrl: string;
  name: string;
  b64?: string;
  mime?: string;
}

export function ContinueChatBar({ result, primaryImageSrc }: ContinueChatBarProps) {
  const router = useRouter();
  const [followUpQuery, setFollowUpQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attachedImage, setAttachedImage] = useState<AttachedRaster | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 100)}px`;
    }
  }, [followUpQuery]);

  const quickPrompts = [
    "Detail detected structures and coordinates",
    "Explain land cover distribution and vegetation",
    "Identify anomalies or environmental changes",
    "What are the highest-density features here?",
  ];

  const handlePastedOrPickedFile = async (file: File) => {
    const previewUrl = URL.createObjectURL(file);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const resStr = reader.result as string;
      const b64 = resStr.split(",")[1] || "";
      const mime = file.type || "image/jpeg";
      setAttachedImage({
        file,
        previewUrl,
        name: file.name || "Pasted_Image.png",
        b64,
        mime,
      });
      await setItemIDB("satquery_primary_b64", b64);
      await setItemIDB("satquery_primary_mime", mime);
      await setItemIDB("satquery_primary_dataurl", resStr);
      await setItemIDB("satquery_primary_name", file.name || "pasted_raster.png");
    };
    reader.readAsDataURL(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          const fileName = file.name || `Pasted_Raster_${new Date().toISOString().replace(/[:.]/g, "-")}.png`;
          const namedFile = new File([file], fileName, { type: file.type });
          handlePastedOrPickedFile(namedFile);
          return;
        }
      }
    }
  };

  const handleSend = async (customPrompt?: string) => {
    const queryToSend = (customPrompt || followUpQuery).trim();
    if (!queryToSend || isSubmitting) return;

    setIsSubmitting(true);

    try {
      if (!attachedImage) {
        // Ensure primary image base64 is available in IndexedDB
        let existingB64 =
          (await getItemIDB("satquery_primary_b64")) ||
          (typeof window !== "undefined" ? sessionStorage.getItem("satquery_primary_b64") : null);

        if (!existingB64 && primaryImageSrc) {
          try {
            const res = await fetch(primaryImageSrc);
            const blob = await res.blob();
            const reader = new FileReader();
            const b64Promise = new Promise<string>((resolve, reject) => {
              reader.onloadend = () => {
                const resStr = reader.result as string;
                resolve(resStr.split(",")[1] || "");
              };
              reader.onerror = reject;
            });
            reader.readAsDataURL(blob);
            existingB64 = await b64Promise;

            if (existingB64) {
              await setItemIDB("satquery_primary_b64", existingB64);
              await setItemIDB("satquery_primary_mime", blob.type || "image/jpeg");
              await setItemIDB("satquery_primary_dataurl", primaryImageSrc);
            }
          } catch (fetchErr) {
            console.warn("Could not convert image to base64 for follow-up:", fetchErr);
          }
        }
      }

      // Store analysis context
      const targetMode = result.inputMode || "single";
      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          "satquery_analysis_context",
          JSON.stringify({ query: queryToSend, inputMode: targetMode })
        );
      }

      router.push(`/processing?mode=${targetMode}`);
    } catch (err) {
      console.error("Error initiating follow-up chat:", err);
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="absolute bottom-4 inset-x-0 z-40 px-4 pointer-events-none flex flex-col items-center">
      <div className="w-full max-w-3xl pointer-events-auto space-y-2">
        
        {/* Quick Suggestion Pills (Autofill query on click) */}
        <div className="flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pb-0.5 px-1 scrollbar-none">
          {quickPrompts.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setFollowUpQuery(prompt);
                textareaRef.current?.focus();
              }}
              disabled={isSubmitting}
              className="text-[11px] px-3 py-1 rounded-full bg-[#171A1D]/90 hover:bg-[#202428] border border-[#2E333A] hover:border-[#4B525C] text-[#A0A6AC] hover:text-[#EDEDED] backdrop-blur-md transition-all whitespace-nowrap cursor-pointer flex-shrink-0 flex items-center gap-1.5 shadow-lg"
            >
              <span className="text-[#A8B8A5] text-[10px]">✦</span>
              <span>{prompt}</span>
            </button>
          ))}
        </div>

        {/* Attached Raster Preview Chip if User Added/Pasted one */}
        {attachedImage && (
          <div className="flex items-center justify-start px-2">
            <div className="flex items-center gap-2 bg-[#1F2328] border border-[#3A4048] text-xs text-[#EDEDED] px-2.5 py-1 rounded-lg shadow-md">
              <ImageIcon size={13} className="text-[#A8B8A5]" />
              <span className="truncate max-w-50 text-[11px]">{attachedImage.name}</span>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="text-[#888E94] hover:text-[#C96D5D] p-0.5 rounded-sm transition-colors cursor-pointer"
                title="Remove attached raster"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}

        {/* Floating ChatGPT Capsule Question Box */}
        <div className={cn(
          "relative rounded-2xl sm:rounded-full bg-[#171A1D]/95 backdrop-blur-xl border border-[#2E333A] focus-within:border-[#A8B8A5]/60 shadow-[0_8px_30px_rgb(0,0,0,0.5)] transition-all p-1.5 pl-2.5 sm:pl-3 pr-1.5 flex items-center gap-2",
          "focus-within:ring-1 focus-within:ring-[#A8B8A5]/30"
        )}>
          {/* Plus (+) Button to Attach Image */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-8 h-8 rounded-full bg-[#202428] hover:bg-[#2A3036] border border-[#343A42] text-[#A8B8A5] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            title="Attach or paste satellite image (or press Ctrl+V)"
            aria-label="Attach satellite image"
          >
            <Plus size={16} />
          </button>

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".tif,.tiff,.jpg,.jpeg,.png,.webp,.jp2"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handlePastedOrPickedFile(file);
            }}
          />

          {/* Prompt Textarea with Paste support for images */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={followUpQuery}
            onChange={(e) => setFollowUpQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder="Ask anything about this satellite scene... (paste images with Ctrl+V)"
            disabled={isSubmitting}
            className="flex-1 bg-transparent text-xs sm:text-sm text-[#EDEDED] placeholder-[#6E747A] outline-none resize-none min-h-6 max-h-25 py-1 leading-relaxed"
          />

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] text-[#555B61] font-mono hidden md:inline select-none pr-1">
              Press ↵
            </span>

            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!followUpQuery.trim() || isSubmitting}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer",
                followUpQuery.trim() && !isSubmitting
                  ? "bg-[#D7D9D9] text-[#101214] hover:bg-white shadow-md hover:scale-105"
                  : "bg-[#23272C] text-[#555B61] cursor-not-allowed opacity-60"
              )}
              title="Submit follow-up query"
              aria-label="Submit follow-up query"
            >
              {isSubmitting ? (
                <Loader2 size={15} className="animate-spin text-[#101214]" />
              ) : (
                <ArrowUp size={16} strokeWidth={2.4} />
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
