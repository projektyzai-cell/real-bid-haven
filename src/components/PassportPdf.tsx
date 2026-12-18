import React from "react";
import { Document, Page, View, Text, Svg, Path, Circle, Rect, Defs, LinearGradient, Stop, StyleSheet, Font, pdf, Link } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { passportName, passportTier, passportTrustLabel, passportAspects, passportDeclarations, type PassportData } from "@/lib/passport-presentation";

const NAVY = "#0B132B";
const NAVY_2 = "#101a3a";
const GOLD = "#D4AF37";
const styles = StyleSheet.create({
  page: { backgroundColor: NAVY, color: "#ffffff", fontFamily: "PassportSans", fontSize: 9, padding: 36, paddingBottom: 54 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "#554727", paddingBottom: 12, marginBottom: 16 },
  brand: { fontSize: 8, color: GOLD, fontWeight: 700, letterSpacing: 2 },
  serial: { fontSize: 16, fontWeight: 700 },
  muted: { color: "#b8bbc6", fontSize: 8 },
  identity: { flexDirection: "row", gap: 16, alignItems: "center", marginBottom: 16 },
  nameBlock: { flexGrow: 1, flexBasis: 0, gap: 8 },
  name: { fontSize: 20, fontWeight: 700, lineHeight: 1.35 },
  badge: { color: GOLD, fontSize: 8, fontWeight: 700, borderWidth: 1, borderColor: GOLD, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, alignSelf: "flex-start" },
  verified: { color: "#6ee7b7", fontSize: 8, fontWeight: 700 },
  gauge: { width: 160, alignItems: "center", borderWidth: 1, borderColor: "#554727", borderRadius: 12, padding: 10, backgroundColor: NAVY_2 },
  score: { fontSize: 28, lineHeight: 1.2, fontWeight: 700, marginTop: 6 },
  stats: { flexDirection: "row", gap: 8, marginBottom: 16 },
  stat: { flexGrow: 1, flexBasis: 0, minHeight: 82, padding: 10, borderWidth: 1, borderColor: "#554727", borderRadius: 10, backgroundColor: NAVY_2, gap: 6 },
  title: { color: GOLD, fontSize: 9, lineHeight: 1.4, fontWeight: 700, marginBottom: 10 },
  statTitle: { color: GOLD, fontSize: 7, lineHeight: 1.4, fontWeight: 700 },
  card: { padding: 12, borderWidth: 1, borderColor: "#554727", borderRadius: 12, backgroundColor: NAVY_2, marginBottom: 16 },
  strong: { fontSize: 10, fontWeight: 700, lineHeight: 1.4, marginBottom: 6 },
  body: { color: "#d8dae1", fontSize: 9, lineHeight: 1.5 },
  aspectRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  aspect: { flexBasis: 0, flexGrow: 1, minHeight: 96, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: "#346153", backgroundColor: NAVY_2 },
  aspectTitle: { fontSize: 10, fontWeight: 700, lineHeight: 1.4, marginBottom: 6 },
  declaration: { flexDirection: "row", gap: 8, marginBottom: 6 },
  footer: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#554727", paddingTop: 12 },
  pageNumber: { position: "absolute", bottom: 22, left: 36, right: 36, textAlign: "center", fontSize: 8, lineHeight: 1.2, color: "#b8bbc6" },
});

