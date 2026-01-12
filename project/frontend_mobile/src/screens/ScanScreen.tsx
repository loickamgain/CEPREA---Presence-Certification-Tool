import React, { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { BarCodeScanner } from "expo-barcode-scanner";
import { checkin } from "../api/student";

export default function ScanScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [status, setStatus] = useState<string>("Scannez le QR code de la séance.");

  useEffect(() => {
    (async () => {
      const { status } = await BarCodeScanner.requestPermissionsAsync();
      setHasPermission(status === "granted");
    })();
  }, []);

  const onScan = async ({ data }: { data: string }) => {
    setScanned(true);
    setStatus("Validation en cours…");
    try {
      await checkin(data);
      setStatus("Présence enregistrée avec succès.");
    } catch (e: any) {
      const detail = e?.response?.data?.detail ?? "Erreur inconnue.";
      setStatus(`Erreur: ${detail}`);
    }
  };

  if (hasPermission === null) return <Text>Demande d’accès caméra…</Text>;
  if (hasPermission === false) return <Text>Accès caméra refusé.</Text>;

  return (
    <View style={{ flex: 1 }}>
      <BarCodeScanner onBarCodeScanned={scanned ? undefined : onScan} style={{ flex: 1 }} />
      <View style={{ padding: 16, backgroundColor: "white" }}>
        <Text style={{ fontSize: 16, fontWeight: "600" }}>Scan</Text>
        <Text style={{ marginTop: 8 }}>{status}</Text>

        {scanned && (
          <Pressable
            onPress={() => { setScanned(false); setStatus("Scannez le QR code de la séance."); }}
            style={{ marginTop: 12, padding: 12, borderRadius: 10, borderWidth: 1 }}
          >
            <Text>Scanner à nouveau</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
