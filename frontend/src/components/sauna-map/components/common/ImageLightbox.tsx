import Image from "next/image";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useModalBehavior } from "../../hooks/useModalBehavior";

export interface ImageLightboxProps {
  src: string | null;
  alt?: string;
  onClose: () => void;
}

export function ImageLightbox({ src, alt, onClose }: ImageLightboxProps) {
  const isOpen = Boolean(src);
  const containerRef = useModalBehavior(isOpen, onClose);

  if (!src) return null;

  // サイドバー（backdrop-filter）とボトムシート（transform）は position: fixed の基準になるため、
  // その中に描画すると拡大写真がパネルの内側に収まってしまう。body の直下に出す
  return createPortal(
    <div
      className="image-lightbox-overlay"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="写真拡大表示"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{ display: "contents" }}
      >
        <Image
          src={src}
          alt={alt ?? "拡大画像"}
          className="image-lightbox-img"
          width={0}
          height={0}
          sizes="100vw"
          unoptimized
        />
        <button
          type="button"
          className="image-lightbox-close"
          onClick={onClose}
          aria-label="閉じる"
        >
          <X size={20} />
        </button>
      </div>
    </div>,
    document.body,
  );
}
