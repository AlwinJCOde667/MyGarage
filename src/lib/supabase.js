import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Supabase environment variables are missing.')
}

// Temporary OAuth diagnostic — never logs actual token values.
console.log(
  "CALLBACK HAS CODE:",
  new URLSearchParams(window.location.search).has("code")
);

const loggingFetch = async (input, init) => {
  const response = await window.fetch(input, init);

  try {
    const requestUrl =
      typeof input === "string" ? input : input?.url;

    if (
      requestUrl?.includes("/auth/v1/token") &&
      requestUrl.includes("grant_type=pkce")
    ) {
      const body = await response.clone().json();

      console.log("PKCE TOKEN RESPONSE:", {
        keys: Object.keys(body),
        hasProviderToken: Object.hasOwn(body, "provider_token"),
        hasProviderRefreshToken: Object.hasOwn(
          body,
          "provider_refresh_token"
        ),
      });
    }
  } catch (error) {
    console.warn("OAuth diagnostic could not inspect response.");
  }

  return response;
};

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      flowType: "pkce",
    },
    global: {
      fetch: loggingFetch,
    },
  }
);
// Capture Google provider tokens after OAuth.
let googleProviderTokens = {
  checked: false,
  accessToken: null,
  refreshToken: null,
};

export function getGoogleProviderTokenStatus() {
  return {
    checked: googleProviderTokens.checked,
    hasAccessToken: Boolean(googleProviderTokens.accessToken),
    hasRefreshToken: Boolean(googleProviderTokens.refreshToken),
  };
}

export function getGoogleProviderTokens() {
  return { ...googleProviderTokens };
}

supabase.auth.onAuthStateChange((event, session) => {
  console.log("SUPABASE AUTH EVENT:", event, {
    hasSession: Boolean(session),
    hasAccessToken: Boolean(session?.provider_token),
    hasRefreshToken: Boolean(session?.provider_refresh_token),
  });

  if (event === "SIGNED_OUT") {
    googleProviderTokens = {
      checked: false,
      accessToken: null,
      refreshToken: null,
    };
    return;
  }

  if (!session) return;

  googleProviderTokens.checked = true;

  if (session.provider_token) {
    googleProviderTokens.accessToken = session.provider_token;
  }

  if (session.provider_refresh_token) {
    googleProviderTokens.refreshToken = session.provider_refresh_token;
  }
});