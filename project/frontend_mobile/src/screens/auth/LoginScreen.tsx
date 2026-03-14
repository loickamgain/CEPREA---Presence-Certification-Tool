import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../components/ui/Screen";
import { Card } from "../../components/ui/Card";
import { TextField } from "../../components/ui/TextField";
import { DateTimeField } from "../../components/ui/DateTimeField";
import { Button } from "../../components/ui/Button";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { theme } from "../../theme";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";
import { register as apiRegister } from "../../services/authService";
import type { RegisterResponse, Role } from "../../types/auth";

const REGISTER_ROLES: Role[] = ["ETUDIANT", "PROFESSEUR", "SECRETARIAT"];

type LoginFormValues = {
  identifier: string;
  password: string;
};

type RegisterFormValues = {
  prenom: string;
  nom: string;
  dateNaissance: string;
  role: Role | null;
  password: string;
  passwordConfirm: string;
};

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerSuccess, setRegisterSuccess] = useState<RegisterResponse | null>(null);

  const loginForm = useForm<LoginFormValues>({
    defaultValues: { identifier: "", password: "" }
  });

  const registerForm = useForm<RegisterFormValues>({
    defaultValues: {
      prenom: "",
      nom: "",
      dateNaissance: "",
      role: "ETUDIANT",
      password: "",
      passwordConfirm: ""
    }
  });

  const loginSubmitting = loginForm.formState.isSubmitting;
  const registerSubmitting = registerForm.formState.isSubmitting;

  const headerSubtitle = useMemo(() => {
    return mode === "login"
      ? "Certification de présence aux cours"
      : "Inscription aux espaces CEPREA";
  }, [mode]);

  const handleLogin = loginForm.handleSubmit(async (values) => {
    try {
      setLoginError(null);
      await signIn(values.identifier.trim(), values.password);
    } catch (error) {
      setLoginError(getApiErrorMessage(error, "Identifiants invalides ou serveur indisponible."));
    }
  });

  const handleRegister = registerForm.handleSubmit(async (values) => {
    try {
      setRegisterError(null);
      setRegisterSuccess(null);

      if (values.password !== values.passwordConfirm) {
        registerForm.setError("passwordConfirm", { message: "Les mots de passe ne correspondent pas." });
        return;
      }

      if (!values.role) {
        setRegisterError("Sélectionnez un rôle.");
        return;
      }

      const payload = {
        nom: values.nom.trim(),
        prenom: values.prenom.trim(),
        date_naissance: values.dateNaissance.trim(),
        role: values.role,
        password: values.password
      };

      const data = await apiRegister(payload);
      setRegisterSuccess(data);
    } catch (error) {
      setRegisterError(getApiErrorMessage(error, "Erreur lors de l'inscription. Vérifiez vos informations."));
    }
  });

  return (
    <Screen>
      <View style={styles.container}>
        <Card style={styles.card}>
          <View style={styles.header}>
            <View style={styles.logo}>
              <Ionicons name="school" size={18} color="#fff" />
            </View>
            <Text style={styles.title}>CEPREA</Text>
            <Text style={styles.subtitle}>{headerSubtitle}</Text>
          </View>

          <View style={styles.tabs}>
            <TouchableOpacity
              style={[styles.tab, mode === "login" ? styles.tabActive : null]}
              onPress={() => setMode("login")}
            >
              <Text style={[styles.tabLabel, mode === "login" ? styles.tabLabelActive : null]}>Connexion</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === "register" ? styles.tabActive : null]}
              onPress={() => setMode("register")}
            >
              <Text style={[styles.tabLabel, mode === "register" ? styles.tabLabelActive : null]}>Inscription</Text>
            </TouchableOpacity>
          </View>

          {mode === "login" ? (
            <View style={styles.form}>
              <Controller
                control={loginForm.control}
                name="identifier"
                rules={{ required: "Identifiant requis" }}
                render={({ field: { onChange, value }, fieldState }) => (
                  <TextField
                    label="Identifiant"
                    value={value}
                    onChangeText={onChange}
                    placeholder="matricule ou email"
                    autoCapitalize="none"
                    autoCorrect={false}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={loginForm.control}
                name="password"
                rules={{ required: "Mot de passe requis" }}
                render={({ field: { onChange, value }, fieldState }) => (
                  <TextField
                    label="Mot de passe"
                    value={value}
                    onChangeText={onChange}
                    placeholder="••••••••"
                    secureTextEntry
                    error={fieldState.error?.message}
                  />
                )}
              />

              {loginError ? <InlineMessage variant="error" message={loginError} /> : null}

              <Button
                label={loginSubmitting ? "Connexion..." : "Se connecter"}
                onPress={handleLogin}
                loading={loginSubmitting}
                full
              />
            </View>
          ) : (
            <View style={styles.form}>
              <Controller
                control={registerForm.control}
                name="prenom"
                rules={{ required: "Prénom requis" }}
                render={({ field: { onChange, value }, fieldState }) => (
                  <TextField
                    label="Prénom"
                    value={value}
                    onChangeText={onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={registerForm.control}
                name="nom"
                rules={{ required: "Nom requis" }}
                render={({ field: { onChange, value }, fieldState }) => (
                  <TextField
                    label="Nom"
                    value={value}
                    onChangeText={onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={registerForm.control}
                name="dateNaissance"
                rules={{ required: "Date de naissance requise" }}
                render={({ field: { onChange, value }, fieldState }) => (
                  <DateTimeField
                    label="Date de naissance"
                    value={value}
                    onChangeText={onChange}
                    mode="date"
                    placeholder="Sélectionner une date"
                    helper="Utilisez le sélecteur du téléphone"
                    error={fieldState.error?.message}
                  />
                )}
              />

              <View style={styles.roleBlock}>
                <Text style={styles.roleLabel}>Rôle</Text>
                <View style={styles.roleRow}>
                  {REGISTER_ROLES.map((role) => (
                    <Controller
                      key={role}
                      control={registerForm.control}
                      name="role"
                      render={({ field: { value, onChange } }) => {
                        const active = value === role;
                        return (
                          <TouchableOpacity
                            style={[styles.roleChip, active ? styles.roleChipActive : null]}
                            onPress={() => onChange(active ? null : role)}
                          >
                            <Text style={[styles.roleChipText, active ? styles.roleChipTextActive : null]}>
                              {role}
                            </Text>
                          </TouchableOpacity>
                        );
                      }}
                    />
                  ))}
                </View>
              </View>

              <Controller
                control={registerForm.control}
                name="password"
                rules={{ required: "Mot de passe requis", minLength: { value: 8, message: "8 caractères minimum" } }}
                render={({ field: { onChange, value }, fieldState }) => (
                  <TextField
                    label="Mot de passe"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry
                    placeholder="8 caractères minimum"
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={registerForm.control}
                name="passwordConfirm"
                rules={{ required: "Confirmation requise" }}
                render={({ field: { onChange, value }, fieldState }) => (
                  <TextField
                    label="Confirmer le mot de passe"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry
                    error={fieldState.error?.message}
                  />
                )}
              />

              <Text style={styles.hint}>
                Votre matricule sera généré automatiquement après validation.
                Un administrateur devra activer votre compte.
              </Text>

              {registerError ? <InlineMessage variant="error" message={registerError} /> : null}
              {registerSuccess ? (
                <View style={styles.successBox}>
                  <Text style={styles.successTitle}>Inscription enregistrée.</Text>
                  <Text style={styles.successText}>Email généré : {registerSuccess.email ?? "N/A"}</Text>
                  <Text style={styles.successText}>Matricule : {registerSuccess.matricule ?? "N/A"}</Text>
                  <Text style={styles.successText}>Mot de passe : {registerForm.getValues("password")}</Text>
                  <Text style={styles.successNote}>Un administrateur doit activer votre compte.</Text>
                </View>
              ) : null}

              <Button
                label={registerSubmitting ? "Inscription..." : "S'inscrire"}
                onPress={handleRegister}
                loading={registerSubmitting}
                full
              />
            </View>
          )}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: theme.spacing.lg
  },
  card: {
    gap: theme.spacing.lg,
    padding: theme.spacing.lg
  },
  header: {
    alignItems: "center",
    gap: 6
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  title: {
    fontSize: 26,
    fontFamily: theme.typography.displayBold,
    color: theme.colors.text
  },
  subtitle: {
    fontSize: 13,
    color: theme.colors.muted,
    fontFamily: theme.typography.body
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: theme.colors.surfaceSoft,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 4
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 999
  },
  tabActive: {
    backgroundColor: theme.colors.surface
  },
  tabLabel: {
    fontFamily: theme.typography.bodySemiBold,
    color: theme.colors.muted,
    fontSize: 13
  },
  tabLabelActive: {
    color: theme.colors.text
  },
  form: {
    gap: theme.spacing.md
  },
  hint: {
    fontSize: 12,
    color: theme.colors.muted,
    fontFamily: theme.typography.body
  },
  roleBlock: { gap: 8 },
  roleLabel: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 13,
    color: "#334155"
  },
  roleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  roleChip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999
  },
  roleChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.1)"
  },
  roleChipText: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    color: theme.colors.text
  },
  roleChipTextActive: {
    color: theme.colors.primary
  },
  successBox: {
    borderWidth: 1,
    borderColor: "#bbf7d0",
    backgroundColor: "#ecfdf5",
    padding: 12,
    borderRadius: theme.radius.md,
    gap: 4
  },
  successTitle: {
    fontFamily: theme.typography.bodySemiBold,
    color: "#065f46"
  },
  successText: {
    fontFamily: theme.typography.body,
    color: "#047857",
    fontSize: 12
  },
  successNote: {
    fontFamily: theme.typography.bodySemiBold,
    color: "#065f46",
    fontSize: 12
  }
});
