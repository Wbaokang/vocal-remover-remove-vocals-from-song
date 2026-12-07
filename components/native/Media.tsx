// A planned section photo with its derived responsive variants and the thin
// credit line the asset plan asks for.
import type { AssetPlanEntry } from "@/lib/site-config";

export function Media({ asset, sizes = "(max-width: 900px) 92vw, 400px" }: { asset: AssetPlanEntry; sizes?: string }) {
  const stem = asset.path.replace(/^\/images\//, "").replace(/\.(png|jpg|jpeg)$/, "");
  const credit = (asset as AssetPlanEntry & { attribution?: string }).attribution;
  return (
    <figure className="media">
      <img
        src={`/images/derived/${stem}.w960.webp`}
        srcSet={`/images/derived/${stem}.w480.webp 480w, /images/derived/${stem}.w960.webp 960w`}
        sizes={sizes}
        alt={asset.alt}
        loading="lazy"
        decoding="async"
      />
      {credit ? <figcaption className="media-credit">{credit}</figcaption> : null}
    </figure>
  );
}
