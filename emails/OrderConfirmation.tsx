import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import { absoluteUrl } from "@/lib/seo";
import { LEGAL_PAGES, withdrawalNotice } from "@/lib/shop/legalPages";

interface OrderConfirmationProps {
  customerName: string;
  orderId: string;
  items: {
    description: string; // e.g. "Póló – Fekete, M"
    quantity: number;
    withPrint: boolean;
    lineTotal: string; // pre-formatted, product + print fee × quantity
  }[];
  totalAmount: string; // pre-formatted, e.g. "4 990 Ft"
  shippingAddress: {
    address: string;
    city: string;
    postalCode: string;
  };
  billingLines: string[]; // name, tax number (company), address
  methodLabel: string; // e.g. "GLS átvételi pont", "MPL házhozszállítás"
  shippingCost: string; // pre-formatted, e.g. "990 Ft"
  isDeliveryPoint: boolean;
  isPersonalPickup: boolean;
  pointName?: string;
  pointAddress?: string;
  storeHours: string[]; // shown for personal pickup, e.g. "Hétfő – Csütörtök: 8:00–18:00"
}

export default function OrderConfirmation({
  customerName,
  orderId,
  items,
  totalAmount,
  shippingAddress,
  billingLines,
  methodLabel,
  shippingCost,
  isDeliveryPoint,
  isPersonalPickup,
  pointName,
  pointAddress,
  storeHours,
}: OrderConfirmationProps) {
  return (
    <Html lang="hu">
      <Head />
      <Preview>Rendelésed megérkezett – Varázskép</Preview>
      <Body style={body}>
        <Container style={container}>
          <Heading style={heading}>Köszönjük a rendelésed!</Heading>

          <Text style={text}>Kedves {customerName}!</Text>

          <Text style={text}>
            Rendelésedet megkaptuk és hamarosan elkezdjük a feldolgozást.
          </Text>

          <Hr style={hr} />

          <Section>
            <Text style={label}>Rendelés azonosítója</Text>
            <Text style={value}>{orderId}</Text>

            <Text style={label}>Termékek</Text>
            {items.map((item, i) => (
              <Text key={i} style={value}>
                {item.description}
                {item.withPrint ? " (egyedi nyomtatással)" : ""} ×{" "}
                {item.quantity} – {item.lineTotal}
              </Text>
            ))}

            <Text style={label}>Végösszeg</Text>
            <Text style={value}>{totalAmount}</Text>
          </Section>

          <Hr style={hr} />

          <Section>
            <Text style={label}>Szállítási mód</Text>
            <Text style={value}>
              {methodLabel} – {shippingCost}
            </Text>

            {isPersonalPickup ? (
              <>
                <Text style={label}>Átvétel helye</Text>
                <Text style={value}>
                  {pointName}
                  {pointAddress ? `\n${pointAddress}` : ""}
                </Text>
                <Text style={label}>Nyitvatartás</Text>
                {storeHours.map((line, i) => (
                  <Text key={i} style={value}>
                    {line}
                  </Text>
                ))}
                <Text style={text}>
                  E-mailben értesítünk, amint a rendelésed elkészült és
                  átvehető.
                </Text>
              </>
            ) : isDeliveryPoint && pointName ? (
              <>
                <Text style={label}>Átvételi pont</Text>
                <Text style={value}>
                  {pointName}
                  {pointAddress ? `\n${pointAddress}` : ""}
                </Text>
              </>
            ) : (
              <>
                <Text style={label}>Szállítási cím</Text>
                <Text style={value}>
                  {shippingAddress.postalCode} {shippingAddress.city},{" "}
                  {shippingAddress.address}
                </Text>
              </>
            )}

            <Text style={label}>Számlázási adatok</Text>
            {billingLines.map((line, i) => (
              <Text key={i} style={value}>
                {line}
              </Text>
            ))}
          </Section>

          <Hr style={hr} />

          <Text style={footer}>
            A szerződés az{" "}
            <Link href={absoluteUrl(LEGAL_PAGES.terms.href)} style={link}>
              Általános Szerződési Feltételek
            </Link>{" "}
            alapján jött létre; személyes adataid kezeléséről az{" "}
            <Link href={absoluteUrl(LEGAL_PAGES.privacy.href)} style={link}>
              adatkezelési tájékoztató
            </Link>{" "}
            ad részletes információt.
          </Text>
          <Text style={footer}>
            {withdrawalNotice({
              custom: items.some((item) => item.withPrint),
              blank: items.some((item) => !item.withPrint),
            })}
            {items.some((item) => !item.withPrint) &&
              " Az elállás módját és az elállási nyilatkozatmintát az ÁSZF tartalmazza."}
          </Text>

          <Hr style={hr} />

          <Text style={footer}>
            Kérdés esetén keress minket a varazskep.hu oldalon.
          </Text>
          <Text style={footer}>Varázs-kép Kft. – Dunaújváros</Text>
        </Container>
      </Body>
    </Html>
  );
}

const body: React.CSSProperties = {
  backgroundColor: "#f8f9fa",
  fontFamily:
    "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

const container: React.CSSProperties = {
  backgroundColor: "#ffffff",
  border: "1px solid #e9ecef",
  borderRadius: "4px",
  margin: "40px auto",
  maxWidth: "560px",
  padding: "40px",
};

const heading: React.CSSProperties = {
  color: "#32373c",
  fontSize: "24px",
  fontWeight: "700",
  marginBottom: "16px",
};

const text: React.CSSProperties = {
  color: "#32373c",
  fontSize: "16px",
  lineHeight: "1.6",
  margin: "0 0 12px",
};

const label: React.CSSProperties = {
  color: "#6c757d",
  fontSize: "13px",
  fontWeight: "500",
  margin: "12px 0 2px",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
};

const value: React.CSSProperties = {
  color: "#32373c",
  fontSize: "15px",
  margin: "0 0 4px",
};

const hr: React.CSSProperties = {
  borderColor: "#e9ecef",
  margin: "24px 0",
};

const link: React.CSSProperties = {
  color: "#0fa0e4",
  textDecoration: "underline",
};

const footer: React.CSSProperties = {
  color: "#6c757d",
  fontSize: "13px",
  lineHeight: "1.5",
  margin: "0 0 4px",
};
