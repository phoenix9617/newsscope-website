import {
  AdMob,
  NativeAdFeed,
  NativeAdTemplate,
} from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';

export const NATIVE_AD_ID = 'ca-app-pub-1976676482756822/5111160091';
export const NATIVE_FEED_ID = 'newsscope-home-feed';

let activeFeed: NativeAdFeed | null = null;

export async function initializeAdMob(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await AdMob.initialize({
      initializeForTesting: false,
    });
    console.log('[NewsScope] AdMob initialized successfully');
  } catch (error) {
    console.error('[NewsScope] AdMob initialization error:', error);
  }
}

export async function startNativeFeed(): Promise<NativeAdFeed | null> {
  if (!Capacitor.isNativePlatform()) return null;

  try {
    if (activeFeed) {
      await activeFeed.destroy();
      activeFeed = null;
    }

    activeFeed = await NativeAdFeed.create({
      feedId: NATIVE_FEED_ID,
      adId: NATIVE_AD_ID,
      template: NativeAdTemplate.Medium,
      androidScrollSnapshot: true,
      isTesting: false,
    });

    console.log('[NewsScope] NativeAdFeed created');
    return activeFeed;
  } catch (error) {
    console.error('[NewsScope] Failed to create NativeAdFeed:', error);
    return null;
  }
}

export async function pauseNativeFeed(): Promise<void> {
  if (!activeFeed) return;
  try {
    await activeFeed.pause();
  } catch (error) {
    console.warn('[NewsScope] pauseNativeFeed warning:', error);
  }
}

export async function resumeNativeFeed(): Promise<void> {
  if (!activeFeed) return;
  try {
    await activeFeed.resume();
  } catch (error) {
    console.warn('[NewsScope] resumeNativeFeed warning:', error);
  }
}

export async function destroyNativeFeed(): Promise<void> {
  if (!activeFeed) return;
  try {
    await activeFeed.destroy();
    activeFeed = null;
  } catch (error) {
    console.warn('[NewsScope] destroyNativeFeed warning:', error);
  }
}