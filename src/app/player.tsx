import { SymbolView } from 'expo-symbols';
import Constants, { AppOwnership } from 'expo-constants';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { AppPalette as colors } from '@/constants/theme';

export default function PlayerScreen() {
  const router = useRouter();
  const { videoId, title, channelTitle } = useLocalSearchParams<{
    videoId?: string;
    title?: string;
    channelTitle?: string;
  }>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadError, setHasLoadError] = useState(false);

  const appId =
    Constants.appOwnership === AppOwnership.Expo
      ? 'host.exp.exponent'
      : Constants.expoConfig?.android?.package ?? 'com.ytrk.personal';
  const embedOrigin = `https://${appId}`;
  const playerHtml = videoId ? createPlayerHtml(videoId, embedOrigin) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back to search results"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}>
          <SymbolView
            name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
            size={18}
            tintColor={colors.text}
          />
        </Pressable>
        <Text style={styles.headerLabel}>NOW PLAYING</Text>
      </View>

      {playerHtml ? (
        <View style={styles.body}>
          <View style={styles.playerFrame}>
            <WebView
              allowsFullscreenVideo
              domStorageEnabled
              javaScriptEnabled
              mediaPlaybackRequiresUserAction
              onError={() => {
                setIsLoading(false);
                setHasLoadError(true);
              }}
              onLoadEnd={() => setIsLoading(false)}
              originWhitelist={['https://*']}
              source={{ html: playerHtml, baseUrl: `${embedOrigin}/` }}
              style={styles.webView}
            />
            {isLoading ? (
              <View pointerEvents="none" style={styles.loadingOverlay}>
                <ActivityIndicator color={colors.accent} size="large" />
              </View>
            ) : null}
            {hasLoadError ? (
              <View style={styles.errorOverlay}>
                <Text style={styles.errorText}>
                  The YouTube player couldn’t load. Check your connection and try again.
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.details}>
            <Text numberOfLines={3} style={styles.videoTitle}>
              {title || 'YouTube video'}
            </Text>
            {channelTitle ? <Text style={styles.channelTitle}>{channelTitle}</Text> : null}
            <View style={styles.providerRow}>
              <SymbolView
                name={{ ios: 'play.rectangle.fill', android: 'smart_display', web: 'smart_display' }}
                size={15}
                tintColor={colors.accent}
              />
              <Text style={styles.providerText}>Official YouTube player</Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.missingVideo}>
          <Text style={styles.videoTitle}>No video selected</Text>
          <Text style={styles.channelTitle}>Choose a video from Search to start watching.</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function createPlayerHtml(videoId: string, origin: string) {
  const playerUrl =
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` +
    `?playsinline=1&rel=0&origin=${encodeURIComponent(origin)}`;

  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <style>
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; }
      iframe { display: block; width: 100%; height: 100%; border: 0; }
    </style>
  </head>
  <body>
    <iframe
      title="YouTube video player"
      src="${playerUrl}"
      referrerpolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen>
    </iframe>
  </body>
</html>`;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: colors.surface,
  },
  backButtonPressed: {
    opacity: 0.65,
  },
  headerLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  body: {
    flex: 1,
  },
  playerFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    marginTop: 6,
    backgroundColor: '#000000',
    borderRadius: 15,
    overflow: 'hidden',
  },
  webView: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#000000',
  },
  errorText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  details: {
    paddingHorizontal: 20,
    paddingTop: 21,
    gap: 8,
  },
  videoTitle: {
    color: colors.text,
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '600',
  },
  channelTitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 9,
  },
  providerText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '500',
  },
  missingVideo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
});