function Shield({ size = 52 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 64 64">
    <Rect x="1" y="1" width="62" height="62" rx="12" stroke={GOLD} strokeWidth="2" fill={NAVY_2} />
    <Path d="M32 10 L49 17 V30 C49 42 40 50 32 54 C24 50 15 42 15 30 V17 Z" fill="none" stroke={GOLD} strokeWidth="2.5" />
    <Path d="M23 31 L29 37 L41 24" fill="none" stroke={GOLD} strokeWidth="3" />
  </Svg>;
}

function ScoreGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const angle = Math.PI * (1 - clamped / 100);
  return <View style={styles.gauge}>
    <Svg width={138} height={74} viewBox="0 0 240 130">
      <Defs><LinearGradient id="trust" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#ef4444" /><Stop offset="0.25" stopColor="#f97316" />
        <Stop offset="0.5" stopColor="#eab308" /><Stop offset="0.75" stopColor="#84cc16" /><Stop offset="1" stopColor="#16a34a" />
      </LinearGradient></Defs>
      <Path d="M28 120 A92 92 0 0 1 212 120" fill="none" stroke="url(#trust)" strokeWidth="18" strokeLinecap="round" />
      <Circle cx={120 + 92 * Math.cos(angle)} cy={120 - 92 * Math.sin(angle)} r="7" fill="#ffffff" stroke={NAVY} strokeWidth="2" />
    </Svg>
    <Text style={styles.score}>{clamped}<Text style={{ fontSize: 11, color: "#b8bbc6" }}> / 100</Text></Text>
    <Text style={{ ...styles.brand, fontSize: 7, letterSpacing: 0.6, marginTop: 6 }}>TRUSTED TENANT SCORE</Text>
    <Text style={{ ...styles.muted, textAlign: "center", marginTop: 4 }}>{passportTrustLabel(score)}</Text>
  </View>;
}

function Qr({ url }: { url: string }) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const size = modules.size;
  let d = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (modules.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z `;
  }
  return <Svg width={64} height={64} viewBox={`0 0 ${size + 8} ${size + 8}`}>
    <Rect width={size + 8} height={size + 8} fill="#ffffff" />
    <Path d={d} fill={NAVY} />
  </Svg>;
}

/** Bound individual bio blocks so even very long text can wrap without oversized cards. */
function bioBlocks(bio: string): string[] {
  const blocks: string[] = [];
  let rest = bio.trim();
  while (rest.length > 1100) {
    const space = rest.lastIndexOf(" ", 1100);
    const end = space > 0 ? space : 1100;
    blocks.push(rest.slice(0, end));
    rest = rest.slice(end).trimStart();
  }
  if (rest) blocks.push(rest);
  return blocks;
}

export function PassportPdf({ data }: { data: PassportData }) {
  const internal = data.internalLeaseCount ?? 0;
  const external = data.leaseCount ?? 0;
  const aspects = passportAspects(data);
  const url = `https://staysafe.pl/p/${data.serial}`;
  return <Document title={`Paszport Najemcy ${data.serial}`} author="StaySafe" language="pl">
    <Page size="A4" orientation="portrait" style={styles.page} wrap>
      <View style={styles.header} wrap={false}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Shield size={36} /><View>
          <Text style={styles.brand}>STAYSAFE.PL</Text><Text style={styles.serial}>{data.serial}</Text>
        </View></View>
        <View><Text style={styles.muted}>Ważny do</Text><Text style={{ color: GOLD, fontWeight: 700 }}>{data.expiresAt ? new Date(data.expiresAt).toLocaleDateString("pl-PL") : "—"}</Text></View>
      </View>
      <View style={styles.identity} wrap={false}>
        <View style={styles.nameBlock}>
          <Shield size={60} />
          <Text style={styles.name}>{passportName(data)}</Text>
          <Text style={styles.badge}>{passportTier(data.score)}</Text>
          <Text style={styles.verified}>Profil zweryfikowany</Text>
        </View>
        <ScoreGauge score={data.score} />
      </View>
      <View style={styles.stats} wrap={false}>
        {[
          ["Lokalizacja domyślna", data.city ?? "—"],
          ["Status paszportu", "Aktywny i zweryfikowany"],
          ["Najmy StaySafe", `${internal} ${internal === 1 ? "udany najem" : "udane najmy"}`],
          ["Najmy zewnętrzne", `${external} zadeklarowane`],
        ].map(([title, value]) => <View key={title} style={styles.stat}><Text style={styles.statTitle}>{title}</Text><Text style={{ fontWeight: 700, ...(title === "Status paszportu" ? { color: "#6ee7b7" } : {}) }}>{value}</Text></View>)}
      </View>
      <View style={{ ...styles.card, borderColor: GOLD }} wrap={false}>
        <Text style={styles.title}>Zawarte najmy przez StaySafe</Text>
        <Text style={styles.strong}>Historia bezpiecznych umów: {internal} {internal === 1 ? "udany najem" : "udane najmy"}</Text>
        <Text style={styles.body}>Najem w pełni procesowany, opłacany terminowo i zamknięty bezkonfliktowo bezpośrednio w systemie StaySafe.pl.</Text>
        <Text style={{ ...styles.verified, marginTop: 6 }}>Zweryfikowano</Text>
      </View>
      <View style={styles.card} wrap={false}>
        <Text style={styles.title}>Zewnętrzna historia lokatorska (Cyfrowe CV najmu)</Text>
        <Text style={styles.strong}>Zadeklarowano {external} {external === 1 ? "historię" : external >= 2 && external <= 4 ? "historie" : "historii"} poprzednich najmów poza portalem</Text>
        <Text style={styles.body}>Wpisy dodane przez najemcę na własną odpowiedzialność. Najemca zobowiązuje się do udostępnienia referencji od właścicieli oraz skanów umów na żądanie Wynajmującego. Portal StaySafe nie weryfikuje tych wpisów.</Text>
        <Text style={{ color: "#fcd34d", marginTop: 6, fontSize: 8 }}>Zadeklarowano</Text>
      </View>
      {bioBlocks(data.bio ?? "").map((block, index) => <View key={index} style={styles.card} wrap={false}>
        {index === 0 && <Text style={styles.title}>O mnie</Text>}<Text style={styles.body}>{block}</Text>
      </View>)}
      <Text style={styles.title} minPresenceAhead={110}>Zweryfikowane aspekty i odznaki</Text>
      {Array.from({ length: Math.ceil(aspects.length / 2) }, (_, row) => <View key={row} style={styles.aspectRow} wrap={false}>
        {aspects.slice(row * 2, row * 2 + 2).map((aspect) => <View key={aspect.label} style={styles.aspect}>
          <Text style={styles.aspectTitle}>{aspect.label}</Text><Text style={styles.muted}>{aspect.sub}</Text>
        </View>)}
        {aspects.length === row * 2 + 1 && <View style={{ flexBasis: 0, flexGrow: 1 }} />}
      </View>)}
      <View style={{ ...styles.card, marginTop: 6 }} wrap={false}>
        <Text style={styles.title}>Zgody, ubezpieczenia i warunki najmu</Text>
        {passportDeclarations(data).map((text) => <View key={text} style={styles.declaration}><Text style={styles.verified}>✓</Text><Text style={{ ...styles.body, flexBasis: 0, flexGrow: 1 }}>{text}</Text></View>)}
      </View>
      <View style={styles.footer} wrap={false}>
        <Text style={styles.muted}>„Bezpieczeństwo droższe od pieniędzy"</Text>
        <View style={{ alignItems: "flex-end", gap: 6 }}><Text style={styles.brand}>Zweryfikuj autentyczność</Text><Link src={url}><Qr url={url} /></Link></View>
      </View>
    </Page>
  </Document>;
}

