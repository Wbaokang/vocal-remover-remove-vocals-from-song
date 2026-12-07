// The paid cloud lane (tool-spec cloud-stem-separator): separates an uploaded
// song into up to 6 stems as lossless WAV, up to 20 minutes / 500 MB per song,
// with batch. Sales are paused for the free-first launch and the owner's cloud
// key is not connected, so this surface renders its honest disabled state: the
// same privacy note as the device lane, what the lane will add, and exactly
// what it waits on. It accepts no files and uploads nothing.
"use client";

type UiStrings = { comingSoon: string };

export function CloudStemSeparator({ ui }: { ui: UiStrings }) {
  return (
    <div
      className="cloud-tool"
      data-capability="cloud-stem-separator"
      data-operation="tool-spec"
      data-state="unavailable"
      role="region"
      aria-labelledby="cloud-stem-separator-title"
    >
      <div className="cloud-tool-head">
        <h3 id="cloud-stem-separator-title">Cloud stem separation</h3>
        <span className="coming-chip">{ui.comingSoon}</span>
      </div>
      <p className="cloud-tool-lede">
        The paid cloud lane will separate an uploaded song into up to 6 stems — vocals, drums, bass, guitar,
        piano and more — as lossless WAV, for songs up to 20 minutes and 500&nbsp;MB, with batch processing.
      </p>
      <ul className="cloud-tool-points">
        <li>Vocals, drums, bass, guitar, piano and more stems per song</li>
        <li>Lossless WAV exports and batch processing</li>
        <li>Songs up to 20 minutes and 500&nbsp;MB</li>
      </ul>
      <p className="cloud-tool-note" data-tool-output data-state="unavailable" role="status">
        Not connected yet: this lane waits on the owner&rsquo;s cloud service key and opens with paid plans. It
        accepts no files today, and your songs never leave this browser — the free tool on the home page runs
        entirely on your device.
      </p>
    </div>
  );
}
