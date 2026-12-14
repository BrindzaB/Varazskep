import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface PersonalPickupReadyProps {
  customerName: string;
  orderId: string;
  storeName: string; // e.g. "Varázskép üzlet (Tojásház Alagsor)"
  storeAddress: string; // e.g. "2400 Dunaújváros, Dózsa György út 4/c"
  storeHours: string[]; // e.g. "Hétfő – Csütörtök: 8:00–12:00, 13:00–18:00"
}

// Sent from the admin panel when a PERSONAL_PICKUP order is ready to collect at the shop.
export default function PersonalPickupReady({
  customerName,
  orderId,
  storeName,
  storeAddress,
  storeHours,
}: PersonalPickupReadyProps) {
  return (
    <Html lang="hu">
      <Head />
      <Preview>Rendelésed átvehető – Varázskép</Preview>
      <Body style={body}>
        <Container style={container}>
          <Heading style={heading}>Rendelésed átvehető!</Heading>

          <Text style={text}>Kedves {customerName}!</Text>

          <Text style={text}>
            Rendelésed elkészült, és nyitvatartási időben átveheted az
            üzletünkben.
          </Text>

          <Section style={pointBox}>
            <Text style={label}>Átvétel helye</Text>
            <Text style={value}>{storeName}</Text>
            <Text style={value}>{storeAddress}</Text>

            <Text style={label}>Nyitvatartás</Text>
            {storeHours.map((line, i) => (
              <Text key={i} style={value}>
                {line}
              </Text>
            ))}
          </Section>

          <Section>
            <Text style={label}>Rendelésazonosító</Text>
            <Text style={value}>{orderId}</Text>
          </Section>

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

const pointBox: React.CSSProperties = {
  backgroundColor: "#f8f9fa",
  border: "1px solid #e9ecef",
  borderRadius: "4px",
  margin: "16px 0",
  padding: "16px 20px",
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

const footer: React.CSSProperties = {
  color: "#6c757d",
  fontSize: "13px",
  lineHeight: "1.5",
  margin: "0 0 4px",
};