export async function createPassportPdfBlob(data: PassportData): Promise<Blob> {
  // Local same-origin fonts only; registration happens on user action, not SSR.
  Font.register({ family: "PassportSans", fonts: [
    { src: "/fonts/PassportSans-Regular.ttf", fontWeight: 400 },
    { src: "/fonts/PassportSans-Bold.ttf", fontWeight: 700 },
  ] });
  Font.registerHyphenationCallback((word) => [word]);
  const blob = await pdf(<PassportPdf data={data} />).toBlob();
  // Stamp after pagination; this avoids renderer dynamic-footer clipping.
  const document = await PDFDocument.load(await blob.arrayBuffer());
  document.registerFontkit(fontkit);
  const fontResponse = await fetch("/fonts/PassportSans-Regular.ttf");
  if (!fontResponse.ok) throw new Error("Nie udało się załadować czcionki PDF.");
  const font = await document.embedFont(await fontResponse.arrayBuffer(), { subset: true });
  const pages = document.getPages();
  pages.forEach((page, index) => {
    const label = `${index + 1} / ${pages.length}`;
    page.drawText(label, { x: (page.getWidth() - font.widthOfTextAtSize(label, 8)) / 2, y: 22, size: 8, font, color: rgb(0.72, 0.73, 0.78) });
  });
  const bytes = await document.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}