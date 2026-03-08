import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import QRCode from "react-native-qrcode-svg";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { Badge } from "../../components/ui/Badge";
import { theme } from "../../theme";
import type { ProfessorStackParamList } from "../../types/navigation";
import { professorGenerateSessionCode, professorRevokeSessionCode } from "../../services/professorService";
import { assert } from "../../utils/assert";
import { formatDateTime } from "../../utils/format";
import { getApiErrorMessage } from "../../utils/apiError";
import type { SessionCodeWithDisplay } from "../../types/professor";

export default function ProfessorSessionCodeScreen() {
  const route = useRoute<RouteProp<ProfessorStackParamList, "ProfessorSessionCode">>();
  const { sessionId } = route.params;

  assert(Boolean(sessionId), "sessionId requis");

  const [validityMinutes, setValidityMinutes] = useState("15");
  const [current, setCurrent] = useState<SessionCodeWithDisplay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const handleGenerate = async () => {
    try {
      setError(null);
      setLoading(true);
      const minutes = Number(validityMinutes || 15);
      const data = await professorGenerateSessionCode(sessionId, minutes);
      setCurrent(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de générer le code."));
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!current?.session_code?.id) return;
    try {
      setError(null);
      setRevoking(true);
      await professorRevokeSessionCode(current.session_code.id);
      setCurrent({
        ...current,
        session_code: { ...current.session_code, consumed: true }
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible de révoquer le code."));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <Screen>
      <Section title="Générer un code de session" description={`Session: ${sessionId}`}>
        <TextField
          label="Validité (minutes)"
          value={validityMinutes}
          onChangeText={setValidityMinutes}
          keyboardType="numeric"
        />
        <Button label={loading ? "Génération..." : "Générer le code"} onPress={handleGenerate} loading={loading} />
      </Section>

      <Section title="Code actif">
        {error ? <InlineMessage variant="error" message={error} /> : null}
        {!current ? (
          <Text style={styles.info}>Aucun code généré pour l'instant.</Text>
        ) : (
          <View style={styles.codeGrid}>
            <View style={styles.codeDetails}>
              <Text style={styles.line}><Text style={styles.bold}>Code alphanumérique:</Text> {current.code_alphanum}</Text>
              <Text style={styles.line}><Text style={styles.bold}>QR payload:</Text> {current.qr_payload}</Text>
              <Text style={styles.line}><Text style={styles.bold}>Expire à:</Text> {formatDateTime(current.session_code.expires_at)}</Text>
              <View style={styles.row}>
                <Text style={styles.bold}>Statut:</Text>
                <Badge label={current.session_code.consumed ? "Révoqué" : "Actif"} variant={current.session_code.consumed ? "danger" : "success"} />
              </View>
              <Button
                label={current.session_code.consumed ? "Déjà révoqué" : "Révoquer le code"}
                onPress={handleRevoke}
                disabled={current.session_code.consumed}
                loading={revoking}
                variant="secondary"
              />
            </View>
            <View style={styles.qrBox}>
              <QRCode value={current.qr_payload} size={180} />
            </View>
          </View>
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  codeGrid: { gap: theme.spacing.md },
  codeDetails: { gap: 8 },
  line: { fontFamily: theme.typography.body, color: theme.colors.text, fontSize: 12 },
  bold: { fontFamily: theme.typography.bodySemiBold },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  qrBox: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md
  }
});
