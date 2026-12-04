/**
 * Radio Streaming Server Configuration
 * 
 * Central configuration for the live radio stream and real-time live voice announcements.
 * 
 * PASTE YOUR CASTER.FM OR LIVE STREAMING SERVER PUBLIC URL HERE:
 * Example Caster.fm stream URLs:
 *   - "https://shaincast.caster.fm:28932/listen.mp3"
 *   - "http://123.45.67.89:8000/stream"
 *   - "https://stream.zeno.fm/f3wvbbqmdg8uv"
 */

// ============================================================================
// LIVE STREAM SERVER URL CONFIGURATION
// ============================================================================
export const LIVE_STREAM_URL = "http://123.45.67.89:8000/stream";

/**
 * Validates if the configured live stream URL is set and well-formed.
 */
export function isLiveStreamUrlConfigured(url: string = LIVE_STREAM_URL): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed === '') return false;
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/');
}
