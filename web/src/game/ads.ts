import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  MaxAdContentRating,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import { setMusicDucked } from './sound';

export type RewardedAdOutcome = 'rewarded' | 'dismissed' | 'unavailable';

// Google's official public Android sample test ad unit IDs.
// Override via VITE_ADMOB_ANDROID_* env vars before publishing to Google Play Store.
const TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

const TEST_MODE = import.meta.env.VITE_ADMOB_TEST_MODE !== 'false';
const BANNER_ID =
  (import.meta.env.VITE_ADMOB_ANDROID_BANNER_ID as string | undefined) || TEST_BANNER_ID;
const INTERSTITIAL_ID =
  (import.meta.env.VITE_ADMOB_ANDROID_INTERSTITIAL_ID as string | undefined) ||
  TEST_INTERSTITIAL_ID;
const REWARDED_ID =
  (import.meta.env.VITE_ADMOB_ANDROID_REWARDED_ID as string | undefined) || TEST_REWARDED_ID;

// Play Store friendly pacing: skip very first round, max 1 interstitial per 2 games & 90s cooldown
const INTERSTITIAL_MIN_GAMES = 2;
const INTERSTITIAL_COOLDOWN_MS = 90_000;

let initialized = false;
let initPromise: Promise<void> | null = null;
let bannerVisible = false;
let interstitialReady = false;
let rewardedReady = false;
let interstitialLoading = false;
let rewardedLoading = false;
let completedRoundsSinceAd = 0;
let lastInterstitialAt = 0;
let privacyOptionsAvailable = false;

/**
 * True only when running inside a native Android/iOS Play Store / app shell.
 * Regular web browsers safely skip native AdMob calls.
 */
export function isNativeAdsActive(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function canShowPrivacyOptions(): boolean {
  return isNativeAdsActive() && privacyOptionsAvailable;
}

async function preloadInterstitial(): Promise<void> {
  if (!initialized || interstitialReady || interstitialLoading) return;
  interstitialLoading = true;
  try {
    await AdMob.prepareInterstitial({
      adId: INTERSTITIAL_ID,
      isTesting: TEST_MODE,
    });
    interstitialReady = true;
  } catch {
    interstitialReady = false;
  } finally {
    interstitialLoading = false;
  }
}

async function preloadRewarded(): Promise<void> {
  if (!initialized || rewardedReady || rewardedLoading) return;
  rewardedLoading = true;
  try {
    await AdMob.prepareRewardVideoAd({
      adId: REWARDED_ID,
      isTesting: TEST_MODE,
    });
    rewardedReady = true;
  } catch {
    rewardedReady = false;
  } finally {
    rewardedLoading = false;
  }
}

/**
 * Initializes Google AdMob SDK, handles GDPR/UMP consent on Play Store installs,
 * shows the adaptive bottom banner, and preloads interstitial & rewarded commercials.
 */
export function initAds(): Promise<void> {
  if (!isNativeAdsActive()) return Promise.resolve();
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await AdMob.initialize({
        initializeForTesting: TEST_MODE,
        maxAdContentRating: MaxAdContentRating.General,
      });

      // Handle Google UMP privacy consent (required for EEA/UK Play Store users)
      try {
        const consentInfo = await AdMob.requestConsentInfo();
        privacyOptionsAvailable = consentInfo.privacyOptionsRequirementStatus === 'REQUIRED';
        if (
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === AdmobConsentStatus.REQUIRED
        ) {
          await AdMob.showConsentForm();
        }
      } catch {
        // Proceed gracefully if consent info fails (e.g. offline first launch)
      }

      initialized = true;

      // Wire lifecycle listeners to duck audio during commercials & reload next ads
      await AdMob.addListener(InterstitialAdPluginEvents.Showed, () => {
        setMusicDucked(true);
      });
      await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        setMusicDucked(false);
        interstitialReady = false;
        void preloadInterstitial();
      });
      await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
        setMusicDucked(false);
        interstitialReady = false;
        void preloadInterstitial();
      });
      await AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
        interstitialReady = false;
      });

      await AdMob.addListener(RewardAdPluginEvents.Showed, () => {
        setMusicDucked(true);
      });
      await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        setMusicDucked(false);
        rewardedReady = false;
        void preloadRewarded();
      });
      await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
        setMusicDucked(false);
        rewardedReady = false;
        void preloadRewarded();
      });
      await AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => {
        rewardedReady = false;
      });

      await showBanner();
      void preloadInterstitial();
      void preloadRewarded();
    } catch {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function showBanner(): Promise<void> {
  if (!isNativeAdsActive() || !initialized || bannerVisible) return;
  try {
    await AdMob.showBanner({
      adId: BANNER_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: TEST_MODE,
    });
    bannerVisible = true;
  } catch {
    bannerVisible = false;
  }
}

export async function hideBanner(): Promise<void> {
  if (!isNativeAdsActive() || !initialized || !bannerVisible) return;
  try {
    await AdMob.hideBanner();
    bannerVisible = false;
  } catch {
    // ignore
  }
}

/**
 * Shows a frequency-capped fullscreen interstitial commercial at natural breaks
 * between completed games (never interrupts active gameplay).
 */
export async function maybeShowInterstitialBetweenGames(): Promise<void> {
  if (!isNativeAdsActive() || !initialized) return;
  completedRoundsSinceAd += 1;
  const now = Date.now();
  const cooledDown = now - lastInterstitialAt >= INTERSTITIAL_COOLDOWN_MS;
  if (completedRoundsSinceAd < INTERSTITIAL_MIN_GAMES || !cooledDown) {
    void preloadInterstitial();
    return;
  }
  if (!interstitialReady) {
    void preloadInterstitial();
    return;
  }

  try {
    completedRoundsSinceAd = 0;
    lastInterstitialAt = now;
    setMusicDucked(true);
    await AdMob.showInterstitial();
  } catch {
    setMusicDucked(false);
    interstitialReady = false;
    void preloadInterstitial();
  }
}

/**
 * Shows a Rewarded Video commercial for reviving after Game Over.
 * Returns 'rewarded' once the user completes the ad, 'dismissed' if closed early,
 * or 'unavailable' on web / offline / unfilled inventory so players are never stuck.
 */
export async function showRewardedAdForRevive(): Promise<RewardedAdOutcome> {
  if (!isNativeAdsActive() || !initialized) return 'unavailable';
  if (!rewardedReady) {
    await preloadRewarded();
  }
  if (!rewardedReady) return 'unavailable';

  let earned = false;
  let rewardListener: { remove: () => Promise<void> } | null = null;

  try {
    rewardListener = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      earned = true;
    });
    setMusicDucked(true);
    const reward = await AdMob.showRewardVideoAd();
    if (reward && typeof reward.amount === 'number' && reward.amount >= 0) {
      earned = true;
    }
    rewardedReady = false;
    void preloadRewarded();
    return earned ? 'rewarded' : 'dismissed';
  } catch {
    rewardedReady = false;
    void preloadRewarded();
    return 'unavailable';
  } finally {
    setMusicDucked(false);
    if (rewardListener) {
      try {
        await rewardListener.remove();
      } catch {
        // ignore
      }
    }
  }
}

export async function syncAdVolume(muted: boolean): Promise<void> {
  if (!isNativeAdsActive() || !initialized) return;
  try {
    await AdMob.setApplicationMuted({ muted });
  } catch {
    // ignore
  }
}

export async function openPrivacyOptionsForm(): Promise<void> {
  if (!isNativeAdsActive() || !initialized) return;
  try {
    await AdMob.showPrivacyOptionsForm();
  } catch {
    // ignore
  }
}
