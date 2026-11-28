# ytRKD

Personal Android video app built with Expo, React Native, TypeScript, and Expo Router.

## Run on Android

From PowerShell:

```powershell
Set-Location 'D:\PROJECT_git'
npx expo start --lan
```

Open the QR code with Expo Go while the phone and computer are on the same Wi-Fi.

## Enable YouTube search

1. In Google Cloud Console, create a project, enable **YouTube Data API v3**, and create an API key.
2. Restrict the key to **YouTube Data API v3**. Expo Go includes the key in the app bundle, so do not treat it as a secret or commit it.
3. Copy `.env.example` to `.env.local` in the project root and replace the placeholder:

   ```text
   EXPO_PUBLIC_YOUTUBE_API_KEY=your_key_here
   ```

4. Restart Expo so it loads the new environment variable:

   ```powershell
   npx expo start --lan --clear
   ```

The `.env.local` file is ignored by Git. Public video search does not require Google sign-in.

## Google account and YouTube subscription feed

The Home tab can show recent uploads from channels you subscribe to. The YouTube Data API does
not expose YouTube's personalized recommendation Home feed; this feature uses your subscriptions
and their public uploads instead. ytRKD requests only the `youtube.readonly` permission and does
not change your Google account or YouTube data.

1. In the same Google Cloud project where **YouTube Data API v3** is enabled, configure the OAuth
   consent screen, add `https://www.googleapis.com/auth/youtube.readonly` under **Data Access**,
   and add your account as a test user while the app is in testing.
2. Create an **Android** OAuth client for package `com.ytrk.personal` and register the SHA-1
   fingerprint of the Android debug certificate. In PowerShell, get it with:

   ```powershell
   keytool -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" `
     -alias androiddebugkey -storepass android -keypass android
   ```

3. Create a **Web application** OAuth client in that project. Copy its client ID (not a client
   secret) to `.env.local`:

   ```text
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your_web_client_id.apps.googleusercontent.com
   ```

4. Build and install the Android development version:

   ```powershell
   Set-Location 'D:\PROJECT_git'
   npx expo run:android
   ```

   This installs a development build; keep the Metro server it starts running. For later sessions,
   start Metro for the installed build with:

   ```powershell
   npx expo start --dev-client --lan
   ```

   Google sign-in uses native Android code and does not work in Expo Go. Rebuild the development
   app after changing native configuration or the package ID. Add the release certificate SHA-1
   separately before using a release-signed build. The app uses the Web client ID explicitly and
   does not need a Firebase `google-services.json` file for Android.

## Playback

Select a search result to open YouTube's official embedded player. Playback remains subject to
YouTube's embedding rules; some videos may not permit playback inside the app. The player supplies
the app identity required by YouTube: Expo Go during development and the configured Android
package ID in an installed build.
