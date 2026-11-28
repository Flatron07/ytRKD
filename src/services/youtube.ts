export type YouTubeVideo = {
  id: string;
  title: string;
  description: string;
  channelTitle: string;
  publishedAt: string;
  thumbnailUrl?: string;
};

type YouTubeSearchResponse = {
  items?: Array<{
    id?: {
      videoId?: string;
    };
    snippet?: {
      title?: string;
      description?: string;
      channelTitle?: string;
      publishedAt?: string;
      thumbnails?: {
        high?: { url?: string };
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
  }>;
  error?: {
    message?: string;
  };
};

type YouTubeApiResponse<T> = {
  items?: T[];
  error?: {
    message?: string;
  };
};

type SubscriptionItem = {
  snippet?: {
    resourceId?: {
      channelId?: string;
    };
  };
};

type ChannelItem = {
  id?: string;
  contentDetails?: {
    relatedPlaylists?: {
      uploads?: string;
    };
  };
};

type UploadItem = {
  snippet?: {
    title?: string;
    description?: string;
    channelTitle?: string;
    publishedAt?: string;
    resourceId?: {
      videoId?: string;
    };
    thumbnails?: {
      high?: { url?: string };
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
  contentDetails?: {
    videoId?: string;
    videoPublishedAt?: string;
  };
};

export type YouTubeFeed = {
  videos: YouTubeVideo[];
  skippedChannels: number;
};

const SEARCH_ENDPOINT = 'https://www.googleapis.com/youtube/v3/search';
const API_BASE_URL = 'https://www.googleapis.com/youtube/v3';
const MAX_SUBSCRIPTIONS = 50;
const MAX_FEED_VIDEOS = 30;
const CHANNELS_PER_BATCH = 5;

export async function searchYouTubeVideos(query: string): Promise<YouTubeVideo[]> {
  const apiKey = process.env.EXPO_PUBLIC_YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error(
      'YouTube API key is missing. Add EXPO_PUBLIC_YOUTUBE_API_KEY to .env.local, then restart Expo.'
    );
  }

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '15',
    q: query.trim(),
    key: apiKey,
  });
  const response = await fetch(`${SEARCH_ENDPOINT}?${params.toString()}`);
  const data = (await response.json()) as YouTubeSearchResponse;

  if (!response.ok) {
    throw new Error(data.error?.message ?? `YouTube search failed (HTTP ${response.status}).`);
  }

  return (data.items ?? []).flatMap((item) => {
    const videoId = item.id?.videoId;
    const snippet = item.snippet;
    if (!videoId || !snippet?.title) {
      return [];
    }

    return [{
      id: videoId,
      title: snippet.title,
      description: snippet.description ?? '',
      channelTitle: snippet.channelTitle ?? 'Unknown channel',
      publishedAt: snippet.publishedAt ?? '',
      thumbnailUrl:
        snippet.thumbnails?.high?.url ??
        snippet.thumbnails?.medium?.url ??
        snippet.thumbnails?.default?.url,
    }];
  });
}

export async function getSubscribedUploadsFeed(accessToken: string): Promise<YouTubeFeed> {
  const subscriptions = await fetchAuthorized<SubscriptionItem>(
    'subscriptions',
    new URLSearchParams({
      part: 'snippet',
      mine: 'true',
      order: 'unread',
      maxResults: String(MAX_SUBSCRIPTIONS),
    }),
    accessToken
  );
  const channelIds = [
    ...new Set(
      (subscriptions.items ?? [])
        .map((subscription) => subscription.snippet?.resourceId?.channelId)
        .filter((channelId): channelId is string => Boolean(channelId))
    ),
  ];

  if (channelIds.length === 0) {
    return { videos: [], skippedChannels: 0 };
  }

  const channels = await fetchAuthorized<ChannelItem>(
    'channels',
    new URLSearchParams({
      part: 'contentDetails',
      id: channelIds.join(','),
      maxResults: String(MAX_SUBSCRIPTIONS),
    }),
    accessToken
  );
  const uploadPlaylistIds = (channels.items ?? [])
    .map((channel) => channel.contentDetails?.relatedPlaylists?.uploads)
    .filter((playlistId): playlistId is string => Boolean(playlistId));
  const missingPlaylists = channelIds.length - uploadPlaylistIds.length;
  const videos: YouTubeVideo[] = [];
  let failedChannels = 0;
  let firstError: Error | null = null;

  for (let index = 0; index < uploadPlaylistIds.length; index += CHANNELS_PER_BATCH) {
    const batch = uploadPlaylistIds.slice(index, index + CHANNELS_PER_BATCH);
    const results = await Promise.allSettled(
      batch.map((playlistId) =>
        fetchAuthorized<UploadItem>(
          'playlistItems',
          new URLSearchParams({
            part: 'snippet,contentDetails',
            playlistId,
            maxResults: '5',
          }),
          accessToken
        )
      )
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        failedChannels += 1;
        if (!firstError && result.reason instanceof Error) {
          firstError = result.reason;
        }
        continue;
      }

      for (const item of result.value.items ?? []) {
        const snippet = item.snippet;
        const videoId = item.contentDetails?.videoId ?? snippet?.resourceId?.videoId;
        if (!videoId || !snippet?.title) {
          continue;
        }

        videos.push({
          id: videoId,
          title: snippet.title,
          description: snippet.description ?? '',
          channelTitle: snippet.channelTitle ?? 'Unknown channel',
          publishedAt: item.contentDetails?.videoPublishedAt ?? snippet.publishedAt ?? '',
          thumbnailUrl:
            snippet.thumbnails?.high?.url ??
            snippet.thumbnails?.medium?.url ??
            snippet.thumbnails?.default?.url,
        });
      }
    }
  }

  if (videos.length === 0 && failedChannels > 0) {
    throw firstError ?? new Error('YouTube could not load uploads from your subscriptions.');
  }

  const uniqueVideos = [...new Map(videos.map((video) => [video.id, video])).values()];
  uniqueVideos.sort(
    (first, second) =>
      new Date(second.publishedAt).getTime() - new Date(first.publishedAt).getTime()
  );

  return {
    videos: uniqueVideos.slice(0, MAX_FEED_VIDEOS),
    skippedChannels: failedChannels + missingPlaylists,
  };
}

async function fetchAuthorized<T>(
  resource: string,
  params: URLSearchParams,
  accessToken: string
): Promise<YouTubeApiResponse<T>> {
  const response = await fetch(`${API_BASE_URL}/${resource}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const data = (await response.json()) as YouTubeApiResponse<T>;

  if (!response.ok) {
    throw new Error(
      data.error?.message ?? `YouTube request failed (HTTP ${response.status}).`
    );
  }

  return data;
}
