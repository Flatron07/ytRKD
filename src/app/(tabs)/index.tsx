import { Image } from 'expo-image';
import Constants, { AppOwnership } from 'expo-constants';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppPalette as colors } from '@/constants/theme';
import {
  connectGoogleForYouTube,
  restoreGoogleSession,
  signOutGoogle,
  type GoogleAccount,
} from '@/services/google-auth';
import { getSubscribedUploadsFeed, type YouTubeVideo } from '@/services/youtube';

const isExpoGo = Constants.appOwnership === AppOwnership.Expo;
const canUseGoogleSignIn = Platform.OS === 'android' && !isExpoGo;
const hasGoogleClientId = Boolean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);

export default function HomeScreen() {
  const router = useRouter();
  const [account, setAccount] = useState<GoogleAccount | null>(null);
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [skippedChannels, setSkippedChannels] = useState(0);
  const [needsYouTubeAccess, setNeedsYouTubeAccess] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      if (!canUseGoogleSignIn || !hasGoogleClientId) {
        return;
      }

      try {
        const session = await restoreGoogleSession();
        if (!isMounted || !session) {
          return;
        }

        setAccount(session.account);
        if (!session.accessToken) {
          setNeedsYouTubeAccess(true);
          return;
        }

        setNeedsYouTubeAccess(false);
        setIsLoadingFeed(true);
        const result = await getSubscribedUploadsFeed(session.accessToken);
        if (isMounted) {
          setVideos(result.videos);
          setSkippedChannels(result.skippedChannels);
        }
      } catch (error) {
        if (isMounted) {
          setFeedError(getErrorMessage(error));
        }
      } finally {
        if (isMounted) {
          setIsLoadingFeed(false);
        }
      }
    }

    void restoreSession();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleConnect() {
    setIsConnecting(true);
    setFeedError(null);
    try {
      const session = await connectGoogleForYouTube();
      if (!session) {
        return;
      }

      setAccount(session.account);
      setNeedsYouTubeAccess(false);
      setIsLoadingFeed(true);
      const result = await getSubscribedUploadsFeed(session.accessToken);
      setVideos(result.videos);
      setSkippedChannels(result.skippedChannels);
    } catch (error) {
      setFeedError(getErrorMessage(error));
    } finally {
      setIsConnecting(false);
      setIsLoadingFeed(false);
    }
  }

  async function handleRefresh() {
    setIsLoadingFeed(true);
    setFeedError(null);
    try {
      const session = await restoreGoogleSession();
      if (!session) {
        setAccount(null);
        setVideos([]);
        setFeedError('Sign in again to refresh your YouTube feed.');
        return;
      }
      if (!session.accessToken) {
        setNeedsYouTubeAccess(true);
        setFeedError('Reconnect your YouTube access to refresh this feed.');
        return;
      }

      setNeedsYouTubeAccess(false);
      const result = await getSubscribedUploadsFeed(session.accessToken);
      setVideos(result.videos);
      setSkippedChannels(result.skippedChannels);
    } catch (error) {
      setFeedError(getErrorMessage(error));
    } finally {
      setIsLoadingFeed(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOutGoogle();
      setAccount(null);
      setVideos([]);
      setSkippedChannels(0);
      setNeedsYouTubeAccess(false);
      setFeedError(null);
    } catch (error) {
      setFeedError(getErrorMessage(error));
    }
  }

  const setupMessage = !canUseGoogleSignIn
    ? isExpoGo
      ? 'Google sign-in needs an Android development build; it cannot run in Expo Go.'
      : 'Google sign-in is available in Android builds only.'
    : !hasGoogleClientId
      ? 'Add your Google Web client ID to .env.local to enable sign-in.'
      : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <Text style={styles.brand}>
            yt<Text style={styles.brandAccent}>RKD</Text>
          </Text>
          <Text style={styles.brandCaption}>PERSONAL VIDEO</Text>
        </View>

        <View style={styles.intro}>
          <Text style={styles.title}>{account ? 'Your feed' : 'Find your next favourite.'}</Text>
          <Text style={styles.subtitle}>
            {account
              ? 'Recent uploads from channels you follow.'
              : 'Search, watch, and keep what you love.'}
          </Text>
        </View>

        {!account || needsYouTubeAccess ? (
          <View style={styles.connectCard}>
            <View style={styles.connectIcon}>
              <SymbolView
                name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
                size={21}
                tintColor={colors.text}
              />
            </View>
            <Text style={styles.connectTitle}>
              {account ? 'Enable your YouTube feed' : 'Connect your Google account'}
            </Text>
            <Text style={styles.connectSubtitle}>
              {account
                ? 'Allow read-only access to load recent uploads from your subscriptions.'
                : 'Read-only access to show recent uploads from your YouTube subscriptions.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={Boolean(setupMessage) || isConnecting}
              onPress={() => void handleConnect()}
              style={({ pressed }) => [
                styles.connectButton,
                (Boolean(setupMessage) || isConnecting) && styles.disabledButton,
                pressed && styles.pressed,
              ]}>
              {isConnecting ? (
                <ActivityIndicator color={colors.text} size="small" />
              ) : (
                <Text style={styles.connectButtonText}>
                  {account ? 'Grant read-only access' : 'Continue with Google'}
                </Text>
              )}
            </Pressable>
            {setupMessage ? <Text style={styles.setupMessage}>{setupMessage}</Text> : null}
            {feedError ? <Text style={styles.feedMessage}>{feedError}</Text> : null}
          </View>
        ) : null}

        {account ? (
          <AccountCard
            account={account}
            disabled={isLoadingFeed}
            onSignOut={() => void handleSignOut()}
          />
        ) : null}

        {account && !needsYouTubeAccess ? (
          <View style={styles.feedSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent uploads</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh YouTube feed"
                disabled={isLoadingFeed}
                onPress={() => void handleRefresh()}
                style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed]}>
                {isLoadingFeed ? (
                  <ActivityIndicator color={colors.muted} size="small" />
                ) : (
                  <SymbolView
                    name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                    size={17}
                    tintColor={colors.muted}
                  />
                )}
              </Pressable>
            </View>
            {feedError ? <Text style={styles.feedMessage}>{feedError}</Text> : null}
            {isLoadingFeed && videos.length === 0 ? (
              <View style={styles.loadingState}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.feedMessage}>Loading your subscriptions…</Text>
              </View>
            ) : null}
            {videos.length === 0 && !isLoadingFeed && !feedError ? (
              <Text style={styles.feedMessage}>
                No recent uploads found. Try refreshing later.
              </Text>
            ) : null}
            {videos.length > 0 ? (
              <>
                {skippedChannels > 0 ? (
                  <Text style={styles.warningMessage}>
                    Some channels could not be loaded.
                  </Text>
                ) : null}
                {videos.map((video) => (
                  <FeedVideo
                    key={video.id}
                    video={video}
                    onPress={() =>
                      router.push({
                        pathname: '/player',
                        params: {
                          videoId: video.id,
                          title: video.title,
                          channelTitle: video.channelTitle,
                        },
                      })
                    }
                  />
                ))}
              </>
            ) : null}
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search YouTube"
          onPress={() => router.navigate('/search')}
          style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}>
          <View style={styles.actionIcon}>
            <SymbolView
              name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
              size={18}
              tintColor={colors.text}
            />
          </View>
          <View style={styles.actionCopy}>
            <Text style={styles.actionTitle}>Search YouTube</Text>
            <Text style={styles.actionSubtitle}>Find a video to watch</Text>
          </View>
          <SymbolView
            name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
            size={16}
            tintColor={colors.muted}
          />
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your library</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/explore')}
            style={({ pressed }) => pressed && styles.pressed}>
            <Text style={styles.viewAll}>View all</Text>
          </Pressable>
        </View>

        <View style={styles.emptyCard}>
          <View style={styles.libraryIcon}>
            <SymbolView
              name={{ ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' }}
              size={19}
              tintColor={colors.muted}
            />
          </View>
          <View style={styles.emptyCopy}>
            <Text style={styles.emptyTitle}>No saved videos yet</Text>
            <Text style={styles.emptySubtitle}>Videos you save will be waiting here.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function AccountCard({
  account,
  disabled,
  onSignOut,
}: {
  account: GoogleAccount;
  disabled: boolean;
  onSignOut: () => void;
}) {
  return (
    <View style={styles.accountCard}>
      {account.photo ? (
        <Image source={{ uri: account.photo }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <Text style={styles.avatarLetter}>
            {(account.name ?? account.email ?? 'G').slice(0, 1).toUpperCase()}
          </Text>
        </View>
      )}
      <View style={styles.accountCopy}>
        <Text numberOfLines={1} style={styles.accountName}>
          {account.name ?? 'Google account'}
        </Text>
        {account.email ? (
          <Text numberOfLines={1} style={styles.accountEmail}>
            {account.email}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onSignOut}
        style={({ pressed }) => [
          styles.signOutButton,
          disabled && styles.disabledButton,
          pressed && styles.pressed,
        ]}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

function FeedVideo({ video, onPress }: { video: YouTubeVideo; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play ${video.title}`}
      onPress={onPress}
      style={({ pressed }) => [styles.videoCard, pressed && styles.pressed]}>
      {video.thumbnailUrl ? (
        <Image contentFit="cover" source={{ uri: video.thumbnailUrl }} style={styles.thumbnail} />
      ) : (
        <View style={[styles.thumbnail, styles.thumbnailFallback]}>
          <SymbolView
            name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
            size={24}
            tintColor={colors.muted}
          />
        </View>
      )}
      <View style={styles.videoCopy}>
        <Text numberOfLines={2} style={styles.videoTitle}>
          {video.title}
        </Text>
        <Text numberOfLines={1} style={styles.videoChannel}>
          {video.channelTitle}
        </Text>
      </View>
    </Pressable>
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandAccent: {
    color: colors.accent,
  },
  brandCaption: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  intro: {
    gap: 7,
    marginTop: 9,
  },
  title: {
    maxWidth: 320,
    color: colors.text,
    fontSize: 31,
    lineHeight: 37,
    fontWeight: '700',
    letterSpacing: -0.9,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  connectCard: {
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    gap: 10,
  },
  connectIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: colors.surfaceRaised,
    marginBottom: 2,
  },
  connectTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  connectSubtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  connectButton: {
    minHeight: 42,
    minWidth: 158,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    marginTop: 2,
    borderRadius: 12,
    backgroundColor: colors.accent,
  },
  disabledButton: {
    opacity: 0.45,
  },
  connectButtonText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  setupMessage: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceRaised,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  accountCopy: {
    flex: 1,
    gap: 3,
  },
  accountName: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  accountEmail: {
    color: colors.muted,
    fontSize: 10,
  },
  signOutButton: {
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  signOutText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  feedSection: {
    gap: 13,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  refreshButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  feedMessage: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  warningMessage: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  loadingState: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  videoCard: {
    gap: 9,
    marginBottom: 4,
  },
  thumbnail: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  thumbnailFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoCopy: {
    gap: 4,
    paddingHorizontal: 2,
  },
  videoTitle: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  videoChannel: {
    color: colors.muted,
    fontSize: 10,
  },
  actionCard: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  actionIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  actionCopy: {
    flex: 1,
    gap: 3,
  },
  actionTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  actionSubtitle: {
    color: colors.muted,
    fontSize: 10,
  },
  pressed: {
    opacity: 0.72,
  },
  viewAll: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 15,
    backgroundColor: colors.surface,
  },
  libraryIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  emptyCopy: {
    flex: 1,
    gap: 4,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  emptySubtitle: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 15,
  },
});
