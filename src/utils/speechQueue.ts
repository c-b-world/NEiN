import type { AppLanguage } from './i18n';
import { selectBestSpeechVoice } from './eewSpeech';

export type SpeechCategory =
  | 'eew'
  | 'tsunami'
  | 'weather_special'
  | 'quake'
  | 'weather_warning'
  | 'volcano'
  | 'other'
  | 'manual'
  | 'test';

export const SPEECH_PRIORITY: Record<SpeechCategory, number> = {
  eew: 100,
  tsunami: 95,
  weather_special: 90,
  quake: 65,
  weather_warning: 60,
  volcano: 60,
  other: 40,
  manual: 30,
  test: 25,
};

export interface SpeechQueueTask {
  id: string;
  category: SpeechCategory;
  priority: number;
  text: string;
  lang: AppLanguage;
  rate: number;
  pitch: number;
  volume: number;
  voiceURI: string;
  repeatCount: 1 | 2 | 3;
  isTest: boolean;
  createdAt: number;
}

export interface SubtitleState {
  active: boolean;
  speaking: boolean;
  taskId: string | null;
  category: SpeechCategory | null;
  text: string;
  repeatIndex: number;
  repeatTotal: number;
  isTest: boolean;
  error: string | null;
  timestampIso: string | null;
}

export const IDLE_SUBTITLE_STATE: SubtitleState = {
  active: false,
  speaking: false,
  taskId: null,
  category: null,
  text: '',
  repeatIndex: 0,
  repeatTotal: 0,
  isTest: false,
  error: null,
  timestampIso: null,
};

/**
 * Pure priority check: returns true if incoming task should immediately preempt currently speaking task.
 * Emergency messages (EEW / Tsunami / Special Warning) ALWAYS preempt lower-priority readout,
 * and real emergencies ALWAYS preempt test readout.
 */
export function shouldPreemptCurrent(
  current: SpeechQueueTask | null,
  incoming: SpeechQueueTask,
): boolean {
  if (!current) return false;
  if (current.isTest && !incoming.isTest) return true;
  if (incoming.priority > current.priority) return true;
  // Equal top-priority EEW/Tsunami updates preempt older bulletins so latest report is heard immediately
  if (incoming.priority >= 90 && incoming.priority === current.priority) return true;
  return false;
}

/**
 * Pure priority-ordered insertion into queue (deduplicates identical task IDs, keeps highest priority first).
 */
export function enqueueSpeechTask(
  queue: SpeechQueueTask[],
  incoming: SpeechQueueTask,
  maxQueueLength = 8,
): SpeechQueueTask[] {
  const filtered = queue.filter((t) => t.id !== incoming.id);
  const next = [...filtered, incoming].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.createdAt - b.createdAt;
  });
  return next.slice(0, maxQueueLength);
}

const BCP47_MAP: Record<AppLanguage, string> = {
  ja: 'ja-JP',
  en: 'en-US',
  zh: 'zh-CN',
  ko: 'ko-KR',
};

/**
 * Runtime Disaster Speech Queue Controller with subtitle emission, repeat support,
 * emergency preemption, and graceful fallback when Web Speech API is unavailable or fails.
 */
export class DisasterSpeechQueueController {
  private queue: SpeechQueueTask[] = [];
  private currentTask: SpeechQueueTask | null = null;
  private currentRepeatIndex = 0;
  private lastSpokenTask: SpeechQueueTask | null = null;
  private subtitleListeners = new Set<(state: SubtitleState) => void>();
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private subtitleState: SubtitleState = { ...IDLE_SUBTITLE_STATE };
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  public subscribeSubtitle(listener: (state: SubtitleState) => void): () => void {
    this.subtitleListeners.add(listener);
    listener(this.subtitleState);
    return () => {
      this.subtitleListeners.delete(listener);
    };
  }

  public subscribeSpeaking(listener: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(listener);
    listener(this.subtitleState.speaking);
    return () => {
      this.speakingListeners.delete(listener);
    };
  }

  private emitSubtitle(next: SubtitleState): void {
    const prevSpeaking = this.subtitleState.speaking;
    this.subtitleState = next;
    for (const fn of this.subtitleListeners) {
      try {
        fn(next);
      } catch {
        // Ignore subscriber error
      }
    }
    if (prevSpeaking !== next.speaking) {
      for (const fn of this.speakingListeners) {
        try {
          fn(next.speaking);
        } catch {
          // Ignore subscriber error
        }
      }
    }
  }

  private clearFallbackTimer(): void {
    if (this.fallbackTimer !== null) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }

  public enqueue(
    input: Omit<SpeechQueueTask, 'priority' | 'createdAt'> & { priority?: number },
  ): void {
    const task: SpeechQueueTask = {
      ...input,
      priority: input.priority ?? SPEECH_PRIORITY[input.category],
      createdAt: Date.now(),
    };

    if (shouldPreemptCurrent(this.currentTask, task)) {
      this.cancelCurrentOnly();
      this.queue = enqueueSpeechTask(this.queue, task);
      this.pumpNext();
      return;
    }

    this.queue = enqueueSpeechTask(this.queue, task);
    if (!this.currentTask) {
      this.pumpNext();
    }
  }

