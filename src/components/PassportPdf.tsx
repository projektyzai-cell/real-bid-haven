import React from "react";
import { Document, Page, View, Text, Image, Svg, Path, Circle, Rect, StyleSheet, Font, pdf, Link } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { PDFDocument } from "pdf-lib";
import {
  passportName, passportTier, passportTrustLabel, passportBioExcerpt, passportLocations, passportHistoryMetrics,
  passportSocialChips, passportDeclarationTags, passportExternalLabel,
  PASSPORT_PDF_BIO_LIMITS, PASSPORT_EXTERNAL_NOTE, PASSPORT_DISCLAIMER, type PassportData,
} from "@/lib/passport-presentation";

const INK = "#1E293B";
const SURFACE = "#FAF8F5";
const ACCENT = "#047857";
const AMBER = "#B45309";
const BORDER = "#EAE6DF";
const MUTED = "#64748B";
const styles = StyleSheet.create({
  page: { backgroundColor: "#FFFFFF", color: INK, fontFamily: "PassportSans", fontSize: 9, padding: 32, paddingBottom: 118 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: BORDER, paddingBottom: 10, marginBottom: 14 },
  brand: { fontSize: 8, color: ACCENT, fontWeight: 700, letterSpacing: 2 },
  serial: { fontSize: 15, fontWeight: 700 },
  muted: { color: MUTED, fontSize: 8, lineHeight: 1.4 },
  identity: { flexDirection: "row", gap: 14, alignItems: "center", marginBottom: 14 },
  avatar: { width: 84, height: 84, borderRadius: 12, borderWidth: 1, borderColor: BORDER, objectFit: "cover" },
  nameBlock: { flexGrow: 1, flexBasis: 0, gap: 6 },
  name: { fontSize: 18, fontWeight: 700, lineHeight: 1.3 },
  badge: { color: AMBER, backgroundColor: "#FEF3C7", fontSize: 8, fontWeight: 700, borderWidth: 1, borderColor: "#FDE68A", borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  verified: { color: ACCENT, fontSize: 8, fontWeight: 700 },
  gauge: { width: 150, alignItems: "center", borderWidth: 1, borderColor: BORDER, borderRadius: 12, padding: 8, backgroundColor: SURFACE },
  score: { fontSize: 24, lineHeight: 1.2, fontWeight: 700, marginTop: 2 },
  stats: { flexDirection: "row", gap: 8, marginBottom: 8 },
  beam: { borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 10 },
  beamHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  beamBadge: { fontSize: 7, fontWeight: 700, color: MUTED, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: BORDER, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  stat: { flexGrow: 1, flexBasis: 0, padding: 8, borderWidth: 1, borderColor: BORDER, borderRadius: 8, backgroundColor: "#FFFFFF", gap: 3 },
  statTitle: { color: MUTED, fontSize: 7, lineHeight: 1.4, fontWeight: 700 },
  title: { color: INK, fontSize: 9, lineHeight: 1.4, fontWeight: 700 },
  section: { marginBottom: 14 },
  body: { color: "#334155", fontSize: 9, lineHeight: 1.45 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { flexDirection: "row", gap: 5, alignItems: "center", paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: "#A7F3D0", backgroundColor: "#ECFDF5" },
  declaration: { flexDirection: "row", gap: 6, marginBottom: 4 },
  footer: { position: "absolute", left: 32, right: 32, bottom: 28, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: BORDER, paddingTop: 10 },
});

function Shield({ size = 52 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 64 64">
    <Rect x="1" y="1" width="62" height="62" rx="12" stroke="#A7F3D0" strokeWidth="2" fill="#ECFDF5" />
    <Path d="M32 10 L49 17 V30 C49 42 40 50 32 54 C24 50 15 42 15 30 V17 Z" fill="none" stroke={ACCENT} strokeWidth="2.5" />
    <Path d="M23 31 L29 37 L41 24" fill="none" stroke={ACCENT} strokeWidth="3" />
  </Svg>;
}

function ScoreGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const angle = Math.PI * (1 - clamped / 100);
  return <View style={styles.gauge}>
    <Svg width={112} height={60} viewBox="0 0 240 130">
      <Path d="M28 120 A92 92 0 0 1 212 120" fill="none" stroke="#F1ECE6" strokeWidth="18" strokeLinecap="round" />
      {clamped > 0 && <Path d={`M28 120 A92 92 0 0 1 ${120 + 92 * Math.cos(angle)} ${120 - 92 * Math.sin(angle)}`} fill="none" stroke="#059669" strokeWidth="18" strokeLinecap="round" />}
      <Circle cx={120 + 92 * Math.cos(angle)} cy={120 - 92 * Math.sin(angle)} r="7" fill="#ffffff" stroke={ACCENT} strokeWidth="3" />
    </Svg>
    <Text style={styles.score}>{clamped}<Text style={{ fontSize: 10, color: MUTED }}> / 100</Text></Text>
    <Text style={{ ...styles.brand, fontSize: 7, letterSpacing: 0.6, marginTop: 3 }}>TRUSTED TENANT SCORE</Text>
    <Text style={{ ...styles.muted, textAlign: "center", marginTop: 2 }}>{passportTrustLabel(score)}</Text>
  </View>;
}

function Qr({ url }: { url: string }) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const size = modules.size;
  let d = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (modules.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z `;
  }
  return <Svg width={56} height={56} viewBox={`0 0 ${size + 8} ${size + 8}`}>
    <Rect width={size + 8} height={size + 8} fill="#ffffff" />
    <Path d={d} fill={INK} />
  </Svg>;
}

export function PassportPdf({ data, avatar, bioLimit }: { data: PassportData; avatar: string | null; bioLimit: number }) {
  const bio = passportBioExcerpt(data.bio, bioLimit);
  const socials = passportSocialChips(data);
  const declarations = passportDeclarationTags(data);
  const url = `https://staysafe.pl/p/${data.serial}`;
  const name = passportName(data);
  // Unbreakable long surnames shrink instead of running into the score panel.
  const longestWord = Math.max(...name.split(/[\s-]+/).map((word) => word.length), 1);
  const nameSize = Math.max(11, Math.min(18, Math.floor(250 / (longestWord * 0.62))));
  return <Document title={`Paszport najemcy StaySafe ${data.serial}`} author="StaySafe" language="pl">
    <Page size="A4" orientation="portrait" style={styles.page}>
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Shield size={34} /><View>
          <Text style={styles.brand}>STAYSAFE.PL • PASZPORT NAJEMCY STAYSAFE</Text><Text style={styles.serial}>{data.serial}</Text>
        </View></View>
        <View style={{ alignItems: "flex-end" }}><Text style={styles.muted}>Ważny do</Text><Text style={{ color: ACCENT, fontWeight: 700 }}>{data.expiresAt ? new Date(data.expiresAt).toLocaleDateString("pl-PL") : "—"}</Text></View>
      </View>
      <View style={styles.identity}>
        {avatar ? <Image src={avatar} style={styles.avatar} /> : <Shield size={84} />}
        <View style={styles.nameBlock}>
          <Text style={{ ...styles.name, fontSize: nameSize }}>{name}</Text>
          <Text style={styles.badge}>{passportTier(data.score)}</Text>
          <Text style={styles.verified}>✓ Profil zweryfikowany</Text>
          <Text style={styles.muted}>Lokalizacje: {passportLocations(data)}</Text>
        </View>
        <ScoreGauge score={data.score} />
      </View>
      <View style={{ ...styles.beam, borderColor: "#A7F3D0", backgroundColor: "#ECFDF5" }}>
        <View style={styles.beamHead}><Text style={styles.title}>Belka 1 — Historia w StaySafe</Text><Text style={styles.beamBadge}>Potwierdzone systemowo</Text></View>
        <View style={styles.stats}>
          {passportHistoryMetrics(data).map((metric) => <View key={metric.label} style={styles.stat}>
            <Text style={styles.statTitle}>{metric.label}</Text>
            <Text style={{ fontWeight: 700, lineHeight: 1.3, ...(metric.clean ? { color: "#059669", fontSize: 11 } : {}) }}>{metric.value}</Text>
            {metric.note ? <Text style={{ ...styles.muted, fontSize: 7 }}>{metric.note}</Text> : null}
          </View>)}
        </View>
        <Text style={styles.body}>Zadeklarowane najmy poza portalem: <Text style={{ fontWeight: 700 }}>{passportExternalLabel(data.externalLeases)}</Text></Text>
        {data.externalWithReferences > 0 ? <Text style={{ ...styles.muted, marginTop: 2 }}>{PASSPORT_EXTERNAL_NOTE}</Text> : null}
      </View>
      <View style={{ ...styles.beam, borderColor: "#D1E7DD", backgroundColor: "#F4FAF7" }}>
        <View style={styles.beamHead}><Text style={styles.title}>Belka 2 — Sprawdzone profile społecznościowe</Text><Text style={styles.beamBadge}>Weryfikacja ręczna</Text></View>
        {socials.length > 0 ? <View style={styles.chips}>
          {socials.map((chip) => <View key={chip} style={styles.chip}>
            <Text style={styles.verified}>✓</Text><Text style={{ fontSize: 8, fontWeight: 700 }}>{chip}</Text>
          </View>)}
        </View> : <Text style={styles.muted}>Brak sprawdzonych profili.</Text>}
      </View>
      <View style={{ ...styles.beam, borderColor: BORDER, backgroundColor: SURFACE }}>
        <View style={styles.beamHead}><Text style={styles.title}>Belka 3 — Deklaracje i warunki najmu</Text><Text style={styles.beamBadge}>Deklaracja najemcy</Text></View>
        {declarations.length > 0 ? <View style={styles.chips}>
          {declarations.map((tag) => <View key={tag} style={{ ...styles.chip, borderColor: BORDER, backgroundColor: "#FFFFFF" }}>
            <Text style={{ fontSize: 8 }}>{tag}</Text>
          </View>)}
        </View> : <Text style={styles.muted}>Brak deklaracji.</Text>}
      </View>
      {bio ? <View style={styles.section}>
        <Text style={{ ...styles.title, marginBottom: 4 }}>O mnie</Text><Text style={styles.body}>{bio}</Text>
      </View> : null}
      <View style={styles.footer} fixed>
        <View style={{ flexBasis: 0, flexGrow: 1, gap: 4, paddingRight: 16 }}>
          <Text style={styles.muted}>„Bezpieczeństwo droższe od pieniędzy”</Text>
          <Text style={{ ...styles.muted, fontSize: 7 }}>{PASSPORT_DISCLAIMER}</Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}><Text style={{ ...styles.brand, fontSize: 7, letterSpacing: 1 }}>Zweryfikuj autentyczność</Text><Link src={url}><Qr url={url} /></Link></View>
      </View>
    </Page>
  </Document>;
}

/** Square JPEG data URL of the user's photo; null keeps the shield placeholder. */
async function loadAvatar(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("avatar load failed"));
      image.src = url;
    });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) return null;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 336;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 336, 336);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 336, 336);
    return canvas.toDataURL("image/jpeg", 0.88);
  } catch (error) {
    console.warn("[passport-pdf] Zdjęcie nie zostało dodane do PDF", error);
    return null;
  }
}

export async function createPassportPdfBlob(data: PassportData): Promise<Blob> {
  // Local same-origin fonts only; registration happens on user action, not SSR.
  Font.register({ family: "PassportSans", fonts: [
    { src: "/fonts/PassportSans-Regular.ttf", fontWeight: 400 },
    { src: "/fonts/PassportSans-Bold.ttf", fontWeight: 700 },
  ] });
  Font.registerHyphenationCallback((word) => word.split(/(?<=-)/));
  const avatar = await loadAvatar(data.avatarUrl);
  // The passport must fit one A4 page: shorten the bio until it does.
  let blob: Blob | null = null;
  for (const bioLimit of PASSPORT_PDF_BIO_LIMITS) {
    blob = await pdf(<PassportPdf data={data} avatar={avatar} bioLimit={bioLimit} />).toBlob();
    const pages = (await PDFDocument.load(await blob.arrayBuffer())).getPageCount();
    if (pages === 1) break;
  }
  if (!blob) throw new Error("Nie udało się przygotować PDF.");
  return blob;
}
