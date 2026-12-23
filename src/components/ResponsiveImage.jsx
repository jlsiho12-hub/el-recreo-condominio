import React from 'react';

/**
 * Renders a responsive <picture> with AVIF primary sources and JPG fallback
 * across 480w, 1280w, and 2400w widths, preserving aspect ratio and avoiding CLS.
 */
export default function ResponsiveImage({
  src,
  alt,
  width = 1280,
  height = 720,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 1280px',
  lazy = true,
  fetchPriority,
  decoding = 'async',
  className = '',
  pictureClassName = 'block w-full h-full',
}) {
  const base = src.replace(/\.(jpg|jpeg|png|avif|webp)$/i, '');

  const avifSrcSet = `${base}-480.avif 480w, ${base}-1280.avif 1280w, ${base}-2400.avif 2400w`;
  const jpgSrcSet = `${base}-480.jpg 480w, ${base}-1280.jpg 1280w, ${base}-2400.jpg 2400w`;

  return (
    <picture className={pictureClassName}>
      <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />
      <img
        src={`${base}-1280.jpg`}
        srcSet={jpgSrcSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        loading={lazy ? 'lazy' : undefined}
        fetchpriority={fetchPriority}
        decoding={decoding}
        className={className}
      />
    </picture>
  );
}
