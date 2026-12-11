import { Camera, ClipboardList } from "lucide-react";
import { useRef, useState } from "react";
import { C } from "../lib/theme";
import { Card, SectionHead } from "./ui";

export function PhotoProfilObligatoireModal({ onUpload }) {
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    await onUpload(file);
    setUploading(false);
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 200,
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: 20, background: "rgba(5,6,9,0.6)",
      }}
    >
      <Card style={{ width: "100%", maxWidth: 380, textAlign: "center" }}>
        <SectionHead icon={Camera} title={<>Ta photo de profil</>} />
        <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 20 }}>
          Ajoute une photo de ton visage pour que ton coach puisse te reconnaître facilement.
        </div>
        <button
          onClick={() => fileRef.current && fileRef.current.click()}
          disabled={uploading}
          style={{
            width: 140, height: 140, borderRadius: "50%", margin: "0 auto 20px",
            background: preview ? `url(${preview}) center/cover` : C.surface,
            border: `2px dashed ${preview ? C.blue : C.cardBorderLight}`,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          {!preview && <Camera size={30} color={C.textDim} />}
        </button>
        <input
          ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
          onChange={(e) => handleFile(e.target.files[0])}
        />
        <button
          onClick={() => fileRef.current && fileRef.current.click()}
          disabled={uploading}
          style={{
            width: "100%", background: C.blue, border: "none",
            color: "#06171F", borderRadius: 14, padding: "13px", fontWeight: 800,
            fontSize: 14, opacity: uploading ? 0.6 : 1,
          }}
        >
          {uploading ? "Envoi..." : preview ? "Changer la photo" : "Choisir une photo"}
        </button>
      </Card>
    </div>
  );
}

export function DailyCheckinModal({ onSubmit }) {
  const [rep, setRep] = useState({ fatigue: null, sommeil: null, energie: null });
  const [submitting, setSubmitting] = useState(false);
  const questions = [
    { key: "fatigue", label: "Comment est ta fatigue ?", low: "Épuisé", high: "En forme", emojis: ["😴", "😪", "🙂", "💪", "🔥"], color: "#FF9628" },
    { key: "sommeil", label: "Comment as-tu dormi ?", low: "Très mal", high: "Très bien", emojis: ["😵", "😕", "🙂", "😌", "😍"], color: "#8CBEFF" },
    { key: "energie", label: "Ton niveau d'énergie ?", low: "À plat", high: "Au top", emojis: ["🪫", "😐", "🙂", "⚡", "🚀"], color: "#3AD6A0" },
  ];
  const nbRep = questions.filter((q) => rep[q.key] != null).length;
  const complet = nbRep === questions.length;

  const submit = async () => {
    if (!complet) return;
    setSubmitting(true);
    await onSubmit({ fatigue: rep.fatigue, sommeil: rep.sommeil, energie: rep.energie });
    setSubmitting(false);
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "rgba(5,6,12,0.72)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}>
      <Card style={{ width: "100%", maxWidth: 400, padding: 20, textAlign: "left", border: "1.5px solid rgba(140,190,255,0.9)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14), 0 0 28px rgba(120,170,255,0.55), 0 14px 36px rgba(0,0,0,0.5)" }}>
        <SectionHead icon={ClipboardList} title="Check-in du jour" count={`${nbRep}/3`} color="#8CBEFF" />
        <div style={{ fontSize: 13, color: C.textMuted, marginTop: -6, marginBottom: 16 }}>Touche une réponse pour chaque question.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {questions.map((q) => (
            <div key={q.key}>
              <div style={{ fontSize: 14.5, color: C.text, fontWeight: 700, marginBottom: 8 }}>{q.label}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
                {q.emojis.map((em, idx) => {
                  const v = idx + 1;
                  const sel = rep[q.key] === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setRep({ ...rep, [q.key]: v })}
                      style={{
                        aspectRatio: "1 / 1", borderRadius: 14, fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center",
                        background: sel ? `${q.color}26` : "rgba(255,255,255,0.05)",
                        border: sel ? `1.5px solid ${q.color}` : "1px solid rgba(255,255,255,0.1)",
                        boxShadow: sel ? `0 0 14px ${q.color}88` : "none",
                        transform: sel ? "scale(1.06)" : "none", transition: "all .15s",
                        opacity: rep[q.key] != null && !sel ? 0.55 : 1,
                      }}
                    >{em}</button>
                  );
                })}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: C.textDim, marginTop: 5, padding: "0 2px" }}>
                <span>{q.low}</span><span>{q.high}</span>
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={submit}
          disabled={submitting || !complet}
          style={{
            width: "100%", marginTop: 20, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)",
            border: "none", color: "#FFFFFF", borderRadius: 14, padding: "14px", fontWeight: 800, fontSize: 15,
            boxShadow: complet ? "0 6px 22px rgba(59,111,224,0.55)" : "none",
            opacity: submitting ? 0.6 : complet ? 1 : 0.4,
          }}
        >
          {submitting ? "Enregistrement..." : complet ? "Valider" : `Réponds aux ${questions.length - nbRep} question${questions.length - nbRep > 1 ? "s" : ""}`}
        </button>
      </Card>
    </div>
  );
}
