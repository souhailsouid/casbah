import * as React from "react";
import { Body, Column, Container, Head, Html, Link, Preview, Row, Section, Text } from "@react-email/components";

/** Billet de réservation (date en grand, heure, lignes rituel / espace / personnes). */
export interface EmailTicket {
  /** Bandeau au-dessus du titre, ex. « RÉSERVATION CONFIRMÉE ». */
  eyebrow: string;
  dow: string;
  day: string;
  month: string;
  hour: string;
  rows: { label: string; value: string }[];
  reference?: string;
}

interface Props {
  subject: string;
  title: string;
  lines: string[];
  cta?: { label: string; url: string };
  /** Lien secondaire discret (ex. annulation). */
  secondary?: { label: string; url: string; hint?: string };
  ticket?: EmailTicket;
  notes?: { title: string; items: string[] };
  locale: "fr" | "en" | "ar";
}

const C = {
  sand: "#F1E8D4",
  sand2: "#E6D8B8",
  brown: "#1E1409",
  brown2: "#2A1D0F",
  ink: "#130D07",
  gold: "#C9A45C",
  goldSoft: "#8C7240",
  text: "#E9DEC6",
  muted: "#B5A684",
};
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/**
 * Gabarit unique des e-mails clients et marchand, aux couleurs du site (brun, sable, or).
 * Compatible Gmail : mise en page en tableaux (Row/Column), styles en ligne, aucune image ni police externe.
 */
export function ReservationEmail({ subject, title, lines, cta, secondary, ticket, notes, locale }: Props) {
  const rtl = locale === "ar";
  const align = rtl ? "right" : "left";
  return (
    <Html lang={locale} dir={rtl ? "rtl" : "ltr"}>
      <Head>
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Preview>{subject}</Preview>
      <Body style={{ backgroundColor: C.sand, margin: 0, padding: "28px 12px", fontFamily: SANS }}>
        <Container style={{ maxWidth: 580, margin: "0 auto" }}>
          {/* En-tête */}
          <Section style={{ textAlign: "center", padding: "6px 0 18px" }}>
            <Text style={{ margin: 0, fontFamily: SERIF, fontSize: 24, letterSpacing: "0.32em", color: C.ink }}>LA CASBAH</Text>
            <Text style={{ margin: "6px 0 0", fontSize: 10, letterSpacing: "0.34em", color: C.goldSoft }}>HAMMAM · SPA · RESTAURANT</Text>
          </Section>

          {/* Carte */}
          <Section style={{ backgroundColor: C.brown, border: `1px solid ${C.gold}` }}>
            <Section style={{ height: 3, backgroundColor: C.gold, lineHeight: "3px", fontSize: 0 }}>&nbsp;</Section>
            <Section style={{ padding: "34px 36px 8px", textAlign: align }}>
              {ticket && (
                <Text style={{ margin: "0 0 14px", fontSize: 11, letterSpacing: "0.3em", color: C.gold }}>
                  ◆&nbsp;&nbsp;{ticket.eyebrow}
                </Text>
              )}
              <Text style={{ margin: "0 0 18px", fontFamily: SERIF, fontSize: 32, lineHeight: "38px", fontWeight: 400, color: C.sand }}>{title}</Text>
              {lines.map((l, i) => (
                <Text key={i} style={{ margin: "0 0 12px", fontSize: 15, lineHeight: "24px", color: C.text }}>
                  {l}
                </Text>
              ))}
            </Section>

            {/* Billet */}
            {ticket && (
              <Section style={{ padding: "12px 36px 6px" }}>
                <Section style={{ border: "1px solid rgba(201,164,92,0.45)", backgroundColor: C.brown2 }}>
                  <Row>
                    <Column style={{ width: 132, padding: "22px 0", textAlign: "center", borderRight: rtl ? undefined : "1px dashed rgba(201,164,92,0.45)", borderLeft: rtl ? "1px dashed rgba(201,164,92,0.45)" : undefined, verticalAlign: "middle" }}>
                      <Text style={{ margin: 0, fontSize: 11, letterSpacing: "0.22em", color: C.gold, textTransform: "uppercase" }}>{ticket.dow}</Text>
                      <Text style={{ margin: "2px 0", fontFamily: SERIF, fontSize: 52, lineHeight: "54px", color: C.sand }}>{ticket.day}</Text>
                      <Text style={{ margin: 0, fontSize: 11, letterSpacing: "0.22em", color: C.gold, textTransform: "uppercase" }}>{ticket.month}</Text>
                    </Column>
                    <Column style={{ padding: "18px 22px", verticalAlign: "middle", textAlign: align }}>
                      <Text style={{ margin: "0 0 10px", fontFamily: SERIF, fontSize: 30, lineHeight: "32px", color: C.sand }}>{ticket.hour}</Text>
                      {ticket.rows.map((r) => (
                        <Text key={r.label} style={{ margin: "0 0 4px", fontSize: 13, lineHeight: "20px", color: C.text }}>
                          <span style={{ color: C.muted, letterSpacing: "0.08em" }}>{r.label}</span>&nbsp;&nbsp;{r.value}
                        </Text>
                      ))}
                    </Column>
                  </Row>
                </Section>
                {ticket.reference && <Text style={{ margin: "8px 0 0", fontSize: 11, letterSpacing: "0.14em", color: C.muted, textAlign: align }}>{ticket.reference}</Text>}
              </Section>
            )}

            {/* À prévoir */}
            {notes && notes.items.length > 0 && (
              <Section style={{ padding: "18px 36px 4px", textAlign: align }}>
                <Text style={{ margin: "0 0 8px", fontSize: 11, letterSpacing: "0.3em", color: C.gold }}>{notes.title}</Text>
                {notes.items.map((n, i) => (
                  <Text key={i} style={{ margin: "0 0 6px", fontSize: 14, lineHeight: "22px", color: C.text }}>
                    <span style={{ color: C.gold }}>—</span>&nbsp;&nbsp;{n}
                  </Text>
                ))}
              </Section>
            )}

            {/* Actions */}
            <Section style={{ padding: "18px 36px 34px", textAlign: align }}>
              {cta && (
                <Link href={cta.url} style={{ display: "inline-block", backgroundColor: C.gold, color: C.ink, fontSize: 12, fontWeight: 700, letterSpacing: "0.16em", padding: "15px 28px", textDecoration: "none" }}>
                  {cta.label.toUpperCase()}
                </Link>
              )}
              {secondary && (
                <Text style={{ margin: cta ? "18px 0 0" : 0, fontSize: 12.5, lineHeight: "20px", color: C.muted }}>
                  {secondary.hint ? `${secondary.hint} ` : ""}
                  <Link href={secondary.url} style={{ color: C.gold, textDecoration: "underline" }}>
                    {secondary.label}
                  </Link>
                </Text>
              )}
            </Section>
          </Section>

          {/* Pied */}
          <Section style={{ textAlign: "center", padding: "18px 0 0" }}>
            <Text style={{ margin: 0, fontSize: 11, letterSpacing: "0.16em", color: C.goldSoft }}>LA CASBAH · ROISSY-EN-BRIE</Text>
            <Text style={{ margin: "6px 0 0", fontSize: 11, color: "#8A7A5C" }}>
              <Link href="https://la-casbah.eu" style={{ color: "#8A7A5C", textDecoration: "underline" }}>
                la-casbah.eu
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
