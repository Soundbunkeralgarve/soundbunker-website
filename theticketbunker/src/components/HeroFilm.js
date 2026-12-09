import React, {useEffect, useState} from 'react';
import {StyleSheet, AppState} from 'react-native';
import {useVideoPlayer, VideoView} from 'expo-video';
import {HERO_CLIPS, SCENE_SECONDS} from '../../lib/home-plan.js';

// The website's hero film behind the app's home headline: the same phone clips, one scene after
// another, silent and looping. The photo underneath stays if a clip cannot load.
export default function HeroFilm({style}) {
  const [at, setAt] = useState(0), [failed, setFailed] = useState(false);
  const player = useVideoPlayer(HERO_CLIPS[0].uri, p => {
    p.muted = true; p.loop = true; p.audioMixingMode = 'mixWithOthers'; p.playbackRate = HERO_CLIPS[0].rate; p.play();
  });
  useEffect(() => {
    const t = setInterval(() => setAt(n => (n + 1) % HERO_CLIPS.length), SCENE_SECONDS * 1000);
    const status = player.addListener('statusChange', ({status}) => { if (status === 'error') setFailed(true); });
    const app = AppState.addEventListener('change', s => { if (s === 'active') player.play(); });
    return () => { clearInterval(t); status.remove(); app.remove(); };
  }, [player]);
  useEffect(() => {
    if (!at) return;
    const clip = HERO_CLIPS[at];
    try { player.replace(clip.uri); player.playbackRate = clip.rate; player.play(); } catch { setFailed(true); }
  }, [at, player]);
  if (failed) return null;
  return <VideoView player={player} style={[StyleSheet.absoluteFill, {opacity: 0.6}, style]} contentFit="cover" nativeControls={false}
    allowsFullscreen={false} allowsPictureInPicture={false} pointerEvents="none" accessible={false}/>;
}
