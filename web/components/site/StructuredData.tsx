import { serializeJsonLd } from '@/lib/jsonLd.mjs';

/* Renders one JSON-LD block for the page. It is a server component: no script
   is sent to the browser bundle, and the markup is plain data for crawlers. */

export default function StructuredData({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}