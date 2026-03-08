import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

import { Screen } from "../../components/ui/Screen";
import { Button } from "../../components/ui/Button";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { TextField } from "../../components/ui/TextField";
import { theme } from "../../theme";
import { useAuth } from "../../context/AuthContext";
import { studentCheckin } from "../../services/studentService";
import { getApiErrorMessage } from "../../utils/apiError";
import { assert } from "../../utils/assert";

const SCAN_FRAME_SIZE = 240;
const SCAN_TOP_RESERVED = 132;

export default function StudentScanScreen() {
  const { role } = useAuth();

  const [permission, requestPermission] = useCameraPermissions();

  const [scanned, setScanned] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState("");
  const [manualLoading, setManualLoading] = useState(false);

  useEffect(() => {
    // Demande de permission au montage (comme ton code initial)
    void requestPermission();
  }, [requestPermission]);

  const handleScan = async (data: string) => {
    setScanned(true);
    setMessage(null);
    setError(null);

    try {
      await studentCheckin(data.trim());
      setMessage("Présence enregistrée avec succès.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'enregistrer la présence."));
    }
  };

  const handleManualSubmit = async () => {
    const code = manualCode.trim();
    try {
      setError(null);
      setMessage(null);
      setManualLoading(true);

      assert(code.length > 0, "Code requis");
      await studentCheckin(code);

      setMessage("Présence enregistrée avec succès.");
      setManualCode("");
      setScanned(true);
    } catch (err) {
      setError(getApiErrorMessage(err, "Impossible d'enregistrer la présence."));
    } finally {
      setManualLoading(false);
    }
  };

  if (role !== "ETUDIANT") {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.title}>Accès refusé</Text>
          <Text style={styles.subtitle}>Le scan est réservé aux étudiants.</Text>
        </View>
      </Screen>
    );
  }

  // permission === null : Expo n’a pas encore chargé l’état des permissions
  if (!permission) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.subtitle}>Demande d'accès à la caméra...</Text>
        </View>
      </Screen>
    );
  }

  if (!permission.granted) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.title}>Caméra désactivée</Text>
          <Text style={styles.subtitle}>
            Autorisez l'accès à la caméra pour scanner un QR code.
          </Text>
          <Button label="Réessayer" onPress={requestPermission} />
        </View>

        <View style={styles.manualCard}>
          <Text style={styles.manualTitle}>Entrer un code manuellement</Text>
          <Text style={styles.manualSubtitle}>
            Utilisez le code alphanumérique affiché par le professeur.
          </Text>
          <TextField
            label="Code"
            value={manualCode}
            onChangeText={setManualCode}
            placeholder="Ex: A1B2C3D4"
            autoCapitalize="characters"
          />
          <Button
            label={manualLoading ? "Validation..." : "Valider le code"}
            onPress={handleManualSubmit}
            loading={manualLoading}
            full
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padding={false}>
      <View style={styles.scannerContainer}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={(result) => {
            if (scanned) return;
            void handleScan(result.data);
          }}
        />

        <View style={styles.guideLayer} pointerEvents="none">
          <View style={styles.topMask} />
          <View style={styles.middleRow}>
            <View style={styles.sideMask} />
            <View style={styles.scanFrame}>
              <View style={[styles.corner, styles.cornerTopLeft]} />
              <View style={[styles.corner, styles.cornerTopRight]} />
              <View style={[styles.corner, styles.cornerBottomLeft]} />
              <View style={[styles.corner, styles.cornerBottomRight]} />
            </View>
            <View style={styles.sideMask} />
          </View>
          <View style={styles.bottomMask} />
        </View>

        <View style={styles.topBanner}>
          <Text style={styles.topBannerTitle}>Scanner le QR code</Text>
          <Text style={styles.topBannerSubtitle}>
            Placez le code dans le cadre pour valider la présence.
          </Text>
          <Text style={styles.topBannerStatus}>
            {scanned ? "Scan en pause - appuyez sur Scanner à nouveau" : "Scan en cours..."}
          </Text>
        </View>

      </View>

      <View style={styles.footer}>
        <Text style={styles.footerHint}>Le cadran indique la zone de détection.</Text>
        {message ? <InlineMessage variant="success" message={message} /> : null}
        {error ? <InlineMessage variant="error" message={error} /> : null}

        {scanned ? (
          <Button label="Scanner à nouveau" onPress={() => setScanned(false)} full />
        ) : null}

        <View style={styles.manualCard}>
          <Text style={styles.manualTitle}>Entrer un code manuellement</Text>
          <Text style={styles.manualSubtitle}>
            Utilisez le code alphanumérique affiché par le professeur si vous ne pouvez pas scanner.
          </Text>
          <TextField
            label="Code"
            value={manualCode}
            onChangeText={setManualCode}
            placeholder="Ex: A1B2C3D4"
            autoCapitalize="characters"
          />
          <Button
            label={manualLoading ? "Validation..." : "Valider le code"}
            onPress={handleManualSubmit}
            loading={manualLoading}
            full
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scannerContainer: {
    minHeight: 420,
    backgroundColor: "#000",
  },
  guideLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
    paddingTop: SCAN_TOP_RESERVED
  },
  topMask: {
    flex: 1,
    minHeight: 28,
    backgroundColor: "rgba(2, 6, 23, 0.6)"
  },
  middleRow: {
    flexDirection: "row",
    alignItems: "center"
  },
  sideMask: {
    flex: 1,
    height: SCAN_FRAME_SIZE,
    backgroundColor: "rgba(2, 6, 23, 0.6)"
  },
  scanFrame: {
    width: SCAN_FRAME_SIZE,
    height: SCAN_FRAME_SIZE,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.7)",
    backgroundColor: "transparent",
    position: "relative"
  },
  corner: {
    position: "absolute",
    width: 34,
    height: 34,
    borderColor: "#2dd4bf",
    borderWidth: 4
  },
  cornerTopLeft: {
    top: -1,
    left: -1,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 14
  },
  cornerTopRight: {
    top: -1,
    right: -1,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 14
  },
  cornerBottomLeft: {
    bottom: -1,
    left: -1,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 14
  },
  cornerBottomRight: {
    bottom: -1,
    right: -1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 14
  },
  bottomMask: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.6)"
  },
  topBanner: {
    position: "absolute",
    top: 16,
    left: 24,
    right: 24,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    padding: 16,
    borderRadius: 16,
    zIndex: 2
  },
  topBannerTitle: {
    color: "#fff",
    fontFamily: theme.typography.display,
    fontSize: 18,
  },
  topBannerSubtitle: {
    color: "#e2e8f0",
    fontFamily: theme.typography.body,
    fontSize: 12,
    marginTop: 4,
  },
  topBannerStatus: {
    color: "#99f6e4",
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    marginTop: 8
  },
  footer: {
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  footerHint: {
    color: theme.colors.muted,
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    textAlign: "center"
  },
  manualCard: {
    marginTop: theme.spacing.sm,
    gap: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  manualTitle: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 14,
    color: theme.colors.text,
  },
  manualSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  title: {
    fontFamily: theme.typography.displayBold,
    fontSize: 20,
    color: theme.colors.text,
  },
  subtitle: {
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    textAlign: "center",
  },
});
