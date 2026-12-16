import { VoiceProfile } from './types';

export interface SpeakOptions {
  text: string;
  voiceProfile: VoiceProfile;
  muted: boolean;
  onWordProgress: (wordIndex: number) => void;
  onBubbleChange?: (bubbleText: string | null, isSpeaking: boolean) => void;
  onComplete: () => void;
}

export interface SpeakReactionOptions {
  text: string;
  voiceProfile: VoiceProfile;
  muted: boolean;
  priority?: 'high' | 'normal';
  onEnd?: () => void;
}

// Voice & text-to-speech strictly disabled: customer communicates visually via thought clouds only.
export class VoiceManager {
  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore sandbox SpeechSynthesis errors
      }
    }
  }

  public speak(opts: SpeakOptions): void {
    this.stop();
    opts.onBubbleChange?.(null, false);
    opts.onComplete();
  }

  public speakReaction(_opts: SpeakReactionOptions): void {
    // Intentionally silent: no voice or spoken reactions
  }
}
