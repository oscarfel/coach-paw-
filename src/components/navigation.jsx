import { Apple, Bell, ChevronDown, ClipboardList, Dumbbell, FileText, Footprints, LayoutDashboard, LogOut, Menu, Pill, ShoppingCart, User, Video as VideoIcon, Wrench, X, Zap } from "lucide-react";
import { useState } from "react";
import { NAV_ITEMS } from "../lib/navigation";
import { C, FONT_DISPLAY } from "../lib/theme";

export const BottomNav = ({ active, setActive }) => {
  const activeIndex = NAV_ITEMS.findIndex((item) => item.key === active);
  const itemWidth = 100 / NAV_ITEMS.length;
  return (
    <div
      style={{
        position: "fixed",
        bottom: 14,
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 28px)",
        maxWidth: 440,
        background: "linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.05))",
        backdropFilter: "blur(26px) saturate(1.8)",
        WebkitBackdropFilter: "blur(26px) saturate(1.8)",
        border: "1px solid rgba(255,255,255,0.2)",
        borderRadius: 24,
        padding: "10.5px 8px",
        display: "flex",
        justifyContent: "space-around",
        alignItems: "center",
        zIndex: 50,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25), 0 8px 30px rgba(0,0,0,0.35)",
      }}
    >
      {/* Bulle qui glisse d'un onglet à l'autre */}
      <div
        style={{
          position: "absolute",
          top: 8,
          bottom: 8,
          left: `calc(${itemWidth * activeIndex}% + 6px)`,
          width: `calc(${itemWidth}% - 12px)`,
          background: "rgba(255,255,255,0.18)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)",
          borderRadius: 16,
          transition: "left 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      />
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.key;
        return (
          <button
            key={item.key}
            onClick={() => setActive(item.key)}
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              background: "transparent",
              border: "none",
              borderRadius: 16,
              padding: "7.5px 4px",
              position: "relative",
              zIndex: 1,
            }}
          >
            <div style={{ transform: isActive ? "scale(1.18)" : "scale(1)", transition: "transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)" }}>
              <Icon size={21} color={isActive ? "#FFFFFF" : "rgba(255,255,255,0.7)"} strokeWidth={isActive ? 2.4 : 2} fill={isActive ? "#FFFFFF" : "none"} fillOpacity={isActive ? 0.25 : 0} />
            </div>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: isActive ? "#FFFFFF" : "rgba(255,255,255,0.7)",
                letterSpacing: 0.3,
                whiteSpace: "nowrap",
              }}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export function LogoutButton({ onLogout }) {
  return (
    <button
      onClick={onLogout}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        background: "rgba(240,84,110,0.12)",
        border: "1px solid rgba(240,84,110,0.45)",
        color: "#FF8FA0",
        borderRadius: 16,
        padding: "12px 16px",
        width: "100%",
        justifyContent: "center",
        fontSize: 14.5,
        fontWeight: 700,
      }}
    >
      <LogOut size={15} /> Déconnexion
    </button>
  );
}

