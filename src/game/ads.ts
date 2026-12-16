export type AdPlacement = 'menu_bottom' | 'level_select_footer' | 'between_levels' | 'double_coins';

export interface ExternalAdSdkBridge {
  providerName?: string;
  mountBanner?: (container: HTMLElement, placement: AdPlacement) => void;
  unmountBanner?: (container: HTMLElement) => void;
  showInterstitial?: (placement: AdPlacement, nextLevel: number) => Promise<void>;
  showRewarded?: (placement: AdPlacement) => Promise<boolean>;
}

declare global {
  interface Window {
    __SANDWICH_AD_SDK__?: ExternalAdSdkBridge;
  }
}

export interface AdServiceStatus {
  sdkConnected: boolean;
  providerName: string;
}

class AdIntegrationService {
  private getBridge(): ExternalAdSdkBridge | null {
    if (typeof window === 'undefined') return null;
    return window.__SANDWICH_AD_SDK__ ?? null;
  }

  public getStatus(): AdServiceStatus {
    const bridge = this.getBridge();
    return {
      sdkConnected: Boolean(bridge),
      providerName: bridge?.providerName ?? 'AdMob / Web SDK Ready',
    };
  }

  public mountBanner(container: HTMLElement | null, placement: AdPlacement): void {
    if (!container) return;
    const bridge = this.getBridge();
    if (bridge?.mountBanner) {
      bridge.mountBanner(container, placement);
    }
  }

  public unmountBanner(container: HTMLElement | null): void {
    if (!container) return;
    const bridge = this.getBridge();
    if (bridge?.unmountBanner) {
      bridge.unmountBanner(container);
    }
  }

  /**
   * Interstitial hook called strictly between selected levels (never during active play).
   * Example cadence: every 3rd level progression.
   */
  public async maybeShowInterstitial(nextLevel: number): Promise<void> {
    if (nextLevel <= 1 || (nextLevel - 1) % 3 !== 0) return;
    const bridge = this.getBridge();
    if (bridge?.showInterstitial) {
      try {
        await bridge.showInterstitial('between_levels', nextLevel);
      } catch {
        // Never block level progression if an ad network fails
      }
    }
  }

  /**
   * Optional rewarded ad hook (e.g. double coins on level completion).
   * Returns true ONLY if a connected SDK reports reward completion.
   */
  public async requestRewardedDoubleCoins(): Promise<boolean> {
    const bridge = this.getBridge();
    if (!bridge?.showRewarded) {
      return false;
    }
    try {
      return await bridge.showRewarded('double_coins');
    } catch {
      return false;
    }
  }
}

export const adService = new AdIntegrationService();
