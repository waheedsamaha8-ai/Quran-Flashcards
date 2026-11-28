export const prefetchAudio = async (urls: string[]) => {
  if (!('caches' in window)) return;
  
  const cache = await caches.open('mushaf-audio-v1');
  
  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        await cache.put(url, response);
      }
    } catch (error) {
      console.error(`Failed to prefetch audio: ${url}`, error);
    }
  }
};
