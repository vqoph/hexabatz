import type { ImgHTMLAttributes } from 'react';

/**
 * Storybook stub for `next/image`.
 * Aliased in `.storybook/main.ts` so brand / auth images render as plain `<img>`.
 */
type ImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  src: string;
  alt: string;
  width?: number | `${number}`;
  height?: number | `${number}`;
  fill?: boolean;
  priority?: boolean;
  quality?: number | `${number}`;
  placeholder?: 'blur' | 'empty' | `data:image/${string}`;
  blurDataURL?: string;
  unoptimized?: boolean;
  loader?: unknown;
};

export default function Image({
  src,
  alt,
  width,
  height,
  fill: _fill,
  priority: _priority,
  quality: _quality,
  placeholder: _placeholder,
  blurDataURL: _blurDataURL,
  unoptimized: _unoptimized,
  loader: _loader,
  ...props
}: ImageProps) {
  // Storybook stub — real `next/image` is aliased away in `.storybook/main.ts`.
  // eslint-disable-next-line @next/next/no-img-element -- intentional plain img for SB
  return <img src={src} alt={alt} width={width} height={height} {...props} />;
}
