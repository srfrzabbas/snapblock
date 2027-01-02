/**
 * Capacitor configuration for packaging SnapBlock for the Google Play Store.
 *
 * After running `npm run build`, sync to your Android Studio project with:
 *   npx cap add android
 *   npx cap sync android
 *
 * Remember to add your AdMob App ID inside `android/app/src/main/AndroidManifest.xml`:
 *   <meta-data
 *     android:name="com.google.android.gms.ads.APPLICATION_ID"
 *     android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY" />
 */
const config = {
  appId: 'com.snapblock.puzzle',
  appName: 'SnapBlock',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
    AdMob: {
      initializeForTesting: true,
    },
  },
};

export default config;
