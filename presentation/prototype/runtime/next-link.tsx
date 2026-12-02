// Stand-in for "next/link": a plain anchor into the hash router.
import type { AnchorHTMLAttributes, ReactNode } from "react";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children?: ReactNode;
  prefetch?: boolean;
};

export default function Link({ href, prefetch, ...rest }: Props) {
  void prefetch;
  return <a href={`#${href}`} {...rest} />;
}
