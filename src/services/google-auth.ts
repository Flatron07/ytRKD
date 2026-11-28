import type { OneTapUser } from 'react-native-nitro-google-signin';

const YOUTUBE_READONLY_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';

export type GoogleAccount = Pick<OneTapUser, 'email' | 'name' | 'photo'>;

export type GoogleSession = {
  account: GoogleAccount;
  accessToken: string | null;
};

export type ConnectedGoogleSession = {
  account: GoogleAccount;
  accessToken: string;
};

let isConfigured = false;

async function getGoogleSignIn() {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) {
    throw new Error(
      'Google sign-in is not configured. Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID to .env.local.'
    );
  }

  const google = await import('react-native-nitro-google-signin');
  if (!isConfigured) {
    google.GoogleOneTapSignIn.configure({
      webClientId,
      offlineAccess: false,
    });
    isConfigured = true;
  }

  return google;
}

export async function restoreGoogleSession(): Promise<GoogleSession | null> {
  const { GoogleOneTapSignIn } = await getGoogleSignIn();
  const current = GoogleOneTapSignIn.getCurrentUser();
  if (!current) {
    return null;
  }

  if (!current.scopes.includes(YOUTUBE_READONLY_SCOPE)) {
    return {
      account: current.user,
      accessToken: null,
    };
  }

  const { accessToken } = await GoogleOneTapSignIn.getTokens();
  return {
    account: current.user,
    accessToken,
  };
}

export async function connectGoogleForYouTube(): Promise<ConnectedGoogleSession | null> {
  const google = await getGoogleSignIn();
  const { GoogleOneTapSignIn } = google;
  await GoogleOneTapSignIn.checkPlayServices();

  let account = GoogleOneTapSignIn.getCurrentUser()?.user;
  if (!account) {
    let response = await GoogleOneTapSignIn.signIn();
    if (google.isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.createAccount();
    }
    if (google.isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.presentExplicitSignIn();
    }
    if (google.isCancelledResponse(response)) {
      return null;
    }
    if (!google.isSuccessResponse(response)) {
      throw new Error('Google sign-in did not return an account.');
    }
    account = response.data.user;
  }

  try {
    const authorization = await GoogleOneTapSignIn.requestScopes([
      YOUTUBE_READONLY_SCOPE,
    ]);
    if (!authorization.accessToken) {
      throw new Error('YouTube read access was not granted.');
    }

    return {
      account,
      accessToken: authorization.accessToken,
    };
  } catch (error) {
    if (
      google.isErrorWithCode(error) &&
      error.code === google.statusCodes.SIGN_IN_CANCELLED
    ) {
      return null;
    }
    throw error;
  }
}

export async function signOutGoogle(): Promise<void> {
  const { GoogleOneTapSignIn } = await getGoogleSignIn();
  await GoogleOneTapSignIn.signOut();
}
