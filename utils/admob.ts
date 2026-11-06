import {
  AdMob,
  BannerAdOptions,
  BannerAdSize,
  BannerAdPosition,
  AdMobBannerEvents,
} from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';

// Official Google sample adaptive banner ID for testing
const TEST_BANNER_AD_ID = 'ca-app-pub-3940256099942544/6300978111';

export async function initializeAdMob(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await AdMob.initialize({
      testingDevices: ['EMULATOR'],
      initializeForTesting: true,
    });
    console.log('AdMob initialized successfully');
  } catch (error) {
    console.error('AdMob initialization error:', error);
  }
}

export async function showBottomBanner(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const options: BannerAdOptions = {
    adId: TEST_BANNER_AD_ID,
    adSize: BannerAdSize.ADAPTIVE_BANNER,
    position: BannerAdPosition.BOTTOM_CENTER,
    margin: 0,
    isTesting: true,
  };

  try {
    AdMob.addListener(AdMobBannerEvents.Loaded, () => {
      console.log('AdMob adaptive banner loaded');
    });

    AdMob.addListener(AdMobBannerEvents.FailedToLoad, (err) => {
      console.error('AdMob banner load error:', err);
    });

    await AdMob.showBanner(options);
  } catch (error) {
    console.error('Failed to display banner ad:', error);
  }
}

export async function hideBottomBanner(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await AdMob.hideBanner();
  } catch (error) {
    console.error('Failed to hide banner ad:', error);
  }
}