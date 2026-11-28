import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppPalette as colors } from '@/constants/theme';
import { searchYouTubeVideos, type YouTubeVideo } from '@/services/youtube';

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function submitSearch() {
    const searchTerm = query.trim();
    if (!searchTerm || isLoading) {
      return;
    }

    Keyboard.dismiss();
    setIsLoading(true);
    setErrorMessage(null);
    setHasSearched(false);

    try {
      const results = await searchYouTubeVideos(searchTerm);
      setVideos(results);
      setHasSearched(true);
    } catch (error) {
      setVideos([]);
      setErrorMessage(
        error instanceof Error ? error.message : 'Something went wrong while searching YouTube.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <FlatList
        data={videos}
        keyExtractor={(video) => video.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Search</Text>
            <Text style={styles.subtitle}>Find something to watch.</Text>

            <View style={styles.searchBar}>
              <SymbolView
                name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                size={20}
                tintColor={colors.muted}
              />
              <TextInput
                accessibilityLabel="Search YouTube videos"
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setQuery}
                onSubmitEditing={() => void submitSearch()}
                placeholder="Search videos"
                placeholderTextColor={colors.muted}
                returnKeyType="search"
                style={styles.input}
                value={query}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search"
                disabled={!query.trim() || isLoading}
                onPress={() => void submitSearch()}
                style={({ pressed }) => [
                  styles.searchButton,
                  (!query.trim() || isLoading) && styles.searchButtonDisabled,
                  pressed && styles.searchButtonPressed,
                ]}>
                {isLoading ? (
                  <ActivityIndicator color={colors.text} size="small" />
                ) : (
                  <SymbolView
                    name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
                    size={18}
                    tintColor={colors.text}
                  />
                )}
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <VideoResult
            video={item}
            onPress={() =>
              router.push({
                pathname: '/player',
                params: {
                  videoId: item.id,
                  title: item.title,
                  channelTitle: item.channelTitle,
                },
              })
            }
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {isLoading ? (
              <>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.emptyTitle}>Searching YouTube…</Text>
              </>
            ) : errorMessage ? (
              <>
                <Text style={styles.errorTitle}>Search needs attention</Text>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </>
            ) : hasSearched ? (
              <>
                <Text style={styles.emptyTitle}>No results</Text>
                <Text style={styles.emptyText}>Try a different search.</Text>
              </>
            ) : (
              <>
                <View style={styles.emptyIcon}>
                  <SymbolView
                    name={{ ios: 'play.rectangle', android: 'smart_display', web: 'smart_display' }}
                    size={21}
                    tintColor={colors.muted}
                  />
                </View>
                <Text style={styles.emptyTitle}>Search YouTube</Text>
                <Text style={styles.emptyText}>
                  Videos and channels will appear here.
                </Text>
              </>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

function VideoResult({ video, onPress }: { video: YouTubeVideo; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Play ${video.title}`}
      onPress={onPress}
      style={({ pressed }) => [styles.resultCard, pressed && styles.resultCardPressed]}>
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
      <View style={styles.resultCopy}>
        <Text numberOfLines={2} style={styles.videoTitle}>
          {video.title}
        </Text>
        <Text numberOfLines={1} style={styles.channelTitle}>
          {video.channelTitle}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
  },
  header: {
    gap: 6,
    marginBottom: 22,
  },
  title: {
    color: colors.text,
    fontSize: 29,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  searchBar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingLeft: 15,
    paddingRight: 6,
    marginTop: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    paddingVertical: 12,
  },
  searchButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: colors.accent,
  },
  searchButtonDisabled: {
    opacity: 0.45,
  },
  searchButtonPressed: {
    opacity: 0.75,
  },
  emptyState: {
    flex: 1,
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.surface,
    marginBottom: 4,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    maxWidth: 260,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  errorTitle: {
    color: colors.error,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorText: {
    maxWidth: 300,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  resultCard: {
    gap: 10,
    marginBottom: 20,
  },
  resultCardPressed: {
    opacity: 0.75,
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
  resultCopy: {
    gap: 5,
    paddingHorizontal: 2,
  },
  videoTitle: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
  },
  channelTitle: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
});
