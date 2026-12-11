import { useRef, useState } from "react";
import { Bell, Camera, CheckCircle2, Download, FileText, Flame, Target, TrendingUp, User } from "lucide-react";
import { CGUModal, PolitiqueConfidentialiteModal } from "../components/legal";
import { Card, Field, SectionHead } from "../components/ui";
import { inputStyle } from "../lib/styles";
import { C, FONT_DISPLAY } from "../lib/theme";

export function Profil({ user, setUser, fireToast, onSave, documentsRecus, notificationsRecues, onMarquerNotifLue, onChangePhoto, onEnableNotifs, onTestNotifs }) {
  const set = (k) => (e) => setUser({ ...user, [k]: e.target.value });
  const photoFileRef = useRef(null);
  const [showPolitique, setShowPolitique] = useState(false);
  const [showCGU, setShowCGU] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() =>
    (typeof window !== "undefined" && "Notification" in window) ? Notification.permission : "unsupported"
  );

  const handleEnableNotifs = async () => {
    await onEnableNotifs();
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card style={{ border: "1.5px solid rgba(140,190,255,0.9)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14), 0 0 22px rgba(120,170,255,0.55), 0 0 6px rgba(160,205,255,0.7), 0 10px 28px rgba(0,0,0,0.45)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, textAlign: "left" }}>
          <button
            onClick={() => photoFileRef.current && photoFileRef.current.click()}
            style={{
              width: 78, height: 78, borderRadius: "50%",
              background: user.photoUrl ? `url(${user.photoUrl}) center/cover` : "linear-gradient(135deg, #4C7DF0, #2B3F8F)",
              border: "2px solid #8CBEFF", boxShadow: "0 0 18px rgba(140,190,255,0.7)", display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0, position: "relative",
            }}
          >
            {!user.photoUrl && <User size={32} color="#fff" />}
            <span style={{ position: "absolute", right: -2, bottom: -2, width: 26, height: 26, borderRadius: "50%", background: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "2px solid #080B1A", display: "flex", alignItems: "center", justifyContent: "center" }}><Camera size={13} color="#fff" /></span>
          </button>
          <input ref={photoFileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files[0]; if (f && onChangePhoto) onChangePhoto(f); }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 22, color: C.text }}>{user.prenom} {user.nom}</div>
            <div style={{ fontSize: 13, color: C.textMuted, marginTop: 2 }}>{user.age} ans · {user.taille} cm</div>
            {user.objectifPrincipal && <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 12, fontWeight: 700, color: "#8CBEFF", background: "rgba(140,190,255,0.12)", border: "1px solid rgba(140,190,255,0.4)", borderRadius: 999, padding: "3px 10px" }}><Target size={12} /> {user.objectifPrincipal}</div>}
          </div>
        </div>
      </Card>

      {(() => {
        const num = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isNaN(n) ? null : n; };
        const pa = num(user.poidsActuel), po = num(user.poidsObjectif), t = num(user.taille);
        const imc = pa && t ? pa / Math.pow(t / 100, 2) : null;
        const ecart = pa != null && po != null ? pa - po : null;
        const tile = (label, val, unit, col, Icon) => (
          <div style={{ borderRadius: 18, padding: "12px 10px", textAlign: "center", background: "rgba(255,255,255,0.05)", border: `1.5px solid ${col}`, boxShadow: `0 0 16px ${col}66, inset 0 1px 0 rgba(255,255,255,0.1)` }}>
            <Icon size={15} color={col} />
            <div style={{ fontSize: 22, fontWeight: 800, color: C.text, marginTop: 4, lineHeight: 1.1 }}>{val}<span style={{ fontSize: 12, color: C.textMuted, fontWeight: 700 }}>{unit}</span></div>
            <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 3, fontWeight: 600 }}>{label}</div>
          </div>
        );
        return (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            {tile("Poids actuel", pa != null ? pa.toString().replace(".", ",") : "–", " kg", "rgba(255,170,50,0.9)", TrendingUp)}
            {tile("Objectif", po != null ? po.toString().replace(".", ",") : "–", " kg", "rgba(140,190,255,0.9)", Target)}
            {tile(ecart != null && ecart < 0 ? "À prendre" : "À perdre", ecart != null ? Math.abs(ecart).toFixed(1).replace(".", ",") : "–", " kg", "#3AD6A0", Flame)}
          </div>
        );
      })()}

      {notificationsRecues && notificationsRecues.length > 0 && (
        <Card>
          <SectionHead icon={Bell} title={<>Notifications</>} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {notificationsRecues.slice(0, 3).map((n) => (
              <div
                key={n.id}
                onClick={() => !n.lu && onMarquerNotifLue(n.id)}
                style={{ background: n.lu ? C.surface : C.blueSoft, border: `1px solid ${n.lu ? C.cardBorderLight : C.blueBorder}`, borderRadius: 10, padding: 10, cursor: n.lu ? "default" : "pointer" }}
              >
                <div style={{ fontSize: 13, color: C.text, fontWeight: 700 }}>{n.titre}</div>
                <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>{n.message}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {documentsRecus && documentsRecus.length > 0 && (
        <Card>
          <SectionHead icon={FileText} title={<>Documents de ton coach</>} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {documentsRecus.map((d) => (
              <a key={d.id} href={d.url} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: 10, textDecoration: "none" }}>
                <FileText size={16} color={C.blue} />
                <span style={{ flex: 1, fontSize: 13, color: C.text, fontWeight: 600 }}>{d.nom}</span>
                <Download size={15} color={C.textMuted} />
              </a>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <SectionHead icon={User} title={<>Informations personnelles</>} />
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Prénom"><input style={inputStyle} value={user.prenom} onChange={set("prenom")} /></Field>
            <Field label="Nom"><input style={inputStyle} value={user.nom} onChange={set("nom")} /></Field>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <Field label="Âge"><input type="number" style={inputStyle} value={user.age} onChange={set("age")} /></Field>
            <Field label="Poids (kg)"><input type="number" style={inputStyle} value={user.poidsActuel} onChange={set("poidsActuel")} /></Field>
            <Field label="Taille (cm)"><input type="number" style={inputStyle} value={user.taille} onChange={set("taille")} /></Field>
          </div>
        </div>
      </Card>

      <Card>
        <SectionHead icon={Target} title={<>Objectifs</>} />
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Objectif principal">
            <select style={inputStyle} value={user.objectifPrincipal} onChange={set("objectifPrincipal")}>
              {["Perte de graisse", "Prise de masse", "Recomposition corporelle", "Performance / force", "Remise en forme"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Objectif secondaire">
            <select style={inputStyle} value={user.objectifSecondaire} onChange={set("objectifSecondaire")}>
              {["Gain de force", "Amélioration cardio", "Souplesse / mobilité", "Santé générale", "Préparation compétition"].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Poids objectif (kg)">
            <input type="number" style={inputStyle} value={user.poidsObjectif} onChange={set("poidsObjectif")} />
          </Field>
        </div>
      </Card>

      {onEnableNotifs && (
        <Card>
          <SectionHead icon={Bell} title="Notifications push" />
          {notifPermission === "granted" ? (
            <div style={{ fontSize: 13, color: C.green, display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
              <CheckCircle2 size={15} /> Notifications activées
            </div>
          ) : null}
          {notifPermission === "granted" && onTestNotifs ? (
            <button onClick={onTestNotifs} style={{ marginTop: 10, width: "100%", background: "rgba(255,255,255,0.05)", border: `1px solid ${C.border}`, color: C.text, borderRadius: 12, padding: "10px", fontWeight: 700, fontSize: 13 }}>
              Envoyer une notification test
            </button>
          ) : notifPermission === "granted" ? null : notifPermission === "denied" ? (
            <>
              <div style={{ fontSize: 12.5, color: C.red, marginBottom: 10, fontWeight: 600 }}>
                Tu as refusé les notifications. Pour les réactiver, c'est à faire manuellement dans les réglages :
              </div>
              <div style={{ fontSize: 11.5, color: C.textMuted, background: C.surface, borderRadius: 10, padding: 12, lineHeight: 1.6 }}>
                <strong style={{ color: C.text }}>Sur iPhone :</strong> Réglages → Safari (ou l'app installée) → Notifications<br />
                <strong style={{ color: C.text }}>Sur Android/Chrome :</strong> appuie sur le 🔒 à côté de l'adresse → Autorisations → Notifications<br />
                <strong style={{ color: C.text }}>Sur ordinateur :</strong> clique l'icône à gauche de l'adresse du site → Notifications → Autoriser
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 12 }}>
                Reçois une alerte sur ton téléphone quand ton coach t'envoie un message, même app fermée.
              </div>
              <button
                onClick={handleEnableNotifs}
                style={{ width: "100%", background: "rgba(59,111,224,0.15)", border: "1px solid rgba(110,150,255,0.6)", color: "#B9D0FF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14, boxShadow: "0 0 16px rgba(76,125,240,0.35)" }}
              >
                Activer les notifications
              </button>
            </>
          )}
        </Card>
      )}

      <button onClick={onSave} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14 }}>
        Enregistrer les modifications
      </button>

      <div style={{ display: "flex", gap: 16 }}>
        <button
          onClick={() => setShowPolitique(true)}
          style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12.5, textDecoration: "underline", padding: "6px 0" }}
        >
          Politique de confidentialité
        </button>
        <button
          onClick={() => setShowCGU(true)}
          style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12.5, textDecoration: "underline", padding: "6px 0" }}
        >
          CGU
        </button>
      </div>

      {showPolitique && <PolitiqueConfidentialiteModal onClose={() => setShowPolitique(false)} />}
      {showCGU && <CGUModal onClose={() => setShowCGU(false)} />}
    </div>
  );
}
