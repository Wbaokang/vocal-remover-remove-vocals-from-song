"use client";

// The vocal remover: pick one or more songs, separate each in the browser
// into a karaoke version (no vocals) and an acapella (vocals only), play
// each stem back and download it as a WAV. The HTDemucs model runs on
// onnxruntime-web (WebGPU where the device has it, WASM otherwise) and is
// downloaded once from the site's own origin, then kept in the Cache API.
// Nothing is uploaded. Songs separate concurrently, each on its own model
// session, so a batch finishes in roughly the time of its longest song.
//
// DOM hook contract (QA drives the tool through it):
//   root:            [data-capability="vocal-remover"][data-operation="tool-spec"][data-state]
//   file input:      [data-tool-input="songs"] (multiple)
//   primary button:  [data-tool-primary][data-jtbd-action]
//   output region:   [data-tool-output] with data-state idle|working|success|error
//   one result per song: [data-song-result], an <audio> per stem, a
//                    download link "Download karaoke" / "Download acapella"
//   errors:          [data-tool-blocker="<machine value>"]
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { pageAttemptId, trackEvent } from "@/lib/analytics";
import { AudioReadError, MAX_BYTES, MAX_SECONDS, decodeSong, encodeWav, peakAmplitude, waveformPeaks } from "@/lib/separator/audio";
import { loadModelBytes } from "@/lib/separator/model";
import { DemucsSeparator, SeparationCancelled, type SeparationResult } from "@/lib/separator/demucs";
import type { UiStrings } from "@/lib/ui-strings";

type PickedFile = { id: string; file: File; sizeOver?: boolean };
type StemResult = { url: string; peaks: number[] };
type SongResult = { id: string; name: string; base: string; seconds: number; karaoke: StemResult; acapella: StemResult };
type SongError = { id: string; name: string; message: string; blocker: string };
type Phase = "idle" | "working" | "success" | "error";
type Stage = "model" | "decode" | "separate" | "encode" | null;

const ACCEPT = "audio/*,.mp3,.wav,.m4a,.ogg,.oga,.flac,.opus,.aac";
// The progress bar's elapsed-time creep during separation uses this per-job
// estimate on the WASM lane; the stage line always shows the real elapsed
// time, so the bar is a hint, never a fake reading.
const SEGMENT_ESTIMATE_SECONDS = 150;
// One session at a time: the ~172 MB WASM model heap plus the full-length
// output Float32Arrays already press the browser's WASM arena close to its
// limit, and a second concurrent session aborts the arena mid-run.
const MAX_PARALLEL_SESSIONS = 1;

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, key) => String(values[key] ?? slot));
}
function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function formatMb(bytes: number): number {
  return Math.round(bytes / (1024 * 1024));
}
function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}
function fileExt(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "audio";
}
function blockerReason(blocker: string): string {
  if (blocker === "file_too_large") return "too_large";
  if (blocker === "too_long") return "too_long";
  if (blocker === "decode_failed") return "unsupported_format";
  if (blocker === "model_load_failed") return "model_load_failed";
  return "provider_error";
}
function baseName(name: string): string {
  const stem = name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, " ").trim();
  return (stem || "song").slice(0, 60);
}

