import type { Metadata } from "next";

import { SITE_LOCALE, SITE_NAME } from "@/lib/site";

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}

export function ogImageMetadata({ title, description }: { title: string; description: string }) {
  const params = new URLSearchParams({ title, description });
  return {
    url: `/og?${params.toString()}`,
    width: 1200,
    height: 630,
    alt: title,
  };
}

export function staticPageMetadata({
  title,
  description,
  path,
  noIndex = false,
}: PageMetadataOptions): Metadata {
  const socialTitle = `${title} · ${SITE_NAME}`;
  const image = ogImageMetadata({ title: socialTitle, description });

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: SITE_LOCALE,
      url: path,
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image.url],
    },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}
