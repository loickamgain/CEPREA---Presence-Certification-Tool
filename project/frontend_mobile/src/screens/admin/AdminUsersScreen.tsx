import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "../../components/ui/Screen";
import { Section } from "../../components/ui/Section";
import { InlineMessage } from "../../components/ui/InlineMessage";
import { EmptyState } from "../../components/ui/EmptyState";
import { ListItem } from "../../components/ui/ListItem";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { DateTimeField } from "../../components/ui/DateTimeField";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { theme } from "../../theme";
import { useApiQuery } from "../../hooks/useApiQuery";
import { adminCreateUser, adminListUsers } from "../../services/adminService";
import type { AdminStackParamList } from "../../types/navigation";
import type { Role, UserStatus } from "../../types/auth";
import { getApiErrorMessage } from "../../utils/apiError";

const ROLES: Role[] = ["ETUDIANT", "PROFESSEUR", "SECRETARIAT", "ADMIN"];
const STATUSES: UserStatus[] = ["PENDING", "ACTIVE", "REFUSED", "SUSPENDED"];

export default function AdminUsersScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [dateNaissance, setDateNaissance] = useState("");
  const [role, setRole] = useState<Role | null>("ETUDIANT");
  const [status, setStatus] = useState<UserStatus | null>("PENDING");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [matricule, setMatricule] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const queryFn = useCallback(() => adminListUsers({ search: search.trim() || undefined }), [search]);
  const usersQuery = useApiQuery(queryFn, [search]);
  const isAdminRole = role === "ADMIN";

  useEffect(() => {
    if (!isAdminRole) {
      setEmail("");
      setMatricule("");
    }
  }, [isAdminRole]);

  const resetCreateForm = () => {
    setNom("");
    setPrenom("");
    setDateNaissance("");
    setRole("ETUDIANT");
    setStatus("PENDING");
    setPassword("");
    setEmail("");
    setMatricule("");
  };

  const handleCreateUser = async () => {
    try {
      setCreateError(null);
      setCreateSuccess(null);

      const date = dateNaissance.trim();
      if (!nom.trim() || !prenom.trim() || !date || !password.trim()) {
        setCreateError("Nom, prénom, date de naissance et mot de passe sont requis.");
        return;
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        setCreateError("Date invalide. Format attendu: YYYY-MM-DD.");
        return;
      }

      if (!role) {
        setCreateError("Sélectionnez un rôle.");
        return;
      }

      if (!status) {
        setCreateError("Sélectionnez un statut initial.");
        return;
      }

      if (password.trim().length < 8) {
        setCreateError("Mot de passe trop court (8 caractères minimum).");
        return;
      }

      if (isAdminRole && (!email.trim() || !matricule.trim())) {
        setCreateError("Pour créer un ADMIN, email et matricule sont obligatoires.");
        return;
      }

      setCreating(true);

      await adminCreateUser({
        nom: nom.trim(),
        prenom: prenom.trim(),
        date_naissance: date,
        role,
        password: password.trim(),
        email: isAdminRole ? email.trim().toLowerCase() : undefined,
        matricule: isAdminRole ? matricule.trim().toUpperCase() : undefined,
        status
      });

      setCreateSuccess("Utilisateur créé.");
      resetCreateForm();
      await usersQuery.reload();
    } catch (err) {
      setCreateError(getApiErrorMessage(err, "Impossible de créer l'utilisateur."));
    } finally {
      setCreating(false);
    }
  };

  return (
    <Screen>
      <Section title="Utilisateurs" description="Gestion des comptes et des statuts.">
        <View style={styles.search}>
          <TextField label="Recherche" value={search} onChangeText={setSearch} placeholder="Matricule, nom, email" />
          <Button label="Rechercher" onPress={() => void usersQuery.reload()} />
          <Button
            label={showCreate ? "Masquer création" : "Créer un utilisateur"}
            variant="secondary"
            onPress={() => setShowCreate((prev) => !prev)}
          />
        </View>

        {showCreate ? (
          <Card style={styles.createCard}>
            <Text style={styles.createTitle}>Nouveau compte</Text>
            <View style={styles.form}>
              <TextField label="Nom" value={nom} onChangeText={setNom} />
              <TextField label="Prénom" value={prenom} onChangeText={setPrenom} />
              <DateTimeField
                label="Date de naissance"
                value={dateNaissance}
                onChangeText={setDateNaissance}
                mode="date"
                placeholder="Sélectionner une date"
              />
              <TextField
                label="Mot de passe"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                helper="Minimum 8 caractères"
              />

              <View style={styles.group}>
                <Text style={styles.groupLabel}>Rôle</Text>
                <View style={styles.chips}>
                  {ROLES.map((roleOption) => {
                    const active = roleOption === role;
                    return (
                      <Pressable
                        key={roleOption}
                        onPress={() => setRole((prev) => (prev === roleOption ? null : roleOption))}
                        style={[styles.chip, active ? styles.chipActive : null]}
                      >
                        <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{roleOption}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.group}>
                <Text style={styles.groupLabel}>Statut initial</Text>
                <View style={styles.chips}>
                  {STATUSES.map((statusOption) => {
                    const active = statusOption === status;
                    return (
                      <Pressable
                        key={statusOption}
                        onPress={() => setStatus((prev) => (prev === statusOption ? null : statusOption))}
                        style={[styles.chip, active ? styles.chipActive : null]}
                      >
                        <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{statusOption}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {isAdminRole ? (
                <>
                  <TextField
                    label="Email ADMIN"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="admin@ceprea.be"
                  />
                  <TextField
                    label="Matricule ADMIN"
                    value={matricule}
                    onChangeText={setMatricule}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    placeholder="ADMIN001"
                  />
                </>
              ) : (
                <Text style={styles.hint}>
                  {role
                    ? `Pour ${role}, email et matricule sont générés automatiquement par l'API.`
                    : "Sélectionnez un rôle pour continuer."}
                </Text>
              )}

              {createError ? <InlineMessage variant="error" message={createError} /> : null}
              {createSuccess ? <InlineMessage variant="success" message={createSuccess} /> : null}

              <Button
                label={creating ? "Création..." : "Créer l'utilisateur"}
                onPress={handleCreateUser}
                loading={creating}
                full
              />
            </View>
          </Card>
        ) : null}

        {usersQuery.loading ? <Text style={styles.info}>Chargement...</Text> : null}
        {usersQuery.error ? <InlineMessage variant="error" message="Erreur lors du chargement des utilisateurs." /> : null}
        {usersQuery.data && usersQuery.data.length === 0 ? (
          <EmptyState title="Aucun utilisateur" description="Aucun compte ne correspond à votre recherche." />
        ) : (
          <View style={styles.list}>
            {usersQuery.data?.map((user) => (
              <ListItem
                key={user.matricule}
                title={`${user.prenom} ${user.nom}`}
                subtitle={`${user.matricule} • ${user.email}`}
                meta={`Rôle: ${user.role}`}
                right={<Badge label={user.status} />}
                onPress={() => navigation.navigate("AdminUserDetail", { matricule: user.matricule })}
              />
            ))}
          </View>
        )}
      </Section>

      <Button label="Actualiser" variant="secondary" onPress={() => void usersQuery.reload()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { fontFamily: theme.typography.body, color: theme.colors.muted, fontSize: 12 },
  list: { gap: theme.spacing.sm },
  search: { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  createCard: { marginBottom: theme.spacing.md },
  createTitle: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: theme.colors.text,
    marginBottom: theme.spacing.sm
  },
  form: { gap: theme.spacing.sm },
  group: { gap: 8 },
  groupLabel: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 13,
    color: theme.colors.text
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  chip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: "rgba(15, 118, 110, 0.12)"
  },
  chipText: {
    fontFamily: theme.typography.bodySemiBold,
    fontSize: 12,
    color: theme.colors.text
  },
  chipTextActive: { color: theme.colors.primary },
  hint: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.muted
  }
});
