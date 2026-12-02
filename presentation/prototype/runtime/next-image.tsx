// Stand-in for "next/image": a plain <img>, with the app's public/
// images inlined as data URIs by build.mjs (the "prototype-assets" module).
import type { CSSProperties, ImgHTMLAttributes } from "react";
import { ASSETS } from "prototype-assets";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  fill?: boolean;
  priority?: boolean;
  quality?: number;
};

const FILL: CSSProperties = { position: "absolute", height: "100%", width: "100%", inset: 0, color: "transparent" };

export default function Image({ src, fill, priority, quality, style, alt, ...rest }: Props) {
  void quality;
  return (
    <img
      src={ASSETS[src] ?? src}
      alt={alt}
      decoding="async"
      loading={priority ? "eager" : "lazy"}
      style={fill ? { ...FILL, ...style } : { color: "transparent", ...style }}
      {...rest}
    />
  );
}