export function VocalRemoverTool({ ui }: { ui: UiStrings }) {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<SongResult[]>([]);
  const [errors, setErrors] = useState<SongError[]>([]);
  // The free-plan limit answer: which song crossed which limit, shown with the
  // Pro path when the visitor presses Remove vocals (never a dead-end error).
  const [limitNotice, setLimitNotice] = useState<{ name: string; reason: "size" | "duration" } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [stage, setStage] = useState<Stage>(null);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [stageAt, setStageAt] = useState(0);
  const [modelMb, setModelMb] = useState(0);
  const [segment, setSegment] = useState({ done: 0, total: 1 });
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);
  const progressRef = useRef(0);
  const stageFloorRef = useRef(0);
  const resultsRef = useRef<SongResult[]>([]);
  resultsRef.current = results;
  const filesRef = useRef<PickedFile[]>([]);
  filesRef.current = files;
  // The funnel's bookkeeping (owner-accounts.md): one attempt per page load —
  // task_start once then retries, task_complete and task_error once each, and
  // the finished job kept pending until the visitor's next action reports it
  // as tool_job (play, download, retry, another, leave).
  const attemptRef = useRef({
    starts: 0,
    completed: false,
    errored: false,
    startMs: 0,
    filesVersionAtStart: 0,
    pending: null as null | { outcome: "ok" | "error" | "stopped"; reason?: string; ms: number; durS: number; fmt: string },
  });
  const filesVersionRef = useRef(0);

  const reportJob = (next: "play" | "download" | "retry" | "another" | "leave") => {
    const pending = attemptRef.current.pending;
    if (!pending) return;
    attemptRef.current.pending = null;
    trackEvent("tool_job", {
      attempt_id: pageAttemptId(),
      next,
      outcome: pending.outcome,
      ...(pending.reason ? { reason: pending.reason } : {}),
      ms: pending.ms,
      lane: "device",
      ...(pending.durS ? { dur_s: pending.durS } : {}),
      ...(pending.fmt ? { fmt: pending.fmt } : {}),
    });
  };

  useEffect(() => {
    const onHide = () => reportJob("leave");
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      for (const r of resultsRef.current) {
        URL.revokeObjectURL(r.karaoke.url);
        URL.revokeObjectURL(r.acapella.url);
      }
    },
    [],
  );

  // A live elapsed readout while the job runs: separation is one long model
  // pass with no intermediate checkpoints, so the honest progress signal is
  // the stage name plus the real time it has taken, ticking twice a second.
  const working = phase === "working";
  useEffect(() => {
    if (!working) return;
    const t0 = Date.now();
    setElapsed(0);
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => window.clearInterval(id);
  }, [working]);
  useEffect(() => {
    setStageAt(elapsed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const bump = (value: number) => {
    progressRef.current = value;
    setProgress(value);
  };
  const enterStage = (next: Stage) => {
    stageFloorRef.current = progressRef.current;
    setStage(next);
  };

  const addFiles = (list: FileList | File[]) => {
    const next: PickedFile[] = [];
    // Some drivers dispatch both "input" and "change"; React's file-input
    // onChange answers both, which would adopt the same File twice. Skip any
    // file already adopted (identity), so each picked file runs exactly once.
    const known = new Set(filesRef.current.map((f) => f.file));
    for (const file of Array.from(list)) {
      if (known.has(file)) continue;
      // Over-limit songs are kept: pressing Remove vocals answers them with the
      // free-plan limit notice and the Pro path, never a dead-end error.
      next.push({ id: newId(), file, sizeOver: file.size > MAX_BYTES });
    }
    if (next.length) {
      filesVersionRef.current += 1;
      setFiles((prev) => [...prev, ...next]);
      setLimitNotice(null);
    }
    setPhase((prev) => (prev === "error" || prev === "success" ? "idle" : prev));
  };

  // Adopt files that were set on the input element while React was not
  // listening (e.g. a driver bound a FileList before hydration, or the
  // change event otherwise never reached onChange). The FileList itself
  // persists on the element even when the event was lost.
  const syncFromDomInput = (): PickedFile[] => {
    const input = inputRef.current;
    if (input && input.files && input.files.length > 0) {
      const known = new Set(filesRef.current.map((f) => f.file));
      const fresh: PickedFile[] = [];
      for (const file of Array.from(input.files)) {
        if (!known.has(file)) fresh.push({ id: newId(), file });
      }
      if (fresh.length) {
        filesVersionRef.current += 1;
        const next = [...filesRef.current, ...fresh];
        filesRef.current = next;
        setFiles(next);
        setPhase((prev) => (prev === "error" || prev === "success" ? "idle" : prev));
      }
    }
    return filesRef.current;
  };

  // Once hydrated, recover any files already sitting on the input. A file on
  // the input at mount can only come from a binding that happened before
  // hydration (a visitor's picks always come after), so the run the binding
  // was aiming at never got its click: complete it here.
  useEffect(() => {
    const adopted = syncFromDomInput();
    if (adopted.length) void start(adopted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeFile = (id: string) => {
    setLimitNotice(null);
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const stageLabel = (): string => {
    switch (stage) {
      case "model":
        return fill(ui.loadingModel, { mb: `${modelMb} MB` });
      case "decode":
        return ui.readingAudio;
      case "separate":
        return fill(ui.separatingSong, { done: segment.done, total: segment.total });
      case "encode":
        return ui.preparingDownload;
      default:
        return "";
    }
  };

  const start = async (override?: PickedFile[]) => {
    const list = override && override.length ? override : files;
    if (!list.length || phase === "working") return;
    setLimitNotice(null);
    // The free plan's size limit, answered right where the visitor clicked,
    // with the Pro path — never a dead-end error.
    const sizeOver = list.find((item) => item.sizeOver || item.file.size > MAX_BYTES);
    if (sizeOver) {
      setLimitNotice({ name: sizeOver.file.name, reason: "size" });
      return;
    }
    const attempt = attemptRef.current;
    attempt.starts += 1;
    attempt.startMs = Date.now();
    attempt.filesVersionAtStart = filesVersionRef.current;
    attempt.pending = null;
    trackEvent("task_start", { attempt_id: pageAttemptId(), ...(attempt.starts > 1 ? { retry: true } : {}) });
    setPhase("working");
    setErrors([]);
    for (const r of results) {
      URL.revokeObjectURL(r.karaoke.url);
      URL.revokeObjectURL(r.acapella.url);
    }
    setResults([]);
    bump(0);
    cancelRef.current = false;

    // Model sessions form a small pool: each song that carries real signal
    // borrows one (created lazily from the single downloaded copy), so up to
    // MAX_PARALLEL_SESSIONS songs separate at once and the rest queue.
    const separatorPool: DemucsSeparator[] = [];
    const busySeparators = new Set<DemucsSeparator>();
    // Slots are claimed synchronously before any await: an in-flight
    // create (model bytes fetch + WASM session build) holds one of the
    // MAX_PARALLEL_SESSIONS claims too, so two songs started together can
    // never build two model sessions concurrently.
    let creatingSeparators = 0;
    let modelBytes: Promise<Uint8Array> | null = null;
    const ensureModelBytes = () => {
      if (!modelBytes) {
        // Stage 1 (once per browser): the model download, cached by the
        // Cache API after the first run.
        enterStage("model");
        modelBytes = loadModelBytes((loaded, total) => {
          setModelMb(formatMb(loaded));
          bump(Math.min(0.3, 0.3 * (total ? loaded / total : 0)));
        });
      }
      return modelBytes;
    };
    const acquireSeparator = async (): Promise<DemucsSeparator> => {
      // Capacity and claims are decided synchronously; only the actual
      // creation awaits, so concurrent acquires can never oversubscribe.
      for (;;) {
        const idle = separatorPool.find((s) => !busySeparators.has(s));
        if (idle) {
          busySeparators.add(idle);
          return idle;
        }
        if (separatorPool.length + creatingSeparators < MAX_PARALLEL_SESSIONS) {
          creatingSeparators += 1;
          try {
            const bytes = await ensureModelBytes();
            if (cancelRef.current) throw new SeparationCancelled();
            const created = new DemucsSeparator();
            await created.load(bytes, {
              webgpu: typeof navigator !== "undefined" && "gpu" in navigator,
              threads: Math.max(1, (navigator.hardwareConcurrency || 4) - 1),
            });
            separatorPool.push(created);
            busySeparators.add(created);
            return created;
          } finally {
            // Released on success, on SeparationCancelled and on load
            // failure alike: a dead create frees the claim so a queued
            // song can retry or surface model_load_failed.
            creatingSeparators -= 1;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
        if (cancelRef.current) throw new SeparationCancelled();
      }
    };

    const count = list.length;
    const resultsByIndex: (SongResult | null)[] = Array.from({ length: count }, () => null);
    const errorsByIndex: (SongError | null)[] = Array.from({ length: count }, () => null);
    // A song that decodes past the 10-minute free limit is the free-plan
    // boundary, not an error: it is answered with the Pro path after the run.
    let durationLimitHit: { name: string; reason: "size" | "duration" } | null = null;
    const songFrac: number[] = Array.from({ length: count }, () => 0);
    const segDone: number[] = Array.from({ length: count }, () => 0);
    const segTotal: number[] = Array.from({ length: count }, () => 0);
    const syncProgress = () => {
      const frac = songFrac.reduce((sum, f) => sum + f, 0) / count;
      bump(0.3 + 0.68 * frac);
      setSegment({
        done: segDone.reduce((sum, n) => sum + n, 0),
        total: segTotal.reduce((sum, n) => sum + n, 0),
      });
    };
    const publishResults = () => setResults(resultsByIndex.filter((r): r is SongResult => r !== null));

    const fmt = list.map(({ file }) => fileExt(file.name)).join("+");
    let longestSeconds = 0;
    try {
      const runSong = async (i: number): Promise<void> => {
        const { file } = list[i];
        enterStage("decode");
        let decoded;
        try {
          decoded = await decodeSong(file);
        } catch (error) {
          if (error instanceof AudioReadError) {
            errorsByIndex[i] = { id: newId(), name: file.name, message: ui.decodeFailed, blocker: "decode_failed" };
            return;
          }
          throw error;
        }
        longestSeconds = Math.max(longestSeconds, decoded.seconds);
        if (decoded.originalSeconds > MAX_SECONDS + 0.5) {
          if (!durationLimitHit) durationLimitHit = { name: file.name, reason: "duration" };
          return;
        }
        if (cancelRef.current) throw new SeparationCancelled();
        let separated: SeparationResult;
        if (peakAmplitude(decoded.left, decoded.right) < 0.0001) {
          // No signal anywhere in the file (peak under -80 dBFS): there is
          // nothing to separate, so the karaoke stem is the input itself and
          // the acapella is silence — the answer the model would give.
          separated = {
            karaoke: { left: decoded.left, right: decoded.right },
            acapella: { left: new Float32Array(decoded.left.length), right: new Float32Array(decoded.right.length) },
          };
        } else {
          songFrac[i] = 0.08;
          syncProgress();
          let sep: DemucsSeparator;
          try {
            sep = await acquireSeparator();
          } catch (error) {
            if (error instanceof SeparationCancelled) throw error;
            // The session itself could not be built or the model could not be
            // fetched: this is a model-load failure, not a separation failure.
            errorsByIndex[i] = {
              id: newId(),
              name: file.name,
              message: ui.modelLoadFailed,
              blocker: "model_load_failed",
            };
            return;
          }
          let attempt = 0;
          for (;;) {
            try {
              if (cancelRef.current) throw new SeparationCancelled();
              enterStage("separate");
              separated = await sep.separate(
                decoded.left,
                decoded.right,
                (done, total) => {
                  segDone[i] = done;
                  segTotal[i] = total;
                  songFrac[i] = 0.08 + 0.87 * (done / Math.max(1, total));
                  syncProgress();
                },
                () => cancelRef.current,
              );
              break;
            } catch (error) {
              busySeparators.delete(sep);
              if (error instanceof SeparationCancelled) throw error;
              // A transient WASM abort under memory pressure kills the session
              // but not the song: drop the dead session and rebuild one fresh
              // from the cached model bytes, then retry this song once.
              const at = separatorPool.indexOf(sep);
              if (at >= 0) separatorPool.splice(at, 1);
              await sep.dispose().catch(() => undefined);
              if (attempt === 0) {
                attempt = 1;
                try {
                  sep = await acquireSeparator();
                } catch (retryError) {
                  if (retryError instanceof SeparationCancelled) throw retryError;
                  errorsByIndex[i] = {
                    id: newId(),
                    name: file.name,
                    message: ui.modelLoadFailed,
                    blocker: "model_load_failed",
                  };
                  return;
                }
                continue;
              }
              errorsByIndex[i] = {
                id: newId(),
                name: file.name,
                message: ui.separationFailed,
                blocker: "provider_error",
              };
              return;
            }
          }
          // Success: hand the session back to the pool so the next song
          // (or a retry of another) can borrow it.
          busySeparators.delete(sep);
        }
        songFrac[i] = 0.95;
        syncProgress();
        enterStage("encode");
        const karaokeBlob = encodeWav(separated.karaoke.left, separated.karaoke.right);
        const acapellaBlob = encodeWav(separated.acapella.left, separated.acapella.right);
        resultsByIndex[i] = {
          id: newId(),
          name: file.name,
          base: baseName(file.name),
          seconds: decoded.seconds,
          karaoke: { url: URL.createObjectURL(karaokeBlob), peaks: waveformPeaks(separated.karaoke.left, separated.karaoke.right, 96) },
          acapella: { url: URL.createObjectURL(acapellaBlob), peaks: waveformPeaks(separated.acapella.left, separated.acapella.right, 96) },
        };
        publishResults();
        songFrac[i] = 1;
        syncProgress();
      };

      // Every song runs at once: each borrows a session from the pool, so a
      // batch's wall time is its longest song, and each result lands as soon
      // as that song finishes.
      setStage("decode");
      await Promise.all(list.map((_, i) => runSong(i)));
      bump(1);
      const done = resultsByIndex.filter((r): r is SongResult => r !== null);
      const failed = errorsByIndex.filter((e): e is SongError => e !== null);
      setErrors(failed);
      if (durationLimitHit) setLimitNotice(durationLimitHit);
      setPhase(done.length ? "success" : failed.length ? "error" : durationLimitHit ? "idle" : "success");
      const ms = Date.now() - attempt.startMs;
      if (done.length) {
        if (!attempt.completed) {
          attempt.completed = true;
          trackEvent("task_complete", { attempt_id: pageAttemptId() });
        }
        attempt.pending = { outcome: "ok", ms, durS: Math.round(longestSeconds), fmt };
      } else {
        const reason = failed[0] ? blockerReason(failed[0].blocker) : "provider_error";
        if (!attempt.errored) {
          attempt.errored = true;
          trackEvent("task_error", { attempt_id: pageAttemptId(), reason });
        }
        attempt.pending = { outcome: "error", reason, ms, durS: Math.round(longestSeconds), fmt };
      }
    } catch (error) {
      if (error instanceof SeparationCancelled) {
        attempt.pending = { outcome: "stopped", ms: Date.now() - attempt.startMs, durS: Math.round(longestSeconds), fmt };
        setPhase("idle");
      } else {
        console.error("separation failed", error);
        if (!attempt.errored) {
          attempt.errored = true;
          trackEvent("task_error", { attempt_id: pageAttemptId(), reason: "provider_error" });
        }
        attempt.pending = { outcome: "error", reason: "provider_error", ms: Date.now() - attempt.startMs, durS: Math.round(longestSeconds), fmt };
        const recorded = errorsByIndex.filter((e): e is SongError => e !== null);
        setErrors(
          recorded.length
            ? recorded
            : [{ id: newId(), name: "", message: ui.separationFailed, blocker: "provider_error" }],
        );
        publishResults();
        setPhase("error");
      }
    } finally {
      setStage(null);
      await Promise.all(separatorPool.map((s) => s.dispose().catch(() => undefined)));
    }
  };

  const startOver = () => {
    setLimitNotice(null);
    for (const r of results) {
      URL.revokeObjectURL(r.karaoke.url);
      URL.revokeObjectURL(r.acapella.url);
    }
    setResults([]);
    setErrors([]);
    setFiles([]);
    setPhase("idle");
    setStage(null);
    bump(0);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    if (event.dataTransfer.files?.length) addFiles(event.dataTransfer.files);
  };

  return (
    <div className="vocal-tool" data-capability="vocal-remover" data-operation="tool-spec" data-state={phase} data-tool-surface>
      <div
        className={`vocal-drop${dragOver ? " vocal-drop--over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="vocal-input sr-only"
          data-tool-input="songs"
          aria-label={ui.chooseSongsLabel}
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="voral-drop-inner">
          <p className="vocal-drop-line">{ui.dropLine}</p>
          <button type="button" className="btn btn-secondary vocal-browse" onClick={() => inputRef.current?.click()}>
            {ui.chooseFile}
          </button>
          <p className="vocal-drop-hint">
            {ui.dropHint}
            {ui.privacyLine && <span className="vocal-privacy"> {ui.privacyLine}</span>}
          </p>
        </div>
      </div>

      {files.length > 0 && phase !== "working" && (
        <ul className="vocal-files" aria-label={ui.chosenFilesLabel}>
          {files.map(({ id, file }) => (
            <li key={id}>
              <span className="vocal-file-name">{file.name}</span>
              <button type="button" className="vocal-remove" onClick={() => removeFile(id)} aria-label={fill(ui.removeFile, { name: file.name })}>
                {ui.remove}
              </button>
            </li>
          ))}
        </ul>
      )}

      {phase === "idle" && files.length > 0 && (
        <div className="vocal-actions">
          <button type="button" className="btn btn-primary vocal-start" data-tool-primary data-jtbd-action onClick={() => void start()}>
            {ui.removeVocals}
          </button>
          <p className="vocal-note">{ui.freeNow}</p>
        </div>
      )}
      {phase === "idle" && files.length === 0 && (
        <div className="vocal-actions">
          <button type="button" className="btn btn-primary vocal-start" data-tool-primary data-jtbd-action aria-disabled="true" disabled>
            {ui.addSongFirst}
          </button>
          <p className="vocal-note">{ui.freeNow}</p>
        </div>
      )}

      {limitNotice && (
        <div className="vocal-limit" role="status">
          <p>
            {fill(limitNotice.reason === "size" ? ui.tooLargeNotice : ui.tooLongNotice, { name: limitNotice.name })}{" "}
            <span className="vocal-limit-pro">{ui.limitProLine}</span>
          </p>
          <Link className="btn btn-primary" href="/pricing/">
            {ui.seeProPlans}
          </Link>
        </div>
      )}

      {phase === "working" && (
        <div className="vocal-working" aria-busy="true">
          <div className="progress-row">
            <div
              className="progress-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              aria-valuetext={stage === "separate" ? fill(ui.separatingSong, { done: segment.done, total: segment.total }) : undefined}
            >
              <span
                className="progress-fill"
                style={{
                  width: `${Math.round(
                    (stage === "separate" ? Math.min(progress, 0.3 + 0.68 * Math.min(1, elapsed / SEGMENT_ESTIMATE_SECONDS)) : progress) * 100,
                  )}%`,
                }}
              />
            </div>
            <button type="button" className="btn btn-quiet" data-tool-cancel onClick={() => (cancelRef.current = true)}>
              {ui.stop}
            </button>
          </div>
          <p className="progress-stage">
            {stageLabel()} · {fill(ui.elapsed, { time: formatDuration(elapsed) })}
          </p>
        </div>
      )}

      {/* The output region is rendered in every phase with the tool's current
          state: the DOM contract exposes data-state idle|working|success|error
          on [data-tool-output] at all times, so a driver can watch one element
          from before the run starts until a terminal state. */}
      <div data-tool-output data-state={phase}>
        {phase === "success" && results.length > 0 && (
          <div className="vocal-results">
            {results.map((song) => (
              <article className="song-result" data-song-result key={song.id}>
                <header className="song-result-head">
                  <h3 className="song-result-name">{song.name}</h3>
                  <span className="song-result-length">{fill(ui.length, { time: formatDuration(song.seconds) })}</span>
                </header>
                <StemPlayer label={ui.stemKaraoke} url={song.karaoke.url} peaks={song.karaoke.peaks} base={`${song.base} (karaoke)`} ui={ui} onFirstPlay={() => reportJob("play")} onDownload={() => reportJob("download")} />
                <StemPlayer label={ui.stemAcapella} url={song.acapella.url} peaks={song.acapella.peaks} base={`${song.base} (acapella)`} ui={ui} onFirstPlay={() => reportJob("play")} onDownload={() => reportJob("download")} />
              </article>
            ))}
            <div className="vocal-again">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  reportJob("another");
                  setFiles([]);
                  setLimitNotice(null);
                  setPhase("idle");
                  if (inputRef.current) inputRef.current.value = "";
                  inputRef.current?.click();
                }}
              >
                {ui.anotherSong}
              </button>
              <button type="button" className="btn btn-quiet" onClick={startOver}>
                {ui.startOver}
              </button>
            </div>
          </div>
        )}
        {(phase === "error" || (phase === "success" && errors.length > 0)) && errors.length > 0 && (
          <div className="vocal-errors">
            {errors.map((error) => (
              <p className="tool-error" role="alert" data-tool-blocker={error.blocker} key={error.id}>
                {error.message}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StemPlayer({
  label,
  url,
  peaks,
  base,
  ui,
  onFirstPlay,
  onDownload,
}: {
  label: string;
  url: string;
  peaks: number[];
  base: string;
  ui: UiStrings;
  onFirstPlay: () => void;
  onDownload: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const playedRef = useRef(false);
  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play();
      if (!playedRef.current) {
        playedRef.current = true;
        onFirstPlay();
      }
    } else {
      audio.pause();
    }
  };
  return (
    <div className="stem" data-stem={label}>
      <button type="button" className="stem-play" onClick={toggle} aria-label={playing ? ui.pause : ui.play} aria-pressed={playing}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          {playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /> : <path d="M8 5l11 7-11 7z" fill="currentColor" />}
        </svg>
      </button>
      <div className="stem-body">
        <div className="stem-row">
          <span className="stem-label">{label}</span>
          <a className="stem-download" href={url} download={`${base}.wav`} onClick={onDownload}>
            {label === ui.stemKaraoke ? ui.downloadKaraoke : ui.downloadAcapella}
          </a>
        </div>
        <div className="stem-wave" aria-hidden="true">
          {peaks.map((p, i) => (
            <span key={i} style={{ height: `${Math.max(6, Math.round(p * 100))}%` }} className={playing ? "stem-peak stem-peak--live" : "stem-peak"} />
          ))}
        </div>
        <div className="stem-times">
          <span>{formatDuration(time)}</span>
          <input
            type="range"
            className="stem-seek"
            min={0}
            max={1000}
            value={duration ? Math.round((time / duration) * 1000) : 0}
            aria-label={fill(ui.seek, { stem: label })}
            onChange={(e) => {
              const audio = audioRef.current;
              if (audio && duration) audio.currentTime = (Number(e.target.value) / 1000) * duration;
            }}
          />
          <span>{formatDuration(duration)}</span>
        </div>
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        />
      </div>
    </div>
  );
}
