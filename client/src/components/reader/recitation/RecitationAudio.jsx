// The pair of <audio> elements the recitation plays from by turns (services/recitation/versePlayer.js).
// Both report readiness and failure; the player decides which of the two moves the screen.
export default function RecitationAudio({ player, onVerseEnd }) {
  return player.attach.map((attach, i) => (
    <audio
      key={i}
      ref={attach}
      preload="auto"
      onEnded={(e) => { if (player.isActive(e.currentTarget)) onVerseEnd(); }}
      onPause={(e) => player.onPause(e.currentTarget)}
      onWaiting={(e) => player.onWaiting(e.currentTarget)}
      onPlaying={(e) => player.onPlaying(e.currentTarget)}
      onTimeUpdate={(e) => player.onTimeUpdate(e.currentTarget)}
      onLoadedData={(e) => player.markReady(e.currentTarget)}
      onCanPlay={(e) => player.markReady(e.currentTarget)}
      onCanPlayThrough={(e) => player.markReady(e.currentTarget)}
      onError={(e) => player.onError(e.currentTarget)}
    />
  ));
}