  public replayLast(): boolean {
    if (!this.lastSpokenTask) return false;
    this.enqueue({
      ...this.lastSpokenTask,
      id: `${this.lastSpokenTask.id}-replay-${Date.now()}`,
      category: this.lastSpokenTask.isTest ? 'test' : 'manual',
      priority: SPEECH_PRIORITY.manual,
    });
    return true;
  }

  public dismissSubtitle(): void {
    this.stopAll();
    this.emitSubtitle({ ...IDLE_SUBTITLE_STATE });
  }

  public stopAll(): void {
    this.queue = [];
    this.cancelCurrentOnly();
    this.emitSubtitle({
      ...this.subtitleState,
      speaking: false,
    });
  }

  private cancelCurrentOnly(): void {
    this.clearFallbackTimer();
    this.currentTask = null;
    this.currentRepeatIndex = 0;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
  }

  private pumpNext(): void {
    if (this.currentTask) return;
    const nextTask = this.queue.shift();
    if (!nextTask) {
      this.emitSubtitle({
        ...this.subtitleState,
        speaking: false,
      });
      return;
    }

    this.currentTask = nextTask;
    this.lastSpokenTask = nextTask;
    this.currentRepeatIndex = 1;
    this.speakCurrentIteration();
  }

  private speakCurrentIteration(): void {
    const task = this.currentTask;
    if (!task) return;

    const nowIso = new Date().toISOString();
    const canSpeak =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance !== 'undefined';

    if (!canSpeak) {
      // Graceful fallback: still display accurate subtitle without crashing
      this.emitSubtitle({
        active: true,
        speaking: false,
        taskId: task.id,
        category: task.category,
        text: task.text,
        repeatIndex: this.currentRepeatIndex,
        repeatTotal: task.repeatCount,
        isTest: task.isTest,
        error: 'SpeechSynthesis unavailable in this browser; displaying subtitle only.',
        timestampIso: nowIso,
      });
      this.clearFallbackTimer();
      this.fallbackTimer = setTimeout(() => {
        this.currentTask = null;
        this.pumpNext();
      }, 3500);
      return;
    }

    this.emitSubtitle({
      active: true,
      speaking: true,
      taskId: task.id,
      category: task.category,
      text: task.text,
      repeatIndex: this.currentRepeatIndex,
      repeatTotal: task.repeatCount,
      isTest: task.isTest,
      error: null,
      timestampIso: nowIso,
    });

    try {
      const synth = window.speechSynthesis;
      const utter = new SpeechSynthesisUtterance(task.text);
      utter.lang = BCP47_MAP[task.lang] ?? 'ja-JP';
      utter.rate = Math.max(0.5, Math.min(2.0, task.rate));
      utter.pitch = Math.max(0.5, Math.min(1.5, task.pitch));
      utter.volume = Math.max(0, Math.min(1, task.volume));

      const voices = synth.getVoices?.() ?? [];
      if (voices.length > 0) {
        const picked = selectBestSpeechVoice(voices, task.lang, task.voiceURI);
        if (picked) {
          utter.voice = picked;
          utter.lang = picked.lang;
        }
      }

      const handleIterationDone = (hadError: boolean) => {
        if (this.currentTask?.id !== task.id) return;
        this.clearFallbackTimer();

        if (!hadError && this.currentRepeatIndex < task.repeatCount) {
          this.currentRepeatIndex += 1;
          this.fallbackTimer = setTimeout(() => {
            if (this.currentTask?.id === task.id) {
              this.speakCurrentIteration();
            }
          }, 420);
          return;
        }

        if (hadError) {
          this.emitSubtitle({
            ...this.subtitleState,
            speaking: false,
            error: 'Voice playback interrupted or unavailable; text remains visible.',
          });
        }
        this.currentTask = null;
        this.pumpNext();
      };

      utter.onend = () => handleIterationDone(false);
      utter.onerror = (ev) => {
        const isCancel = ev.error === 'canceled' || ev.error === 'interrupted';
        handleIterationDone(!isCancel);
      };

      // Safety watchdog in case a headless browser stalls speechSynthesis onend
      this.clearFallbackTimer();
      this.fallbackTimer = setTimeout(() => {
        if (this.currentTask?.id === task.id) {
          this.currentTask = null;
          this.emitSubtitle({
            ...this.subtitleState,
            speaking: false,
          });
          this.pumpNext();
        }
      }, Math.max(8000, Math.min(28000, task.text.length * 260)));

      synth.speak(utter);
    } catch {
      this.emitSubtitle({
        ...this.subtitleState,
        speaking: false,
        error: 'Speech playback failed; subtitle kept visible.',
      });
      this.currentTask = null;
      this.pumpNext();
    }
  }
}

export const disasterSpeechQueue = new DisasterSpeechQueueController();