export function SideMenu({ viewMode, setViewMode, onLogout, showViewToggle, coachTab, setCoachTab, tachesEnAttenteCount = 0 }) {
  const [open, setOpen] = useState(false);
  const [outilsOuvert, setOutilsOuvert] = useState(false);
  const [alimentationOuvert, setAlimentationOuvert] = useState(false);
  const [programmesOuvert, setProgrammesOuvert] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          width: 44, height: 44, borderRadius: 14,
          background: "rgba(255,255,255,0.06)", border: "1px solid rgba(110,150,255,0.5)",
          boxShadow: "0 0 14px rgba(76,125,240,0.3)",
          display: "flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Menu size={19} color={C.text} />
      </button>

      {open && (() => {
        const go = (tab) => { setCoachTab(tab); setOpen(false); };
        const NavItem = ({ tab, icon: Icon, label, badge, onClick, actif, chevron, chevronOpen }) => {
          const on = actif !== undefined ? actif : coachTab === tab;
          return (
            <button
              onClick={onClick || (() => go(tab))}
              style={{
                position: "relative", display: "flex", alignItems: "center", gap: 12, padding: "9px 12px", borderRadius: 16, width: "100%", textAlign: "left",
                background: on ? "linear-gradient(90deg, rgba(76,125,240,0.32), rgba(76,125,240,0.08))" : "transparent",
                border: on ? "1px solid rgba(110,150,255,0.55)" : "1px solid transparent",
                boxShadow: on ? "0 0 18px rgba(76,125,240,0.35)" : "none",
                color: on ? "#FFFFFF" : C.textMuted, fontWeight: 700, fontSize: 15,
              }}
            >
              <span style={{ width: 34, height: 34, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: on ? "#4C7DF0" : "rgba(255,255,255,0.06)", boxShadow: on ? "0 4px 12px rgba(76,125,240,0.55)" : "none" }}>
                <Icon size={17} color={on ? "#FFFFFF" : "#9DB8FF"} />
              </span>
              <span style={{ flex: 1 }}>{label}</span>
              {badge > 0 && <span style={{ background: C.red, color: "#FFFFFF", fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "2px 8px", boxShadow: "0 0 10px rgba(240,84,110,0.6)" }}>{badge}</span>}
              {chevron && <ChevronDown size={16} style={{ transform: chevronOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }} />}
            </button>
          );
        };
        const SubItem = ({ tab, icon: Icon, label }) => {
          const on = coachTab === tab;
          return (
            <button onClick={() => go(tab)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 13, textAlign: "left", background: on ? "rgba(76,125,240,0.25)" : "transparent", border: on ? "1px solid rgba(110,150,255,0.5)" : "1px solid transparent", color: on ? "#FFFFFF" : C.textMuted, fontWeight: 600, fontSize: 14 }}>
              <Icon size={15} color={on ? "#FFFFFF" : "#9DB8FF"} /> {label}
            </button>
          );
        };
        const subWrap = { display: "flex", flexDirection: "column", gap: 4, paddingLeft: 12, borderLeft: "2px solid rgba(110,150,255,0.3)", marginLeft: 22, marginTop: 2, marginBottom: 4 };
        const titreSection = { fontSize: 12.5, color: C.textDim, fontWeight: 700, marginBottom: 10, paddingLeft: 4 };
        return (
        <div style={{ position: "fixed", inset: 0, zIndex: 150, display: "flex" }}>
          <div onClick={() => setOpen(false)} style={{ position: "absolute", inset: 0, background: "rgba(2,4,14,0.7)", backdropFilter: "blur(3px)" }} />
          <div
            style={{
              position: "relative", width: 292, maxWidth: "84%", height: "100%",
              background: "linear-gradient(180deg, #151D42 0%, #0B1230 100%)",
              borderRight: "1px solid rgba(110,150,255,0.5)",
              boxShadow: "6px 0 40px rgba(0,0,0,0.6), 0 0 26px rgba(76,125,240,0.25)",
              padding: "26px 16px 22px", display: "flex", flexDirection: "column", gap: 22,
              animation: "slideInLeft .25s ease", overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingLeft: 4 }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: C.text }}>Menu</div>
              <button onClick={() => setOpen(false)} style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,0.08)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", color: C.text }}>
                <X size={18} />
              </button>
            </div>

            {showViewToggle && (
              <div>
                <div style={titreSection}>Affichage</div>
                <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(110,150,255,0.3)", borderRadius: 18, padding: "12px 14px" }}>
                  <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
                </div>
              </div>
            )}

            {viewMode === "coach" && coachTab && setCoachTab && (
              <div>
                <div style={titreSection}>Navigation</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <NavItem tab="dashboard" icon={LayoutDashboard} label="Tableau de bord" />
                  <NavItem tab="clients" icon={User} label="Clients" />
                  <NavItem tab="taches" icon={ClipboardList} label="Tâches" badge={tachesEnAttenteCount} />
                  <NavItem icon={Dumbbell} label="Programmes" chevron chevronOpen={programmesOuvert} onClick={() => setProgrammesOuvert(!programmesOuvert)} actif={["programmes", "programmes-course"].includes(coachTab)} />
                  {programmesOuvert && (
                    <div style={subWrap}>
                      <SubItem tab="programmes" icon={Dumbbell} label="Muscu" />
                      <SubItem tab="programmes-course" icon={Footprints} label="Course" />
                    </div>
                  )}
                  <NavItem icon={Apple} label="Alimentation" chevron chevronOpen={alimentationOuvert} onClick={() => setAlimentationOuvert(!alimentationOuvert)} actif={["alimentation-aliments", "alimentation-recettes", "alimentation-courses", "alimentation-supplements"].includes(coachTab)} />
                  {alimentationOuvert && (
                    <div style={subWrap}>
                      <SubItem tab="alimentation-aliments" icon={Apple} label="Mes aliments" />
                      <SubItem tab="alimentation-recettes" icon={ClipboardList} label="Recettes" />
                      <SubItem tab="alimentation-courses" icon={ShoppingCart} label="Liste de courses" />
                      <SubItem tab="alimentation-supplements" icon={Pill} label="Suppléments" />
                    </div>
                  )}
                  <NavItem icon={Wrench} label="Outils" chevron chevronOpen={outilsOuvert} onClick={() => setOutilsOuvert(!outilsOuvert)} actif={["outils-drive", "outils-automatisation"].includes(coachTab)} />
                  {outilsOuvert && (
                    <div style={subWrap}>
                      <SubItem tab="outils-drive" icon={FileText} label="Drive" />
                      <SubItem tab="outils-automatisation" icon={Zap} label="Automatisation" />
                    </div>
                  )}
                  <NavItem tab="vod" icon={VideoIcon} label="VOD" />
                  <NavItem tab="notifications" icon={Bell} label="Notifications" />
                </div>
              </div>
            )}

            <div style={{ marginTop: "auto" }}>
              <LogoutButton onLogout={onLogout} />
            </div>
          </div>
        </div>
        );
      })()}
    </>
  );
}

export function ViewModeToggle({ viewMode, setViewMode }) {
  const isClient = viewMode === "client";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <button
        onClick={() => setViewMode(isClient ? "coach" : "client")}
        style={{
          position: "relative",
          width: 54, height: 30,
          borderRadius: 999,
          border: `1px solid ${C.cardBorderLight}`,
          background: isClient ? C.blue : C.surface,
          padding: 0,
          transition: "background .25s ease",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 2,
            left: isClient ? 25 : 2,
            width: 24, height: 24,
            borderRadius: "50%",
            background: C.text,
            display: "flex", alignItems: "center", justifyContent: "center",
            transition: "left .25s cubic-bezier(.4,0,.2,1)",
            boxShadow: "0 2px 6px rgba(0,0,0,0.35)",
          }}
        >
          {isClient ? <Dumbbell size={13} color={C.blue} /> : <ClipboardList size={13} color={C.textMuted} />}
        </div>
      </button>
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: C.text }}>{isClient ? "Vue Client" : "Vue Coach"}</span>
        <span style={{ fontSize: 10, color: C.textDim }}>{isClient ? "Tu vois l'app comme un client" : "Gestion de tes clients"}</span>
      </div>
    </div>
  );
}
