const defaultApi = 'http://localhost:8080';

export const getApiBaseUrl = () =>
  import.meta.env.VITE_API_BASE_URL?.trim() || defaultApi;

export const getWsBaseUrl = () => {
  const override = import.meta.env.VITE_WS_BASE_URL?.trim();
  if (override) return override;
  const api = getApiBaseUrl();
  if (api.startsWith('https')) {
    return api.replace('https', 'wss') + '/ws';
  }
  if (api.startsWith('http')) {
    return api.replace('http', 'ws') + '/ws';
  }
  return 'ws://localhost:8080/ws';
};

export const getYoutubeApiKey = () =>
  import.meta.env.VITE_YOUTUBE_API_KEY?.trim() || '';
