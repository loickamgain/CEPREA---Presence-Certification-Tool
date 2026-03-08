import { useMemo, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Screen } from "../../components/ui/Screen";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { theme } from "../../theme";
import { useAuth } from "../../context/AuthContext";
import { updateMyPhoto } from "../../services/authService";
import { formatDate, formatDateTime } from "../../utils/format";
import { roleLabel } from "../../utils/role";
import { getApiErrorMessage } from "../../utils/apiError";

type PhotoAction = "gallery" | "camera" | "remove" | null;
const PHOTO_MEDIA_TYPES: ImagePicker.MediaType[] = ["images"];
const MAX_PHOTO_DATA_URL_LENGTH = 60000;
const PHOTO_RESIZE_STEPS = [512, 384, 320, 256] as const;
const PHOTO_QUALITY_STEPS = [0.6, 0.45, 0.35, 0.25] as const;

export default function ProfileScreen() {
  const { user, role, refreshUser, signOut } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoAction, setPhotoAction] = useState<PhotoAction>(null);
  const [photoMessage, setPhotoMessage] = useState<{ variant: "success" | "error"; message: string } | null>(null);

  const initials = useMemo(() => {
    const first = (user?.prenom ?? "").trim()[0] ?? "";
    const last = (user?.nom ?? "").trim()[0] ?? "";
    const value = `${first}${last}`.toUpperCase();
    return value || "?";
  }, [user?.prenom, user?.nom]);

  const handleRefresh = async () => {
    try {
      setLoading(true);
      setError(null);
      await refreshUser();
    } catch (err) {
      setError("Impossible de rafraîchir votre profil.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
  };

  const persistPhoto = async (photoUrl: string | null, successMessage: string) => {
    await updateMyPhoto({ photo_url: photoUrl });
    await refreshUser();
    setPhotoMessage({ variant: "success", message: successMessage });
  };

  const buildOptimizedDataUrl = async (uri: string): Promise<string | null> => {
    for (let index = 0; index < PHOTO_RESIZE_STEPS.length; index += 1) {
      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: PHOTO_RESIZE_STEPS[index] } }],
        {
          compress: PHOTO_QUALITY_STEPS[index],
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true
        }
      );

      if (!manipulated.base64) continue;

      const dataUrl = `data:image/jpeg;base64,${manipulated.base64}`;
      if (dataUrl.length <= MAX_PHOTO_DATA_URL_LENGTH) {
        return dataUrl;
      }
    }

    return null;
  };

  const handlePickFromGallery = async () => {
    try {
      setPhotoAction("gallery");
      setPhotoMessage(null);

      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoMessage({
          variant: "error",
          message: "Accès à la galerie refusé. Autorisez la permission dans les réglages."
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: PHOTO_MEDIA_TYPES,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];
      const dataUrl = asset?.uri ? await buildOptimizedDataUrl(asset.uri) : null;

      if (!dataUrl) {
        setPhotoMessage({
          variant: "error",
          message: "Image trop volumineuse. Choisissez une image plus légère."
        });
        return;
      }

      await persistPhoto(dataUrl, "Photo de profil mise à jour.");
    } catch (err) {
      setPhotoMessage({
        variant: "error",
        message: getApiErrorMessage(err, "Impossible d'importer la photo depuis la galerie.")
      });
    } finally {
      setPhotoAction(null);
    }
  };

  const handleTakePhoto = async () => {
    try {
      setPhotoAction("camera");
      setPhotoMessage(null);

      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setPhotoMessage({
          variant: "error",
          message: "Accès à la caméra refusé. Autorisez la permission dans les réglages."
        });
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: PHOTO_MEDIA_TYPES,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];
      const dataUrl = asset?.uri ? await buildOptimizedDataUrl(asset.uri) : null;

      if (!dataUrl) {
        setPhotoMessage({
          variant: "error",
          message: "Image trop volumineuse. Prenez une photo plus légère."
        });
        return;
      }

      await persistPhoto(dataUrl, "Photo de profil mise à jour.");
    } catch (err) {
      setPhotoMessage({
        variant: "error",
        message: getApiErrorMessage(err, "Impossible de prendre une photo.")
      });
    } finally {
      setPhotoAction(null);
    }
  };

  const handleRemovePhoto = async () => {
    try {
      setPhotoAction("remove");
      setPhotoMessage(null);
      await persistPhoto(null, "Photo de profil supprimée.");
    } catch (err) {
      setPhotoMessage({
        variant: "error",
        message: getApiErrorMessage(err, "Impossible de supprimer la photo de profil.")
      });
    } finally {
      setPhotoAction(null);
    }
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={styles.title}>Profil</Text>
        <Text style={styles.subtitle}>{roleLabel(role)}</Text>

        {error ? <InlineMessage variant="error" message={error} /> : null}

        <View style={styles.photoSection}>
          <View style={styles.avatar}>
            {user?.photo_url ? (
              <Image source={{ uri: user.photo_url }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarInitials}>{initials}</Text>
            )}
          </View>
          <View style={styles.photoFields}>
            <Text style={styles.photoHint}>
              Choisissez une photo depuis la galerie, prenez-en une avec la caméra, puis modifiez ou supprimez-la.
            </Text>
            <View style={styles.photoActions}>
              <Button
                label="Choisir depuis la galerie"
                onPress={handlePickFromGallery}
                loading={photoAction === "gallery"}
                disabled={photoAction !== null}
                variant="secondary"
                full
              />
              <Button
                label="Prendre une photo"
                onPress={handleTakePhoto}
                loading={photoAction === "camera"}
                disabled={photoAction !== null}
                variant="secondary"
                full
              />
              <Button
                label="Supprimer photo"
                onPress={handleRemovePhoto}
                loading={photoAction === "remove"}
                disabled={!user?.photo_url || photoAction !== null}
                variant="ghost"
                full
              />
            </View>
            {photoMessage ? (
              <InlineMessage variant={photoMessage.variant} message={photoMessage.message} />
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <InfoRow label="Nom" value={`${user?.prenom ?? "--"} ${user?.nom ?? ""}`.trim()} />
          <InfoRow label="Email" value={user?.email ?? "--"} />
          <InfoRow label="Matricule" value={user?.matricule ?? "--"} />
          <InfoRow label="Statut" value={user?.status ?? "--"} />
          <InfoRow label="Date de naissance" value={formatDate(user?.date_naissance)} />
          <InfoRow label="Création" value={formatDateTime(user?.created_at)} />
        </View>

        <View style={styles.actions}>
          <Button label="Rafraîchir" onPress={handleRefresh} loading={loading} variant="secondary" full />
          <Button label="Se déconnecter" onPress={handleLogout} variant="danger" full />
        </View>
      </Card>
    </Screen>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: theme.spacing.md },
  title: {
    fontFamily: theme.typography.displayBold,
    fontSize: 22,
    color: theme.colors.text
  },
  subtitle: {
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    fontSize: 13
  },
  section: {
    gap: 10,
    paddingTop: theme.spacing.sm
  },
  photoSection: {
    gap: theme.spacing.sm
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    alignSelf: "center"
  },
  avatarImage: {
    width: "100%",
    height: "100%"
  },
  avatarInitials: {
    color: theme.colors.text,
    fontFamily: theme.typography.displayBold,
    fontSize: 28
  },
  photoFields: {
    gap: theme.spacing.sm
  },
  photoHint: {
    fontFamily: theme.typography.body,
    color: theme.colors.muted,
    fontSize: 12
  },
  photoActions: {
    flexDirection: "column",
    gap: 10
  },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingBottom: 8
  },
  rowLabel: {
    fontSize: 12,
    color: theme.colors.muted,
    fontFamily: theme.typography.bodyMedium
  },
  rowValue: {
    fontSize: 14,
    color: theme.colors.text,
    fontFamily: theme.typography.bodySemiBold
  },
  actions: { gap: 10 }
});
