// Voice note recorder stub. No native audio-recording library is linked; the
// UI only talks to this interface, so a real recorder can replace the body
// later. The stub produces a placeholder clip so the flow can be demoed.
export type RecordedVoice = {
  durationS: number;
};

export interface VoiceRecorder {
  readonly available: boolean;
  start(): Promise<void>;
  /** Stops and returns the clip, or null if nothing was recorded. */
  stop(): Promise<RecordedVoice | null>;
  cancel(): void;
}

export const MAX_VOICE_SECONDS = 60;

let startedAt: number | null = null;

export const voiceRecorder: VoiceRecorder = {
  available: true,
  async start() {
    startedAt = Date.now();
  },
  async stop() {
    if (startedAt === null) {
      return null;
    }
    const durationS = Math.min(
      MAX_VOICE_SECONDS,
      Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
    );
    startedAt = null;
    return { durationS };
  },
  cancel() {
    startedAt = null;
  },
};
