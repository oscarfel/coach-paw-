import { getYouTubeEmbedId } from "../lib/videos";

export function VideoThumb({ url, style }) {
  if (!url) return null;
  const ytId = getYouTubeEmbedId(url);
  if (ytId) {
    return (
      <img
        src={`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`}
        alt="aperçu de l'exercice"
        style={{ width: "100%", height: "100%", objectFit: "cover", ...style }}
      />
    );
  }
  return <video src={`${url}#t=0.1`} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", ...style }} />;
}

export function VideoPlayer({ url, style }) {
  if (!url) return null;
  const ytId = getYouTubeEmbedId(url);
  if (ytId) {
    return (
      <div style={{ position: "relative", width: "100%", paddingTop: "56.25%", borderRadius: 12, overflow: "hidden", background: "#000", ...style }}>
        <iframe
          title="vidéo d'exécution"
          src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&playsinline=1&rel=0&modestbranding=1`}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none" }}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }
  return <video src={url} controls autoPlay playsInline style={{ width: "100%", borderRadius: 12, background: "#000", ...style }} />;
}
